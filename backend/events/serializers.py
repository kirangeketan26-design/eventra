import io
import uuid
from datetime import UTC, datetime
from typing import ClassVar
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.core.files.base import ContentFile
from django.db import models
from django.utils import timezone
from PIL import Image, ImageOps
from rest_framework import serializers

from .models import Category, Event


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields: ClassVar = ["id", "name"]

    def validate_name(self, name):
        others = Category.objects.filter(name__iexact=name)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("This category already exists.")
        return name


class EventSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    photo = serializers.SerializerMethodField()
    available = serializers.SerializerMethodField()
    held = serializers.IntegerField(read_only=True)
    image = serializers.FileField(write_only=True, required=False)
    local_start = serializers.CharField(write_only=True, required=False)
    starts_at = serializers.DateTimeField(required=False)
    description = serializers.CharField(max_length=8000)
    guidelines = serializers.CharField(required=False, allow_blank=True, max_length=3000)
    category = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(),
        pk_field=serializers.IntegerField(min_value=1, max_value=2**63 - 1),
    )

    class Meta:
        model = Event
        fields: ClassVar = [
            "id",
            "title",
            "category",
            "category_name",
            "description",
            "guidelines",
            "venue",
            "local_start",
            "starts_at",
            "timezone",
            "price",
            "capacity",
            "available",
            "held",
            "row_width",
            "venue_template",
            "image",
            "photo",
            "image_alt",
            "active",
            "featured",
        ]
        extra_kwargs: ClassVar = {"price": {"min_value": 0}}

    def get_photo(self, event) -> str:
        return event.image.url if event.image else event.image_url

    def get_available(self, event) -> int:
        return max(0, event.capacity - event.reserved - event.held)

    def validate_image(self, upload):
        # Decode and re-encode to remove file metadata and ignore the supplied file name.
        if upload.size > 6 * 1024 * 1024:
            raise serializers.ValidationError("Choose an image under 6 MB.")
        try:
            with Image.open(upload, formats=["JPEG", "PNG", "WEBP"]) as photo:
                if photo.width * photo.height > 24000000 or getattr(photo, "is_animated", False):
                    raise serializers.ValidationError("Choose a still image up to 24 megapixels.")
                resized = ImageOps.exif_transpose(photo).convert("RGB")
                resized.thumbnail((2048, 1600))
                output = io.BytesIO()
                resized.save(output, "WEBP", quality=88)
        except OSError, ValueError, Image.DecompressionBombError, SyntaxError:
            raise serializers.ValidationError("Upload a valid JPEG, PNG or WebP image.")
        return ContentFile(output.getvalue(), name=f"{uuid.uuid4().hex}.webp")

    def validate(self, attrs):
        def value(key, default=None):
            return attrs.get(key, getattr(self.instance, key, default))

        try:
            zone = ZoneInfo(value("timezone", "Asia/Kolkata"))
        except ZoneInfoNotFoundError, ValueError:
            raise serializers.ValidationError({"timezone": "Choose a valid venue time zone."})

        # The browser sends the clock time printed on the programme, not the visitor's time.
        local = attrs.pop("local_start", None)
        if local:
            if "starts_at" in attrs:
                raise serializers.ValidationError({"local_start": "Supply only one start time."})
            try:
                wall = datetime.strptime(local, "%Y-%m-%dT%H:%M")
            except ValueError:
                raise serializers.ValidationError({"local_start": "Enter a date and time."})
            start = wall.replace(tzinfo=zone)
            if start.utcoffset() != start.replace(fold=1).utcoffset():
                raise serializers.ValidationError(
                    {"local_start": "Choose a time outside the daylight saving change."}
                )
            attrs["starts_at"] = start.astimezone(UTC)
        if not value("starts_at"):
            raise serializers.ValidationError({"local_start": "Provide a start time."})
        if value("active", False) and value("starts_at") <= timezone.now():
            raise serializers.ValidationError(
                {"local_start": "Select a future time before publishing."}
            )
        if value("venue_template") == "stadium" and value("capacity", 0) > 24000:
            raise serializers.ValidationError(
                {"capacity": "The stadium has 48 blocks of 500 seats."}
            )
        if self.instance:
            if value("venue_template") != self.instance.venue_template and (
                self.instance.bookings.exists()
                or self.instance.claims.filter(expires_at__gt=timezone.now()).exists()
            ):
                raise serializers.ValidationError(
                    {"venue_template": "This layout is tied to existing tickets or holds."}
                )
            if (
                value("capacity") < self.instance.capacity
                and self.instance.claims.filter(number__gt=value("capacity"))
                .filter(models.Q(booking__isnull=False) | models.Q(expires_at__gt=timezone.now()))
                .exists()
            ):
                raise serializers.ValidationError(
                    {"capacity": "This would remove a booked or held seat."}
                )
            reserved = self.instance.bookings.filter(status="confirmed").values_list(
                "quantity", flat=True
            )
            if value("capacity") < sum(reserved):
                raise serializers.ValidationError(
                    {"capacity": "Capacity cannot be below confirmed seats."}
                )
        return attrs


class Filters(serializers.Serializer):
    q = serializers.CharField(required=False, max_length=200, allow_blank=True)
    date = serializers.DateField(required=False)
    category = serializers.IntegerField(required=False, min_value=1, max_value=2**63 - 1)
    sort = serializers.ChoiceField(choices=["date", "price", "-price"], default="date")
    ids = serializers.RegexField(r"^[0-9]{1,18}(,[0-9]{1,18}){0,99}$", required=False)
    manage = serializers.BooleanField(default=False)
