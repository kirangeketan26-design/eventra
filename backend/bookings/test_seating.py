from datetime import timedelta
from uuid import uuid4

from django.test import TransactionTestCase
from django.utils import timezone
from rest_framework.test import APITestCase

from . import test_reservations
from .models import SeatClaim
from .test_reservations import Fixture


class SeatTests(Fixture, APITestCase):
    def setUp(self):
        super().setUp()
        self.map = f"/api/v1/seating/{self.event.pk}/"

    def select(self, numbers, **other):
        return self.client.post(self.map, {"seats": numbers, **other}, format="json")

    def test_gallery_counts_tickets_and_rejects_numbered_seats(self):
        self.event.venue_template = "gallery"
        self.event.save()
        self.assertEqual(self.select([1]).status_code, 409)
        self.assertEqual(self.order(expected_template="opera").status_code, 409)
        result = self.order(expected_template="gallery")
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(result.data["event"]["venue_template"], "gallery")
        self.assertEqual(result.data["seats"], [])
        self.assertFalse(SeatClaim.objects.exists())
        self.assertEqual(self.client.get(self.map).data["available"], 1)
        self.assertEqual(self.order(request_key=str(uuid4())).status_code, 409)
        path = "/api/v1/bookings/" + result.data["public_id"] + "/cancel/"
        self.assertEqual(self.client.post(path).status_code, 200)
        self.assertEqual(self.client.get(self.map).data["available"], 3)

    def test_staff_layout_changes_protect_tickets_holds_and_stale_tabs(self):
        url = f"/api/v1/events/{self.event.pk}/"
        self.customer.is_staff = True
        self.assertEqual(self.client.patch(url, {"venue_template": "pottery"}).status_code, 200)
        self.assertEqual(self.select([1], expected_template="opera").status_code, 409)
        self.assertEqual(self.order(expected_template="opera").status_code, 409)
        hold = self.select([2, 3], expected_template="pottery").data
        self.assertEqual(self.client.patch(url, {"venue_template": "gallery"}).status_code, 400)
        result = self.order(expected_template="pottery", seats=[2, 3], hold_id=str(hold["hold_id"]))
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(self.client.patch(url, {"venue_template": "opera"}).status_code, 400)

    def test_stadium_block_boundaries_and_resale(self):
        self.customer.is_staff = True
        url = f"/api/v1/events/{self.event.pk}/"
        self.assertEqual(
            self.client.patch(url, {"venue_template": "stadium", "capacity": 24001}).status_code,
            400,
        )
        self.assertEqual(
            self.client.patch(url, {"venue_template": "stadium", "capacity": 24000}).status_code,
            200,
        )
        last = self.client.get(self.map + "?section=48").data
        self.assertEqual((last["first"], last["last"], last["width"]), (23501, 24000, 25))
        self.assertEqual(self.client.get(self.map + "?section=49").status_code, 400)
        selection = self.select([1, 24000], section=48, expected_template="stadium").data
        self.client.force_authenticate(self.second)
        self.assertEqual(self.select([24000]).status_code, 409)
        self.client.force_authenticate(self.customer)
        ticket = self.order(
            seats=[1, 24000], hold_id=str(selection["hold_id"]), expected_template="stadium"
        )
        self.assertEqual(ticket.status_code, 201, ticket.data)
        self.assertEqual(self.client.get(self.map + "?section=48").data["booked"], [24000])
        path = "/api/v1/bookings/" + ticket.data["public_id"] + "/cancel/"
        self.assertEqual(self.client.post(path).status_code, 200)
        self.assertEqual(self.select([24000]).status_code, 200)

    def test_workshop_and_table_section_limits(self):
        for template, limit in (
            ("pottery", 12),
            ("jazz", 56),
            ("courtyard", 18),
            ("comedy", 48),
            ("dance", 66),
            ("acoustic", 32),
        ):
            self.event.venue_template = template
            self.event.capacity = limit + 1
            self.event.save()
            self.assertEqual(self.client.get(self.map).data["last"], limit)
            self.assertEqual(self.client.get(self.map + "?section=2").data["first"], limit + 1)

    def test_private_holds_inventory_retries_and_reuse(self):
        first = self.select([3, 1]).data
        self.assertEqual(first["seats"], [1, 3])
        token = str(first["hold_id"])
        self.client.force_authenticate(None)
        public = self.client.get(self.map).data
        self.assertEqual(public["held"], [1, 3])
        self.assertIsNone(public["hold_id"])
        self.assertEqual(self.client.get(f"/api/v1/events/{self.event.pk}/").data["available"], 1)
        self.assertEqual(self.select([2]).status_code, 401)
        self.client.force_authenticate(self.second)
        self.assertEqual(self.select([1]).status_code, 409)
        self.assertEqual(self.order(seats=[1, 3], hold_id=token).status_code, 409)
        self.assertEqual(self.order(quantity=1).data["seats"], [2])
        self.client.force_authenticate(self.customer)
        result = self.order(seats=[1, 3], hold_id=token)
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(result.data["seats"], [1, 3])
        self.assertEqual(self.order(seats=[3, 1], hold_id=token).status_code, 200)
        self.assertEqual(self.order(seats=[1, 2], hold_id=token).status_code, 409)
        self.assertEqual(self.client.get(self.map).data["booked"], [1, 2, 3])
        path = "/api/v1/bookings/" + result.data["public_id"] + "/cancel/"
        self.assertEqual(self.client.post(path).data["seats"], [1, 3])
        self.assertEqual(self.select([1, 3]).status_code, 200)

    def test_atomic_edits_expiration_and_stale_tab(self):
        first = self.select([2]).data
        token = str(first["hold_id"])
        self.assertEqual(self.select([2, 2], hold_id=token).status_code, 400)
        self.assertEqual(self.select([4], hold_id=token).status_code, 409)
        self.assertEqual(self.select([1, 2]).status_code, 409)
        changed = self.select([1, 2], hold_id=token).data
        self.assertEqual(changed["expires_at"], first["expires_at"])
        self.assertEqual(self.select([], hold_id=token).status_code, 409)
        self.assertEqual(self.client.get(self.map).data["seats"], [1, 2])
        SeatClaim.objects.update(expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.order(seats=[1, 2], hold_id=str(changed["hold_id"])).status_code, 409)
        self.assertEqual(self.client.get(self.map).data["seats"], [])
        self.client.force_authenticate(self.second)
        self.assertEqual(self.select([2]).status_code, 200)

    def test_stale_quote_and_seat_protected_during_capacity_edit(self):
        token = str(self.select([3]).data["hold_id"])
        self.assertEqual(self.order(seats=[3], hold_id=token).status_code, 400)
        self.assertEqual(
            self.order(seats=[3], quantity=1, hold_id=token, unit_price=0).status_code, 409
        )
        self.customer.is_staff = True
        url = f"/api/v1/events/{self.event.pk}/"
        self.assertEqual(self.client.patch(url, {"capacity": 2}).status_code, 400)
        self.assertEqual(self.select([], hold_id=token).status_code, 200)
        self.assertEqual(self.client.patch(url, {"capacity": 2}).status_code, 200)

    def test_large_venue_and_partial_row(self):
        self.event.capacity = 5007
        self.event.save()
        page = self.client.get(self.map + "?section=63").data
        self.assertEqual((page["first"], page["last"]), (4961, 5007))
        self.assertEqual(self.select([5007]).status_code, 200)
        self.assertEqual(self.client.get(self.map).data["seats"], [5007])
        self.assertEqual(self.client.get(self.map + "?section=64").status_code, 400)

    def test_checkout_failure_preserves_hold_and_staff_totals(self):
        held = self.select([2, 3]).data
        choice = {"seats": [2, 3], "hold_id": str(held["hold_id"])}
        self.assertEqual(self.order(**choice, simulation="failure").status_code, 402)
        self.assertEqual(self.client.get(self.map).data["seats"], [2, 3])
        self.second.is_staff = True
        self.client.force_authenticate(self.second)
        report = self.client.get("/api/v1/admin/stats/").json()
        self.assertEqual((report["held"], report["available"], report["occupied"]), (2, 1, 0))
        self.assertEqual(report["next_events"][0]["available"], 1)
        self.client.force_authenticate(self.customer)
        result = self.order(**choice, simulation="success", request_key=str(uuid4()))
        self.assertEqual(result.status_code, 201)
        self.client.force_authenticate(self.second)
        report = self.client.get("/api/v1/admin/stats/").json()
        self.assertEqual((report["held"], report["available"], report["occupied"]), (0, 1, 2))
        self.assertEqual(report["recent"][0]["seats"], [2, 3])
        self.assertEqual(
            self.client.patch(f"/api/v1/events/{self.event.pk}/", {"capacity": 2}).status_code, 400
        )

    def test_selection_across_sections_and_deadline_before_start(self):
        self.event.capacity = 101
        self.event.starts_at = timezone.now() + timedelta(minutes=1)
        self.event.save()
        first = self.select([4, 100], section=2).data
        self.assertEqual(first["expires_at"], self.event.starts_at)
        self.assertEqual(self.client.get(self.map).data["seats"], [4, 100])
        self.assertEqual(
            self.select([1], hold_id=str(first["hold_id"]), section=99).status_code, 400
        )
        self.assertEqual(self.client.get(self.map).data["seats"], [4, 100])
        match = self.order(seats=[4, 100], hold_id=str(first["hold_id"]))
        self.assertEqual(match.status_code, 201)
        self.assertEqual(self.client.get(self.map).data["booked"], [4])
        self.assertEqual(self.client.get(self.map + "?section=2").data["booked"], [100])


class SeatRaceTests(Fixture, TransactionTestCase):
    race = test_reservations.ConcurrentTests.race

    def test_simultaneous_buyers_of_the_same_seat(self):
        path = f"/api/v1/seating/{self.event.pk}/"
        self.assertEqual(
            self.race([(user, path, {"seats": [2]}) for user in (self.customer, self.second)]),
            [200, 409],
        )
        self.assertEqual(SeatClaim.objects.count(), 1)
