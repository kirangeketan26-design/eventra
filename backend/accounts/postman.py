"""Run explicitly with manage.py test accounts.postman after installing Newman."""

import secrets
import subprocess

from django.conf import settings
from django.core.management import call_command
from django.test import LiveServerTestCase, override_settings

from .models import User


@override_settings(
    ALLOWED_HOSTS=["127.0.0.1"], SESSION_COOKIE_SECURE=False, CSRF_COOKIE_SECURE=False
)
class CollectionTests(LiveServerTestCase):
    host = "127.0.0.1"

    def test_requests(self):
        call_command("seed_programme")
        staff_password = secrets.token_urlsafe(24)
        User.objects.create_user("staff@example.com", staff_password, name="Manager", is_staff=True)
        root = settings.BASE_DIR.parent
        runner = root / ".local/tools/node_modules/newman/bin/newman.js"
        # A random password and a temporary database keep test users separate.
        result = subprocess.run(
            [
                "node",
                runner,
                "run",
                root / "docs/Eventra.postman_collection.json",
                "--env-var",
                f"base={self.live_server_url}/api/v1",
                "--env-var",
                "email=collection@example.com",
                "--env-var",
                f"password={secrets.token_urlsafe(24)}",
                "--env-var",
                "staff_email=staff@example.com",
                "--env-var",
                f"staff_password={staff_password}",
                "--color",
                "off",
            ],
            check=False,
        )
        self.assertEqual(result.returncode, 0)
