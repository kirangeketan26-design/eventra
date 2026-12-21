import axios from "axios";

export const api = axios.create({
  baseURL: "/api/v1/",
  timeout: 12000,
  xsrfCookieName: "csrftoken",
  xsrfHeaderName: "X-CSRFToken",
});

// Keep the short-lived token in memory. The browser manages the HttpOnly cookie.
let access;
let pendingRefresh;
export function setAccess(value) {
  access = value;
}

export async function restore() {
  if (!pendingRefresh) {
    pendingRefresh = api
      .post("auth/refresh/")
      .then(({ data }) => {
        setAccess(data.access);
        return data.user;
      })
      .finally(() => {
        pendingRefresh = null;
      });
  }
  return pendingRefresh;
}

// Several requests can expire together. They share one refresh and retry only once.
export async function authorized(config) {
  const send = () =>
    api({
      ...config,
      headers: { ...config.headers, Authorization: "Bearer " + access },
    });
  try {
    return await send();
  } catch (error) {
    if (error.response?.status !== 401) throw error;
    try {
      await restore();
      return await send();
    } catch (retryError) {
      if (retryError.response?.status === 401)
        window.dispatchEvent(new Event("session-ended"));
      throw retryError;
    }
  }
}

export function errorText(error) {
  const status = error.response?.status;
  const data = error.response?.data;
  if (!status || status >= 500)
    return "We couldn’t reach ÉVENTRA. Check your connection and try again.";
  if (status === 403)
    return "This page has expired. Reload the page and try again.";
  if (status === 429)
    return "Too many attempts. Please wait a minute and try again.";
  if (typeof data?.detail === "string") return data.detail;
  const first = Object.values(data || {})[0];
  return Array.isArray(first) ? first[0] : "Check your details and try again.";
}
