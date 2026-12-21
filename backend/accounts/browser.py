"""Run explicitly with manage.py test accounts.browser to use a clean test database."""

import os
import shutil
import subprocess
import tempfile

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.management import call_command
from django.test import LiveServerTestCase, override_settings

from .models import User


@override_settings(
    ALLOWED_HOSTS=["127.0.0.1", "localhost"],
    SESSION_COOKIE_SECURE=False,
    SUPPORT_EMAIL="support@example.com",
    CSRF_COOKIE_SECURE=False,
    CSRF_TRUSTED_ORIGINS=["http://127.0.0.1:5174"],
)
class BrowserTests(LiveServerTestCase):
    host = "127.0.0.1"

    def test_browser(self):
        call_command("seed_programme")
        User.objects.create_user(
            "editor@example.com", "Test-Editor-124!", name="Editor", is_staff=True
        )
        # The live test server and the browser use the same temporary database.
        user = User.objects.create_user("reset@example.com", "Old-account-674!", name="Alex")
        token = default_token_generator.make_token(user)
        env = dict(
            os.environ, TEST_API=self.live_server_url, RESET_PATH=f"/reset#{user.pk}/{token}"
        )
        with tempfile.TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            command = [shutil.which("npm"), "test"]
            if grep := os.getenv("BROWSER_TEST_GREP"):
                command.extend(["--", "--grep", grep])
            result = subprocess.run(
                command,
                cwd=settings.BASE_DIR.parent / "frontend",
                env=env,
                check=False,
            )
        self.assertEqual(result.returncode, 0)
