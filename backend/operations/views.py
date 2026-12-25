import csv
from typing import ClassVar

from accounts.models import User
from bookings.models import Booking
from bookings.views import TicketPages
from django.db import connection, transaction
from django.db.models import Count, F, Q, Sum
from django.http import HttpResponse
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from drf_spectacular.utils import OpenApiParameter, extend_schema, inline_serializer
from events.models import Event
from rest_framework import generics, serializers
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from .reports import VALUE, event_report, totals, trend
from .serializers import BookingSearch, Customer, Metrics, Performance, Search, StaffTicket


def orders():
    return Booking.objects.select_related("user", "event", "simulation", "cancelled_by").order_by(
        "-created_at", "-id"
    )


def customers():
    return User.objects.filter(is_staff=False)


def parameters(request, form=Search):
    fields = form(data=request.query_params)
    fields.is_valid(raise_exception=True)
    return fields.validated_data


@method_decorator(never_cache, name="dispatch")
class StaffOnly:
    permission_classes: ClassVar = (IsAdminUser,)
    pagination_class = TicketPages

    def dispatch(self, *args, **kwargs):
        return super().dispatch(*args, **kwargs)


class Stats(StaffOnly, APIView):
    @extend_schema(
        parameters=[OpenApiParameter("period", str, enum=["7d", "30d", "6m"])], responses=Metrics
    )
    @transaction.atomic
    def get(self, request):
        # All widgets see the same database snapshot, even if someone books mid-request.
        if not connection.savepoint_ids:
            with connection.cursor() as cursor:
                cursor.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        now = timezone.now()
        period = serializers.ChoiceField(choices=["7d", "30d", "6m"]).run_validation(
            request.query_params.get("period", "30d")
        )
        categories = (
            Booking.objects.values(name=F("event__category__name"))
            .annotate(
                count=Count("pk"), seats=Sum("quantity", filter=Q(status="confirmed"), default=0)
            )
            .order_by("-count", "name")
        )
        values = {
            **totals(now),
            "customers": customers().count(),
            "updated_at": now,
            "trend": trend(period, now),
            "categories": list(categories),
            "popular": event_report()
            .filter(reserved__gt=0)
            .order_by("-reserved", "title", "id")[:5],
            "next_events": event_report().filter(active=True, starts_at__gt=now)[:5],
            "recent": orders()[:5],
        }
        return Response(Metrics(values).data)


class Users(StaffOnly, generics.ListAPIView):
    serializer_class = Customer

    @extend_schema(parameters=[Search])
    def get(self, *args, **kwargs):
        return super().get(*args, **kwargs)

    def get_queryset(self):
        q = parameters(self.request)["q"]
        confirmed = Q(bookings__status="confirmed")
        return (
            customers()
            .filter(Q(name__icontains=q) | Q(email__icontains=q))
            .annotate(
                order_count=Count("bookings"),
                confirmed=Count("bookings", filter=confirmed),
                amount=Sum("bookings__total", filter=confirmed, output_field=VALUE, default=0),
            )
            .order_by("-date_joined", "-id")
        )


class StaffOrders(StaffOnly, generics.ListAPIView):
    serializer_class = StaffTicket

    @extend_schema(parameters=[BookingSearch])
    def get(self, *args, **kwargs):
        return super().get(*args, **kwargs)

    def get_queryset(self):
        filters = parameters(self.request, BookingSearch)
        results = orders()
        if q := filters["q"]:
            results = results.filter(
                Q(user__name__icontains=q)
                | Q(user__email__icontains=q)
                | Q(event__title__icontains=q)
                | Q(public_id__icontains=q.replace("-", ""))
            )
        for param, key in [("event", "event_id"), ("status", "status"), ("customer", "user_id")]:
            if param in filters:
                results = results.filter(**{key: filters[param]})
        return results


class OrderDetail(StaffOnly, generics.RetrieveAPIView):
    serializer_class = StaffTicket
    lookup_field = "public_id"
    queryset = orders()


class Options(StaffOnly, APIView):
    @extend_schema(
        responses=inline_serializer(
            "EventChoice",
            {"id": serializers.IntegerField(), "title": serializers.CharField()},
            many=True,
        )
    )
    def get(self, request):
        return Response(list(Event.objects.order_by("title", "id").values("id", "title")))


def report_rows(request):
    q = parameters(request)["q"]
    data = event_report()
    return data.filter(Q(title__icontains=q) | Q(venue__icontains=q)) if q else data


class Reports(StaffOnly, generics.ListAPIView):
    serializer_class = Performance

    @extend_schema(parameters=[Search])
    def get(self, *args, **kwargs):
        return super().get(*args, **kwargs)

    def get_queryset(self):
        return report_rows(self.request)


def spreadsheet_text(text):
    # Prevent a spreadsheet from interpreting an event name as a formula.
    return "'" + text if text.lstrip().startswith(("=", "+", "-", "@")) else text


class Export(StaffOnly, APIView):
    @extend_schema(parameters=[Search], responses={(200, "text/csv"): str})
    def get(self, request):
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = 'attachment; filename="eventra-events.csv"'
        response.write("\ufeff")
        writer = csv.writer(response)
        writer.writerow(
            [
                "Event",
                "Venue",
                "Category",
                "Start UTC",
                "Active",
                "Capacity",
                "Confirmed orders",
                "Cancelled orders",
                "Seats reserved",
                "Seats on hold",
                "Available",
                "Occupancy %",
                "Confirmed value INR",
            ]
        )
        for row in report_rows(request).iterator(chunk_size=500):
            writer.writerow(
                [spreadsheet_text(value) for value in [row.title, row.venue, row.category.name]]
                + [
                    row.starts_at.isoformat(),
                    row.active,
                    row.capacity,
                    row.confirmed,
                    row.cancelled,
                    row.reserved,
                    row.held,
                    max(0, row.capacity - row.reserved - row.held),
                    round(100 * row.reserved / row.capacity, 1) if row.capacity else "",
                    row.amount,
                ]
            )
        return response
