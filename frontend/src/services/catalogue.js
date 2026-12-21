import { useState, useEffect, useCallback } from "react";
import { api, authorized, errorText } from "./api";

// Cancel an old request when the search or page changes.
export function useResource(url, privatePage = false) {
  const [result, set] = useState({});
  const [version, update] = useState(0);
  const reload = useCallback(() => update((n) => n + 1), []);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const request = privatePage ? authorized : api.request;
    request({ url, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) set({ url, data });
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          set({
            url,
            error: e.response?.status || "offline",
            message: errorText(e),
          });
      });
    return () => controller.abort();
  }, [url, version, privatePage]);
  return { ...(result.url === url ? result : {}), reload };
}

export const money = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
export function when(event, style = "date") {
  const format = {
    date: { day: "numeric", month: "short", year: "numeric" },
    time: { hour: "numeric", minute: "2-digit", hour12: true },
    day: { day: "2-digit" },
    month: { month: "short" },
    weekday: { weekday: "short" },
  };
  return new Intl.DateTimeFormat("en-US", {
    ...format[style],
    timeZone: event.timezone,
  }).format(new Date(event.starts_at));
}
export function localInput(event) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: event.timezone,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(event.starts_at));
  return parts.replace(" ", "T");
}
export function fieldError(e) {
  const data = e.response?.data;
  const item = Object.entries(data || {}).find(([, value]) =>
    Array.isArray(value),
  );
  return item ? item[0].replaceAll("_", " ") + ": " + item[1][0] : errorText(e);
}
