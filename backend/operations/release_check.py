"""Explicit production smoke test using the disposable Django test database."""

import re
from datetime import timedelta
from uuid import uuid4

from accounts.models import User
from bookings.models import Booking
from django.conf import settings
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import Client, TransactionTestCase, override_settings
from django.utils import timezone
from events.models import Category, Event


@override_settings(ALLOWED_HOSTS=["eventra.test"], CSRF_TRUSTED_ORIGINS=["https://eventra.test"])
class ReleaseCheck(TransactionTestCase):
    def test_production_site_cookie_permissions_and_migration(self):
        self.assertFalse(settings.DEBUG)
        client = Client(enforce_csrf_checks=True, HTTP_HOST="eventra.test")
        self.assertEqual(client.get("/admin").status_code, 301)
        html = client.get("/admin", secure=True)
        self.assertEqual(html.status_code, 200)
        markup = b"".join(html.streaming_content).decode()
        asset = re.search(r'src="(/assets/[^"]+\.js)"', markup).group(1)
        self.assertEqual(client.get(asset, secure=True).status_code, 200)
        self.assertEqual(client.get("/api/v1/no-such-route/", secure=True).status_code, 404)
        bootstrap = client.get("/api/v1/auth/bootstrap/", secure=True)
        self.assertTrue(bootstrap.cookies["csrftoken"]["secure"])
        self.assertEqual(client.get("/api/v1/admin/stats/", secure=True).status_code, 401)

        staff = User.objects.create_user(
            "smoke@example.com", "Stage-Test-2026!", name="Staff", is_staff=True
        )
        event = Event.objects.create(
            title="Staging event",
            category=Category.objects.create(name="Staging"),
            venue="Pune",
            starts_at=timezone.now() + timedelta(days=2),
            price=100,
            capacity=5,
            active=True,
        )
        member = User.objects.create_user("member@example.com", name="Member")
        booking = Booking.objects.create(
            user=member,
            event=event,
            quantity=2,
            unit_price=100,
            request_key=uuid4(),
            status="confirmed",
        )
        login = client.post(
            "/api/v1/auth/login/",
            {"email": staff.email, "password": "Stage-Test-2026!", "remember": False},
            content_type="application/json",
            secure=True,
            HTTP_ORIGIN="https://eventra.test",
            HTTP_X_CSRFTOKEN=bootstrap.cookies["csrftoken"].value,
        )
        self.assertEqual(login.status_code, 200)
        self.assertTrue(login.cookies["eventra_refresh"]["secure"])
        self.assertTrue(login.cookies["eventra_refresh"]["httponly"])
        headers = {"HTTP_AUTHORIZATION": "Bearer " + login.json()["access"]}
        metrics = client.get("/api/v1/admin/stats/", secure=True, **headers).json()
        self.assertEqual(
            (metrics["confirmed"], metrics["available"], metrics["value"]), (1, 3, "200.00")
        )
        result = client.post(
            f"/api/v1/bookings/{booking.public_id}/cancel/", secure=True, **headers
        )
        self.assertEqual(result.status_code, 200)

        # Roll back to quantity-only bookings and verify both statuses survive upgrading.
        legacy = Booking.objects.create(
            user=member,
            event=event,
            quantity=2,
            unit_price=100,
            request_key=uuid4(),
            status="confirmed",
        )
        previous = ("bookings", "0002_simulation_booking_bookings_bo_user_id_6151bb_idx_and_more")
        current = MigrationExecutor(connection).loader.graph.leaf_nodes()
        try:
            executor = MigrationExecutor(connection)
            executor.migrate([previous])
            old = executor.loader.project_state([previous]).apps.get_model("bookings", "Booking")
            self.assertEqual(old.objects.get(pk=booking.pk).status, "cancelled")
        finally:
            MigrationExecutor(connection).migrate(current)
        booking.refresh_from_db()
        self.assertEqual(booking.quantity, 2)
        self.assertEqual(booking.status, "cancelled")
        self.assertIsNone(booking.cancelled_by_id)
        legacy.refresh_from_db()
        self.assertEqual(legacy.seats, [1, 2])
        self.assertEqual(event.claims.filter(booking=legacy).count(), 2)
        self.assertFalse(event.claims.filter(booking=booking).exists())
