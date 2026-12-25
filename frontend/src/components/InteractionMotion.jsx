import { useEffect, ViewTransition } from "react";
import { useLocation } from "react-router-dom";
import { useReducedMotion } from "framer-motion";

// Pair page snapshots only on navigation. Price changes and hold timers stay live.
export function PageTransition({ children, scene }) {
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  return (
    <ViewTransition
      key={scene || pathname}
      name="eventra-page"
      default={reduced ? "none" : "page-turn"}
      update="none"
    >
      {children}
    </ViewTransition>
  );
}

// Use a separate scale channel so a press never overwrites hover transforms or seat positions.
export function InteractionMotion() {
  useEffect(() => {
    if (!Element.prototype.animate) return;
    const quiet = window.matchMedia("(prefers-reduced-motion: reduce)");
    const running = new Map();
    const pulses = new Set();
    function respond(event) {
      if (quiet.matches) return;
      if (
        event.type === "click"
          ? event.detail !== 0
          : event.button !== 0 || event.isPrimary === false
      )
        return;
      const el = event.target.closest?.(
        'button,a[href],summary,[role="button"],input[type="checkbox"],input[type="radio"]',
      );
      if (
        !el ||
        el.matches(':disabled,[aria-disabled="true"],.skip,.scrim') ||
        el.closest("[inert]")
      )
        return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const scale = 1 - Math.min(0.055, 4 / Math.max(rect.width, rect.height));
      running.get(el)?.cancel();
      const press = el.animate(
        [
          { scale: 1 },
          { scale, offset: 0.26 },
          { scale: 1.006, offset: 0.72 },
          { scale: 1 },
        ],
        { duration: 300, easing: "cubic-bezier(.24,.66,.34,1)" },
      );
      running.set(el, press);
      press.onfinish = press.oncancel = () => {
        if (running.get(el) === press) running.delete(el);
      };
      // Keep the glint clipped to the control without hiding its focus ring.
      if (el.closest("dialog") || rect.width < 22) return;
      const x =
        event.type === "click" ? rect.width / 2 : event.clientX - rect.left;
      const y =
        event.type === "click" ? rect.height / 2 : event.clientY - rect.top;
      const flash = document.createElement("div");
      flash.className = "press-glint";
      flash.ariaHidden = "true";
      Object.assign(flash.style, {
        left: rect.left + "px",
        top: rect.top + "px",
        width: rect.width + "px",
        height: rect.height + "px",
        borderRadius: getComputedStyle(el).borderRadius,
        background:
          "radial-gradient(circle at " +
          x +
          "px " +
          y +
          "px, #ffebba85, #e5b67537 35%, transparent 70%)",
      });
      document.body.append(flash);
      pulses.add(flash);
      const glow = flash.animate(
        [
          { opacity: 0.9, clipPath: "circle(0px at " + x + "px " + y + "px)" },
          { opacity: 0, clipPath: "circle(135px at " + x + "px " + y + "px)" },
        ],
        { duration: 405, easing: "cubic-bezier(.12,.68,.25,1)" },
      );
      glow.onfinish = glow.oncancel = () => {
        flash.remove();
        pulses.delete(flash);
      };
    }
    function clearPulses() {
      for (const pulse of pulses) pulse.remove();
      pulses.clear();
    }
    document.addEventListener("pointerdown", respond, true);
    document.addEventListener("click", respond, true);
    document.addEventListener("scroll", clearPulses, true);
    return () => {
      document.removeEventListener("pointerdown", respond, true);
      document.removeEventListener("click", respond, true);
      document.removeEventListener("scroll", clearPulses, true);
      for (const press of running.values()) press.cancel();
      clearPulses();
    };
  }, []);
  return null;
}
