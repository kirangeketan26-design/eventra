import io
import uuid
from datetime import timedelta

from accounts.models import User
from bookings.models import Booking
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APITestCase

from .models import Category, Event

API = "/api/v1/events/"
CATEGORIES = "/api/v1/categories/"


class CatalogueTests(APITestCase):
    def setUp(self):
        self.staff = User.objects.create_user("staff@example.com", name="Staff", is_staff=True)
        self.user = User.objects.create_user("reader@example.com", name="Reader")
        self.category = Category.objects.create(name="Jazz")
        self.values = {
            "category": self.category,
            "title": "Quartet",
            "venue": "Opera House, Mumbai",
            "starts_at": timezone.now() + timedelta(days=5),
            "description": "Live jazz",
            "price": 900,
            "capacity": 10,
            "active": True,
        }
        self.event = Event.objects.create(**self.values)
        self.path = f"{API}{self.event.pk}/"

    def test_hidden_and_sold_out(self):
        Event.objects.create(**{**self.values, "capacity": 0})
        for update in [{"active": False}, {"starts_at": timezone.now()}]:
            hidden = Event.objects.create(**{**self.values, **update})
            self.assertEqual(self.client.get(f"{API}{hidden.pk}/").status_code, 404)
        results = self.client.get(API).data["results"]
        self.assertEqual([item["available"] for item in results], [10, 0])
        self.assertEqual(len(self.client.get(API + "programme/").data["highlights"]), 2)

    def test_permissions(self):
        self.assertEqual(self.client.post(API, {}).status_code, 401)
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.get(API + "?manage=true").status_code, 403)
        self.assertEqual(self.client.post(CATEGORIES, {"name": "Private"}).status_code, 403)
        self.assertEqual(self.client.patch(self.path, {"price": 0}).status_code, 403)
        self.assertEqual(self.client.delete(self.path).status_code, 403)

    def test_venue_date_and_filter(self):
        self.client.force_authenticate(self.staff)
        result = self.client.patch(self.path, {"local_start": "2040-01-04T00:15"}, format="json")
        self.assertEqual(result.status_code, 200, result.data)
        self.assertTrue(result.data["starts_at"].startswith("2040-01-03T18:45"))
        for query in ["opera", "QUARTET"]:
            data = self.client.get(
                API, {"category": self.category.pk, "q": query, "date": "2040-01-04"}
            )
            self.assertEqual(data.data["count"], 1)
        self.assertEqual(self.client.get(API, {"date": "2040-01-03"}).data["count"], 0)
        self.assertEqual(self.client.get(API, {"date": "wrong"}).status_code, 400)

    def test_validation(self):
        self.client.force_authenticate(self.staff)
        for change in [
            {"price": -1},
            {"capacity": -10},
            {"venue": " "},
            {"timezone": "Not/Real"},
            {"local_start": "2001-06-05T12:30"},
            {"timezone": "America/New_York", "local_start": "2030-11-03T01:15"},
        ]:
            self.assertEqual(
                self.client.patch(self.path, change, format="json").status_code, 400, change
            )

    def test_history_protected(self):
        self.client.force_authenticate(self.staff)
        Booking.objects.create(
            user=self.user,
            event=self.event,
            quantity=4,
            status="confirmed",
            unit_price=900,
            request_key=uuid.uuid4(),
        )
        self.assertEqual(self.client.get(self.path).data["available"], 6)
        self.assertEqual(self.client.patch(self.path, {"capacity": 3}).status_code, 400)
        self.assertEqual(self.client.delete(self.path).status_code, 400)
        self.assertEqual(self.client.delete(f"{CATEGORIES}{self.category.pk}/").status_code, 400)
        self.assertEqual(
            self.client.patch(self.path, {"active": False}, format="json").status_code, 200
        )
        self.assertEqual(self.client.get(self.path).status_code, 404)
        self.assertEqual(self.client.get(self.path + "?manage=true").status_code, 200)

    def test_categories_and_deletion(self):
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.post(CATEGORIES, {"name": "jAzZ"}).status_code, 400)
        path = f"{CATEGORIES}{self.category.pk}/"
        self.assertEqual(self.client.patch(path, {"name": "Music"}).status_code, 200)
        self.assertEqual(self.client.delete(self.path).status_code, 204)
        self.assertEqual(self.client.delete(path).status_code, 204)

    def test_image_validation(self):
        self.client.force_authenticate(self.staff)
        bad = SimpleUploadedFile("bad.jpg", b"invalid", "image/jpeg")
        self.assertEqual(self.client.patch(self.path, {"image": bad}).status_code, 400)
        with override_settings(
            STORAGES={"default": {"BACKEND": "django.core.files.storage.InMemoryStorage"}}
        ):
            raw = io.BytesIO()
            Image.new("RGB", (120, 80)).save(raw, "PNG")
            upload = SimpleUploadedFile("photo.png", raw.getvalue(), "image/png")
            result = self.client.patch(self.path, {"image": upload})
            self.assertEqual(result.status_code, 200, result.data)
            self.assertTrue(result.data["photo"].endswith(".webp"))
