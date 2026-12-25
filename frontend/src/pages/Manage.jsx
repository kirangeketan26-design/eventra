import Venue from "../seating/Venue";
import { previewMap, venues } from "../seating/layout";
import "../seating/seating.css";
import { useEffect, useState } from "react";
import {
  Link,
  useParams,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { useAccount } from "../context/Account";
import { authorized } from "../services/api";
import {
  fieldError,
  localInput,
  useResource,
  when,
  money,
} from "../services/catalogue";
import { Photo, Pending, Pager, SectionHeading } from "../components/Catalogue";
import { RecordSearch } from "../admin/Records";

function Categories({ resource, expanded = false }) {
  const [editing, set] = useState(null);
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const { setNotice } = useAccount();
  async function change(method, id, name) {
    if (
      method === "delete" &&
      !confirm("Delete this category? Categories in use cannot be removed.")
    )
      return;
    lock(true);
    fail("");
    try {
      await authorized({
        method,
        url: "categories/" + (id ? id + "/" : ""),
        data: name ? { name } : undefined,
      });
      set(null);
      resource.reload();
      setNotice("Categories updated.");
    } catch (e) {
      fail(fieldError(e));
    } finally {
      lock(false);
    }
  }
  return (
    <details className="category-manager" open={expanded || undefined}>
      <summary>Manage categories</summary>
      {error && <p role="alert">{error}</p>}
      <form
        key={editing?.id || 0}
        className="category-form"
        onSubmit={(e) => {
          e.preventDefault();
          const input = e.currentTarget.elements.name;
          change(editing ? "patch" : "post", editing?.id, input.value.trim());
          if (!editing) input.value = "";
        }}
      >
        <input
          name="name"
          pattern=".*\S.*"
          maxLength={80}
          aria-label="Category name"
          required
          placeholder="Category name"
          defaultValue={editing?.name}
        />
        <button disabled={busy} className="pill">
          {editing ? "Rename" : "Add category"}
        </button>
        {editing && (
          <button type="button" onClick={() => set(null)}>
            Cancel
          </button>
        )}
      </form>
      <div className="category-rows">
        {resource.data.map((c) => (
          <div key={c.id}>
            {c.name}
            <button
              disabled={busy}
              aria-label={"Rename " + c.name}
              onClick={() => set(c)}
            >
              <Pencil />
            </button>
            <button
              disabled={busy}
              aria-label={"Delete " + c.name}
              onClick={() => change("delete", c.id)}
            >
              <Trash2 />
            </button>
          </div>
        ))}
      </div>
    </details>
  );
}

export function CategoryPage() {
  const categories = useResource("categories/");
  return (
    <div className="wrap page manage">
      <div className="page-title">
        <div>
          <h1>Categories</h1>
          <p>Organize the event catalogue.</p>
        </div>
      </div>
      {categories.data ? (
        <Categories resource={categories} expanded />
      ) : (
        <Pending resource={categories} />
      )}
    </div>
  );
}

export function Manage() {
  const [params] = useSearchParams();
  const list = useResource(
    "events/?manage=true&page=" +
      (Number(params.get("page")) || 1) +
      "&q=" +
      encodeURIComponent(params.get("q") || ""),
    true,
  );
  const categories = useResource("categories/");
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const { setNotice } = useAccount();
  const navigate = useNavigate();
  async function change(event, remove = false) {
    const action = remove
      ? "Delete permanently"
      : event.active
        ? "Deactivate"
        : "Publish";
    if (!confirm(action + " “" + event.title + "”?")) return;
    fail("");
    lock(true);
    try {
      await authorized({
        url: "events/" + event.id + "/",
        method: remove ? "delete" : "patch",
        data: remove ? undefined : { active: !event.active },
      });
      if (remove && list.data.results.length === 1 && list.data.previous)
        navigate("/manage");
      else list.reload();
      setNotice(
        remove
          ? "Event deleted."
          : event.active
            ? "Event deactivated."
            : "Event published.",
      );
    } catch (e) {
      fail(fieldError(e));
    } finally {
      lock(false);
    }
  }
  return (
    <div className="wrap page manage">
      <h1>Manage events</h1>
      <Link to="/manage/new" className="pill">
        New event <Plus />
      </Link>
      {categories.data ? (
        <Categories resource={categories} />
      ) : (
        <Pending resource={categories} />
      )}
      {error && <p role="alert">{error}</p>}
      <RecordSearch placeholder="Search events or venues" />
      {list.data ? (
        <>
          <SectionHeading title={list.data.count + " events"} />
          {list.data.results.map((event) => (
            <article key={event.id} className="staff-row">
              <Photo event={event} />
              <div>
                <h3>{event.title}</h3>
                <p>
                  {when(event)} · {event.available}/{event.capacity} seats left
                  · {money(event.price)}
                </p>
                <span className="tag">
                  {new Date(event.starts_at) <= new Date()
                    ? "Past"
                    : event.active
                      ? "Published"
                      : "Draft"}
                </span>
              </div>
              <div className="staff-actions">
                <Link to={"/manage/" + event.id}>Edit</Link>
                <Link to={"/admin/bookings?event=" + event.id}>Bookings</Link>
                <button disabled={busy} onClick={() => change(event)}>
                  {event.active ? "Deactivate" : "Publish"}
                </button>
                <button
                  disabled={busy}
                  onClick={() => change(event, true)}
                  aria-label={"Delete " + event.title}
                >
                  <Trash2 />
                </button>
              </div>
            </article>
          ))}
          <Pager data={list.data} />
        </>
      ) : (
        <Pending resource={list} />
      )}
    </div>
  );
}

export function Editor() {
  const { id } = useParams();
  const details = useResource(
    id ? "events/" + id + "/?manage=true" : null,
    true,
  );
  const categories = useResource("categories/");
  if (!categories.data || (id && !details.data))
    return (
      <div className="wrap page">
        <Pending resource={!categories.data ? categories : details} />
      </div>
    );
  return (
    <EventForm key={id} categories={categories.data} event={details.data} />
  );
}

function EventForm({ event, categories }) {
  const [photo, setPhoto] = useState("");
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const [preview, update] = useState(event || {});
  const [tour, showTour] = useState(null);
  function previewVenue() {
    const type = preview.venue_template || "opera";
    const count =
      Math.max(0, Number(preview.capacity)) ||
      (type === "stadium" ? 24000 : venues[type][3] || 80);
    const map = previewMap(
      type,
      Math.min(count, type === "stadium" ? 24000 : count),
      event?.row_width,
    );
    showTour({
      event: {
        ...preview,
        price: preview.price || 0,
        venue_template: type,
        photo: photo || preview.photo,
      },
      map,
    });
    requestAnimationFrame(() =>
      document
        .getElementById("venue-preview")
        ?.scrollIntoView({ block: "center" }),
    );
  }
  const { setNotice } = useAccount();
  const navigate = useNavigate();
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo);
    },
    [photo],
  );
  function onChange(e) {
    const { name, value, files } = e.target;
    showTour(null);
    if (name === "image")
      setPhoto(files?.[0] ? URL.createObjectURL(files[0]) : "");
    else update((old) => ({ ...old, [name]: value }));
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    if (form.get("image").size > 6 * 1024 * 1024)
      return fail("Choose an image under 6 MB.");
    if (!form.get("image").size) form.delete("image");
    for (const key of ["active", "featured"])
      form.set(key, String(form.has(key)));
    if (
      event?.active &&
      form.get("active") === "false" &&
      !confirm("Deactivate this event?")
    )
      return;
    lock(true);
    fail("");
    try {
      await authorized({
        url: "events/" + (event ? event.id + "/" : ""),
        method: event ? "patch" : "post",
        data: form,
      });
      setNotice(
        form.get("active") === "true" ? "Event published." : "Draft saved.",
      );
      navigate("/manage");
    } catch (e) {
      fail(fieldError(e));
      lock(false);
    }
  }
  return (
    <div className="wrap page editor">
      <Link className="return" to="/manage">
        <ArrowLeft />
        Manage events
      </Link>
      <h1>{event ? "Edit event" : "New event"}</h1>
      <form onSubmit={submit} onChange={onChange}>
        <div className="fields">
          <label>
            Title
            <input
              required
              name="title"
              maxLength={200}
              defaultValue={event?.title}
            />
          </label>
          <label>
            Category
            <select
              aria-label="Category"
              name="category"
              required
              defaultValue={event?.category || ""}
            >
              <option value="">Choose category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="span">
            Venue and city
            <input
              required
              name="venue"
              maxLength={200}
              defaultValue={event?.venue}
            />
          </label>
          <label>
            Venue layout
            <select
              name="venue_template"
              defaultValue={event?.venue_template || "opera"}
            >
              {Object.entries(venues).map(([key, [label]]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="pill" onClick={previewVenue}>
            Preview venue in 3D
          </button>
          <label>
            Local start
            <input
              required
              type="datetime-local"
              name="local_start"
              defaultValue={event ? localInput(event) : ""}
            />
          </label>
          <label>
            Time zone
            <input
              list="zones"
              required
              name="timezone"
              defaultValue={event?.timezone || "Asia/Kolkata"}
            />
            <datalist id="zones">
              {[
                "UTC",
                "Asia/Kolkata",
                ...Intl.supportedValuesOf("timeZone"),
              ].map((z) => (
                <option value={z} key={z} />
              ))}
            </datalist>
          </label>
          <label>
            Price (₹)
            <input
              required
              type="number"
              step=".01"
              min="0"
              max="99999999.99"
              name="price"
              defaultValue={event?.price}
            />
          </label>
          <label>
            Capacity
            <input
              type="number"
              required
              min="0"
              max="2147483647"
              name="capacity"
              defaultValue={event?.capacity}
            />
          </label>
          <label className="span">
            Description
            <textarea
              required
              rows={5}
              maxLength={8000}
              name="description"
              defaultValue={event?.description}
            />
          </label>
          <label className="span">
            Attendance guidelines
            <textarea
              rows={3}
              maxLength={3000}
              name="guidelines"
              defaultValue={event?.guidelines}
            />
          </label>
          <label className="span">
            Event image (JPEG, PNG or WebP, up to 6 MB)
            <input
              type="file"
              name="image"
              accept="image/jpeg,image/png,image/webp"
            />
          </label>
          <label className="span">
            Image description
            <input
              name="image_alt"
              maxLength={180}
              defaultValue={event?.image_alt}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              name="featured"
              defaultChecked={event?.featured}
            />
            Feature on homepage
          </label>
          <label className="check">
            <input
              type="checkbox"
              name="active"
              defaultChecked={event?.active}
            />
            Publish event
          </label>
          {error && (
            <p role="alert" className="span">
              {error}
            </p>
          )}
          <button className="pill" disabled={busy}>
            {busy ? "Saving…" : "Save event"}
          </button>
        </div>
        <aside className="summary">
          <p className="tag">Preview</p>
          <Photo event={{ ...preview, photo: photo || preview.photo }} />
          <h2>{preview.title || "Untitled event"}</h2>
          <p>{preview.venue}</p>
          <p>
            {preview.local_start?.replace("T", " ") ||
              (event && localInput(event).replace("T", " "))}
          </p>
          <p>{money(preview.price || 0)}</p>
          <p>{preview.description}</p>
        </aside>
      </form>
      {tour && (
        <div id="venue-preview" className="admin-venue">
          <Venue
            key={tour.event.venue_template}
            demo
            event={tour.event}
            inventory={{
              map: tour.map,
              section: tour.map.section,
              showSection: (n) => {
                const size =
                  tour.map.venue_template === "stadium"
                    ? 500
                    : venues[tour.map.venue_template][3] || 20 * tour.map.width;
                showTour({
                  ...tour,
                  map: {
                    ...tour.map,
                    section: n,
                    first: (n - 1) * size + 1,
                    last: Math.min(tour.map.capacity, n * size),
                  },
                });
              },
            }}
          />
        </div>
      )}
    </div>
  );
}
