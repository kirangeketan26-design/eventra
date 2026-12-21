from typing import ClassVar

from django.utils import timezone
from events.models import Event
from rest_framework import serializers

from .models import Booking


class ReservationInput(serializers.Serializer):
    event_id = serializers.IntegerField(min_value=1, max_value=2**63 - 1)
    quantity = serializers.IntegerField(min_value=1, max_value=2147483647)
    unit_price = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)
    expected_start = serializers.DateTimeField(required=False)
    request_key = serializers.UUIDField()
    simulation = serializers.ChoiceField(choices=["none", "success", "failure"], default="none")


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
            "starts_at",
            "timezone",
            "photo",
            "image_alt",
            "guidelines",
        ]


class Ticket(serializers.ModelSerializer):
    event = TicketEvent()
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
            "event",
            "quantity",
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
