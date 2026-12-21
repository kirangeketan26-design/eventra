from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from uuid import uuid4

from accounts.models import User
from django.db import connections
from django.test import TransactionTestCase
from django.utils import timezone
from events.models import Category, Event
from rest_framework.test import APIClient, APITestCase

from .models import Booking, Simulation

API = "/api/v1/bookings/"


class Fixture:
    def setUp(self):
        self.customer = User.objects.create_user("first@example.com", name="Customer")
        self.second = User.objects.create_user("other@example.com", name="Other")
        self.event = Event.objects.create(
            category=Category.objects.create(name="Ballet"),
            title="Dancers",
            venue="Auditorium",
            starts_at=timezone.now() + timedelta(days=10),
            price="149.95",
            capacity=3,
            active=True,
        )
        self.payload = {
            "event_id": self.event.pk,
            "quantity": 2,
            "unit_price": "149.95",
            "request_key": str(uuid4()),
        }
        self.client = APIClient()
        self.client.force_authenticate(self.customer)

    def order(self, **values):
        return self.client.post(API, {**self.payload, **values}, format="json")

    def remaining(self):
        return Event.objects.with_inventory().get(pk=self.event.pk).reserved


class ReservationTests(Fixture, APITestCase):
    def test_confirm_history_cancel(self):
        self.assertIsNone(self.client.get(API + "summary/").data["next"])
        result = self.order()
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(result.data["total"], "299.90")
        path = API + result.data["public_id"] + "/"
        self.assertEqual(self.client.get(path).data, result.data)
        self.assertEqual(self.remaining(), 2)
        self.assertEqual(self.client.get(API + "?view=upcoming").data["count"], 1)
        self.assertEqual(self.client.get(API + "summary/").data["next"]["total"], "299.90")
        self.assertEqual(self.order(request_key=str(uuid4())).status_code, 409)
        Event.objects.update(price=300, active=False)
        self.assertEqual(self.client.get(path).data["total"], "299.90")
        self.assertEqual(self.client.post(path + "cancel/").data["status"], "cancelled")
        self.assertEqual(self.client.post(path + "cancel/").status_code, 409)
        self.assertEqual(self.remaining(), 0)
        self.assertEqual(self.client.get(API + "?view=history").data["count"], 1)
        self.assertEqual(self.client.get(API + "?view=upcoming").data["count"], 0)

    def test_retries_and_changed_requests(self):
        first = self.order()
        self.assertEqual(self.order().status_code, 200)
        self.assertEqual(self.order().data["public_id"], first.data["public_id"])
        self.assertEqual(self.order(quantity=1).status_code, 409)
        self.assertEqual(self.order(simulation="failure").status_code, 409)
        self.assertEqual(Booking.objects.count(), 1)

    def test_reject_invalid_input_and_stale_quotes(self):
        for value in (0, -1, 1.25, True, "abc", None):
            self.assertEqual(self.order(quantity=value).status_code, 400)
        self.assertEqual(self.order(unit_price="0").status_code, 409)
        self.assertEqual(self.order(expected_start=timezone.now().isoformat()).status_code, 409)
        self.assertEqual(self.order(event_id=9999999).status_code, 404)
        self.assertEqual(self.order(request_key="not-a-uuid").status_code, 400)
        self.assertFalse(Booking.objects.exists())

    def test_private_by_default(self):
        path = API + self.order().data["public_id"] + "/"
        self.client.force_authenticate(self.second)
        self.assertEqual(self.client.get(path).status_code, 404)
        self.assertEqual(self.client.post(path + "cancel/").status_code, 404)
        self.assertEqual(self.client.get(API).data["count"], 0)
        self.client.force_authenticate(None)
        for result in (
            self.order(),
            self.client.get(API),
            self.client.get(path),
            self.client.post(path + "cancel/"),
        ):
            self.assertEqual(result.status_code, 401)
        self.assertEqual(self.remaining(), 2)

    def test_past_and_inactive(self):
        path = API + self.order(quantity=1).data["public_id"] + "/"
        Event.objects.update(active=False)
        self.assertEqual(self.order(request_key=str(uuid4())).status_code, 409)
        Event.objects.update(active=True, starts_at=timezone.now())
        self.assertEqual(self.order(request_key=str(uuid4())).status_code, 409)
        self.assertFalse(self.client.get(path).data["can_cancel"])
        self.assertEqual(self.client.post(path + "cancel/").status_code, 409)
        self.assertEqual(self.client.get(API + "?view=history").data["count"], 1)

    def test_simulation_receipts(self):
        failure = self.order(simulation="failure")
        self.assertEqual(failure.status_code, 402)
        self.assertEqual(self.order(simulation="failure").data, failure.data)
        self.assertFalse(Booking.objects.exists())
        result = self.order(simulation="success", request_key=str(uuid4()))
        self.assertTrue(result.data["simulation_reference"])
        self.assertEqual(Simulation.objects.count(), 2)
        self.assertEqual(self.remaining(), 2)


class ConcurrentTests(Fixture, TransactionTestCase):
    # Independent connections and a barrier make these real PostgreSQL races.
    def race(self, cases):
        gate = Barrier(2, timeout=10)

        def request(case):
            user, path, data = case
            try:
                client = APIClient()
                client.force_authenticate(user)
                gate.wait()
                return client.post(path, data, format="json").status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as workers:
            return sorted(workers.map(request, cases))

    def test_last_seat_and_double_cancellation(self):
        first = self.order()
        self.assertEqual(self.remaining(), 2)
        cases = [
            (buyer, API, {**self.payload, "quantity": 1, "request_key": str(uuid4())})
            for buyer in (self.customer, self.second)
        ]
        self.assertEqual(self.race(cases), [201, 409])
        self.assertEqual(self.remaining(), 3)
        path = API + first.data["public_id"] + "/cancel/"
        self.assertEqual(self.race([(self.customer, path, {})] * 2), [200, 409])
        self.assertEqual(self.remaining(), 1)
        self.assertEqual(self.order(request_key=str(uuid4())).status_code, 201)

    def test_same_request_concurrently(self):
        self.assertEqual(self.race([(self.customer, API, self.payload)] * 2), [200, 201])
        self.assertEqual(self.remaining(), 2)
