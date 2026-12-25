import {
  useImperativeHandle,
  useRef,
  useState,
  useLayoutEffect,
  useId,
} from "react";
import { MoveHorizontal, ScanEye } from "lucide-react";
import { money } from "../services/catalogue";
import { placeName, blockName, sightline, seatStatus } from "./layout";

export function placeStatus({ map, demo, offline }, number) {
  if (demo) return "Preview only";
  if (offline) return "Check connection";
  const status = seatStatus(map, number);
  return status === "Held" ? "On hold" : status;
}

export function ViewStats({ room, number }) {
  const view = sightline(room, number);
  if (!view) return null;
  const angle = Math.round(view.angle);
  const distance = view.distance.toFixed(1) + " m";
  const direction =
    angle === 0
      ? "0° level"
      : Math.abs(angle) + "° " + (angle > 0 ? "up" : "down");
  return (
    <div
      className="sightline"
      role="group"
      aria-label={
        "Estimated distance to " +
        view.target +
        " " +
        distance +
        ", viewing angle " +
        direction
      }
    >
      <span>
        <MoveHorizontal aria-hidden="true" />
        {distance}
      </span>
      <span>
        <ScanEye aria-hidden="true" />
        {direction}
      </span>
      <span>Est. · {view.target}</span>
    </div>
  );
}

// Only the small card follows the cursor. The map and its WebGL scene stay mounted.
export default function Inspection({ ref, room, map, price, demo, offline }) {
  const tip = useRef(null);
  const id = useId();
  const anchor = useRef(null);
  const [number, setNumber] = useState(null);
  function position() {
    const card = tip.current;
    if (!card || !anchor.current) return;
    const box = card.parentElement.getBoundingClientRect();
    const { x, y } = anchor.current;
    const left = Math.max(
      8,
      Math.min(
        x - box.left - card.offsetWidth / 2,
        box.width - card.offsetWidth - 8,
      ),
    );
    const above = y - box.top - card.offsetHeight - 22;
    const top =
      above >= 8
        ? above
        : Math.min(y - box.top + 22, box.height - card.offsetHeight - 8);
    card.style.left = left + "px";
    card.style.top = Math.max(8, top) + "px";
  }
  useImperativeHandle(ref, () => ({
    show(n, pointer) {
      if (!n) {
        setNumber(null);
        return;
      }
      anchor.current = { x: pointer.clientX, y: pointer.clientY };
      if (number !== n) setNumber(n);
      else position();
    },
    hide() {
      setNumber(null);
    },
  }));
  useLayoutEffect(position, [number, price, map, demo, offline]);
  // Describe only the current map button. Hundreds of other seats can stay untouched.
  useLayoutEffect(() => {
    const card = tip.current;
    if (!card) return;
    const button =
      number > 0 &&
      card.parentElement.querySelector('button[data-seat="' + number + '"]');
    if (button) button.setAttribute("aria-describedby", id);
    const dismiss = (event) => {
      if (event.key === "Escape") setNumber(null);
    };
    document.addEventListener("keydown", dismiss);
    return () => {
      if (button) button.removeAttribute("aria-describedby");
      document.removeEventListener("keydown", dismiss);
    };
  }, [number, id]);
  if (!number) return null;
  if (number < 0)
    return (
      <div className="seat-inspector block-inspector" ref={tip}>
        {blockName(-number)}
      </div>
    );
  if (number < map.first || number > map.last) return null;
  const status = placeStatus({ map, demo, offline }, number);
  return (
    <div id={id} ref={tip} className="seat-inspector" role="tooltip">
      <div className="inspect-heading">
        <strong>{placeName(number, room.width, room.type)}</strong>
        <span>{money(price)}</span>
      </div>
      <div className="place-status" data-state={status}>
        {status}
      </div>
      <ViewStats room={room} number={number} />
    </div>
  );
}
