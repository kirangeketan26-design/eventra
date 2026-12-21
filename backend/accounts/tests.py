from datetime import timedelta

from django.core import mail
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from .models import LoginSession, User

API = "/api/v1/"
AUTH = API + "auth/"
PERSON = {"email": "Riya@Example.com", "name": "Riya Shah", "password": "Pineapple-Moon-982!"}


class AccountTests(APITestCase):
    def setUp(self):
        cache.clear()

    def register(self, **other):
        response = self.client.post(AUTH + "register/", {**PERSON, **other}, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + response.data["access"])
        return response

    def test_database_and_bootstrap(self):
        self.assertTrue(self.client.get(API + "health/").data["ready"])
        self.assertFalse(self.client.get(AUTH + "bootstrap/").data["has_cookie"])
        self.register()
        self.assertTrue(self.client.get(AUTH + "bootstrap/").data["has_cookie"])

    def test_registration_normalizes_email_and_hashes_password(self):
        result = self.register(is_staff=True, is_superuser=True, role="Admin")
        user = User.objects.get()
        self.assertEqual(user.email, "riya@example.com")
        self.assertTrue(user.check_password(PERSON["password"]))
        self.assertFalse(user.is_staff or user.is_superuser)
        self.assertNotIn("password", result.data["user"])
        self.assertNotIn("refresh", result.data)
        cookie = result.cookies["eventra_refresh"]
        self.assertTrue(cookie["httponly"])
        self.assertEqual(cookie["samesite"], "Strict")
        self.assertEqual(cookie["max-age"], "")

    def test_duplicate_email(self):
        self.register()
        result = self.client.post(AUTH + "register/", {**PERSON, "email": "RIYA@example.com"})
        self.assertEqual(result.status_code, 400)
        self.assertIn("email", result.data)
        self.assertEqual(User.objects.count(), 1)

    def test_invalid_data(self):
        for key, value in [("password", "12345678"), ("name", "   "), ("email", "bad")]:
            result = self.client.post(AUTH + "register/", {**PERSON, key: value})
            self.assertEqual(result.status_code, 400)
            self.assertIn(key, result.data)
        self.assertFalse(User.objects.exists())

    def test_profile_permissions(self):
        self.assertEqual(self.client.get(API + "me/").status_code, 401)
        self.register()
        result = self.client.patch(
            API + "me/", {"name": "Nia", "email": "x@example.com", "is_staff": True}
        )
        self.assertEqual(result.data["name"], "Nia")
        self.assertEqual(result.data["email"], "riya@example.com")
        self.assertEqual(self.client.get(API + "staff/access/").status_code, 403)
        User.objects.update(is_staff=True)
        self.assertEqual(self.client.get(API + "staff/access/").status_code, 204)

    def test_login_and_remember(self):
        self.register()
        self.client.post(AUTH + "logout/")
        result = self.client.post(AUTH + "login/", {**PERSON, "password": "incorrect"})
        self.assertEqual(result.status_code, 401)
        result = self.client.post(AUTH + "login/", {**PERSON, "remember": True})
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.cookies["eventra_refresh"]["max-age"], 14 * 86400)

    def test_logout_revokes_both_tokens(self):
        cookie = self.register().cookies["eventra_refresh"].value
        self.assertEqual(self.client.post(AUTH + "refresh/").status_code, 200)
        self.assertEqual(self.client.post(AUTH + "logout/").status_code, 204)
        self.assertEqual(self.client.get(API + "me/").status_code, 401)
        self.client.cookies["eventra_refresh"] = cookie
        self.assertEqual(self.client.post(AUTH + "refresh/").status_code, 401)
        self.assertEqual(self.client.post(AUTH + "logout/").status_code, 204)

    def test_expired_session(self):
        self.register()
        LoginSession.objects.update(expires_at=timezone.now() - timedelta(minutes=1))
        self.assertEqual(self.client.post(AUTH + "refresh/").status_code, 401)
        self.assertEqual(self.client.get(API + "me/").status_code, 401)

    def test_deactivated_user(self):
        self.register()
        User.objects.update(is_active=False)
        self.assertEqual(self.client.post(AUTH + "refresh/").status_code, 401)
        self.assertEqual(self.client.post(AUTH + "login/", PERSON).status_code, 401)

    def test_csrf_required_for_cookie_endpoints(self):
        client = APIClient(enforce_csrf_checks=True)
        for path in ["register", "refresh", "logout", "login", "reset"]:
            self.assertEqual(client.post(AUTH + path + "/", PERSON).status_code, 403)
        token = client.get(AUTH + "bootstrap/").cookies["csrftoken"].value
        self.assertEqual(
            client.post(AUTH + "register/", PERSON, HTTP_X_CSRFTOKEN=token).status_code, 201
        )

    def test_reset_link_works_once_and_ends_sessions(self):
        self.register()
        self.assertEqual(
            self.client.post(AUTH + "forgot/", {"email": "unknown@example.com"}).status_code, 204
        )
        self.assertFalse(mail.outbox)
        self.client.post(AUTH + "forgot/", PERSON)
        uid, token = mail.outbox[0].body.split("#")[1].splitlines()[0].split("/")
        change = {"uid": uid, "token": token, "password": "Moonlight-8991!"}
        self.assertEqual(self.client.post(AUTH + "reset/", change).status_code, 204)
        self.assertEqual(self.client.post(AUTH + "reset/", change).status_code, 400)
        self.assertEqual(self.client.get(API + "me/").status_code, 401)
        self.assertEqual(self.client.post(AUTH + "login/", PERSON).status_code, 401)
        self.assertTrue(User.objects.get().check_password(change["password"]))

    def test_throttling(self):
        for _ in range(12):
            self.client.post(AUTH + "login/", {})
        self.assertEqual(self.client.post(AUTH + "login/", {}).status_code, 429)
