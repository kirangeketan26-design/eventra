import { createContext, useState, useContext, useEffect } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  Heart,
  MapPin,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Clock3,
} from "lucide-react";
import { motion } from "framer-motion";
import { when, money } from "../services/catalogue";

const Saved = createContext(null);
export const useSaved = () => useContext(Saved);
export function SavedProvider({ children }) {
  const [ids, set] = useState(() => {
    try {
      const values = JSON.parse(localStorage.getItem("saved-events") || "[]");
      return Array.isArray(values) ? values.filter(Number.isSafeInteger) : [];
    } catch {
      return [];
    }
  });
  function toggle(id) {
    const next = ids.includes(id)
      ? ids.filter((n) => n !== id)
      : [id, ...ids].slice(0, 100);
    set(next);
    try {
      localStorage.setItem("saved-events", JSON.stringify(next));
    } catch {
      /* Private windows can still save in memory. */
    }
  }
  return <Saved.Provider value={{ ids, toggle }}>{children}</Saved.Provider>;
}
export function Save({ event }) {
  const { ids, toggle } = useSaved();
  const saved = ids.includes(event.id);
  return (
    <button
      className="save-event"
      aria-pressed={saved}
      aria-label={(saved ? "Unsave " : "Save ") + event.title}
      onClick={() => toggle(event.id)}
    >
      <Heart fill={saved ? "currentColor" : "none"} />
    </button>
  );
}

export function Photo({ event, ...props }) {
  return (
    <img
      {...props}
      src={event.photo || "/programme/orchestra.jpg"}
      alt={event.image_alt || event.title}
      onError={(e) => {
        if (!e.currentTarget.src.endsWith("/programme/orchestra.jpg"))
          e.currentTarget.src = "/programme/orchestra.jpg";
      }}
    />
  );
}

export function SectionHeading({ title, to, label = "View all events" }) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      {to && (
        <Link to={to}>
          {label}
          <ArrowRight />
        </Link>
      )}
    </div>
  );
}
export function EventGrid({ events }) {
  return (
    <div className="event-grid">
      {events.map((event, i) => (
        <EventCard key={event.id} event={event} index={i} />
      ))}
    </div>
  );
}
export function EventCard({ event, index = 0 }) {
  const { pathname, search } = useLocation();
  return (
    <motion.article
      className="event-card"
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "80px" }}
      transition={{ duration: 0.46, delay: (index % 3) * 0.07 }}
    >
      <Link to={"/events/" + event.id} state={{ back: pathname + search }}>
        <div className="card-photo">
          <Photo event={event} loading="lazy" />
          <div className="day">
            {when(event, "day")}
            <span>{when(event, "month")}</span>
          </div>
        </div>
        <div className="card-info">
          <span className="tag">{event.category_name}</span>
          <h3>
            {event.title}
            <ArrowUpRight />
          </h3>
          <p>
            <MapPin />
            {event.venue}
          </p>
          <p>
            <Clock3 />
            {when(event, "weekday")}, {when(event)} · {when(event, "time")}
          </p>
          <div className="availability">
            <strong>{money(event.price)}</strong>
            <span>
              {event.available
                ? event.available + " seats left"
                : event.held
                  ? "Seats on hold"
                  : "Sold out"}
            </span>
          </div>
        </div>
      </Link>
      <Save event={event} />
    </motion.article>
  );
}
export function EventMeta({ event }) {
  return (
    <div className="event-meta">
      <span>
        <CalendarDays />
        {when(event, "weekday")}, {when(event)} · {when(event, "time")}
      </span>
      <span>
        <MapPin />
        {event.venue}
      </span>
    </div>
  );
}
export function Pager({ data }) {
  const [params, change] = useSearchParams();
  const page = Number(params.get("page") || 1);
  if (!data.previous && !data.next) return null;
  function move(offset) {
    const next = new URLSearchParams(params);
    next.set("page", page + offset);
    change(next);
  }
  return (
    <div className="pager">
      <button
        disabled={!data.previous}
        onClick={() => move(-1)}
        aria-label="Previous page"
      >
        <ChevronLeft />
      </button>
      Page {page} of {Math.ceil(data.count / 9)}
      <button
        disabled={!data.next}
        onClick={() => move(1)}
        aria-label="Next page"
      >
        <ChevronRight />
      </button>
    </div>
  );
}
export function Empty({ title, children }) {
  return (
    <section className="empty-state">
      <h2>{title}</h2>
      {children || (
        <Link className="pill" to="/events">
          Explore events <ArrowRight />
        </Link>
      )}
    </section>
  );
}
export function Pending({ resource }) {
  if (resource.error === 404) return <Empty title="This page is unavailable" />;
  if (resource.error)
    return (
      <Empty title="We couldn’t load this page">
        <p>{resource.message}</p>
        <button className="pill" onClick={resource.reload}>
          Try again
        </button>
        <Link to="/events">Clear filters</Link>
      </Empty>
    );
  return <div className="skeleton" role="status" aria-label="Loading" />;
}
export function useRefreshOnReturn(reload) {
  useEffect(() => {
    window.addEventListener("focus", reload);
    const timer = setInterval(() => {
      if (!document.hidden) reload();
    }, 60000);
    return () => {
      window.removeEventListener("focus", reload);
      clearInterval(timer);
    };
  }, [reload]);
}
