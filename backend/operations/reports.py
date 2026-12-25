"""Counts and totals shared by the staff dashboard and reports."""

from datetime import timedelta
from zoneinfo import ZoneInfo

from bookings.models import Booking, SeatClaim
from django.db.models import Count, DecimalField, Q, Sum
from django.db.models.functions import TruncDate, TruncMonth
from django.utils import timezone
from events.models import Event

REPORT_ZONE = ZoneInfo("Asia/Kolkata")
CONFIRMED = Q(status="confirmed")
VALUE = DecimalField(max_digits=30, decimal_places=2)


def event_report():
    # Join bookings once. A three-seat order is one booking but three reserved seats.
    sold = Q(bookings__status="confirmed")
    return (
        Event.objects.with_inventory()
        .annotate(
            confirmed=Count("bookings", filter=sold),
            cancelled=Count("bookings", filter=Q(bookings__status="cancelled")),
            amount=Sum("bookings__total", filter=sold, output_field=VALUE, default=0),
        )
        .order_by("starts_at", "id")
    )


def totals(now):
    orders = Booking.objects.aggregate(
        bookings=Count("pk"),
        confirmed=Count("pk", filter=CONFIRMED),
        cancelled=Count("pk", filter=Q(status="cancelled")),
        seats=Sum("quantity", filter=CONFIRMED, default=0),
        value=Sum("total", filter=CONFIRMED, default=0, output_field=VALUE),
    )
    # Upcoming occupancy excludes inactive events and historical reservations.
    future = Q(active=True, starts_at__gt=now)
    events = Event.objects.aggregate(
        events=Count("pk"),
        upcoming=Count("pk", filter=future),
        capacity=Sum("capacity", filter=future, default=0),
    )
    occupied = Booking.objects.filter(
        CONFIRMED, event__active=True, event__starts_at__gt=now
    ).aggregate(n=Sum("quantity", default=0))["n"]
    held = SeatClaim.objects.filter(
        expires_at__gt=now, event__active=True, event__starts_at__gt=now
    ).count()
    return {
        **orders,
        **events,
        "occupied": occupied,
        "held": held,
        "available": max(0, events["capacity"] - occupied - held),
        "occupancy": round(100 * occupied / events["capacity"], 1) if events["capacity"] else None,
    }


def trend(period, now):
    # Always return a complete calendar, including days with no reservations.
    today = timezone.localdate(now, REPORT_ZONE)
    if period == "6m":
        cursor = today.replace(day=1)
        dates = [cursor]
        for _ in range(5):
            cursor = (cursor - timedelta(days=1)).replace(day=1)
            dates.insert(0, cursor)
        bucket = TruncMonth("created_at", tzinfo=REPORT_ZONE)
    else:
        dates = [today - timedelta(days=i) for i in reversed(range(7 if period == "7d" else 30))]
        bucket = TruncDate("created_at", tzinfo=REPORT_ZONE)
    start = now.astimezone(REPORT_ZONE).replace(
        year=dates[0].year,
        month=dates[0].month,
        day=dates[0].day,
        hour=0,
        minute=0,
        second=0,
        microsecond=0,
    )
    points = (
        Booking.objects.filter(created_at__gte=start, created_at__lte=now)
        .annotate(bucket=bucket)
        .values("bucket")
        .annotate(
            count=Count("id"),
            confirmed=Count("id", filter=CONFIRMED),
            value=Sum("total", filter=CONFIRMED, output_field=VALUE, default=0),
        )
    )
    by_day = {}
    for point in points:
        key = point.pop("bucket")
        by_day[key.date() if period == "6m" else key] = point
    return [
        {"date": day, **by_day.get(day, {"count": 0, "confirmed": 0, "value": 0})} for day in dates
    ]
