"""Reservations and optional simulated payment receipts."""

import uuid
from typing import ClassVar

from django.conf import settings
from django.db import models


class Booking(models.Model):
    public_id = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    request_key = models.UUIDField()
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="bookings"
    )
    event = models.ForeignKey("events.Event", on_delete=models.PROTECT, related_name="bookings")
    promo_code = models.CharField(max_length=32, blank=True)
    quoted_price = models.DecimalField(max_digits=10, decimal_places=2, null=True)
    attended_at = models.DateTimeField(null=True, blank=True)
    quantity = models.PositiveIntegerField()
    # Keep ticket numbers after cancellation releases the live inventory.
    seats = models.JSONField(default=list, editable=False)
    hold_id = models.UUIDField(null=True, editable=False)
    # Store the original price so later event edits cannot change past orders.
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    total = models.GeneratedField(
        expression=models.F("unit_price") * models.F("quantity"),
        output_field=models.DecimalField(max_digits=20, decimal_places=2),
        db_persist=True,
    )
    status = models.CharField(
        max_length=10, choices=[("confirmed", "Confirmed"), ("cancelled", "Cancelled")]
    )
    created_at = models.DateTimeField(auto_now_add=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancelled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="cancellations",
    )

    class Meta:
        constraints: ClassVar = [
            models.UniqueConstraint(fields=["user", "request_key"], name="one_booking_per_request"),
            models.CheckConstraint(
                condition=models.Q(quantity__gt=0, unit_price__gte=0), name="valid_order"
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(status="confirmed", cancelled_at=None)
                    | models.Q(status="cancelled", cancelled_at__isnull=False)
                ),
                name="valid_cancellation",
            ),
        ]
        indexes: ClassVar = [
            models.Index(fields=["user", "-created_at"]),
            models.Index(fields=["event", "status"]),
        ]


class Simulation(models.Model):
    # A failed simulation has a receipt but never holds any seats.
    reference = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    request_key = models.UUIDField()
    event_id = models.PositiveBigIntegerField()
    seats = models.JSONField(default=list, editable=False)
    hold_id = models.UUIDField(null=True, editable=False)
    quantity = models.PositiveIntegerField()
    amount = models.DecimalField(max_digits=20, decimal_places=2)
    booking = models.OneToOneField(Booking, on_delete=models.CASCADE, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints: ClassVar = [
            models.UniqueConstraint(
                fields=["user", "request_key"], name="one_simulation_per_request"
            ),
        ]


class SeatClaim(models.Model):
    """A seat is either held briefly by a customer or allocated to a booking."""

    event = models.ForeignKey("events.Event", on_delete=models.CASCADE, related_name="claims")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    number = models.PositiveIntegerField()
    booking = models.ForeignKey(Booking, null=True, on_delete=models.CASCADE)
    hold_id = models.UUIDField(null=True)
    expires_at = models.DateTimeField(null=True)

    class Meta:
        constraints: ClassVar = [
            models.UniqueConstraint(fields=["event", "number"], name="one_claim_per_seat"),
            models.CheckConstraint(
                condition=models.Q(number__gt=0)
                & (
                    models.Q(booking__isnull=False, hold_id=None, expires_at=None)
                    | models.Q(booking=None, hold_id__isnull=False, expires_at__isnull=False)
                ),
                name="valid_seat_claim",
            ),
        ]
        indexes: ClassVar = [models.Index(fields=["event", "expires_at"])]


class Promo(models.Model):
    code = models.CharField(max_length=32, unique=True)
    percent = models.PositiveSmallIntegerField()
    expires_at = models.DateTimeField()
    limit = models.PositiveIntegerField(default=100)
    used = models.PositiveIntegerField(default=0, editable=False)
    active = models.BooleanField(default=True)


class Review(models.Model):
    booking = models.OneToOneField(Booking, on_delete=models.PROTECT)
    rating = models.PositiveSmallIntegerField()
    text = models.TextField(max_length=2000)
    created_at = models.DateTimeField(auto_now_add=True)


class Delivery(models.Model):
    booking = models.ForeignKey(Booking, on_delete=models.CASCADE)
    kind = models.CharField(max_length=20)
    sent_at = models.DateTimeField(null=True)

    class Meta:
        constraints: ClassVar = [
            models.UniqueConstraint(fields=["booking", "kind"], name="unique_booking_email")
        ]
