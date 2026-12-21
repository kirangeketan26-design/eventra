"""The public catalogue and staff publishing tools share these records."""

from typing import ClassVar

from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone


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
        # Count seats, not orders. Cancelled reservations do not use inventory.
        return self.select_related("category").annotate(
            reserved=models.Sum(
                "bookings__quantity", filter=models.Q(bookings__status="confirmed"), default=0
            )
        )


class Event(models.Model):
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
    active = models.BooleanField(default=False)

    class Meta:
        constraints: ClassVar = [
            models.CheckConstraint(condition=models.Q(price__gte=0), name="positive_price")
        ]
