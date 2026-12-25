# How a reservation works

1. On the event page, guests can preview the numbered layout in 3D or 2D. Selecting a chair opens a preview. **Select seat** creates a hold after sign-in. Customers who prefer automatic assignment can choose a ticket quantity instead.
2. Django identifies the customer from the JWT, then locks the event row in PostgreSQL. A second buyer must wait for the first buyer's transaction to finish. The server checks whether the request was processed before checking current capacity. This allows a retry to retrieve a ticket even after an event sells out.
3. React sends the event ID, expected venue template, expected start, quoted unit price, quantity, a fresh request key and, for manual selections, the exact seats and hold ID. Django checks the event and quote, verifies the hold and converts it into a booking. Automatic assignment takes the lowest free numbers and skips every active hold. PostgreSQL computes the total from the original unit price and quantity. A connection failure keeps the same request key for retries in this tab.
4. A confirmed booking appears in My bookings. The QR code links to the private booking page and requires the correct signed-in account. It is not a gate scanner. Print or save PDF uses the browser print dialog.
5. A customer can cancel the entire reservation before the event starts, including after sales are deactivated. The server locks the event first and then the booking. Changing the status releases seats without manual counter adjustments. Past or cancelled orders remain visible in History.

## Ticket reveal

After confirmation, the QR panel unfolds sideways on larger screens and downwards on phones. **Replay reveal** repeats the animation without sending a new booking request. Opening an existing pass from My bookings displays the open ticket. The print layout shows a flat ticket. With reduced motion enabled, the app skips the fold, navigation effects and press shimmer.

## Seat numbers and holds

See the [seat selector](screenshots/seat-selection.png), [view from the auditorium](screenshots/seat-view.png) and [festival on mobile](screenshots/festival-mobile.png).

Rows run A through Z, followed by AA, AB and so on. Numbers within a row start at 1. An event keeps its original row width when capacity changes. Each auditorium section shows up to 20 rows. For other venues the chosen [template](venues.md) determines section sizes and labels. Gallery tickets use general admission and consume quantity without claiming numbered places. A stale template on a hold or booking request returns HTTP 409. The seat numbers and price come from the booking system.

A customer can hold up to 500 seats across sections of one event. Each successful change replaces that selection and returns a new hold ID. The deadline stays fixed at five minutes from the first selection or the event start, whichever comes first. Submit an empty list with the current ID to release the hold. An expired hold stops reducing availability immediately. The next write for the event cleans up expired rows.

The seat map refreshes on focus, reconnection and every ten seconds while visible. On a conflict, reload the map before sending the next change. A hold ID is private to its customer. Never put it in a link. Staff reports show confirmed occupancy separately from availability after active holds.

## Optional simulation

Checkout defaults to a reservation without payment. The optional simulator accepts only success or failure. A success has a reference and a linked booking. Failure has a reference and no reservation. No gateway, card details, real charge or refund is involved.

## API map

Paths start with /api/v1/. Only the seat map can be read without signing in. All other operations require a bearer token.

| Method and path | Result |
| --- | --- |
| GET seating/{event_id}/?section=1 | Section bounds, row width, free count, booked numbers and holds. Signed-in buyers also see their full selection, hold ID and deadline |
| POST seating/{event_id}/ | Replace the signed-in customer's selection with the supplied seats. Include the current hold_id for edits. Stale changes return 409 |
| POST bookings/ | 201 for a new order, 200 for an identical retry, 409 for a changed quote or inventory conflict, 402 for a simulated failure |
| GET bookings/ | Current customer's orders. Optional view=upcoming or view=history and page |
| GET bookings/summary/ | Counts, next upcoming ticket and three recent bookings |
| GET bookings/{public_id}/ | Owner's ticket details. Non-owners receive 404 |
| POST bookings/{public_id}/cancel/ | Owner or staff can cancel an eligible booking. A repeat returns 409 |

## Reproduce the concurrency checks

From backend, run `../.venv/Scripts/python manage.py test bookings.test_reservations.ConcurrentTests bookings.test_seating`. The tests use separate PostgreSQL connections to verify concurrent holds, the last seat, simultaneous retries and duplicate cancellation. Run `../.venv/Scripts/python manage.py test accounts.browser` separately to test the production frontend in Chrome.

## Emails, reviews and promotions

Booking and cancellation emails use Django's configured mail backend. Development messages are saved in .local/mail. Configure SMTP credentials and a verified sender for delivery to real inboxes. Failed messages remain in Delivery. Schedule manage.py send_booking_emails to retry them. SMTP retries can duplicate delivery if a provider accepts a message before the connection fails.

Calendar downloads contain a reminder 24 hours before the start. The calendar application controls notification delivery. No event duration is invented.

Staff manage percentage discounts at /admin/promotions. Codes have expiry dates, total usage limits and an active switch. Redemption is serialized in PostgreSQL. Cancelled orders retain their use of a promotion.

Staff verify attendance from booking details after the event starts. Customers can then post one review per event from their ticket. Ratings range from one to five, and public reviews omit customer email addresses.
