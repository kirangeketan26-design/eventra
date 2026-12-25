from accounts.models import User
from bookings.serializers import Ticket
from events.models import Event
from rest_framework import serializers


class Search(serializers.Serializer):
    q = serializers.CharField(required=False, default="", allow_blank=True, max_length=200)


class BookingSearch(Search):
    event = serializers.IntegerField(required=False, min_value=1, max_value=2**63 - 1)
    customer = serializers.IntegerField(required=False, min_value=1, max_value=2**63 - 1)
    status = serializers.ChoiceField(required=False, choices=["confirmed", "cancelled"])


class Member(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "name", "email")


class Customer(Member):
    bookings = serializers.IntegerField(source="order_count")
    confirmed = serializers.IntegerField()
    amount = serializers.DecimalField(max_digits=30, decimal_places=2)

    class Meta(Member.Meta):
        fields = (
            *Member.Meta.fields,
            "date_joined",
            "is_active",
            "bookings",
            "confirmed",
            "amount",
        )


class StaffTicket(Ticket):
    customer = Member(source="user")
    cancelled_by = serializers.CharField(source="cancelled_by.name", default=None)

    class Meta(Ticket.Meta):
        fields = (*Ticket.Meta.fields, "customer", "cancelled_by")


class Performance(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name")
    photo = serializers.SerializerMethodField()
    reserved = serializers.IntegerField()
    held = serializers.IntegerField()
    available = serializers.SerializerMethodField()
    occupancy = serializers.SerializerMethodField()
    confirmed = serializers.IntegerField()
    cancelled = serializers.IntegerField()
    amount = serializers.DecimalField(max_digits=30, decimal_places=2)

    def get_photo(self, event) -> str:
        return event.image.url if event.image else event.image_url

    def get_available(self, event) -> int:
        return max(0, event.capacity - event.reserved - event.held)

    def get_occupancy(self, event) -> float | None:
        return round(100 * event.reserved / event.capacity, 1) if event.capacity else None

    class Meta:
        model = Event
        fields = (
            "id",
            "title",
            "category_name",
            "venue",
            "starts_at",
            "timezone",
            "active",
            "photo",
            "capacity",
            "reserved",
            "held",
            "available",
            "occupancy",
            "confirmed",
            "cancelled",
            "amount",
        )


class Metrics(serializers.Serializer):
    updated_at = serializers.DateTimeField()
    customers = serializers.IntegerField()
    bookings = serializers.IntegerField()
    events = serializers.IntegerField()
    upcoming = serializers.IntegerField()
    confirmed = serializers.IntegerField()
    cancelled = serializers.IntegerField()
    seats = serializers.IntegerField()
    occupied = serializers.IntegerField()
    held = serializers.IntegerField()
    capacity = serializers.IntegerField()
    available = serializers.IntegerField()
    occupancy = serializers.FloatField(allow_null=True)
    value = serializers.DecimalField(max_digits=30, decimal_places=2)
    trend = serializers.ListField(child=serializers.DictField())
    categories = serializers.ListField(child=serializers.DictField())
    popular = Performance(many=True)
    next_events = Performance(many=True)
    recent = StaffTicket(many=True)
