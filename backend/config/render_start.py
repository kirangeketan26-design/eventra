"""Prepare the free Render demo before Waitress accepts requests."""

import os
import subprocess
import sys

from psycopg.conninfo import conninfo_to_dict


def configure(environ):
    # Use the private database link. Do not log the connection string.
    db = conninfo_to_dict(environ["DATABASE_URL"])
    hostname = environ["RENDER_EXTERNAL_HOSTNAME"]
    if not hostname or not db.get("host"):
        raise RuntimeError("Render must supply a hostname and a database host.")
    environ.update(
        DB_HOST=db["host"],
        DB_NAME=db["dbname"],
        DB_PORT=db.get("port", "5432"),
        DB_USER=db["user"],
        DB_PASSWORD=db["password"],
        DB_SSLMODE=db.get("sslmode", "prefer"),
        WEB_ORIGIN="https://" + hostname,
        ALLOWED_HOSTS=hostname,
        DEBUG="False",
    )


def main():
    configure(os.environ)

    def manage(*args):
        subprocess.run([sys.executable, "manage.py", *args], check=True)

    # The free plan has no separate pre-deploy job. These commands can run again.
    manage("migrate", "--noinput")
    manage("createcachetable")
    manage("collectstatic", "--noinput")
    if os.environ.get("SEED_DEMO") == "true":
        manage("seed_programme")
    manage("check", "--deploy")

    # Import Django after configuring the database and collecting static files.
    from .serve import main as start

    start(https_only=True)


if __name__ == "__main__":
    main()
