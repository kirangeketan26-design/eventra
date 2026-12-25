"""Customer extras share booking ownership and staff permissions."""

import logging
from typing import ClassVar

from django.conf import settings
from django.core.mail import EmailMessage
from django.db import transaction
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import OpenApiTypes, extend_schema, inline_serializer
from rest_framework import serializers, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Booking, Delivery, Promo, Review


def calendar(order):

    def escape(value):

        return (
            str(value)
            .replace("\\", "\\\\")
            .replace("\n", "\\n")
            .replace(";", "\\;")
            .replace(",", "\\,")
            .replace("\r", "")
        )

    stamp = lambda value: value.strftime("%Y%m%dT%H%M%SZ")

    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//EVENTRA//Bookings//EN",
        "BEGIN:VEVENT",
        "UID:" + str(order.public_id) + "@eventra",
        "DTSTAMP:" + stamp(timezone.now()),
        "DTSTART:" + stamp(order.event.starts_at),
        "SUMMARY:" + escape(order.event.title),
        "LOCATION:" + escape(order.event.venue),
        "DESCRIPTION:" + escape("Booking " + str(order.public_id)),
        "BEGIN:VALARM",
        "TRIGGER:-PT24H",
        "ACTION:DISPLAY",
        "DESCRIPTION:Event reminder",
        "END:VALARM",
        "END:VEVENT",
        "END:VCALENDAR",
    ]

    # Fold UTF-8 lines without splitting a character.

    output = []

    for line in lines:
        chunk = ""

        for char in line:
            if len((chunk + char).encode()) > 73:
                output.append(chunk)

                chunk = " "

            chunk += char

        output.append(chunk)

    return "\r\n".join(output) + "\r\n"


def deliver(booking_id=None):

    pending = Delivery.objects.filter(sent_at=None)

    if booking_id:
        pending = pending.filter(booking_id=booking_id)

    for identity in pending.values_list("pk", flat=True):
        try:
            with transaction.atomic():
                row = (
                    Delivery.objects.select_for_update(of=("self",))
                    .select_related("booking__event", "booking__user")
                    .get(pk=identity)
                )

                if row.sent_at:
                    continue

                order = row.booking

                subject = "Booking confirmed" if row.kind == "confirmation" else "Booking cancelled"

                body = f"{subject}\n{order.event.title}\n{order.event.starts_at}\n{order.event.venue}\nTickets {order.quantity}\nTotal INR {order.total}\n{settings.WEB_ORIGIN}/bookings/{order.public_id}"

                mail = EmailMessage(subject + " · ÉVENTRA", body, to=[order.user.email])

                if row.kind == "confirmation":
                    mail.attach("eventra.ics", calendar(order), "text/calendar")

                mail.send()

                row.sent_at = timezone.now()

                row.save(update_fields=["sent_at"])

        except Exception:
            logging.getLogger(__name__).exception("Booking email remains queued")


class PromoSerializer(serializers.ModelSerializer):
    percent = serializers.IntegerField(min_value=1, max_value=100)

    limit = serializers.IntegerField(min_value=1)

    code = serializers.RegexField(r"^[A-Z0-9-]{1,32}$")

    class Meta:
        model = Promo

        fields: ClassVar = ["id", "code", "percent", "expires_at", "limit", "used", "active"]

        read_only_fields: ClassVar = ["used"]

    def validate_code(self, value):

        others = Promo.objects.filter(code=value)

        if self.instance:
            others = others.exclude(pk=self.instance.pk)

        if others.exists():
            raise serializers.ValidationError("This code already exists.")

        return value

    def validate_expires_at(self, value):

        if value <= timezone.now():
            raise serializers.ValidationError("Choose a future expiry.")

        return value


class Promotions(viewsets.ModelViewSet):
    permission_classes: ClassVar = [IsAdminUser]

    serializer_class = PromoSerializer

    queryset = Promo.objects.order_by("-id")

    http_method_names: ClassVar = ["get", "post", "patch", "head", "options"]

    @transaction.atomic
    def partial_update(self, *args, **kwargs):

        get_object_or_404(Promo.objects.select_for_update(), pk=kwargs["pk"])

        return super().partial_update(*args, **kwargs)


class BookingCalendar(APIView):
    permission_classes: ClassVar = [IsAuthenticated]

    @extend_schema(responses={(200, "text/calendar"): OpenApiTypes.STR})
    def get(self, request, public_id):

        order = get_object_or_404(
            Booking.objects.select_related("event"),
            user=request.user,
            public_id=public_id,
            status="confirmed",
        )

        response = HttpResponse(calendar(order), content_type="text/calendar; charset=utf-8")

        response["Content-Disposition"] = 'attachment; filename="eventra.ics"'

        response["Cache-Control"] = "private, no-store"

        return response


class Attendance(APIView):
    permission_classes: ClassVar = [IsAdminUser]

    @extend_schema(
        request=None,
        responses=inline_serializer(
            name="AttendanceResult", fields={"attended_at": serializers.DateTimeField()}
        ),
    )
    def post(self, request, public_id):

        order = get_object_or_404(Booking, public_id=public_id, status="confirmed")

        if order.event.starts_at > timezone.now():
            raise ValidationError("Attendance opens when the event starts.")

        if not order.attended_at:
            order.attended_at = timezone.now()

            order.save(update_fields=["attended_at"])

        return Response({"attended_at": order.attended_at})


class ReviewSerializer(serializers.ModelSerializer):
    rating = serializers.IntegerField(min_value=1, max_value=5)

    text = serializers.CharField(max_length=2000)

    class Meta:
        model = Review

        fields: ClassVar = ["id", "rating", "text", "created_at"]

        read_only_fields: ClassVar = ["id", "created_at"]


class Reviews(APIView):
    permission_classes: ClassVar = [AllowAny]

    @extend_schema(responses=ReviewSerializer(many=True))
    def get(self, request, event_id):

        rows = Review.objects.filter(booking__event_id=event_id).order_by("-created_at")[:100]

        return Response(ReviewSerializer(rows, many=True).data)

    @extend_schema(request=ReviewSerializer, responses={201: ReviewSerializer})
    def post(self, request, event_id):

        if not request.user.is_authenticated:
            raise ValidationError("Sign in to leave feedback.")

        order = Booking.objects.filter(
            user=request.user, event_id=event_id, status="confirmed", attended_at__isnull=False
        ).first()

        if not order:
            raise ValidationError(
                "Staff must verify your attendance before you can review this event."
            )

        form = ReviewSerializer(data=request.data)

        form.is_valid(raise_exception=True)

        with transaction.atomic():
            type(request.user).objects.select_for_update().get(pk=request.user.pk)

            previous = Review.objects.filter(
                booking__user=request.user, booking__event_id=event_id
            ).first()

            if previous:
                raise ValidationError("You have already reviewed this event.")

            review = form.save(booking=order)

        return Response(ReviewSerializer(review).data, status=201)


class QuoteRequest(serializers.Serializer):
    event_id = serializers.IntegerField(min_value=1, max_value=2**63 - 1)
    code = serializers.CharField(max_length=32)


class PromoQuote(APIView):
    permission_classes: ClassVar = [IsAuthenticated]

    @extend_schema(
        request=QuoteRequest,
        responses=inline_serializer(
            name="DiscountQuote",
            fields={
                "code": serializers.CharField(),
                "percent": serializers.IntegerField(),
                "unit_price": serializers.DecimalField(max_digits=10, decimal_places=2),
            },
        ),
    )
    def post(self, request):
        from decimal import Decimal

        from events.models import Event

        form = QuoteRequest(data=request.data)
        form.is_valid(raise_exception=True)
        event = get_object_or_404(Event.objects.public(), pk=form.validated_data["event_id"])
        promo = Promo.objects.filter(
            code=form.validated_data["code"].upper(),
            active=True,
            expires_at__gt=timezone.now(),
        ).first()
        if not promo or promo.used >= promo.limit:
            raise ValidationError("This promotion is unavailable.")
        return Response(
            {
                "code": promo.code,
                "percent": promo.percent,
                "unit_price": str(
                    (event.price * (100 - promo.percent) / 100).quantize(Decimal("0.01"))
                ),
            }
        )
