import { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { useAccount } from "../context/Account";
import { authorized } from "../services/api";
import { useResource, money, when, fieldError } from "../services/catalogue";
import { Photo, Pending, EventMeta } from "../components/Catalogue";
import "../styles/booking.css";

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
  const { user, setNotice } = useAccount();
  // Clear an account toast before it can cover the order review.
  useEffect(() => {
    setNotice("");
  }, [setNotice]);
  const event = useResource("events/" + id + "/");
  return (
    <Order
      key={user.id + ":" + id}
      storageKey={"reservation:" + user.id + ":" + id}
      resource={event}
    />
  );
}

function Order({ resource, storageKey }) {
  const navigate = useNavigate();
  const event = resource.data;
  const [pending, hold] = useState(() => recover(storageKey));
  const [quantity, change] = useState(pending?.quantity || 1);
  const [simulation, choose] = useState(pending?.simulation || "none");
  const [busy, lock] = useState(false);
  const [error, fail] = useState("");
  const [review, reviewAgain] = useState(false);
  const locked = busy || !!pending;
  const valid =
    event &&
    Number.isInteger(quantity) &&
    quantity >= 1 &&
    quantity <= event.available;

  async function confirmOrder(e) {
    e.preventDefault();
    if (busy || (!pending && !valid)) return;
    const order = pending || {
      event_id: event.id,
      unit_price: event.price,
      expected_start: event.starts_at,
      quantity,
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
  const price = pending?.unit_price || event.price;
  // Calculate the display total in paise. PostgreSQL stores the authoritative total.
  const total =
    valid || pending
      ? money((Math.round(Number(price) * 100) * quantity) / 100)
      : "—";
  return (
    <div className="wrap page checkout">
      <Link className="return" to={"/events/" + event.id}>
        <ArrowLeft />
        Event details
      </Link>
      <h1>Reserve tickets</h1>
      <form className="checkout-grid" onSubmit={confirmOrder}>
        <div>
          <article className="order-event">
            <Photo event={event} />
            <div>
              <p className="tag">{event.category_name}</p>
              <h2>{event.title}</h2>
              <EventMeta event={event} />
            </div>
          </article>
          <div className="quantity">
            <div>
              <h3>Tickets</h3>
              <p>
                {event.available} available · {money(price)} each
              </p>
            </div>
            <div className="stepper">
              <button
                type="button"
                aria-label="Remove ticket"
                disabled={locked || quantity <= 1}
                onClick={() => change(quantity - 1)}
              >
                <Minus />
              </button>
              <input
                aria-label="Ticket quantity"
                type="number"
                disabled={locked}
                min="1"
                max={event.available}
                required
                value={quantity}
                onChange={(e) =>
                  change(e.target.value === "" ? "" : Number(e.target.value))
                }
              />
              <button
                type="button"
                aria-label="Add ticket"
                disabled={locked || quantity >= event.available}
                onClick={() => change(Number(quantity) + 1)}
              >
                <Plus />
              </button>
            </div>
          </div>
          {!valid && !pending && (
            <p role="alert">
              {event.available
                ? "Choose a whole quantity up to " + event.available + "."
                : "This event has sold out."}
            </p>
          )}
          <div className="policy">
            <ShieldCheck />
            <div>
              <h3>Cancellation policy</h3>
              <p>
                You can cancel your entire reservation until {when(event)} at{" "}
                {when(event, "time")} ({event.timezone}). After the performance
                starts, cancellations close.
              </p>
            </div>
          </div>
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
        </div>
        <aside className="summary">
          <h3>Reservation summary</h3>
          <p className="cost">
            <span>
              <Ticket /> {quantity || 0} × {money(price)}
            </span>
            {total}
          </p>
          <div className="cost" aria-live="polite">
            Total <b>{total}</b>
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
        </aside>
      </form>
    </div>
  );
}
