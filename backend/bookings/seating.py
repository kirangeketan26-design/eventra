"""Numbered seating. All inventory writes take the event lock first."""

from datetime import timedelta
from uuid import uuid4

from django.db import transaction
from django.db.models import Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from drf_spectacular.utils import extend_schema
from events.models import Event
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SeatClaim
from .serializers import SeatNumbers
from .services import Conflict

ROWS_PER_SECTION = 20
HOLD_DURATION = timedelta(minutes=5)


class Section(serializers.Serializer):
    section = serializers.IntegerField(min_value=1, max_value=2147483647, default=1)


class Selection(Section):
    seats = SeatNumbers(allow_empty=True)
    expected_template = serializers.CharField(max_length=16, required=False)
    hold_id = serializers.UUIDField(required=False, allow_null=True)


class SeatMap(serializers.Serializer):
    venue_template = serializers.CharField()
    capacity = serializers.IntegerField()
    available = serializers.IntegerField()
    width = serializers.IntegerField()
    section = serializers.IntegerField()
    sections = serializers.IntegerField()
    first = serializers.IntegerField()
    last = serializers.IntegerField()
    booked = serializers.ListField(child=serializers.IntegerField())
    held = serializers.ListField(child=serializers.IntegerField())
    seats = serializers.ListField(child=serializers.IntegerField())
    hold_id = serializers.UUIDField(allow_null=True)
    expires_at = serializers.DateTimeField(allow_null=True)
    server_time = serializers.DateTimeField()


def layout(event, section, user, now):
    # Keep practical room sizes for tables and workstations. IDs remain global.
    size = {
        "stadium": 500,
        "pottery": 12,
        "courtyard": 18,
        "jazz": 56,
        "comedy": 48,
        "dance": 66,
        "acoustic": 32,
        "gallery": max(1, event.capacity),
    }.get(event.venue_template, event.row_width * ROWS_PER_SECTION)
    sections = max(1, (event.capacity + size - 1) // size)
    if section > sections:
        raise ValidationError({"section": "This section is unavailable."})
    start = (section - 1) * size + 1
    end = min(event.capacity, start + size - 1)
    if event.venue_template == "gallery":
        used = event.bookings.filter(status="confirmed").aggregate(n=Sum("quantity", default=0))[
            "n"
        ]
    else:
        used = event.claims.filter(Q(expires_at__gt=now) | Q(booking__isnull=False)).count()
    result = {
        "venue_template": event.venue_template,
        "capacity": event.capacity,
        "available": max(0, event.capacity - used),
        "width": 25 if event.venue_template == "stadium" else event.row_width,
        "section": section,
        "sections": sections,
        "first": start,
        "last": end,
        "booked": [],
        "held": [],
        "seats": [],
        "hold_id": None,
        "expires_at": None,
        "server_time": now,
    }
    if event.venue_template == "gallery":
        return result
    # Return only the viewer's own hold token, including seats in other sections.
    visible = Q(number__range=(start, end))
    if user.is_authenticated:
        visible |= Q(user=user, booking=None)
    claims = (
        event.claims.filter(visible)
        .filter(Q(expires_at__gt=now) | Q(booking__isnull=False))
        .order_by("number")
    )
    for seat in claims:
        if seat.booking_id:
            result["booked"].append(seat.number)
        elif seat.user_id == user.pk:
            result["seats"].append(seat.number)
            result.update(hold_id=seat.hold_id, expires_at=seat.expires_at)
        else:
            result["held"].append(seat.number)
    return result


@method_decorator(never_cache, name="dispatch")
class Seating(APIView):
    def get_permissions(self):
        return [AllowAny()] if self.request.method == "GET" else [IsAuthenticated()]

    @extend_schema(parameters=[Section], responses=SeatMap)
    def get(self, request, event_id):
        form = Section(data=request.query_params)
        form.is_valid(raise_exception=True)
        event = get_object_or_404(Event.objects.public(), pk=event_id)
        return Response(layout(event, form.validated_data["section"], request.user, timezone.now()))

    @extend_schema(request=Selection, responses=SeatMap)
    @transaction.atomic
    def post(self, request, event_id):
        form = Selection(data=request.data)
        form.is_valid(raise_exception=True)
        data = form.validated_data
        event = get_object_or_404(Event.objects.select_for_update(), pk=event_id)
        now = timezone.now()
        if not event.active or event.starts_at <= now:
            raise Conflict("This event is no longer open for reservations.")
        if data.get("expected_template", event.venue_template) != event.venue_template:
            raise Conflict("This layout changed. Please reload the venue.")
        if event.venue_template == "gallery":
            raise Conflict("This exhibition uses general admission.")
        event.claims.filter(expires_at__lte=now).delete()
        existing = event.claims.filter(user=request.user, booking=None)
        current = existing.first()
        # A stale tab must not overwrite a newer selection.
        if data.get("hold_id") != (current.hold_id if current else None):
            raise Conflict("Your selection expired or changed in another tab. Check the seat map.")
        numbers = data["seats"]
        if numbers and max(numbers) > event.capacity:
            raise Conflict("The seating layout has changed. Please select again.")
        if (
            event.claims.filter(number__in=numbers)
            .exclude(user=request.user, booking=None)
            .exists()
        ):
            raise Conflict("A selected seat is no longer available. Choose another seat.")
        existing.delete()
        if numbers:
            # Editing a selection never extends the original deadline.
            deadline = current.expires_at if current else min(now + HOLD_DURATION, event.starts_at)
            token = uuid4()
            SeatClaim.objects.bulk_create(
                [
                    SeatClaim(
                        event=event,
                        user=request.user,
                        number=number,
                        hold_id=token,
                        expires_at=deadline,
                    )
                    for number in numbers
                ]
            )
        return Response(layout(event, data["section"], request.user, now))
