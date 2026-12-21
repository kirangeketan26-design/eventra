import uuid
from decimal import Decimal

from accounts.models import User
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.utils import timezone
from events.models import Category, Event

from .models import Booking


class BookingSchemaTests(TestCase):
    def test_order_constraints_and_total(self):
        event = Event.objects.create(
            category=Category.objects.create(name="Music"),
            title="Recital",
            starts_at=timezone.now(),
            price=25,
            capacity=10,
        )
        data = {
            "event": event,
            "user": User.objects.create_user(email="member@example.com", name="Sam"),
            "status": "confirmed",
            "unit_price": Decimal("24.50"),
            "quantity": 2,
            "request_key": uuid.uuid4(),
        }
        order = Booking.objects.create(**data)
        self.assertEqual(order.total, Decimal("49.00"))
        # Repeat requests, zero seats and invalid cancellations must all fail.
        for values in [{}, {"quantity": 0}, {"status": "cancelled"}]:
            with self.assertRaises(IntegrityError), transaction.atomic():
                if values:
                    values["request_key"] = uuid.uuid4()
                Booking.objects.create(**{**data, **values})
