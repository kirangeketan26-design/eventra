"""One write path for all ticket inventory changes."""

from django.db import transaction
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from events.models import Event
from rest_framework.exceptions import APIException

from .models import Booking, Simulation


class Conflict(APIException):
    status_code = 409


def check_repeat(booking, receipt, event_id, quantity, unit_price, simulation):
    # A retry must describe the same order, even if the event price has changed.
    previous_mode = "none" if not receipt else "success" if receipt.booking_id else "failure"
    previous = booking or receipt
    previous_total = booking.total if booking else receipt.amount
    if (
        previous.event_id != event_id
        or previous.quantity != quantity
        or previous_total != quantity * unit_price
        or previous_mode != simulation
    ):
        raise Conflict("This request already belongs to a different order.")


@transaction.atomic
def reserve(user, *, event_id, quantity, unit_price, request_key, simulation, expected_start=None):
    # PostgreSQL makes other buyers of this event wait until this transaction commits.
    # Always lock the event first, including when cancelling or editing capacity.
    event = get_object_or_404(Event.objects.select_for_update(), pk=event_id)
    # Serialize retries from the same account even across two different events.
    type(user).objects.select_for_update().only("pk").get(pk=user.pk)
    identity = {"user": user, "request_key": request_key}
    booking = Booking.objects.filter(**identity).first()
    receipt = Simulation.objects.filter(**identity).first()
    if booking or receipt:
        check_repeat(booking, receipt, event_id, quantity, unit_price, simulation)
        return booking, receipt, False

    if not event.active or event.starts_at <= timezone.now():
        raise Conflict("This event is no longer open for reservations.")
    if unit_price != event.price or (expected_start and expected_start != event.starts_at):
        raise Conflict(
            "The price or start time changed. Review the updated details before confirming."
        )
    reserved = event.bookings.filter(status="confirmed").aggregate(count=Sum("quantity", default=0))
    remaining = event.capacity - reserved["count"]
    if quantity > remaining:
        raise Conflict(f"Only {remaining} seats remain. Please review the quantity.")

    if simulation != "failure":
        booking = Booking.objects.create(
            **identity, event=event, quantity=quantity, unit_price=event.price, status="confirmed"
        )
    if simulation != "none":
        receipt = Simulation.objects.create(
            **identity,
            event_id=event.pk,
            quantity=quantity,
            amount=event.price * quantity,
            booking=booking,
        )
    return booking, receipt, True


@transaction.atomic
def cancel(user, public_id):
    # Check ownership before taking a lock. Unknown and inaccessible tickets both return 404.
    orders = Booking.objects.all() if user.is_staff else Booking.objects.filter(user=user)
    original = get_object_or_404(orders.only("event_id"), public_id=public_id)
    event = Event.objects.select_for_update().get(pk=original.event_id)
    order = orders.select_for_update().get(pk=original.pk)
    if order.status != "confirmed":
        raise Conflict("This reservation is already cancelled.")
    now = timezone.now()
    if event.starts_at <= now:
        raise Conflict("The cancellation deadline has passed.")
    # Availability counts confirmed seats. This change releases them exactly once.
    order.status = "cancelled"
    order.cancelled_at = now
    order.cancelled_by = user
    order.save(update_fields=["status", "cancelled_at", "cancelled_by"])
    return order
