# How a reservation works

1. The customer chooses a quantity. React displays the total in INR and sends the event ID, expected start, quoted unit price, quantity and a fresh request key. A connection failure keeps the same key in this tab so Retry can recover the original result.
2. Django identifies the customer from the JWT, then locks the event row in PostgreSQL. A second buyer must wait for the first buyer's transaction to finish. The server checks whether the request was processed before checking current capacity. This allows a retry to retrieve a ticket even after an event sells out.
3. For a new request the server checks active status, start time, quote and available seats. It counts confirmed quantities, never cancelled ones. PostgreSQL computes the total from the original unit price and quantity. The client cannot set the total, status or owner.
4. A confirmed booking appears in My bookings. The QR code links to the private booking page and requires the correct signed-in account. It is not a gate scanner. Print or save PDF uses the browser print dialog.
5. A customer can cancel the entire reservation before the event starts, including after sales are deactivated. The server locks the event first and then the booking. Changing the status releases seats without manual counter adjustments. Past or cancelled orders remain visible in History.

## Optional simulation

Checkout defaults to a reservation without payment. The optional simulator accepts only success or failure. A success has a reference and a linked booking. Failure has a reference and no reservation. No gateway, card details, real charge or refund is involved.

## API map

All endpoints below require a bearer token. Paths start with /api/v1/.

| Method and path | Result |
| --- | --- |
| POST bookings/ | 201 for a new order, 200 for an identical retry, 409 for a changed quote or inventory conflict, 402 for a simulated failure |
| GET bookings/ | Current customer's orders. Optional view=upcoming or view=history and page |
| GET bookings/summary/ | Counts, next upcoming ticket and three recent bookings |
| GET bookings/{public_id}/ | Owner's ticket details. Non-owners receive 404 |
| POST bookings/{public_id}/cancel/ | Owner or staff can cancel an eligible booking. A repeat returns 409 |

## Reproduce the concurrency checks

From backend, run `../.venv/Scripts/python manage.py test bookings.test_reservations.ConcurrentTests`. The tests use parallel threads with separate PostgreSQL connections. They verify the last seat, simultaneous retries and duplicate cancellation.
