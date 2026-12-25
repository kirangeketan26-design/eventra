import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  Search,
  CalendarDays,
  LayoutGrid,
  Box,
  X,
  Music2,
  Drama,
  Utensils,
  Palette,
  Mic,
  BriefcaseBusiness,
  PartyPopper,
  Wine,
} from "lucide-react";
import { useResource, when, money } from "../services/catalogue";
import {
  Photo,
  SectionHeading,
  EventGrid,
  EventMeta,
  Pager,
  Pending,
  Empty,
  useSaved,
  useRefreshOnReturn,
} from "../components/Catalogue";

const icons = {
  "Music & Concerts": Music2,
  "Art & Culture": Drama,
  "Food & Dining": Utensils,
  Workshops: Palette,
  "Comedy Shows": Mic,
  Business: BriefcaseBusiness,
  Festivals: PartyPopper,
  Nightlife: Wine,
};

function Hero({ events }) {
  const [index, set] = useState(0);
  const reduced = useReducedMotion();
  const current = events[index] ? index : 0;
  const event = events[current];
  if (!event)
    return (
      <div className="hero">
        <div className="wrap">
          <h1>
            New dates <em>coming soon</em>
          </h1>
        </div>
      </div>
    );
  const split = event.title.lastIndexOf(" ");
  const step = (delta) =>
    set((current + delta + events.length) % events.length);
  return (
    <section className="hero" aria-label="Featured performances">
      <AnimatePresence initial={false}>
        <motion.div
          key={event.id}
          className="hero-frame"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.75 }}
        >
          <Photo event={event} fetchPriority="high" />
        </motion.div>
      </AnimatePresence>
      <div className="hero-shade" />
      <div className="wrap hero-inner">
        <motion.div
          key={event.id}
          aria-live="polite"
          className="hero-copy"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.56, ease: [0.16, 1, 0.3, 1] }}
        >
          <p className="eyebrow">
            {event.venue_template === "stadium"
              ? "Featured event · Demo"
              : "Featured event"}
          </p>
          <h1 className={event.title.length > 25 ? "long-title" : ""}>
            {split > 0 ? (
              <>
                {event.title.slice(0, split)}{" "}
                <em>{event.title.slice(split + 1)}</em>
              </>
            ) : (
              event.title
            )}
          </h1>
          <EventMeta event={event} />
          <div className="hero-actions">
            <Link
              to={"/events/" + event.id}
              className="pill light"
              state={{ back: "/" }}
            >
              View event <ArrowUpRight />
            </Link>
            {event.venue_template === "stadium" && (
              <Link
                className="stadium-preview"
                to={"/events/" + event.id + "/seats"}
                aria-label="Explore stadium in 3D"
              >
                <Box aria-hidden="true" />
                <span>Explore stadium in </span>3D
              </Link>
            )}
          </div>
        </motion.div>
        {events.length > 1 && (
          <div className="hero-controls">
            <div className="counter">
              0{current + 1}
              <span className="track">
                <motion.span
                  style={{ width: 100 / events.length + "%" }}
                  animate={{ x: current * 100 + "%" }}
                />
              </span>
              <span>0{events.length}</span>
            </div>
            <button aria-label="Previous event" onClick={() => step(-1)}>
              <ArrowLeft />
            </button>
            <button aria-label="Next event" onClick={() => step(1)}>
              <ArrowRight />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function SearchBar({ categories, initial }) {
  const navigate = useNavigate();
  const [day, setDay] = useState(initial.get("date") || "");
  function search(e) {
    e.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(e.currentTarget))
      if (value.trim()) params.set(key, value.trim());
    if (initial.has("sort")) params.set("sort", initial.get("sort"));
    navigate("/events?" + params);
  }
  return (
    <form className="finder" role="search" onSubmit={search}>
      <label>
        <Search />
        <input
          type="search"
          name="q"
          aria-label="Search events or venues"
          maxLength={200}
          defaultValue={initial.get("q") || ""}
          placeholder="Search events or venues"
        />
      </label>
      <label className="select-field">
        <LayoutGrid />
        <select
          aria-label="Category"
          name="category"
          defaultValue={initial.get("category") || ""}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option value={c.id} key={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <ChevronDown />
      </label>
      <label className="select-field date-filter">
        <CalendarDays />
        {day
          ? new Date(day + "T12:00").toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : "Any date"}
        <input
          type="date"
          name="date"
          aria-label="Event date"
          value={day}
          onChange={(e) => setDay(e.target.value)}
          onClick={(e) => e.target.showPicker?.()}
        />
        {day ? (
          <button
            type="button"
            aria-label="Clear date"
            onClick={(e) => {
              e.preventDefault();
              setDay("");
            }}
          >
            <X />
          </button>
        ) : (
          <ChevronDown />
        )}
      </label>
      <button className="pill search-btn">
        Find events <Search />
      </button>
    </form>
  );
}

export function Home() {
  const programme = useResource("events/programme/");
  const categories = useResource("categories/");
  useRefreshOnReturn(programme.reload);
  if (!programme.data)
    return (
      <div className="initial-load">
        <Pending resource={programme} />
      </div>
    );
  const { highlights, picks, upcoming } = programme.data;
  return (
    <>
      <Hero events={highlights} />
      <div className="wrap">
        {categories.data ? (
          <SearchBar
            initial={new URLSearchParams()}
            categories={categories.data}
          />
        ) : (
          <Pending resource={categories} />
        )}
        {picks.length > 0 && (
          <section className="collection">
            <SectionHeading title="Curated picks" to="/events" />
            <EventGrid events={picks} />
          </section>
        )}
        {categories.data?.length > 0 && (
          <section className="collection categories">
            <SectionHeading title="Browse by category" />
            <div className="category-links">
              {categories.data.map((category) => {
                const Icon = icons[category.name] || LayoutGrid;
                return (
                  <Link
                    to={"/events?category=" + category.id}
                    key={category.id}
                  >
                    <Icon />
                    {category.name}
                    <ArrowUpRight />
                  </Link>
                );
              })}
            </div>
          </section>
        )}
        {highlights[1] && (
          <Link className="spotlight" to={"/events/" + highlights[1].id}>
            <Photo event={highlights[1]} loading="lazy" />
            <div>
              <p className="eyebrow">In the spotlight</p>
              <h2>{highlights[1].title}</h2>
              <p>
                {highlights[1].venue} · {when(highlights[1])}
              </p>
              <span>
                View experience <ArrowUpRight />
              </span>
            </div>
          </Link>
        )}
        {upcoming.length > 0 && (
          <section className="collection programme-list">
            <SectionHeading title="Coming up" to="/events" />
            {upcoming.map((event) => (
              <Link
                to={"/events/" + event.id}
                key={event.id}
                className="line-event"
              >
                <div>
                  {when(event, "day")} <small>{when(event, "month")}</small>
                </div>
                <Photo event={event} loading="lazy" />
                <div>
                  <h3>{event.title}</h3>
                  <p>
                    {event.venue} · {when(event, "time")}
                  </p>
                </div>
                <strong>
                  {event.available ? money(event.price) : "Sold out"}
                </strong>
                <ArrowUpRight />
              </Link>
            ))}
          </section>
        )}
        <section className="statement">
          <h2>
            The art of <em>being there.</em>
          </h2>
          <p>
            From a table for twelve to a sold-out concert hall, ÉVENTRA brings
            together live experiences across India.
          </p>
          <Link to="/about">
            About ÉVENTRA <ArrowRight />
          </Link>
        </section>
      </div>
    </>
  );
}

export function Explore({ saved = false }) {
  const [params, change] = useSearchParams();
  const { ids } = useSaved();
  const filters = new URLSearchParams(params);
  filters.delete("manage");
  filters.delete("ids");
  if (saved) filters.set("ids", ids.join(","));
  const events = useResource(
    saved && !ids.length ? null : "events/?" + filters,
  );
  const categories = useResource("categories/");
  useRefreshOnReturn(events.reload);
  const data = events.data;
  function sort(event) {
    const query = new URLSearchParams(params);
    query.delete("page");
    query.set("sort", event.target.value);
    change(query);
  }
  return (
    <div className="wrap page">
      <h1>{saved ? "Saved events" : "Explore events"}</h1>
      {saved ? (
        <p>Saved on this browser. Only upcoming public events appear here.</p>
      ) : categories.data ? (
        <SearchBar
          categories={categories.data}
          initial={params}
          key={params.toString()}
        />
      ) : (
        <Pending resource={categories} />
      )}
      {saved && !ids.length ? (
        <Empty title="No saved events yet" />
      ) : !data ? (
        <Pending resource={events} />
      ) : (
        <>
          <div className="result-row">
            <p aria-live="polite">
              {data.count} {data.count === 1 ? "event" : "events"}
              {params.size > 0 && (
                <Link to={saved ? "/saved" : "/events"}>Clear filters</Link>
              )}
            </p>
            <select
              aria-label="Sort events"
              value={params.get("sort") || "date"}
              onChange={sort}
            >
              <option value="date">Soonest first</option>
              <option value="price">Price: low to high</option>
              <option value="-price">Price: high to low</option>
            </select>
          </div>
          {data.results.length ? (
            <EventGrid events={data.results} />
          ) : (
            <Empty
              title={saved ? "No upcoming saved events" : "No matching events"}
            >
              <Link to="/events" className="pill">
                Show all events
              </Link>
            </Empty>
          )}
          <Pager data={data} />
        </>
      )}
    </div>
  );
}
