from datetime import timedelta

from django.core import mail
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from .extras import deliver
from .models import Booking, Delivery, Promo
from .test_reservations import Fixture


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class ExtrasTests(Fixture, APITestCase):
    def test_discount_retry_calendar_mail_and_review(self):
        Promo.objects.create(
            code="SAVE10", percent=10, limit=1, expires_at=timezone.now() + timedelta(days=1)
        )
        result = self.order(promo_code="SAVE10")
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(result.data["total"], "269.92")
        self.assertEqual(self.order(promo_code="SAVE10").status_code, 200)
        order = Booking.objects.get(public_id=result.data["public_id"])
        deliver(order.pk)
        deliver(order.pk)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(Delivery.objects.filter(sent_at__isnull=False).count(), 1)
        url = f"/api/v1/bookings/{order.public_id}/calendar/"
        self.assertContains(self.client.get(url), "BEGIN:VALARM")
        self.client.force_authenticate(self.second)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.client.force_authenticate(self.customer)
        review = f"/api/v1/events/{self.event.pk}/reviews/"
        self.assertEqual(
            self.client.post(review, {"rating": 5, "text": "Wonderful"}).status_code, 400
        )
        self.event.starts_at = timezone.now() - timedelta(hours=3)
        self.event.save()
        self.second.is_staff = True
        self.client.force_authenticate(self.second)
        self.assertEqual(
            self.client.post(f"/api/v1/bookings/{order.public_id}/attendance/").status_code, 200
        )
        self.client.force_authenticate(self.customer)
        self.assertEqual(
            self.client.post(review, {"rating": 5, "text": "Wonderful"}).status_code, 201
        )
        self.assertEqual(self.client.post(review, {"rating": 5, "text": "Again"}).status_code, 400)

    def test_promotion_permissions_expiry_and_cancel_email(self):
        self.assertEqual(self.client.get("/api/v1/promotions/").status_code, 403)
        Promo.objects.create(
            code="OLD", percent=20, expires_at=timezone.now() - timedelta(seconds=1)
        )
        self.assertEqual(self.order(promo_code="OLD").status_code, 409)
        result = self.order()
        self.assertEqual(result.status_code, 201)
        identity = result.data["public_id"]
        self.assertEqual(self.client.post(f"/api/v1/bookings/{identity}/cancel/").status_code, 200)
        deliver()
        self.assertEqual(len(mail.outbox), 2)
