import { Attendance } from "../components/BookingExtras";
import { useState, useEffect, useRef } from "react";
import { ticketSeats } from "../seating/layout";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Download,
  Search,
  X,
  RefreshCw,
} from "lucide-react";
import { motion } from "framer-motion";
import { authorized, errorText } from "../services/api";
import { useAccount } from "../context/Account";
import { money, when, useResource } from "../services/catalogue";
import { Photo, Pager } from "../components/Catalogue";

export const stamp = (date) =>
  new Date(date).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });

export function Status({ order }) {
  return (
    <span className={"state " + order.status}>
      {order.status === "confirmed" ? "Confirmed" : "Cancelled"}
    </span>
  );
}
export function Progress({ event }) {
  return (
    <div className="occupancy">
      <span>
        {event.reserved} / {event.capacity}
      </span>
      <small>
        {event.occupancy === null ? "Closed" : event.occupancy + "%"}
      </small>
      <div>
        <motion.i
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.55 }}
          style={{ width: (event.occupancy || 0) + "%" }}
        />
      </div>
    </div>
  );
}
export function Pending({ resource }) {
  return resource.error ? (
    <div className="stub-msg" role="alert">
      <p>
        {resource.error === 404
          ? "This page is unavailable."
          : resource.message}
      </p>
      <button className="op-btn" onClick={resource.reload}>
        Retry
      </button>
    </div>
  ) : (
    <div className="skeleton" role="status" aria-label="Loading records" />
  );
}
export function Export({ q = "" }) {
  const { setNotice } = useAccount();
  const [busy, set] = useState(false);
  async function download() {
    set(true);
    try {
      const { data } = await authorized({
        url: "admin/reports/export/",
        params: { q },
        responseType: "blob",
      });
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "eventra-events.csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 15000);
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      set(false);
    }
  }
  return (
    <button className="op-btn" onClick={download} disabled={busy}>
      <Download />
      {busy ? "Exporting…" : "Export CSV"}
    </button>
  );
}

export function RecordSearch({ placeholder, extra }) {
  const [params, change] = useSearchParams();
  function submit(e) {
    e.preventDefault();
    const next = new URLSearchParams(params);
    const text = new FormData(e.currentTarget).get("q").trim();
    if (text) next.set("q", text);
    else next.delete("q");
    next.delete("page");
    change(next);
  }
  return (
    <form className="filters" role="search" onSubmit={submit}>
      <label>
        <Search />
        <input
          type="search"
          name="q"
          key={params.get("q") || ""}
          maxLength={150}
          defaultValue={params.get("q") || ""}
          aria-label={placeholder}
          placeholder={placeholder}
        />
      </label>
      {extra}
      <button className="op-btn">Search</button>
      {Array.from(params.keys()).some((k) => k !== "page" && k !== "id") && (
        <button type="button" className="clear" onClick={() => change({})}>
          Clear filters
        </button>
      )}
    </form>
  );
}

function BookingDialog({ id, close, reload }) {
  const dialog = useRef(null);
  const detail = useResource("admin/bookings/" + id + "/", true);
  const order = detail.data;
  const [confirming, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const { setNotice } = useAccount();
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  async function cancel() {
    setBusy(true);
    try {
      await authorized({ method: "post", url: "bookings/" + id + "/cancel/" });
      setNotice("Booking cancelled. Inventory updated.");
      reload();
      close();
    } catch (e) {
      fail(errorText(e));
      setConfirm(false);
      detail.reload();
      reload();
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      className="record-detail"
      aria-label="Booking details"
      ref={dialog}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      onClose={close}
    >
      <button
        className="dismiss"
        aria-label="Close details"
        onClick={close}
        disabled={busy}
      >
        <X />
      </button>
      {order ? (
        <>
          <Status order={order} />
          <h2>{order.event.title}</h2>
          <p>
            {order.event.venue} · {when(order.event)} ·{" "}
            {when(order.event, "time")}
          </p>
          <dl>
            {[
              ["Customer", order.customer.name],
              ["Email", order.customer.email],
              ["Booking ID", order.public_id],
              ["Reserved", stamp(order.created_at) + " IST"],
              ["Tickets", order.quantity + " × " + money(order.unit_price)],
              ["Seats", ticketSeats(order)],
              ["Attendance", <Attendance order={order} />],
              ["Booking value", money(order.total)],
              [
                "Payment",
                order.simulation_reference
                  ? "Simulation · " + order.simulation_reference
                  : "No payment collected",
              ],
              ...(order.cancelled_at
                ? [
                    ["Cancelled", stamp(order.cancelled_at) + " IST"],
                    ["Cancelled by", order.cancelled_by || "Unavailable"],
                  ]
                : []),
            ].map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {error && <p role="alert">{error}</p>}
          {order.can_cancel &&
            (confirming ? (
              <div className="confirm-box">
                <p>
                  Release all {order.quantity} tickets for {order.customer.name}
                  ? This cannot be undone.
                </p>
                <button
                  className="op-btn accent"
                  disabled={busy}
                  onClick={cancel}
                >
                  Confirm cancellation
                </button>
                <button
                  className="op-btn"
                  disabled={busy}
                  onClick={() => setConfirm(false)}
                >
                  Keep booking
                </button>
              </div>
            ) : (
              <button className="op-btn" onClick={() => setConfirm(true)}>
                Cancel booking
              </button>
            ))}
        </>
      ) : (
        <Pending resource={detail} />
      )}
    </dialog>
  );
}

function RecordPage({ kind, title, placeholder, columns }) {
  const [params, change] = useSearchParams();
  const id = kind === "bookings" ? params.get("id") : null;
  const filters = new URLSearchParams(params);
  filters.delete("id");
  const resource = useResource("admin/" + kind + "/?" + filters, true);
  const options = useResource(
    kind === "bookings" ? "admin/event-options/" : null,
    true,
  );
  const data = resource.data;
  function select(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "id") next.delete("page");
    change(next, { replace: key === "id" });
  }
  const extra =
    kind === "bookings" ? (
      <>
        <select
          aria-label="Event filter"
          value={params.get("event") || ""}
          onChange={(e) => select("event", e.target.value)}
        >
          <option value="">All events</option>
          {options.data?.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </select>
        <select
          aria-label="Status filter"
          value={params.get("status") || ""}
          onChange={(e) => select("status", e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </>
    ) : null;
  return (
    <>
      <div className="page-title">
        <div>
          <h1>{title}</h1>
          <p>
            {kind === "reports"
              ? "Current capacity and confirmed booking value per event."
              : kind === "users"
                ? "Registered customer accounts and reservation history."
                : "Review reservations and manage eligible cancellations."}
          </p>
        </div>
        {kind === "reports" ? (
          <Export q={params.get("q") || ""} />
        ) : (
          <button className="op-btn" onClick={resource.reload}>
            <RefreshCw />
            Refresh
          </button>
        )}
      </div>
      <section className="panel">
        <RecordSearch placeholder={placeholder} extra={extra} />
        {options.error && <Pending resource={options} />}
        {params.has("customer") && (
          <button
            className="filter-chip"
            onClick={() => select("customer", "")}
          >
            Customer #{params.get("customer")} <X />
          </button>
        )}
        {!data ? (
          <Pending resource={resource} />
        ) : (
          <>
            <p className="match-count" aria-live="polite">
              {data.count} {data.count === 1 ? "record" : "records"}
            </p>
            {data.results.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      {columns.map(([label]) => (
                        <th key={label}>{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.results.map((row) => (
                      <tr key={row.id || row.public_id}>
                        {columns.map(([label, render]) => (
                          <td key={label} data-label={label}>
                            {render(row, select)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="stub-msg">No records found.</p>
            )}
            <Pager data={data} />
          </>
        )}
      </section>
      {id && (
        <BookingDialog
          key={id}
          id={id}
          reload={resource.reload}
          close={() => select("id", "")}
        />
      )}
    </>
  );
}
export function Directory() {
  return (
    <RecordPage
      kind="users"
      title="Customers"
      placeholder="Search by name or email"
      columns={[
        [
          "Customer",
          (row) => (
            <>
              <strong>{row.name}</strong>
              <small>{row.email}</small>
            </>
          ),
        ],
        ["Joined (IST)", (row) => stamp(row.date_joined)],
        ["Status", (row) => (row.is_active ? "Active" : "Inactive")],
        ["Bookings", (row) => row.bookings],
        ["Confirmed", (row) => row.confirmed],
        ["Value", (row) => money(row.amount)],
        [
          "History",
          (row) => (
            <Link
              className="text-link"
              to={"/admin/bookings?customer=" + row.id}
            >
              Bookings <ArrowRight />
            </Link>
          ),
        ],
      ]}
    />
  );
}
export function OrderBrowser() {
  return (
    <RecordPage
      kind="bookings"
      title="Bookings"
      placeholder="Name, email, event or booking ID"
      columns={[
        [
          "Customer",
          (row) => (
            <>
              <strong>{row.customer.name}</strong>
              <small>{row.customer.email}</small>
            </>
          ),
        ],
        [
          "Event",
          (row) => (
            <>
              <strong>{row.event.title}</strong>
              <small>{stamp(row.created_at)} IST</small>
            </>
          ),
        ],
        ["Tickets", (row) => row.quantity],
        ["Value", (row) => money(row.total)],
        ["Status", (row) => <Status order={row} />],
        [
          "Details",
          (row, select) => (
            <button
              className="text-link"
              onClick={() => select("id", row.public_id)}
            >
              View <ChevronRight />
            </button>
          ),
        ],
      ]}
    />
  );
}
export function PerformanceReport() {
  return (
    <RecordPage
      kind="reports"
      title="Event reports"
      placeholder="Search events or venues"
      columns={[
        [
          "Event",
          (row) => (
            <Link className="record-name" to={"/manage/" + row.id}>
              <Photo event={row} />
              <span>
                {row.title}
                <small>{row.category_name}</small>
              </span>
            </Link>
          ),
        ],
        ["Date", (row) => when(row)],
        ["Confirmed", (row) => row.confirmed],
        ["Cancelled", (row) => row.cancelled],
        ["Occupancy", (row) => <Progress event={row} />],
        [
          "Available",
          (row) =>
            row.available + (row.held ? " · " + row.held + " on hold" : ""),
        ],
        ["Value", (row) => money(row.amount)],
        [
          "Orders",
          (row) => (
            <Link
              className="text-link"
              to={"/admin/bookings?event=" + row.id}
              aria-label={"View bookings for " + row.title}
            >
              <ArrowUpRight />
            </Link>
          ),
        ],
      ]}
    />
  );
}
