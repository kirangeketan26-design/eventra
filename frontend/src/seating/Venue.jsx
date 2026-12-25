import { useEffect, useRef, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Box,
  Play,
  Square,
  Grid2X2,
  Eye,
  Maximize,
  Minimize,
  Minus,
  Plus,
  RotateCcw,
  Move3D,
  ArrowLeft,
  Check,
  X,
  Armchair,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { rowName, seatName, roomFor, placeName, blockName } from "./layout";
import Inspection, { ViewStats, placeStatus } from "./Inspection";
import { money } from "../services/catalogue";

function IconButton({ label, children, ...props }) {
  return (
    <button type="button" aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}

function FlatMap({ room, map, focus, inspect, demo, offline }) {
  const booked = new Set(map.booked),
    held = new Set(map.held),
    mine = new Set(map.seats);
  const { width, chairs, rows } = room;
  const describe = (state) =>
    demo ? "preview only" : offline ? "check connection" : state.toLowerCase();
  if (room.custom) {
    const unit =
      room.type === "dance" || room.type === "acoustic"
        ? 38
        : room.gallery
          ? 30
          : 28;
    const point = ({ x, z }) => ({
      left: (x + room.span / 2) * unit,
      top: (z + room.depth / 2) * unit,
    });
    return (
      <div className="flat-scroll">
        <div
          className="flat-plan flat-row"
          style={{ width: room.span * unit, height: room.depth * unit }}
        >
          <strong
            className={"plan-feature " + room.type}
            style={point({ x: 0, z: room.stage[2] })}
          >
            {room.landmark}
          </strong>
          {room.tables.map((t, i) => (
            <b key={i} style={{ ...point(t), width: t.radius * unit * 1.8 }}>
              {Math.floor((map.first - 1) / room.tableSize) + i + 1}
            </b>
          ))}
          {room.views.map((v, i) => (
            <em style={point(v)} key={v.name}>
              {i + 1} · {v.name}
            </em>
          ))}
          {chairs.map((chair) => {
            const n = chair.number,
              name = placeName(n, width, room.type);
            const state = booked.has(n)
              ? "Booked"
              : held.has(n)
                ? "Held"
                : mine.has(n)
                  ? "Selected"
                  : "Available";
            return (
              <button
                type="button"
                style={point(chair)}
                key={n}
                data-state={state}
                aria-pressed={focus === n}
                className={focus === n ? "inspected" : ""}
                aria-label={name + ", " + describe(state)}
                data-seat={n}
                onClick={() => inspect(n)}
              >
                {room.tableSize
                  ? 1 + ((n - 1) % room.tableSize)
                  : room.type === "dance"
                    ? 1 + ((n - 1) % 22)
                    : n}
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  return (
    <div className="flat-scroll">
      <div className="flat-seats">
        <div className="flat-stage">
          {room.stadium
            ? blockName(map.section) + " · Centre stage"
            : room.landmark}
        </div>
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="flat-row">
            <span>
              {rowName(room.stadium ? r : (map.first - 1) / width + r)}
            </span>
            {chairs
              .slice(r * width, (r + 1) * width)
              .map(({ number, aisle, col }) => {
                const name = room.stadium
                  ? placeName(number, width, room.type)
                  : seatName(number, width);
                const state = booked.has(number)
                  ? "Booked"
                  : held.has(number)
                    ? "Held"
                    : mine.has(number)
                      ? "Selected"
                      : "Available";
                return (
                  <button
                    key={number}
                    type="button"
                    className={
                      (aisle ? "aisle " : "") +
                      (focus === number ? "inspected" : "")
                    }
                    data-state={state}
                    aria-pressed={focus === number}
                    aria-label={"Seat " + name + ", " + describe(state)}
                    data-seat={number}
                    onClick={() => inspect(number)}
                  >
                    {col + 1}
                  </button>
                );
              })}
          </div>
        ))}
      </div>
    </div>
  );
}

// Only load Three.js while a 3D view is open. The same seat IDs power both maps.
function Scene({
  event,
  room,
  map,
  focus,
  inside,
  viewer,
  block,
  closeUp,
  touring,
  inspector,
  inspect,
  failed,
  ready,
}) {
  const canvas = useRef(),
    pin = useRef();
  const latest = useRef();
  latest.current = {
    map,
    focus,
    inside,
    inspect,
    block,
    closeUp,
    failed,
    ready,
  };
  useEffect(() => {
    let closed = false;
    const node = canvas.current;
    const fail = () => {
      if (!closed) latest.current.failed();
    };
    import("./viewer")
      .then(({ createViewer }) => {
        if (closed) return;
        const controller = createViewer(node, room, event, {
          block: (n) => latest.current.block(n),
          touring,
          initialClose: latest.current.closeUp,
          ready: () => latest.current.ready(),
          failed: fail,
          pin(point) {
            if (!pin.current) return;
            pin.current.hidden = !point;
            if (!point) return;
            pin.current.style.left =
              "clamp(65px," + (point.x + 1) * 50 + "%,calc(100% - 65px))";
            pin.current.style.top = (1 - point.y) * 50 + "%";
          },
          focus: (n) => latest.current.inspect(n),
          hover(n, pointer) {
            inspector.current?.show(n, pointer);
          },
        });
        viewer.current = controller;
        const current = latest.current;
        controller.update(current.map, current.focus);
        if (current.inside) controller.preview(current.focus);
      })
      .catch(fail);
    return () => {
      closed = true;
      viewer.current?.destroy();
      viewer.current = null;
    };
  }, [room.stadium ? room.type : room, event, viewer]);
  useEffect(() => {
    viewer.current?.update(map, focus);
  }, [viewer, map, focus]);
  return (
    <>
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label="3D venue. Drag or use arrow keys to look around. Use the 2D map for keyboard seat selection."
      />
      <span className="seat-pin" aria-hidden="true" hidden ref={pin}>
        {focus && !room.gallery && placeName(focus, room.width, room.type)}
      </span>
    </>
  );
}

export default function Venue({
  event,
  inventory,
  user,
  locked,
  demo = false,
  price = event.price,
}) {
  const { map, update, busy, section, showSection, offline } = inventory;
  const { width, first, last, venue_template } = map;
  const room = useMemo(
    () => roomFor(event, { width, first, last, venue_template }),
    [event, width, first, last, venue_template],
  );
  const inspector = useRef(null);
  const viewer = useRef(null),
    panel = useRef(null);
  const [flat, setFlat] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [focus, setFocus] = useState(() => {
    if (room.gallery || demo) return null;
    const n =
      Number(new URLSearchParams(location.search).get("seat")) || map.seats[0];
    return Number.isInteger(n) && n >= first && n <= last ? n : null;
  });
  function inspect(n) {
    inspector.current?.hide();
    setFocus(n);
  }
  function inspectFlat(e) {
    const button = e.target.closest("button[data-seat]");
    if (!button || e.pointerType === "touch") return;
    if (e.type === "focus" && !button.matches(":focus-visible")) return;
    const rect = button.getBoundingClientRect();
    inspector.current?.show(Number(button.dataset.seat), {
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    });
  }
  const [inside, enter] = useState(false);
  const [playing, touring] = useState(false);
  const [closeUp, setClose] = useState(!!(room.stadium && focus));
  function zoomBlock(value) {
    if (!value) inspect(null);
    setClose(value);
    enter(false);
    viewer.current?.blockView(value);
  }
  function changeSection(number) {
    if (frozen) return;
    setRow("");
    inspect(null);
    enter(false);
    if (number === section) zoomBlock(true);
    else {
      if (room.stadium) setClose(true);
      showSection(number);
    }
  }
  function tour(index) {
    inspect(index);
    enter(true);
    viewer.current?.preview(index);
  }
  const [row, setRow] = useState("");
  const [expanded, expand] = useState(false);
  const reading =
    focus && !room.gallery ? placeStatus({ map, demo, offline }, focus) : "";
  const selected = map.seats.includes(focus);
  const blocked = map.booked.includes(focus)
    ? "Booked"
    : map.held.includes(focus)
      ? "On hold"
      : "";
  const frozen = locked || busy || offline;
  const label = focus
    ? room.gallery
      ? room.views[focus - 1]?.name
      : placeName(focus, width, room.type)
    : "";
  function nextView(number) {
    inspect(number);
    viewer.current?.preview(number);
  }
  function review() {
    expand(false);
    requestAnimationFrame(() => {
      const summary = document.getElementById("ticket-summary");
      summary?.focus({ preventScroll: true });
      summary?.scrollIntoView({
        block: "center",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    });
  }
  const color = "#" + room.accent.toString(16).padStart(6, "0");
  function preview(value) {
    inspector.current?.hide();
    if (value && flat) {
      setLoaded(false);
      setFlat(false);
    }
    if (room.stadium && value) setClose(true);
    if (room.gallery && !value) inspect(null);
    enter(value);
    viewer.current?.preview(value ? focus : null);
  }
  function mode(isFlat) {
    inspector.current?.hide();
    if (flat === isFlat) return;
    enter(false);
    if (room.gallery) inspect(null);
    if (room.stadium && focus) setClose(true);
    touring(false);
    setFlat(isFlat);
    setLoaded(false);
    setRow("");
  }
  function fail() {
    setUnsupported(true);
    mode(true);
  }
  function changeRow(e) {
    const value = e.target.value;
    setRow(value);
    if (value === "") viewer.current?.reset();
    else viewer.current?.row(Number(value));
  }
  function toggle() {
    if (!frozen && !demo && !room.gallery)
      update(
        selected ? map.seats.filter((n) => n !== focus) : [...map.seats, focus],
      );
  }
  useEffect(() => {
    if (!room.gallery && focus && (focus < first || focus > last)) {
      inspect(null);
      enter(false);
    }
  }, [focus, first, last]);
  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const root = panel.current;
    const origin = document.activeElement;
    root.focus();
    function key(e) {
      if (e.key === "Escape") {
        expand(false);
        return;
      }
      if (e.key !== "Tab") return;
      const items = root.querySelectorAll(
        "button:not(:disabled),a[href],select,canvas",
      );
      if (
        e.shiftKey &&
        (document.activeElement === items[0] || document.activeElement === root)
      ) {
        e.preventDefault();
        items[items.length - 1]?.focus();
      } else if (
        !e.shiftKey &&
        document.activeElement === items[items.length - 1]
      ) {
        e.preventDefault();
        items[0]?.focus();
      }
    }
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", key);
      origin?.focus();
    };
  }, [expanded]);
  return (
    <section
      className={"venue-shell" + (expanded ? " expanded" : "")}
      style={{ "--upholstery": color }}
      aria-label={room.gallery ? "Explore the gallery" : "Choose your seats"}
      ref={panel}
      tabIndex={-1}
      role={expanded ? "dialog" : "region"}
      aria-modal={expanded || undefined}
    >
      <div className="venue-toolbar">
        <div className="venue-modes">
          {!unsupported && (
            <button
              type="button"
              aria-pressed={!flat}
              onClick={() => mode(false)}
            >
              <Box />
              3D view
            </button>
          )}
          <button type="button" aria-pressed={flat} onClick={() => mode(true)}>
            <Grid2X2 />
            2D map
          </button>
        </div>
        <div className="venue-tools">
          {room.stadium && (
            <select
              aria-label="Stadium block"
              value={map.section}
              disabled={frozen || playing}
              onChange={(e) => changeSection(Number(e.target.value))}
            >
              {Array.from({ length: map.sections }, (_, i) => (
                <option value={i + 1} key={i}>
                  {blockName(i + 1)}
                </option>
              ))}
            </select>
          )}
          {!room.stadium && map.sections > 1 && (
            <div className="venue-sections">
              <IconButton
                label="Previous section"
                disabled={frozen || section === 1}
                onClick={() => changeSection(section - 1)}
              >
                <ChevronLeft />
              </IconButton>
              <span>
                Section {section}/{map.sections}
              </span>
              <IconButton
                label="Next section"
                disabled={frozen || section === map.sections}
                onClick={() => changeSection(section + 1)}
              >
                <ChevronRight />
              </IconButton>
            </div>
          )}
          {!flat && !inside && !room.custom && !room.stadium && (
            <select aria-label="Focus row" value={row} onChange={changeRow}>
              <option value="">All rows</option>
              {Array.from({ length: room.rows }, (_, r) => (
                <option value={r} key={r}>
                  Row {rowName((first - 1) / width + r)}
                </option>
              ))}
            </select>
          )}
          <IconButton
            label={expanded ? "Exit full screen" : "Full screen"}
            onClick={() => expand(!expanded)}
          >
            {expanded ? <Minimize /> : <Maximize />}
          </IconButton>
        </div>
      </div>
      <div
        className="venue-window"
        onPointerOver={flat ? inspectFlat : undefined}
        onPointerOut={flat ? () => inspector.current?.hide() : undefined}
        onFocus={flat ? inspectFlat : undefined}
        onBlur={() => inspector.current?.hide()}
        onPointerLeave={() => inspector.current?.hide()}
        onScrollCapture={() => inspector.current?.hide()}
      >
        {flat ? (
          <FlatMap
            room={room}
            map={map}
            focus={focus}
            inspect={inspect}
            demo={demo}
            offline={offline}
          />
        ) : (
          <>
            <Scene
              event={event}
              room={room}
              map={map}
              focus={focus}
              inside={inside}
              viewer={viewer}
              block={changeSection}
              closeUp={closeUp}
              touring={touring}
              inspector={inspector}
              inspect={inspect}
              failed={fail}
              ready={() => setLoaded(true)}
            />
            {!loaded && (
              <div className="venue-loading" role="status">
                Preparing the venue…
              </div>
            )}
            {room.stadium && !inside && !closeUp && loaded && (
              <button
                type="button"
                className="stadium-tour"
                disabled={!playing && frozen}
                onClick={() =>
                  playing
                    ? viewer.current?.endTour()
                    : viewer.current?.startTour()
                }
              >
                {playing ? (
                  <>
                    <Square />
                    End tour
                  </>
                ) : (
                  <>
                    <Play />
                    Play tour
                  </>
                )}
              </button>
            )}
            {room.stadium && !inside && !playing && (
              <button
                className={closeUp ? "fly-block return-bowl" : "fly-block"}
                type="button"
                onClick={() => zoomBlock(!closeUp)}
                disabled={!loaded || frozen}
              >
                {closeUp ? (
                  <>
                    <ArrowLeft />
                    Full stadium
                  </>
                ) : (
                  <>
                    <Eye />
                    Explore {blockName(section)}
                  </>
                )}
              </button>
            )}
            {room.gallery && !inside && (
              <button
                className="fly-block"
                type="button"
                onClick={() => tour(1)}
                disabled={!loaded}
              >
                <Eye />
                Enter gallery
              </button>
            )}
            <div className="view-controls" hidden={playing}>
              {!inside && (
                <>
                  <IconButton
                    label="Zoom in"
                    onClick={() => viewer.current?.zoom(1.23)}
                  >
                    <Plus />
                  </IconButton>
                  <IconButton
                    label="Zoom out"
                    onClick={() => viewer.current?.zoom(1 / 1.23)}
                  >
                    <Minus />
                  </IconButton>
                </>
              )}
              <IconButton
                label="Reset camera"
                onClick={() => {
                  setRow("");
                  viewer.current?.reset();
                }}
              >
                <RotateCcw />
              </IconButton>
            </div>
            {inside && (
              <div className="look-around">
                <IconButton
                  label={room.gallery ? "Previous stop" : "Previous seat"}
                  disabled={focus === first}
                  onClick={() => nextView(focus - 1)}
                >
                  <ChevronLeft />
                </IconButton>
                <Move3D /> 360° · Drag to look around
                <IconButton
                  label={room.gallery ? "Next stop" : "Next seat"}
                  disabled={focus === (room.gallery ? room.views.length : last)}
                  onClick={() => nextView(focus + 1)}
                >
                  <ChevronRight />
                </IconButton>
              </div>
            )}
          </>
        )}
        {!room.gallery && !inside && !playing && (
          <Inspection
            key={map.section}
            ref={inspector}
            room={room}
            map={map}
            price={price}
            demo={demo}
            offline={offline}
          />
        )}
      </div>
      <div className="venue-dock">
        {playing ? (
          <p className="tour-time">
            <Move3D />
            Stadium tour · {blockName(section)}
          </p>
        ) : !focus ? (
          <p>
            <Armchair />
            {room.gallery
              ? flat
                ? "General admission · Explore the exhibition"
                : "Six stops · Enter the gallery to look around"
              : flat
                ? "Choose a place to inspect it"
                : room.stadium && !closeUp
                  ? "Select a stand to fly in · Drag for 360°"
                  : "Drag for 360° · Tap a " +
                    (room.type === "pottery" ? "wheel" : "seat") +
                    " to preview"}
          </p>
        ) : (
          <div className="seat-choice" key={focus}>
            <div className="seat-reading" aria-live="polite" aria-atomic="true">
              <div className="seat-id">
                {room.gallery ? <Eye /> : <Armchair />}
                <b>{label}</b>
                <span>{room.gallery ? "Gallery tour" : money(price)}</span>
                {!room.gallery && (
                  <small className="place-status" data-state={reading}>
                    {reading}
                  </small>
                )}
              </div>
              {!room.gallery && <ViewStats room={room} number={focus} />}
            </div>
            <div className="seat-actions">
              {!unsupported && (
                <button type="button" onClick={() => preview(!inside)}>
                  {inside ? (
                    <>
                      <ArrowLeft />
                      Overview
                    </>
                  ) : (
                    <>
                      <Eye />
                      View from seat
                    </>
                  )}
                </button>
              )}
              {!demo &&
                !room.gallery &&
                !blocked &&
                (user ? (
                  <button
                    className="choose-seat"
                    type="button"
                    onClick={toggle}
                    disabled={frozen || (!selected && map.seats.length >= 500)}
                  >
                    {busy ? (
                      "Saving…"
                    ) : selected ? (
                      <>
                        <Check />
                        Remove seat
                      </>
                    ) : (
                      "Select seat"
                    )}
                  </button>
                ) : (
                  <Link
                    className="choose-seat"
                    to="/login"
                    state={{
                      from:
                        "/events/" +
                        event.id +
                        "/book?seat=" +
                        focus +
                        "&section=" +
                        section,
                    }}
                  >
                    Sign in to select
                  </Link>
                ))}
              <IconButton
                label="Close seat preview"
                onClick={() => {
                  if (inside) preview(false);
                  inspect(null);
                }}
              >
                <X />
              </IconButton>
            </div>
          </div>
        )}
        {map.seats.length > 0 && (
          <button className="review-seats" type="button" onClick={review}>
            Review {map.seats.length} selected ·{" "}
            {Math.floor(inventory.remaining / 60)}:
            {String(inventory.remaining % 60).padStart(2, "0")}
          </button>
        )}
      </div>
      {demo ? (
        <p className="preview-only">Preview only · Reservations are disabled</p>
      ) : room.gallery ? (
        <p className="preview-only">General admission · No assigned seats</p>
      ) : (
        <div className="seat-legend">
          <span>Available</span>
          <span>Selected</span>
          <span>On hold</span>
          <span>Booked</span>
        </div>
      )}
      {unsupported && (
        <p className="fallback-note">
          3D is unavailable on this device. You can explore the 2D map.
        </p>
      )}
    </section>
  );
}
