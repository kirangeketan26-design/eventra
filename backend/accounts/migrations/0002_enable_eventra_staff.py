"""Grant dashboard access once to the verified account on the original Render service."""

import hashlib
import os
from datetime import UTC
from typing import ClassVar

from django.db import migrations

# Only the registration fingerprint is stored here. It cannot be used to sign in.
REGISTRATION = "9260afc82c4fb55a258230a68e595899a2feccbf81fc94e9b692a536188e4ee7"


def enable_staff(apps, schema_editor):
    if os.environ.get("RENDER_EXTERNAL_HOSTNAME") != "eventra-6gwj.onrender.com":
        return

    db = schema_editor.connection.alias
    users = apps.get_model("accounts", "User").objects.using(db)
    account = (
        users.select_for_update()
        .filter(pk=2, is_active=True, is_staff=False, is_superuser=False)
        .first()
    )
    if account is None:
        return

    # Confirm the exact registration, even if a new database reuses the same numeric ID.
    joined = account.date_joined.astimezone(UTC).isoformat(timespec="microseconds")
    identity = f"{account.pk}|{account.email}|{joined}".encode()
    if hashlib.sha256(identity).hexdigest() != REGISTRATION:
        return

    # Require a fresh sign-in after the permission change.
    sessions = apps.get_model("accounts", "LoginSession").objects.using(db)
    sessions.filter(user_id=account.pk).delete()
    users.filter(pk=account.pk).update(is_staff=True)


class Migration(migrations.Migration):
    dependencies: ClassVar = [("accounts", "0001_initial")]
    operations: ClassVar = [migrations.RunPython(enable_staff, migrations.RunPython.noop)]
