import { Reviews } from "../components/BookingExtras";
import { useLocation, useParams, Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Box, Copy, Mail, MapPin } from "lucide-react";
import {
  Photo,
  Save,
  EventMeta,
  SectionHeading,
  EventGrid,
  Pending,
  Empty,
  useRefreshOnReturn,
} from "../components/Catalogue";
import { useResource, money } from "../services/catalogue";
import { useAccount } from "../context/Account";
import { support } from "../components/SiteFrame";
import { useState } from "react";
import { api, errorText } from "../services/api";

function ContactForm() {
  const [status, set] = useState("");
  async function send(e) {
    e.preventDefault();
    const form = e.currentTarget;
    set("Sending…");
    try {
      const response = await api.post(
        "contact/",
        Object.fromEntries(new FormData(form)),
      );
      form.reset();
      set(
        response.data.local
          ? "Your message was saved in the local development inbox."
          : "Message sent.",
      );
    } catch (error) {
      set(errorText(error));
    }
  }
  return (
    <form className="fields" onSubmit={send}>
      <label className="span">
        Your email
        <input name="email" type="email" required maxLength={254} />
      </label>
      <label className="span">
        Message
        <textarea name="message" rows="4" required maxLength={2000} />
      </label>
      <button className="pill span" disabled={status === "Sending…"}>
        Send message <Mail />
      </button>
      <p role="status" className="span">
        {status}
      </p>
    </form>
  );
}

export function Details() {
  const { id } = useParams();
  const { state } = useLocation();
  const { setNotice } = useAccount();
  const details = useResource("events/" + id + "/");
  const event = details.data;
  const related = useResource(
    event ? "events/?category=" + event.category : null,
  );
  useRefreshOnReturn(details.reload);
  if (!event)
    return (
      <div className="wrap page">
        <Pending resource={details} />
      </div>
    );
  const more = related.data?.results
    .filter((item) => item.id !== event.id)
    .slice(0, 3);
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setNotice("Link copied.");
    } catch {
      setNotice("Copy the link from your address bar.");
    }
  }
  return (
    <div className="wrap details">
      <Link className="return" to={state?.back || "/events"}>
        <ArrowLeft /> {state?.back === "/" ? "Home" : "Back to events"}
      </Link>
      <div className="banner">
        <Photo event={event} />
        <Save event={event} />
      </div>
      <div className="detail-columns">
        <article>
          <p className="tag">{event.category_name}</p>
          <h1>{event.title}</h1>
          <EventMeta event={event} />
          <h2>About the event</h2>
          <p>{event.description}</p>
          {event.guidelines && (
            <>
              <h2>Before you go</h2>
              <p>{event.guidelines}</p>
            </>
          )}
          <div className="inline-actions">
            <button onClick={copy}>
              <Copy /> Copy link
            </button>
            <a
              href={
                "https://www.google.com/maps/search/?api=1&query=" +
                encodeURIComponent(event.venue)
              }
              target="_blank"
              rel="noreferrer"
            >
              <MapPin /> View map
            </a>
          </div>
        </article>
        <aside className="summary">
          <p>Per ticket</p>
          <strong>{money(event.price)}</strong>
          <p>
            {event.available
              ? event.available +
                " of " +
                event.capacity +
                (event.venue_template === "gallery"
                  ? " tickets available"
                  : " seats available")
              : event.held
                ? "Remaining seats are on hold"
                : "Sold out"}
          </p>
          {event.available || event.held ? (
            <Link className="pill" to={"/events/" + event.id + "/book"}>
              {event.available ? "Book now" : "Review seats"} <ArrowRight />
            </Link>
          ) : (
            <button className="pill" disabled>
              Sold out
            </button>
          )}
          <Link className="preview-link" to={"/events/" + event.id + "/seats"}>
            <Box />
            {event.venue_template === "gallery"
              ? "Tour gallery in 3D"
              : "Preview seats in 3D"}
          </Link>
        </aside>
      </div>
      <Reviews id={event.id} />
      {more?.length > 0 && (
        <section className="collection">
          <SectionHeading title="You may also like" />
          <EventGrid events={more} />
        </section>
      )}
    </div>
  );
}

export function Information({ contact = false }) {
  return (
    <div className="wrap page information">
      <article>
        <p className="tag">{contact ? "Contact us" : "About ÉVENTRA"}</p>
        <h1>{contact ? "How can we help?" : "The art of being there."}</h1>
        {contact ? (
          <>
            <p>
              For questions about a venue, accessibility or a reservation,
              include the event name and date in your email. Never send a
              password or payment details.
            </p>
            {support && <a href={"mailto:" + support}>{support}</a>}
            <ContactForm />
          </>
        ) : (
          <>
            <p>
              ÉVENTRA is a guide to live experiences across India. Discover a
              chamber concert in Mumbai, an exhibition in Delhi or a small
              dinner in Jaipur.
            </p>
            <p>
              Search by venue, date or category. Save performances to your
              browser and see times in the venue’s local time zone.
            </p>
            <Link className="pill" to="/events">
              Explore events
              <ArrowRight />
            </Link>
          </>
        )}
      </article>
      <img
        src={contact ? "/programme/gallery.jpg" : "/programme/orchestra.jpg"}
        alt={
          contact
            ? "An exhibition space"
            : "An orchestra performing in a theatre"
        }
      />
    </div>
  );
}
export function NotFound() {
  return (
    <Empty title="404 · Page not found">
      <Link className="pill" to="/">
        Return home
      </Link>
    </Empty>
  );
}
