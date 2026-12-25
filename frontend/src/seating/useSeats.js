import { useCallback, useEffect, useRef, useState } from "react";
import { api, authorized, errorText } from "../services/api";

// The server owns both the selection and its deadline. Old responses never replace a new hold.
export function useSeats(eventId, signedIn, paused) {
  const [map, setMap] = useState(null);
  const [section, showSection] = useState(() => {
    const n = Number(new URLSearchParams(location.search).get("section"));
    return Number.isSafeInteger(n) && n > 0 ? n : 1;
  });
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const [offline, setOffline] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const revision = useRef(0);
  const writing = useRef(false);
  const latest = useRef(null);
  const url = "seating/" + eventId + "/";
  const accept = useCallback((data) => {
    const seconds =
      Math.max(
        0,
        Math.ceil(
          (Date.parse(data.expires_at) - Date.parse(data.server_time)) / 1000,
        ),
      ) || 0;
    const next = { ...data, deadline: Date.now() + seconds * 1000 };
    latest.current = next;
    setRemaining(seconds);
    setMap(next);
    setOffline(false);
  }, []);
  const refresh = useCallback(async () => {
    if (writing.current || paused) return;
    const seq = ++revision.current;
    try {
      const request = signedIn ? authorized : api.request;
      const { data } = await request({ url, params: { section } });
      if (seq !== revision.current) return;
      if (latest.current && latest.current.hold_id !== data.hold_id)
        say(
          data.hold_id
            ? "Your selection changed in another tab. Review your seats."
            : "Your hold ended. Pick your seats again.",
        );
      accept(data);
    } catch (e) {
      if (seq !== revision.current) return;
      if (e.response?.status === 400 && section > 1) {
        showSection(1);
        return;
      }
      setOffline(true);
      say(
        e.response?.status === 404
          ? "Reservations have closed for this event."
          : errorText(e),
      );
    }
  }, [section, url, signedIn, paused, accept]);
  useEffect(() => {
    refresh();
    function wake() {
      if (!document.hidden) refresh();
    }
    const timer = setInterval(wake, 10000);
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      revision.current++;
      clearInterval(timer);
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [refresh]);
  useEffect(() => {
    if (!map?.hold_id || paused) return;
    const timer = setInterval(() => {
      const seconds = Math.max(
        0,
        Math.ceil((map.deadline - Date.now()) / 1000),
      );
      setRemaining(seconds);
      if (!seconds) {
        clearInterval(timer);
        refresh();
      }
    }, 500);
    return () => clearInterval(timer);
  }, [map, refresh, paused]);
  async function update(numbers) {
    if (
      writing.current ||
      !map ||
      map.section !== section ||
      paused ||
      !signedIn
    )
      return;
    writing.current = true;
    const seq = ++revision.current;
    setBusy(true);
    say("");
    let retry = false;
    try {
      const { data } = await authorized({
        url,
        method: "post",
        data: {
          expected_template: map.venue_template,
          seats: numbers,
          hold_id: map.hold_id,
          section,
        },
      });
      if (seq === revision.current) accept(data);
    } catch (e) {
      if (seq === revision.current) {
        say(errorText(e));
        retry = true;
        setOffline(true);
      }
    } finally {
      writing.current = false;
      setBusy(false);
      if (retry) refresh();
    }
  }
  return {
    map:
      map?.section === section || map?.venue_template === "stadium"
        ? map
        : null,
    remaining,
    section,
    showSection,
    update,
    busy: busy || !!(map && map.section !== section),
    refresh,
    message,
    offline,
    dismiss: () => say(""),
  };
}
