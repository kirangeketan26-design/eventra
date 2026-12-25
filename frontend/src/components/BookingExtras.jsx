import { useState } from "react";
import { authorized, errorText } from "../services/api";
import { useResource } from "../services/catalogue";
export function Calendar({ order }) {
  const [message, set] = useState("");
  async function download() {
    try {
      const { data } = await authorized({
        url: "bookings/" + order.public_id + "/calendar/",
        responseType: "blob",
      });
      const url = URL.createObjectURL(data),
        a = document.createElement("a");
      a.href = url;
      a.download = "eventra.ics";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      set(errorText(e));
    }
  }
  return (
    <>
      <button className="pill" onClick={download}>
        Add to calendar
      </button>
      {message && <p role="alert">{message}</p>}
    </>
  );
}
export function Reviews({ id, eligible = false }) {
  const data = useResource("events/" + id + "/reviews/");
  const [message, set] = useState(""),
    [busy, lock] = useState(false);
  async function send(e) {
    e.preventDefault();
    lock(true);
    const form = e.currentTarget;
    try {
      await authorized({
        url: "events/" + id + "/reviews/",
        method: "post",
        data: Object.fromEntries(new FormData(form)),
      });
      form.reset();
      data.reload();
      set("Thank you for your review.");
    } catch (e) {
      set(errorText(e));
    } finally {
      lock(false);
    }
  }
  return (
    <section className="policy" style={{ display: "block" }}>
      <h2>Attendee reviews</h2>
      {eligible && (
        <form className="fields" onSubmit={send}>
          <label>
            Rating
            <select name="rating">
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} stars
                </option>
              ))}
            </select>
          </label>
          <label>
            Feedback
            <textarea name="text" required maxLength={2000} />
          </label>
          <button className="pill" disabled={busy}>
            Submit review
          </button>
        </form>
      )}
      {message && <p role="status">{message}</p>}
      {data.data?.length === 0 && <p>No verified attendee reviews yet.</p>}
      {data.data?.map((r) => (
        <article
          key={r.id}
          style={{ padding: "16px 0", borderBottom: "1px solid #ddd" }}
        >
          <strong>{r.rating}/5 · Verified attendance</strong>
          <p style={{ whiteSpace: "pre-wrap" }}>{r.text}</p>
        </article>
      ))}
    </section>
  );
}
export function Promotions() {
  const resource = useResource("promotions/", true);
  const [message, set] = useState("");
  async function send(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    data.expires_at = new Date(data.expires_at).toISOString();
    try {
      await authorized({ url: "promotions/", method: "post", data });
      form.reset();
      resource.reload();
      set("Promotion created.");
    } catch (e) {
      set(errorText(e));
    }
  }
  async function toggle(row) {
    try {
      await authorized({
        url: "promotions/" + row.id + "/",
        method: "patch",
        data: { active: !row.active },
      });
      resource.reload();
    } catch (e) {
      set(errorText(e));
    }
  }
  return (
    <div className="wrap page">
      <h1>Promo codes</h1>
      <form className="fields" onSubmit={send}>
        <label>
          Code
          <input
            name="code"
            pattern="[A-Z0-9-]{1,32}"
            required
            placeholder="WELCOME10"
          />
        </label>
        <label>
          Discount percent
          <input name="percent" type="number" min="1" max="100" required />
        </label>
        <label>
          Expiry
          <input name="expires_at" type="datetime-local" required />
        </label>
        <label>
          Maximum uses
          <input name="limit" type="number" min="1" required />
        </label>
        <button className="pill">Create promotion</button>
      </form>
      {message && <p role="status">{message}</p>}
      {(resource.data?.results || resource.data || []).map((r) => (
        <article className="policy" key={r.id}>
          <strong>{r.code}</strong>
          <span>
            {r.percent}% off · {r.used}/{r.limit} used ·{" "}
            {new Date(r.expires_at).toLocaleString()}
          </span>
          <button onClick={() => toggle(r)}>
            {r.active ? "Disable" : "Enable"}
          </button>
        </article>
      ))}
    </div>
  );
}
export function Attendance({ order }) {
  const [message, set] = useState(
    order.attended_at ? "Attendance verified" : "",
  );
  async function verify() {
    try {
      await authorized({
        url: "bookings/" + order.public_id + "/attendance/",
        method: "post",
      });
      set("Attendance verified");
    } catch (e) {
      set(errorText(e));
    }
  }
  return (
    <>
      <button type="button" onClick={verify}>
        Verify attendance
      </button>
      {message && <p role="status">{message}</p>}
    </>
  );
}
