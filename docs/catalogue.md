# Catalogue operations

## Working with the local catalogue

Run these commands from the project root. The sample programme is fictional. Seeding is optional on a fresh database. The command skips existing sample keys so edits are preserved.

```powershell
.venv/Scripts/python backend/manage.py migrate
.venv/Scripts/python backend/manage.py seed_programme
.venv/Scripts/python backend/manage.py create_editor
```

The last command prompts for a new staff account. Use a separate email from your customer account. Staff can manage the catalogue without superuser privileges. Sign in at [Manage events](http://127.0.0.1:5173/manage), expand **Manage categories**, then open **New event**. Choose a local time at the venue and the corresponding IANA zone. Leaving **Publish event** clear saves a draft. Up to three featured future events appear on the homepage in date order. Other upcoming dates fill any gaps.

The public list accepts q, date, category, sort, ids and page. Date means the calendar day at the venue. Times in the API use UTC. Use **price** or **-price** to order by price. The staff list adds **manage=true** with a bearer token. The API always checks the staff role for writes. Events with a reservation history can be deactivated, but cannot be deleted.

Use **Venue layout** and **Preview venue in 3D** to check the room before saving. The preview has no inventory writes. See the [venue guide](venues.md) for the sample programme and layout rules.

## Local configuration

- The stadium cover is a render of the interactive model. Other sample covers are original AI-generated illustrations. Local uploads are converted to still WebP under the ignored .local/uploads/events directory. Back up this folder with your database. Use persistent media storage in production.
- Contact form submissions go to the ignored .local/mail folder in development. Before sharing publicly, configure SMTP, set SUPPORT_EMAIL in backend/.env to your support inbox and VITE_SUPPORT_EMAIL in frontend/.env.local to show the direct email link. Restart both servers after changing settings.
- Favourites stay in the browser. Clearing site data clears them. The public list automatically refreshes when the window regains focus and once a minute.
- For 404 responses, the API returns no event information about past, deleted or inactive listings. Staff can still see past or inactive events in the editor.
