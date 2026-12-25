# ÉVENTRA venue guide

All sample listings are fictional. The Wankhede model follows the supplied stadium video’s aerial view, teal stands, floodlights and seat-level pan. It uses an illustrative concert stage and seating plan. Confirm capacity, sightlines and admission rules with the organiser before any real sale.

## Explore a venue

On the homepage, open **Explore stadium in 3D** for the Ajay–Atul demo. **Play tour** makes a 14-second round trip to an upper seat on the first visit. The tour uses the current block, makes no selection and creates no hold. It is hidden when the device requests reduced motion.

Choose a stand in the aerial model or use the block list. Click a seat, then **View from seat**. Drag, swipe horizontally on a trackpad, or use the arrow keys to look around. Click the canvas before using a mouse wheel to zoom. Pinch to zoom on touch devices. Shift-drag or drag on a zoomed touchscreen to pan. Use **Reset camera** to recenter. **Overview** returns to the block. **Full stadium** opens the aerial view.

Hover over a seat to inspect the price per ticket, current availability and estimated sightline. The price reflects an applied promotion. On a phone, tap a seat to keep the same details below the map. The distance runs from the virtual seated eye to the named focal point. The angle measures how far up or down that point is from eye level. Both estimates use the illustrative model.

Use **2D map** for keyboard access. Tab to inspect a seat, press Escape to dismiss the card or Enter to keep the details below the map. The same physical place is selected in both views. Sign in and press **Select seat** to hold it. Choose **Confirm booking** on the summary to receive a demo ticket. The gallery reserves a ticket quantity without a numbered seat.

[Stadium overview](screenshots/stadium.jpg) · [Seat view](screenshots/stadium-seat.jpg) · [Ceramics studio](screenshots/pottery.jpg) · [Dining courtyard](screenshots/courtyard.jpg) · [Gallery](screenshots/gallery.jpg)

## Sample programme

| Event | Setting | Demo inventory |
| --- | --- | --- |
| Ajay–Atul Live | Wankhede Stadium at night, circular LED stage, two runways | 24 upper and 24 lower blocks of 500 |
| Midnight Symphony | Opera house with orchestra and brass balconies | 240 |
| Jazz After Hours | Club with quartet, piano and small tables | 14 tables of four |
| Swan Lake | Moonlit lake, ballet stage and orchestra pit | 152 |
| Velvet Sound Festival | Waterside festival stage with illuminated rigging | 500 |
| The Courtyard Table | Heritage courtyard with a fountain and lanterns | Three tables of six |
| Forms of Light | Exhibition with six viewpoints | 40 general admission |
| Clay & Conversation | Circle of workstations around a demonstration pot | 12 wheels |
| The Comedy Edit | Intimate club with a microphone and café tables | Preview only at zero capacity |
| Design Assembly | Forum with a panel, lectern and screen | 180 |
| The Winter Concerto | Winter hall with a snow backdrop | 110 |
| In Motion | Three-sided dance studio | Three banks of 22 |
| Sunday Sessions | Acoustic set with two curved seating rows | 32 lounge seats |

## Staff and inventory

Open **Manage events** and choose a venue layout. Check the preview before saving. Capacity controls saleable places. The editor blocks a layout change when an event has a booking history or a current hold. Capacity cannot drop below confirmed attendance or remove a live numbered claim.

The stadium uses at most 24,000 places. Each block contains rows A through T, with seats 1 through 25. The printed label includes its tier and block. The API uses global seat numbers, so Upper 01 · A1 is 1 and Lower 24 · T25 is 24,000. Switching blocks keeps existing holds and their original deadline. The surrounding stands provide context while availability is loaded for the chosen block.

Run Django migrations and the seed command in the [setup guide](../README.md). Repeating the seed preserves staff changes. If a sample date passes, update the date in the editor to make it public again. The [reservation guide](reservations.md) covers concurrent holds, retries and cancellation.
