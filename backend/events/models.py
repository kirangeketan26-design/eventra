"""The public catalogue and staff publishing tools share these records."""

from typing import ClassVar

from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone


def row_width(capacity):
    # Keep row labels stable when the organiser later changes capacity.
    for ceiling, width in [(12, 4), (24, 6), (64, 8), (120, 12), (180, 15), (320, 20)]:
        if capacity <= ceiling:
            return width
    return 25


class Category(models.Model):
    name = models.CharField(max_length=80, unique=True)

    class Meta:
        ordering: ClassVar = ["name"]
        constraints: ClassVar = [
            models.UniqueConstraint(Lower("name"), name="unique_category_lower")
        ]


class EventQuerySet(models.QuerySet):
    def public(self):
        return self.filter(active=True, starts_at__gt=timezone.now())

    def with_inventory(self):
        from bookings.models import SeatClaim

        # A subquery avoids multiplying booking totals by the number of holds.
        held = (
            SeatClaim.objects.filter(event_id=models.OuterRef("pk"), expires_at__gt=timezone.now())
            .values("event_id")
            .annotate(n=models.Count("pk"))
            .values("n")
        )
        # Count seats, not orders. Cancelled reservations do not use inventory.
        return self.select_related("category").annotate(
            held=models.functions.Coalesce(models.Subquery(held), 0),
            reserved=models.Sum(
                "bookings__quantity", filter=models.Q(bookings__status="confirmed"), default=0
            ),
        )


TEMPLATES = (
    ("stadium", "Wankhede stadium"),
    ("opera", "Opera house"),
    ("jazz", "Jazz club"),
    ("ballet", "Ballet theatre"),
    ("festival", "Waterfront festival"),
    ("courtyard", "Heritage courtyard"),
    ("gallery", "Gallery admission"),
    ("pottery", "Pottery studio"),
    ("comedy", "Comedy club"),
    ("conference", "Conference hall"),
    ("winter", "Winter concert hall"),
    ("dance", "Dance studio"),
    ("acoustic", "Acoustic lounge"),
)

PROGRAMME_ROOMS = {
    "wankhede": "stadium",
    "violin": "opera",
    "jazzclub": "jazz",
    "dance": "ballet",
    "live": "festival",
    "dinner": "courtyard",
    "gallery": "gallery",
    "clay": "pottery",
    "comic": "comedy",
    "summit": "conference",
    "orchestra": "winter",
    "ballet": "dance",
    "jazz": "acoustic",
}


class Event(models.Model):
    venue_template = models.CharField(max_length=16, choices=TEMPLATES, default="opera")
    objects = EventQuerySet.as_manager()
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="events")
    title = models.CharField(max_length=200)
    description = models.TextField()
    image_url = models.URLField(blank=True)
    image = models.ImageField(upload_to="events/", blank=True)
    image_alt = models.CharField(max_length=180, blank=True)
    guidelines = models.TextField(blank=True)
    featured = models.BooleanField(default=False)
    demo_key = models.CharField(max_length=48, unique=True, null=True, editable=False)
    venue = models.CharField(max_length=200)
    starts_at = models.DateTimeField(db_index=True)
    timezone = models.CharField(max_length=64, default="Asia/Kolkata")
    price = models.DecimalField(max_digits=10, decimal_places=2)
    capacity = models.PositiveIntegerField()
    row_width = models.PositiveSmallIntegerField(default=0, editable=False)
    active = models.BooleanField(default=False)

    def save(self, *args, **kwargs):
        if not self.row_width or (self._state.adding and self.capacity):
            self.row_width = row_width(self.capacity)
        super().save(*args, **kwargs)

    class Meta:
        constraints: ClassVar = [
            models.CheckConstraint(condition=models.Q(price__gte=0), name="positive_price")
        ]
