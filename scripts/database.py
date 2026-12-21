"""Start or stop an isolated PostgreSQL cluster for local development."""

import os
import secrets
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOCAL = ROOT / ".local"
DATA = LOCAL / "postgres"
ENV = ROOT / "backend" / ".env"
PORT = "55489"


def pg(command, *args, check=True, **kwargs):
    # PG_BIN lets Windows users select a different PostgreSQL installation.
    folder = Path(os.getenv("PG_BIN", "C:/Program Files/PostgreSQL/18/bin"))
    program = folder / (command + ".exe")
    if not program.exists():
        program = shutil.which(command)
    if not program:
        sys.exit(f"Cannot find {command}. Set PG_BIN to the PostgreSQL bin folder.")
    return subprocess.run([program, *args], check=check, **kwargs)


def main():
    LOCAL.mkdir(exist_ok=True)
    if sys.argv[1:] == ["stop"]:
        pg("pg_ctl", "-D", DATA, "stop", "-m", "fast")
        return

    # Never change the password or configuration of the system PostgreSQL service.
    password_file = LOCAL / "db-password"
    if not password_file.exists():
        password_file.write_text(secrets.token_urlsafe(32), encoding="ascii")
    password = password_file.read_text(encoding="ascii").strip()
    if not (DATA / "PG_VERSION").exists():
        pg(
            "initdb",
            "-D",
            DATA,
            "--username=eventra",
            "--encoding=UTF8",
            "--locale=C",
            "--auth=scram-sha-256",
            "--pwfile",
            password_file,
        )

    # A new terminal may not have permission to inspect an existing server process.
    # Ask PostgreSQL directly before trying to start it again.
    status = pg(
        "pg_isready",
        "-h",
        "127.0.0.1",
        "-p",
        PORT,
        "-U",
        "eventra",
        "-d",
        "postgres",
        "-t",
        "2",
        check=False,
    )
    if status.returncode == 2:
        pg(
            "pg_ctl",
            "-D",
            DATA,
            "-l",
            LOCAL / "postgres.log",
            "-o",
            f"-h 127.0.0.1 -p {PORT}",
            "-w",
            "start",
        )
    elif status.returncode or not (DATA / "postmaster.pid").exists():
        sys.exit(f"Port {PORT} is busy. Check the development database before retrying.")

    # This local role also creates a temporary database for Django's test runner.
    conn = ["-h", "127.0.0.1", "-p", PORT, "-U", "eventra", "-w"]
    env = dict(os.environ, PGPASSWORD=password)
    directory = pg(
        "psql",
        *conn,
        "-d",
        "postgres",
        "-Atc",
        "SHOW data_directory",
        capture_output=True,
        text=True,
        env=env,
    )
    if Path(directory.stdout.strip()).resolve() != DATA.resolve():
        sys.exit("This port belongs to a different PostgreSQL server.")
    exists = pg(
        "psql",
        *conn,
        "-d",
        "postgres",
        "-Atc",
        "SELECT 1 FROM pg_database WHERE datname='eventra'",
        capture_output=True,
        text=True,
        env=env,
    )
    if not exists.stdout.strip():
        pg("createdb", *conn, "eventra", env=env)
    if not ENV.exists():
        ENV.write_text(
            f"SECRET_KEY={secrets.token_urlsafe(64)}\nDEBUG=True\n"
            f"DB_PASSWORD={password}\nDB_PORT={PORT}\n",
            encoding="ascii",
        )
    print("Development database ready on port", PORT)


if __name__ == "__main__":
    main()
