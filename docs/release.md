# ÉVENTRA release and maintenance

## Staff workflow

Open /admin after signing in as staff. The sidebar gives access to the overview, events, categories, bookings, customers and event reports. Ctrl K opens quick search. The dashboard uses the current database and includes prior financial snapshots of confirmed reservations. The total is reservation value in INR. No real payment processor is connected.

- The trend uses booking creation dates in India time, including empty dates. Changing the reporting period does not change all-time totals.
- Upcoming occupancy uses published future events. Cancelled reservations release capacity. Draft and past events are included in historical booking totals but excluded from upcoming occupancy.
- A five-minute hold reduces availability. Occupancy and revenue count confirmed tickets only. A booking shows the same seat labels in staff details and on the customer's admission pass.
- Staff can inspect individual orders and cancel eligible future reservations using the same transaction and inventory rules as customers. The cancellation records the staff identity.
- Registered customer counts exclude staff. The customer directory links to each customer's booking history. The report CSV uses the current event search and neutralizes formula-like cell values.

## Production deployment

The Dockerfile builds the production React application and Django/Waitress in one image. Both the site and API share the same HTTPS origin. Configure a managed PostgreSQL instance, a persistent volume for uploads at /data/uploads, and an SMTP service. Use a dedicated database user with the privileges needed for migrations. Restrict database access to the application.

1. Build the image with `docker build -t eventra .`.
2. Set the environment variables from backend/.env.production.example in the host's secret manager. Generate a unique Django secret with at least 50 random characters. Use your exact hostname and HTTPS origin. Enable TRUST_HTTPS_PROXY only for a trusted reverse proxy that overwrites incoming X-Forwarded-Proto headers. Set TRUSTED_PROXY_IP to the actual reverse proxy address. Waitress should be reachable only by that proxy. Allow the proxy to serve TLS.
3. Use the same configuration and persistent media volume for the release job and web container. Run `python manage.py migrate --plan`, `python manage.py migrate`, `python manage.py createcachetable`, `python manage.py collectstatic --noinput` and `python manage.py check --deploy` before serving traffic.
4. Start the image's default command. Configure a health probe for /api/v1/health/ over HTTPS. Confirm that deep links to /events and /admin load and that unknown API paths return 404.
5. Create the first administrator securely with `python manage.py create_editor`. Seed the fictional programme only when appropriate for a new demonstration environment. Configure delivery of the password-reset message and the support contact form.
6. Use the verification checklist below in staging and then repeat the smoke check on the live domain with test-only accounts.

## Verify a release

- Compare each published venue's illustrative layout and seat numbering with the organiser's plan before issuing assigned seats for a real performance.
- Open the seat preview as a guest, choose a chair and look around. Compare a neighbouring chair. Verify the same labels in the 2D map with keyboard controls.
- Hold a seat from one account and inspect it from a second session. Confirm it cannot be sold twice. Check release on expiry and after clearing the selection.
- Confirm anonymous visitors cannot open admin APIs or private ticket records.
- Sign in as a staff account and publish a test event with three seats. Use a customer account to reserve two seats. Confirm one is available and the staff report shows one confirmed booking and two reserved seats.
- Submit concurrent requests for the final seat from separate customers. One must succeed. Check the recorded price. Cancel the two-seat booking and verify that two seats return exactly once. Check the actor and staff totals.
- Confirm the customer sees the updated reservation in history and the staff export includes the updated event counts.
- Check phone, tablet and desktop layouts, keyboard access, the session timeout, password reset email and network recovery.

## Backups and rollback

Pause booking writes when upgrading from quantity-only tickets. The seating migration numbers existing confirmed tickets in purchase order. Reversing it drops seat assignments and holds. Once customers have chosen seats, restore a matching backup if a rollback would remove those assignments.

Enable database point-in-time recovery and scheduled encrypted backups. Include the uploaded event photos in backups. Restrict access to all backup copies and test restoration against a staging database. Before applying a migration, take a backup, record the current image version and review migration reversibility. If a release fails, stop writes, restore the prior application version and run a reviewed reverse migration when it is safe. Restoring a backup is required for irreversible data changes. Re-run the inventory and permissions checks before resuming writes.

Keep application and proxy errors in restricted centralized logs. Avoid logging credentials, auth headers or full request bodies. Monitor health, error rates, disk space and database capacity. Periodically remove expired LoginSession records. Run the shared database-backed throttle cache in production and schedule clear_expired on Django sessions.
