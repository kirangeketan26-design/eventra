from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from drf_spectacular.utils import OpenApiParameter, extend_schema, inline_serializer
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from .models import Booking
from .serializers import FailedSimulation, ReservationInput, Ticket
from .services import cancel, reserve


class TicketPages(PageNumberPagination):
    page_size = 9


@method_decorator(never_cache, name="dispatch")
class Reservations(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = Ticket
    lookup_field = "public_id"
    lookup_value_converter = "uuid"
    pagination_class = TicketPages

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Booking.objects.none()
        # Never accept an account ID from the browser.
        return (
            Booking.objects.filter(user=self.request.user)
            .select_related("event", "simulation")
            .order_by("-created_at", "-id")
        )

    def filter_queryset(self, orders):
        if self.action != "list":
            return orders
        view = self.request.query_params.get("view", "all")
        now = timezone.now()
        if view == "upcoming":
            return orders.filter(status="confirmed", event__starts_at__gt=now).order_by(
                "event__starts_at", "id"
            )
        if view == "history":
            return orders.exclude(status="confirmed", event__starts_at__gt=now)
        if view != "all":
            raise ValidationError("Choose upcoming, history or all.")
        return orders

    @extend_schema(parameters=[OpenApiParameter("view", str, enum=["upcoming", "history", "all"])])
    def list(self, *args, **kwargs):
        return super().list(*args, **kwargs)

    @extend_schema(
        request=ReservationInput,
        responses={
            201: Ticket,
            200: Ticket,
            402: FailedSimulation,
            409: inline_serializer("BookingConflict", {"detail": serializers.CharField()}),
        },
    )
    def create(self, request):
        form = ReservationInput(data=request.data)
        form.is_valid(raise_exception=True)
        order, receipt, created = reserve(request.user, **form.validated_data)
        if not order:
            return Response(
                {
                    "detail": "Simulated payment failed. No seats were reserved.",
                    "reference": receipt.reference,
                },
                status=402,
            )
        return Response(Ticket(order).data, status=201 if created else 200)

    @extend_schema(request=None, responses={200: Ticket})
    @action(detail=True, methods=["post"])
    def cancel(self, request, public_id):
        return Response(Ticket(cancel(request.user, public_id)).data)

    @extend_schema(
        responses=inline_serializer(
            "CustomerSummary",
            {
                "total": serializers.IntegerField(),
                "upcoming": serializers.IntegerField(),
                "cancelled": serializers.IntegerField(),
                "next": Ticket(allow_null=True),
                "recent": Ticket(many=True),
            },
        )
    )
    @action(detail=False, pagination_class=None)
    def summary(self, request):
        orders = self.get_queryset()
        future = orders.filter(status="confirmed", event__starts_at__gt=timezone.now())
        upcoming = future.order_by("event__starts_at", "id").first()
        return Response(
            {
                "total": orders.count(),
                "upcoming": future.count(),
                "cancelled": orders.filter(status="cancelled").count(),
                "next": Ticket(upcoming).data if upcoming else None,
                "recent": Ticket(orders[:3], many=True).data,
            }
        )
