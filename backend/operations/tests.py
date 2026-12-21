from datetime import timedelta
from uuid import uuid4

from accounts.models import User
from bookings.models import Booking
from django.utils import timezone
from events.models import Category, Event
from rest_framework.test import APITestCase, APITransactionTestCase

ROOT = "/api/v1/admin/"


class ReportTests(APITestCase):
    def setUp(self):
        self.member = User.objects.create_user("guest@example.com", name="Kiara")
        self.staff = User.objects.create_user("ops@example.com", name="Manager", is_staff=True)
        self.client.force_authenticate(self.staff)
        self.event = Event.objects.create(
            title="=unsafe",
            category=Category.objects.create(name="Jazz"),
            venue="Pune",
            starts_at=timezone.now() + timedelta(days=3),
            price=100,
            capacity=8,
            active=True,
        )
        self.order = Booking.objects.create(
            user=self.member,
            event=self.event,
            quantity=3,
            unit_price="91.50",
            request_key=uuid4(),
            status="confirmed",
        )

    def test_staff_only(self):
        for user, status in [(None, 401), (self.member, 403)]:
            self.client.force_authenticate(user)
            for path in [
                "stats/",
                "users/",
                "reports/",
                "event-options/",
                "bookings/",
                f"bookings/{self.order.public_id}/",
                "reports/export/",
            ]:
                self.assertEqual(self.client.get(ROOT + path).status_code, status, path)

    def test_reconcile_after_staff_cancellation(self):
        data = self.client.get(ROOT + "stats/?period=6m").json()
        self.assertEqual(
            [
                data[k]
                for k in (
                    "customers",
                    "events",
                    "bookings",
                    "upcoming",
                    "confirmed",
                    "seats",
                    "available",
                    "occupancy",
                    "value",
                )
            ],
            [1, 1, 1, 1, 1, 3, 5, 37.5, "274.50"],
        )
        self.assertEqual(len(data["trend"]), 6)
        self.assertEqual(data["trend"][-1]["count"], 1)
        self.assertEqual(data["categories"][0]["seats"], 3)
        self.assertEqual(data["popular"][0]["amount"], "274.50")
        path = f"/api/v1/bookings/{self.order.public_id}/cancel/"
        self.assertEqual(self.client.post(path).status_code, 200)
        self.assertEqual(self.client.post(path).status_code, 409)
        data = self.client.get(ROOT + "stats/").json()
        self.assertEqual(
            [
                data[k]
                for k in ("bookings", "confirmed", "cancelled", "occupied", "available", "value")
            ],
            [1, 0, 1, 0, 8, "0.00"],
        )
        self.assertEqual(data["recent"][0]["cancelled_by"], "Manager")
        self.assertEqual(data["next_events"][0]["available"], 8)
        self.assertEqual(data["popular"], [])

    def test_filters_profiles_and_export(self):
        response = self.client.get(
            ROOT + "bookings/",
            {
                "q": "kiar",
                "event": self.event.pk,
                "status": "confirmed",
                "customer": self.member.pk,
            },
        )
        self.assertEqual(response.json()["count"], 1)
        self.assertNotIn("password", response.json()["results"][0]["customer"])
        self.assertEqual(self.client.get(ROOT + "bookings/?status=cancelled").json()["count"], 0)
        self.assertEqual(self.client.get(ROOT + "bookings/?status=typo").status_code, 400)
        self.assertEqual(self.client.get(ROOT + "stats/?period=invalid").status_code, 400)
        detail = self.client.get(ROOT + f"bookings/{self.order.public_id}/")
        self.assertEqual(detail.json()["customer"]["email"], self.member.email)
        users = self.client.get(ROOT + "users/?q=guest")
        self.assertEqual(users.json()["results"][0]["amount"], "274.50")
        self.assertEqual(self.client.get(ROOT + "reports/?q=Pune").json()["count"], 1)
        csv = self.client.get(ROOT + "reports/export/")
        self.assertIn("'=unsafe", csv.content.decode())
        self.assertIn("no-store", csv.headers["Cache-Control"])

    def test_historical_and_hidden_do_not_inflate_inventory(self):
        Event.objects.update(active=False)
        data = self.client.get(ROOT + "stats/?period=7d").json()
        self.assertIsNone(data["occupancy"])
        self.assertEqual(data["available"], 0)
        self.assertEqual(data["confirmed"], 1)
        self.assertEqual(len(data["trend"]), 7)
        Event.objects.update(active=True, starts_at=timezone.now() - timedelta(days=1))
        self.assertEqual(self.client.get(ROOT + "stats/").json()["upcoming"], 0)


class EmptyReportTest(APITransactionTestCase):
    def test_empty_snapshot(self):
        self.client.force_authenticate(
            User.objects.create_user("x@example.com", is_staff=True, name="Staff")
        )
        data = self.client.get(ROOT + "stats/").json()
        self.assertEqual(data["value"], "0.00")
        self.assertEqual(data["categories"], [])
        self.assertEqual(data["bookings"], 0)
        self.assertEqual(data["customers"], 0)
