import { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  ShieldCheck,
  Ticket,
  Timer,
  X,
} from "lucide-react";
import { useAccount } from "../context/Account";
import { authorized } from "../services/api";
import { useResource, money, when, fieldError } from "../services/catalogue";
import { Photo, Pending, EventMeta } from "../components/Catalogue";
import "../styles/booking.css";
import Venue from "../seating/Venue";
import { useSeats } from "../seating/useSeats";
import { placeName, previewMap, venues } from "../seating/layout";
import "../seating/seating.css";

// Keep the same order key after a lost response, even when the browser reloads.
function remember(key, order) {
  try {
    if (order) sessionStorage.setItem(key, JSON.stringify(order));
    else sessionStorage.removeItem(key);
  } catch {
    /* In-memory retries still work if storage is unavailable. */
  }
}
function recover(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key));
  } catch {
    return null;
  }
}
export default function Checkout() {
  const { id } = useParams();
  const { user, setNotice, status } = useAccount();
  // Clear an account toast before it can cover the order review.
  useEffect(() => {
    setNotice("");
  }, [setNotice]);
  const event = useResource("events/" + id + "/");
  if (status === "loading") return <div className="skeleton" />;
  return (
    <Order
      key={(user?.id || "guest") + ":" + id}
      storageKey={"reservation:" + (user?.id || "guest") + ":" + id}
      id={id}
      user={user}
      resource={event}
    />
  );
}

function Order({ resource, storageKey, id, user }) {
  const navigate = useNavigate();
  const event = resource.data;
  const [pending, hold] = useState(() => recover(storageKey));
  const [quote, setQuote] = useState(null);
  const [promo, setPromo] = useState(pending?.promo_code || "");
  const [automatic, change] = useState(pending?.quantity || 1);
  const [simulation, choose] = useState(pending?.simulation || "none");
  const [busy, lock] = useState(false);
  const [error, fail] = useState("");
  const [review, reviewAgain] = useState(false);
  const locked = busy || !!pending;
  const inventory = useSeats(id, !!user, locked);
  const { map, remaining, offline, message, update } = inventory;
  const layout = map?.venue_template || event?.venue_template;
  const gallery = layout === "gallery";
  useEffect(() => {
    if (event && layout && layout !== event.venue_template) resource.reload();
  }, [layout, event?.venue_template]);
  const place = (n) => placeName(n, map?.width || event.row_width, layout);
  const seats = pending?.seats || map?.seats || [];
  const quantity = pending?.quantity || seats.length || automatic;
  const limit = Math.min(map?.available ?? 0, 10000);
  const holdTime =
    Math.floor(remaining / 60) + ":" + String(remaining % 60).padStart(2, "0");
  const valid =
    user &&
    event &&
    map &&
    !offline &&
    !inventory.busy &&
    !message &&
    Number.isInteger(quantity) &&
    quantity >= 1 &&
    (seats.length ? remaining > 0 : quantity <= limit);

  async function confirmOrder(e) {
    e.preventDefault();
    if (busy || (!pending && !valid)) return;
    const order = pending || {
      event_id: event.id,
      unit_price: event.price,
      expected_template: layout,
      expected_start: event.starts_at,
      quantity,
      promo_code: promo.trim().toUpperCase(),
      ...(seats.length ? { seats, hold_id: map.hold_id } : {}),
      simulation,
      request_key: crypto.randomUUID(),
    };
    lock(true);
    hold(order);
    remember(storageKey, order);
    fail("");
    try {
      const { data } = await authorized({
        method: "post",
        url: "bookings/",
        data: order,
      });
      remember(storageKey, null);
      navigate("/bookings/" + data.public_id + "/confirmed", { replace: true });
    } catch (e) {
      const status = e.response?.status;
      if (!status || status >= 500) {
        fail(
          "We couldn’t verify the result. Retry this same request or check My bookings before starting a new order.",
        );
      } else {
        hold(null);
        remember(storageKey, null);
        if (status === 409) {
          reviewAgain(true);
          resource.reload();
        }
        if (status === 402) choose("none");
        fail(
          fieldError(e) +
            (status === 402 ? " Reference: " + e.response.data.reference : ""),
        );
      }
    } finally {
      lock(false);
    }
  }
  if (!event && !pending)
    return (
      <div className="wrap page">
        <Pending resource={resource} />
      </div>
    );
  if (!event)
    return (
      <div className="wrap page">
        <h1>Check your reservation</h1>
        <p>
          We have an unfinished request for this event. Retry to check the
          original result.
        </p>
        <form onSubmit={confirmOrder}>
          <button className="pill" disabled={busy}>
            Retry request
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      </div>
    );
  const price = quote?.unit_price || pending?.unit_price || event.price;
  // Calculate the display total in paise. PostgreSQL stores the authoritative total.
  const total =
    (quantity > 0 &&
      Number.isInteger(quantity) &&
      (quantity <= limit || seats.length)) ||
    pending
      ? money((Math.round(Number(price) * 100) * quantity) / 100)
      : "—";
  return (
    <div className="wrap page checkout">
      <header className="booking-title">
        <Link
          className="return"
          aria-label="Event details"
          to={"/events/" + event.id}
        >
          <ArrowLeft />
        </Link>
        <h1>
          {user
            ? "Reserve tickets"
            : gallery
              ? "Explore gallery"
              : layout === "stadium"
                ? "Explore the stadium"
                : "Explore seats"}
        </h1>
        {map && <span>{map.available.toLocaleString("en-IN")} available</span>}
      </header>
      <div className="checkout-grid">
        <div className="venue-area">
          {map ? (
            <Venue
              key={layout === "stadium" ? layout : layout + map.section}
              event={event}
              inventory={
                map.capacity
                  ? inventory
                  : {
                      ...inventory,
                      map: previewMap(layout, venues[layout]?.[3] || 24),
                      section: 1,
                    }
              }
              price={price}
              demo={!map.capacity}
              user={user}
              locked={locked}
            />
          ) : (
            <div className="empty-room" role="status">
              {pending
                ? "Checking your reservation…"
                : offline
                  ? "Seat map unavailable"
                  : map
                    ? "No seating is available for this event."
                    : "Loading seats…"}
            </div>
          )}
          <p className="seat-note">
            {!map?.capacity && map
              ? "No seating is available for this event."
              : gallery
                ? "Illustrative gallery tour."
                : layout === "stadium"
                  ? "Demo concert · Illustrative layout and sightlines. No real tickets are issued."
                  : "Illustrative venue view · Actual sightlines may vary."}
            <br />
            Drag or swipe sideways on a trackpad to rotate. Pinch or use the
            wheel to zoom. Shift + drag to pan when zoomed in.
          </p>
        </div>
        <form
          className="summary"
          id="ticket-summary"
          tabIndex={-1}
          aria-label="Ticket summary"
          onSubmit={confirmOrder}
        >
          <article className="order-event">
            <Photo event={event} />
            <div>
              <p className="tag">{event.category_name}</p>
              <h2>{event.title}</h2>
              <EventMeta event={event} />
            </div>
          </article>
          {message && (
            <div className="seat-message" role="alert">
              {message}
              {offline ? (
                <button type="button" onClick={inventory.refresh}>
                  Retry
                </button>
              ) : (
                <button type="button" onClick={inventory.dismiss}>
                  Got it
                </button>
              )}
            </div>
          )}
          {seats.length ? (
            <div className="my-seats">
              <div>
                <h3>Your seats</h3>
                {!locked && (
                  <span role="timer">
                    <Timer />
                    {remaining ? holdTime : "Expired"}
                  </span>
                )}
              </div>
              <div className="held-seats">
                {seats.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={"Remove seat " + place(n)}
                    onClick={() => update(seats.filter((s) => s !== n))}
                    disabled={locked || inventory.busy || offline}
                  >
                    {place(n)} <X />
                  </button>
                ))}
              </div>
              {!locked && (
                <button
                  type="button"
                  className="clear-seats"
                  onClick={() => update([])}
                  disabled={inventory.busy || offline}
                >
                  Clear selection
                </button>
              )}
            </div>
          ) : user ? (
            <div className="quantity">
              <div>
                <h3>Tickets</h3>
                <p>{gallery ? "General admission" : "Auto-assign seats"}</p>
              </div>
              <div className="stepper">
                <button
                  type="button"
                  aria-label="Remove ticket"
                  disabled={inventory.busy || locked || quantity <= 1}
                  onClick={() => change(quantity - 1)}
                >
                  <Minus />
                </button>
                <input
                  aria-label="Ticket quantity"
                  type="number"
                  disabled={inventory.busy || locked}
                  min="1"
                  max={limit}
                  required
                  value={quantity}
                  onChange={(e) =>
                    change(e.target.value === "" ? "" : Number(e.target.value))
                  }
                />
                <button
                  type="button"
                  aria-label="Add ticket"
                  disabled={inventory.busy || locked || quantity >= limit}
                  onClick={() => change(Number(quantity) + 1)}
                >
                  <Plus />
                </button>
              </div>
            </div>
          ) : (
            <div className="guest-note">
              <h3>Choose your view</h3>
              <p>
                {!map?.capacity && map
                  ? "This event is available for preview only."
                  : gallery
                    ? "Take a virtual tour, then sign in to reserve admission."
                    : layout === "stadium"
                      ? "Pick a stand and tap a seat to check the view. Sign in to hold it for five minutes."
                      : "Pick a place to check the view. Sign in to hold it for five minutes."}
              </p>
            </div>
          )}
          {user &&
            map &&
            !seats.length &&
            !pending &&
            !message &&
            !(
              quantity >= 1 &&
              quantity <= limit &&
              Number.isInteger(quantity)
            ) && (
              <p role="alert">
                {limit
                  ? "Choose a whole quantity up to " + limit + "."
                  : "All tickets are currently taken."}
              </p>
            )}
          {user && (
            <label>
              Promo code
              <input
                value={promo}
                disabled={locked}
                maxLength={32}
                onChange={(e) => {
                  setPromo(e.target.value.toUpperCase());
                  setQuote(null);
                }}
                placeholder="Enter your code"
              />
              <button
                type="button"
                disabled={locked}
                onClick={async () => {
                  try {
                    const { data } = await authorized({
                      url: "promotions/quote/",
                      method: "post",
                      data: { event_id: event.id, code: promo },
                    });
                    setQuote(data);
                    fail("");
                  } catch (e) {
                    setQuote(null);
                    fail(fieldError(e));
                  }
                }}
              >
                Apply code
              </button>
              {quote && <small>{quote.percent}% discount applied</small>}
            </label>
          )}
          {user ? (
            <>
              <p className="cost">
                <span>
                  <Ticket /> {quantity || 0} × {money(price)}
                </span>
                {total}
              </p>
              <div className="cost" aria-live="polite">
                Total <b key={total}>{total}</b>
              </div>
              <p>No payment will be taken.</p>
              {error && <p role="alert">{error}</p>}
              {pending && !busy && (
                <p>
                  Previous request pending.{" "}
                  <Link to="/bookings">Check My bookings</Link>
                </p>
              )}
              {review && valid && (
                <label className="accept">
                  <input type="checkbox" required />I reviewed the latest
                  availability, price and date.
                </label>
              )}
              <button className="pill" disabled={busy || (!pending && !valid)}>
                {busy
                  ? "Confirming…"
                  : pending
                    ? "Retry request"
                    : "Confirm booking"}{" "}
                <ArrowRight />
              </button>
            </>
          ) : (
            <>
              <div className="cost">
                Per ticket <b>{money(price)}</b>
              </div>
              {map?.available > 0 && (
                <Link
                  className="pill"
                  to="/login"
                  state={{ from: "/events/" + event.id + "/book" }}
                >
                  Sign in to book <ArrowRight />
                </Link>
              )}
            </>
          )}
          <div className="policy">
            <ShieldCheck />
            <p>
              Cancel your entire booking before {when(event)} at{" "}
              {when(event, "time")} ({event.timezone}).
            </p>
          </div>
          {user && (
            <details className="simulation" open={simulation !== "none"}>
              <summary>Optional payment simulation</summary>
              <p>Demonstration only. No card details or money are involved.</p>
              <label>
                Outcome
                <select
                  value={simulation}
                  disabled={locked}
                  onChange={(e) => choose(e.target.value)}
                >
                  <option value="none">No simulation</option>
                  <option value="success">Simulate success</option>
                  <option value="failure">Simulate failure</option>
                </select>
              </label>
            </details>
          )}
        </form>
      </div>
    </div>
  );
}
