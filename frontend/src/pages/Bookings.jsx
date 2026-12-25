import { Calendar, Reviews } from "../components/BookingExtras";
import { useState, useRef } from "react";
import { ticketSeats } from "../seating/layout";
import {
  Link,
  NavLink,
  useParams,
  useSearchParams,
  useNavigate,
} from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  Check,
  Printer,
  Ticket,
  RotateCcw,
  LogOut,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useAccount } from "../context/Account";
import { authorized, errorText } from "../services/api";
import { money, useResource, when } from "../services/catalogue";
import {
  Photo,
  Pending,
  Empty,
  Pager,
  SectionHeading,
  EventMeta,
  useRefreshOnReturn,
} from "../components/Catalogue";
import "../styles/booking.css";
import "../styles/ticket.css";

const dateTime = (value) =>
  new Date(value).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
function TicketStatus({ order }) {
  return (
    <span className={"ticket-status " + order.status}>
      {order.status === "cancelled"
        ? "Cancelled"
        : order.can_cancel
          ? "Confirmed"
          : "Past event"}
    </span>
  );
}

function AccountTabs() {
  return (
    <div className="account-tabs">
      <NavLink to="/dashboard">Overview</NavLink>
      <NavLink to="/bookings" end>
        My bookings
      </NavLink>
      <NavLink to="/bookings/history">History</NavLink>
      <Link to="/profile">Profile</Link>
    </div>
  );
}

function Orders({ orders }) {
  return (
    <div className="order-list">
      {orders.map((order) => (
        <Link key={order.public_id} to={"/bookings/" + order.public_id}>
          <Photo event={order.event} />
          <div>
            <TicketStatus order={order} />
            <h3>{order.event.title}</h3>
            <p>
              {when(order.event)} · {when(order.event, "time")} ·{" "}
              {order.event.venue}
            </p>
          </div>
          <div className="order-price">
            {money(order.total)}
            <p>
              {order.quantity} {order.quantity === 1 ? "ticket" : "tickets"}
              {(order.seats?.length > 0 ||
                order.event.venue_template === "gallery") &&
                " · " + ticketSeats(order)}
            </p>
          </div>
          <ArrowUpRight />
        </Link>
      ))}
    </div>
  );
}

export function Dashboard() {
  const { user, signOut, setNotice } = useAccount();
  const summary = useResource("bookings/summary/", true);
  const navigate = useNavigate();
  useRefreshOnReturn(summary.reload);
  async function logout() {
    try {
      await signOut();
      navigate("/", { replace: true });
    } catch (e) {
      setNotice(errorText(e));
    }
  }
  const data = summary.data;
  return (
    <div className="wrap page account-page">
      <AccountTabs />
      <div className="welcome">
        <h1>
          Welcome, <em>{user.name.split(" ")[0]}</em>
        </h1>
        <button onClick={logout}>
          <LogOut />
          Sign out
        </button>
      </div>
      {!data ? (
        <Pending resource={summary} />
      ) : (
        <>
          <div className="statistics">
            {[
              ["All bookings", data.total],
              ["Upcoming", data.upcoming],
              ["Cancelled", data.cancelled],
            ].map(([label, n]) => (
              <div key={label}>
                {label}
                <strong>{n}</strong>
              </div>
            ))}
          </div>
          {data.next ? (
            <Link to={"/bookings/" + data.next.public_id} className="spotlight">
              <Photo event={data.next.event} />
              <div>
                <p className="eyebrow">Your next event</p>
                <h2>{data.next.event.title}</h2>
                <EventMeta event={data.next.event} />
                <span>
                  View ticket <ArrowRight />
                </span>
              </div>
            </Link>
          ) : (
            <Empty title="Plan your next evening" />
          )}
          {data.recent.length > 0 && (
            <section className="collection">
              <SectionHeading title="Recent bookings" />
              <Orders orders={data.recent} />
            </section>
          )}
        </>
      )}
    </div>
  );
}

export function Bookings({ history = false }) {
  const [query] = useSearchParams();
  const data = useResource(
    "bookings/?view=" +
      (history ? "history" : "upcoming") +
      "&page=" +
      (Number(query.get("page")) || 1),
    true,
  );
  useRefreshOnReturn(data.reload);
  return (
    <div className="wrap page account-page">
      <AccountTabs />
      <h1>{history ? "Booking history" : "My bookings"}</h1>
      <p>
        {history
          ? "Past events and cancelled reservations."
          : "Upcoming confirmed reservations."}
      </p>
      {!data.data ? (
        <Pending resource={data} />
      ) : data.data.count ? (
        <>
          <Orders orders={data.data.results} />
          <Pager data={data.data} />
        </>
      ) : (
        <Empty
          title={history ? "No past bookings yet" : "No upcoming bookings"}
        />
      )}
    </div>
  );
}

function CancelDialog({ order, reload }) {
  const dialog = useRef(null);
  const [busy, lock] = useState(false);
  const [error, fail] = useState("");
  const { setNotice } = useAccount();
  const navigate = useNavigate();
  async function cancel() {
    lock(true);
    try {
      await authorized({
        method: "post",
        url: "bookings/" + order.public_id + "/cancel/",
      });
      dialog.current?.close();
      setNotice("Reservation cancelled. Your tickets have been released.");
      navigate("/bookings/history", { replace: true });
    } catch (e) {
      fail(errorText(e));
      if (e.response?.status === 409) {
        setNotice(errorText(e));
        reload();
      }
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <button
        className="cancel-order"
        onClick={() => dialog.current.showModal()}
      >
        Cancel booking
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="confirm-cancel"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <div className="info">
          <h2 id="confirm-cancel">Cancel this booking?</h2>
          <p>
            This will release {order.quantity}{" "}
            {order.quantity === 1 ? "ticket" : "tickets"} for{" "}
            {order.event.title}. This action can’t be undone.
          </p>
          {error && <p role="alert">{error}</p>}
          <button className="pill" disabled={busy} onClick={cancel}>
            Yes, cancel booking
          </button>
          <button
            className="keep"
            disabled={busy}
            onClick={() => dialog.current.close()}
          >
            Keep tickets
          </button>
        </div>
      </dialog>
    </>
  );
}

// Fine interlocking lines mimic engraved foil without a raster image.
function Foil() {
  return (
    <svg
      className="ticket-foil"
      aria-hidden="true"
      viewBox="-160 -160 320 320"
      fill="none"
      stroke="currentColor"
      strokeWidth=".75"
    >
      {Array.from({ length: 46 }, (_, i) => (
        <ellipse
          key={i}
          rx="151"
          ry="67"
          transform={"rotate(" + (i * 180) / 46 + ")"}
        />
      ))}
    </svg>
  );
}

export function Admission({ confirmation = false }) {
  const [replay, playAgain] = useState(0);
  const { id } = useParams();
  const result = useResource("bookings/" + id + "/", true);
  useRefreshOnReturn(result.reload);
  const order = result.data;
  if (!order)
    return (
      <div className="wrap page">
        <Pending resource={result} />
      </div>
    );
  const event = order.event;
  const celebrate = confirmation && order.can_cancel;
  const link = window.location.origin + "/bookings/" + order.public_id;
  return (
    <div className="wrap page pass-page">
      <Link
        className="return"
        to={order.can_cancel ? "/bookings" : "/bookings/history"}
      >
        <ArrowLeft />
        {order.can_cancel ? "My bookings" : "Booking history"}
      </Link>
      {celebrate ? (
        <div className="success">
          <div className="success-seal">
            <Check aria-hidden="true" />
          </div>
          <h1>Booking confirmed</h1>
          <p>Your ticket is saved in My bookings.</p>
        </div>
      ) : (
        <h1>Booking details</h1>
      )}
      <div className="ticket-stage">
        <article
          className={"admission-pass" + (celebrate ? " revealing" : "")}
          key={replay}
          aria-label="Admission ticket"
        >
          <div className="pass-body">
            <Foil />
            <div className="pass-brand">
              <img src="/mark.svg" alt="" />
              ÉVENTRA <TicketStatus order={order} />
            </div>
            <h2>{event.title}</h2>
            <EventMeta event={event} />
            <div className="ticket-data">
              <div>
                Tickets<strong>{order.quantity}</strong>
              </div>
              {(order.seats?.length > 0 ||
                order.event.venue_template === "gallery") && (
                <div>
                  {order.event.venue_template === "gallery"
                    ? "Admission"
                    : "Seats"}
                  <strong>{ticketSeats(order)}</strong>
                </div>
              )}
              <div>
                Unit price<strong>{money(order.unit_price)}</strong>
              </div>
              <div>
                Total<strong>{money(order.total)}</strong>
              </div>
            </div>
            <p>Venue time zone · {event.timezone}</p>
          </div>
          <div className="ticket-hinge">
            <div className="stub-cover" aria-hidden="true">
              <Foil />
              <img src="/mark.svg" alt="" />
              <span>ÉVENTRA</span>
            </div>
            <div className="pass-stub">
              {order.can_cancel ? (
                <QRCodeSVG
                  size={125}
                  value={link}
                  title="Link to this private booking"
                />
              ) : (
                <Ticket />
              )}
              <p>Booking ID</p>
              <code>{order.public_id}</code>
            </div>
          </div>
        </article>
      </div>
      {celebrate && (
        <button
          type="button"
          className="replay-reveal"
          onClick={() => playAgain((n) => n + 1)}
        >
          <RotateCcw /> Replay reveal
        </button>
      )}
      <div className="pass-notes">
        <p>Reserved {dateTime(order.created_at)} · No payment collected</p>
        {order.simulation_reference && (
          <p>Simulated payment successful · {order.simulation_reference}</p>
        )}
        {order.cancelled_at && <p>Cancelled {dateTime(order.cancelled_at)}</p>}
        {order.can_cancel && (
          <p>
            Cancel before {when(event)} at {when(event, "time")} (
            {event.timezone}). The QR code opens this booking after sign-in.
          </p>
        )}
      </div>
      <div className="pass-actions">
        {order.status === "confirmed" && <Calendar order={order} />}
        <button className="pill" onClick={() => window.print()}>
          <Printer />
          Print or save PDF
        </button>
        {order.can_cancel && (
          <CancelDialog order={order} reload={result.reload} />
        )}
      </div>
      <Reviews id={event.id} eligible={!!order.attended_at} />
    </div>
  );
}
