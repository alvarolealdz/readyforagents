import type { BeforeSend } from "@vercel/analytics";

export function isInternalTraffic() {
  const internal = new URLSearchParams(window.location.search).get("internal");
  try {
    if (internal === "1") window.localStorage.setItem("internal-traffic", "1");
    if (internal === "0") window.localStorage.removeItem("internal-traffic");
    if (window.localStorage.getItem("internal-traffic") === "1") return true;
  } catch {
    // The URL still works for the current page if storage is blocked.
  }
  return internal === "1" || window.navigator.webdriver === true;
}

export const excludeInternalTraffic: BeforeSend = (event) => (isInternalTraffic() ? null : event);
