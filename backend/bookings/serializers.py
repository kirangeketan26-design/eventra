from typing import ClassVar

from django.utils import timezone
from events.models import Event
from rest_framework import serializers

from .models import Booking


class SeatNumbers(serializers.ListField):
    child = serializers.IntegerField(min_value=1, max_value=2147483647)

    def __init__(self, **kwargs):
        super().__init__(max_length=500, **kwargs)

    def to_internal_value(self, data):
        numbers = super().to_internal_value(data)
        if len(set(numbers)) != len(numbers):
            raise serializers.ValidationError("Choose each seat once.")
        return sorted(numbers)


class ReservationInput(serializers.Serializer):
    event_id = serializers.IntegerField(min_value=1, max_value=2**63 - 1)
    quantity = serializers.IntegerField(min_value=1, max_value=10000)
    unit_price = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)
    expected_template = serializers.CharField(max_length=16, required=False)
    expected_start = serializers.DateTimeField(required=False)
    request_key = serializers.UUIDField()
    seats = SeatNumbers(required=False, allow_empty=False)
    hold_id = serializers.UUIDField(required=False)
    promo_code = serializers.RegexField(r"^[A-Z0-9-]{1,32}$", required=False, allow_blank=True)
    simulation = serializers.ChoiceField(choices=["none", "success", "failure"], default="none")

    def validate(self, attrs):
        if ("hold_id" in attrs) != ("seats" in attrs):
            raise serializers.ValidationError("Supply both the seat numbers and their hold ID.")
        if "seats" in attrs and len(attrs["seats"]) != attrs["quantity"]:
            raise serializers.ValidationError("Ticket quantity must match the selected seats.")
        return attrs


class TicketEvent(serializers.ModelSerializer):
    photo = serializers.SerializerMethodField()

    def get_photo(self, event) -> str:
        return event.image.url if event.image else event.image_url

    class Meta:
        model = Event
        fields: ClassVar = [
            "id",
            "title",
            "venue",
            "row_width",
            "venue_template",
            "starts_at",
            "timezone",
            "photo",
            "image_alt",
            "guidelines",
        ]


class Ticket(serializers.ModelSerializer):
    event = TicketEvent()
    seats = serializers.ListField(child=serializers.IntegerField(), read_only=True)
    # Explicit decimal output keeps exact paise in JSON for generated database columns.
    total = serializers.DecimalField(max_digits=20, decimal_places=2, read_only=True)
    can_cancel = serializers.SerializerMethodField()
    simulation_reference = serializers.UUIDField(
        source="simulation.reference", read_only=True, default=None
    )

    def get_can_cancel(self, booking) -> bool:
        return booking.status == "confirmed" and booking.event.starts_at > timezone.now()

    class Meta:
        model = Booking
        fields: ClassVar = [
            "public_id",
            "promo_code",
            "quoted_price",
            "attended_at",
            "event",
            "quantity",
            "seats",
            "unit_price",
            "total",
            "status",
            "created_at",
            "cancelled_at",
            "can_cancel",
            "simulation_reference",
        ]


class FailedSimulation(serializers.Serializer):
    detail = serializers.CharField()
    reference = serializers.UUIDField()
