# ÉVENTRA | Event booking & management

## 01 / Product brief
# An evening worth planning

### The promise
Help a guest find an event, understand the price and reserve a place with confidence. Give the team running the venue an accurate count of seats remaining, even when several guests book at once.

### Who can do what
Visitors can explore active upcoming events. Registered customers can reserve tickets and manage their own bookings. Administrators can manage the catalogue, inspect users and bookings, and review attendance forecasts from confirmed ticket counts.

### First release
Deliver the full reservation journey from discovery through confirmation, history and cancellation. Include all 16 required screens, staff reporting and the documented REST API. A confirmed reservation records the quoted amount without charging the customer.

### Decisions to confirm
Proposed defaults are PostgreSQL, INR, one price per event and full cancellation until the scheduled start. Organizer access and simulated payments can follow later. A simulator would store only a reference, outcome and amount. Never request real card details.

## 02 / Art direction
# A private theatre programme

### The first impression
Open on a full-width photograph of a stage just before the curtain rises. Place a small city and date line above the event title over a dark left fade. Give the featured performance one action, View event. Keep Explore, My bookings and Sign in visible in the header.

### A restrained palette
Use ink #101E1B behind the hero, warm paper #F8F4EA for listings and oxblood #692D38 for primary buttons with light text. Reserve champagne #C6A66C for fine rules and small decorative details on dark surfaces. Pair Cormorant Garamond headings with Inter for controls and prices.

### From discovery to ticket
Follow the hero with a date strip and three photographic listings per row. Show venue, time, price and remaining tickets before the click. Use a fixed-width booking summary beside event details. Render confirmation as an ivory admission ticket with a perforated rule and selectable booking ID.

### Responsive design review
Review at 360, 768 and 1440 px with one, two and three listing columns. On phones use a bottom booking bar with price and action, clear of focused fields. Check keyboard navigation, visible focus, 44 px touch targets, 4.5 to 1 body contrast and reduced motion. Show status in words.

## 03 / Screen requirements
# The sixteen screens

### 01–04    Discover
01 Home features one upcoming event and curated picks. 02 About explains the service. 03 Events combines name or venue search with category and local date filters in the URL. Offer Clear filters on no matches. 04 Event details shows imagery, description, start, venue, price and live availability. Disable booking when sold out.

### 05–08    Reserve
05 Registration validates email and password. 06 Login returns the guest to the selected event. 07 Ticket booking shows quantity, unit price, total and cancellation deadline before confirmation. 08 Confirmation shows status, reference, event details and a link to My bookings. A failed request must never display success.

### 09–11    Manage a visit
09 My bookings lists upcoming confirmed reservations. Open a detail panel to review the reference, quantity and total or confirm cancellation. 10 History includes cancelled and past bookings with timestamps. 11 User dashboard shows profile, next visit, booking links and logout. Provide an Explore events action for empty accounts.

### 12–16    Operate and support
12 Admin dashboard includes reports and registered users. 13 Event management covers categories, availability and deactivation. 14 Add/Edit validates event fields and capacity. 15 Booking management filters by event or status, opens records and allows eligible cancellation. 16 Contact provides support details and a working email link.

## 04 / Business rules
# Every seat accounted for

### Inventory
Remaining tickets equal capacity minus the sum of confirmed quantities. Accept positive whole quantities only. An active event must start strictly after server time. Reject a capacity reduction below confirmed seats. Deactivate to stop sales while preserving bookings. Only delete events without booking history.

### Confirmation
In a PostgreSQL transaction, lock the event row, recheck status, time, price and remaining seats, then insert the booking. Compute the total on the server. If the price changes, require a fresh review. On insufficient seats return a conflict and refresh availability. Reuse the same request key on retry to prevent duplicate reservations.

### Cancellation
Allow the owner or an administrator to cancel a confirmed booking before the start, even if sales have stopped. Lock the event then the booking, check eligibility again and record the cancellation time. The confirmed count drops once. Reject repeated or late requests without changing availability. Refresh both customer and staff views.

### Reporting definitions
Show registered customer count, total events, active upcoming events, total bookings and confirmed versus cancelled counts. For each event report confirmed tickets, remaining seats and occupancy. Count one order for a reservation of three tickets. Count three seats for inventory. Treat zero capacity as closed and show occupancy as unavailable.

## 05 / Technical specification
# The service behind the site

### Application and identity
React with HTML, CSS and JavaScript calls Django REST Framework through Axios over HTTPS. Use Django password hashing and validation. Keep short-lived JWT access tokens in memory. Protect refresh cookies with HttpOnly, Secure, SameSite and CSRF checks. Revoke refresh on logout. Enforce roles and ownership on the server.

### PostgreSQL schema
User has a unique email, password hash and role. Category has a unique name. Event references Category and stores title, description, image, venue, start in UTC, venue time zone, nonnegative decimal price, capacity and active flag. Each table has a primary key. Index start and category for discovery.

### Reservation records
Booking references User and Event and stores unique public ID, quantity, unit price snapshot, total, status and creation and cancellation times. Enforce positive quantity, nonnegative amounts and uniqueness of user plus request key. Protect historical foreign keys. One user and one event can each have many bookings.

### REST contract under /api/v1
POST auth/register, login, refresh and logout under auth. GET me, categories, events and events/{id}. Support q, category, date and page. GET and POST bookings, GET bookings/{id} and POST bookings/{id}/cancel. Staff can POST, PATCH or DELETE events and categories, and GET admin/users, admin/bookings and admin/stats. Document errors and examples in OpenAPI.

## 06 / Phase 1    •    Foundation
# Identity and access

### 01    Set up a reproducible project
Create frontend and backend directories in Git, connect GitHub and document environment variables without secrets. Start React with Vite, Django REST Framework and PostgreSQL. Configure Axios, migrations, test data and an API health check. Draw the ER diagram before implementing the models.

### 02    Build the ÉVENTRA design system
Create the accented wordmark, colour and typography tokens, navigation, footer, buttons, form fields and loading states. Prototype the home hero, event card and admission ticket using one sample performance. Check mobile crops and type sizes before reusing these components.

### 03    Connect accounts and permissions
Build registration, sign-in, profile and logout against the API. Handle expired sessions and preserve the intended destination after login. Create staff accounts through an administrative command. Ignore any attempt to assign staff privileges through public registration.

### Deliverables and sign-off
Deliver a setup README, schema, migration files, reusable components and the first Postman requests. Verify a clean install. Register, refresh, log out and sign in again. Check duplicate email feedback, invalid login and revoked refresh tokens. Anonymous profile access must return 401 and a customer staff request must return 403.

## 07 / Phase 2    •    Catalogue
# Publish and discover events

### 01    Build staff publishing tools
Use Phase 1 permissions for category and event management. Add image preview, title, description, venue, local time and zone, category, ticket price, capacity and active status. Validate on both client and server. Preview before publishing. Confirm deactivation and protect events with booking records.

### 02    Connect the public experience
Build Home, About, Contact, Events and Event Details. Select a featured upcoming event for the hero. Use licensed photography, useful alt text and a fallback image. Show the next available events if the feature expires. Link each listing to a shareable detail URL.

### 03    Implement discovery and availability
Support paginated name or venue searches combined with category and date. Preserve filters on return from details. Handle slow connections, no matches and network failures. Show sold-out events with booking disabled. Keep inactive and past events out of public results.

### Deliverables and sign-off
Deliver the public catalogue, staff editor, sample events and documented catalogue APIs. Publish a concert as staff, locate it as a visitor with combined filters and confirm that a price edit survives reload. Verify local dates around midnight. Deactivate the concert and check both search and its direct URL.

## 08 / Phase 3    •    Reservations
# Reserve, confirm and cancel

### 01    Build a reliable booking service
Use Phase 2 inventory and Phase 1 accounts. Implement create, list, detail and cancel endpoints. Lock inventory during confirmation and cancellation. Store a price snapshot and a unique request key. Reject invalid quantities, expired events and stale quotes. Return the original result for an identical retry.

### 02    Design the reservation experience
Return signed-out guests to their event after login. Let customers adjust quantity and review the total and cancellation deadline. Disable submission while saving. Show a digital ticket only after the API confirms. If seats run out, keep the guest on the page with updated availability and a clear explanation.

### 03    Complete customer self-service
Connect the user dashboard, My bookings, reservation details and History. Show the next visit first. Require explicit confirmation before cancellation. Move cancelled bookings into history, preserve their original total and refresh availability. Block access to another customer's record even by direct URL.

### Deliverables and sign-off
Deliver the complete customer journey and automated transaction tests. Start with three seats. Reserve two and verify one remains. Have two customers compete for the last seat. Only one succeeds. Cancel the two-seat order twice and verify exactly two seats remain. Test a repeated submission, a price change and the start-time cutoff.

## 09 / Phase 4    •    Release
# Operate and launch

### 01    Complete staff reporting
Connect the dashboard, registered user list and booking management to Phase 3 records. Filter by event and status. Inspect individual bookings and process eligible cancellations. Compare event occupancy, booking counts and upcoming events with known database fixtures after each change.

### 02    Test the entire experience
Run Django tests, a Postman collection and browser journeys for visitor, customer and staff roles. Verify validation, permission failures, concurrency and expired sessions. Review real phone, tablet and desktop layouts, keyboard access, contrast, image loading and error recovery. Retest fixes before release.

### 03    Deploy and verify
Build React for production and deploy Django with managed PostgreSQL. Set environment secrets, allowed hosts, HTTPS and debug off. Configure image storage, backups and logs. Test migrations and rollback in staging. On the deployed site, publish a test event, book, cancel and reconcile staff totals.

### Deliverables and sign-off
Hand over the working URL, GitHub repository with both applications, setup README, schema and ER diagram, Postman collection, Swagger/OpenAPI documentation, screenshots and final presentation. Demonstrate all 16 screens and the last-seat test. Release only after the core journeys pass and no blocking defects remain.
