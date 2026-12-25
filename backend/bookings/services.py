"""One write path for all ticket inventory changes."""

from decimal import Decimal
from itertools import islice

from django.db import transaction
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from events.models import Event
from rest_framework.exceptions import APIException

from .models import Booking, Delivery, Promo, SeatClaim, Simulation


class Conflict(APIException):
    status_code = 409


def check_repeat(booking, receipt, event_id, quantity, unit_price, simulation, seats, hold_id):
    # A retry must describe the same order, even if the event price has changed.
    previous_mode = "none" if not receipt else "success" if receipt.booking_id else "failure"
    previous = booking or receipt
    previous_total = (
        (booking.quoted_price or booking.unit_price) * booking.quantity
        if booking
        else receipt.amount
    )
    if (
        previous.event_id != event_id
        or previous.quantity != quantity
        or previous_total != quantity * unit_price
        or previous_mode != simulation
        or previous.hold_id != hold_id
        or (seats is not None and previous.seats != seats)
    ):
        raise Conflict("This request already belongs to a different order.")


@transaction.atomic
def reserve(
    user,
    *,
    event_id,
    quantity,
    unit_price,
    request_key,
    simulation,
    expected_start=None,
    expected_template=None,
    seats=None,
    hold_id=None,
    promo_code="",
):
    # PostgreSQL makes other buyers of this event wait until this transaction commits.
    # Always lock the event first, including when cancelling or editing capacity.
    event = get_object_or_404(Event.objects.select_for_update(), pk=event_id)
    # Serialize retries from the same account even across two different events.
    type(user).objects.select_for_update().only("pk").get(pk=user.pk)
    identity = {"user": user, "request_key": request_key}
    booking = Booking.objects.filter(**identity).first()
    receipt = Simulation.objects.filter(**identity).first()
    if booking and booking.promo_code != promo_code:
        raise Conflict("This request belongs to a different promotion.")
    if booking or receipt:
        check_repeat(booking, receipt, event_id, quantity, unit_price, simulation, seats, hold_id)
        return booking, receipt, False

    now = timezone.now()
    if not event.active or event.starts_at <= now:
        raise Conflict("This event is no longer open for reservations.")
    if expected_template and expected_template != event.venue_template:
        raise Conflict("The layout changed. Review the new venue before booking.")
    if event.venue_template == "gallery":
        if seats is not None or hold_id:
            raise Conflict("This exhibition uses general admission.")
        seats = []
    if unit_price != event.price or (expected_start and expected_start != event.starts_at):
        raise Conflict(
            "The price or start time changed. Review the updated details before confirming."
        )
    reserved = event.bookings.filter(status="confirmed").aggregate(count=Sum("quantity", default=0))
    event.claims.filter(expires_at__lte=now).delete()
    held = event.claims.filter(booking=None)
    if hold_id:
        selection = held.filter(user=user, hold_id=hold_id)
        if list(selection.order_by("number").values_list("number", flat=True)) != seats:
            raise Conflict("Your seat hold expired or changed. Please review your seats.")
        held = held.exclude(hold_id=hold_id)
    remaining = event.capacity - reserved["count"] - held.count()
    if quantity > remaining:
        raise Conflict(f"Only {remaining} seats remain. Please review the quantity.")

    charged = event.price
    promo = None
    if promo_code:
        promo = (
            Promo.objects.select_for_update()
            .filter(code=promo_code, active=True, expires_at__gt=now)
            .first()
        )
        if not promo or promo.used >= promo.limit:
            raise Conflict("This promotion is expired or has reached its usage limit.")
        charged = (event.price * (100 - promo.percent) / 100).quantize(Decimal("0.01"))
    if simulation != "failure":
        if seats is None:
            # Quantity-only reservations share exactly the same inventory.
            taken = set(event.claims.values_list("number", flat=True))
            free = (n for n in range(1, event.capacity + 1) if n not in taken)
            seats = list(islice(free, quantity))
            if len(seats) != quantity:
                raise Conflict("Seat availability changed. Try again.")
        booking = Booking.objects.create(
            **identity,
            event=event,
            quantity=quantity,
            unit_price=charged,
            quoted_price=event.price,
            promo_code=promo_code,
            status="confirmed",
            seats=seats,
            hold_id=hold_id,
        )
        if promo:
            promo.used += 1
            promo.save(update_fields=["used"])
        Delivery.objects.get_or_create(booking=booking, kind="confirmation")
        from .extras import deliver

        transaction.on_commit(lambda: deliver(booking.pk))
        if hold_id:
            selection.update(booking=booking, hold_id=None, expires_at=None)
        else:
            SeatClaim.objects.bulk_create(
                [
                    SeatClaim(event=event, user=user, number=number, booking=booking)
                    for number in seats
                ],
                batch_size=500,
            )
    if simulation != "none":
        receipt = Simulation.objects.create(
            **identity,
            event_id=event.pk,
            quantity=quantity,
            amount=event.price * quantity,
            seats=seats or [],
            hold_id=hold_id,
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
    event.claims.filter(booking=order).delete()
    Delivery.objects.get_or_create(booking=order, kind="cancellation")
    from .extras import deliver

    transaction.on_commit(lambda: deliver(order.pk))
    return order
