import type { BeforeSend } from "@vercel/analytics";

const storageKey = "internal-traffic";
const storageNames = ["localStorage", "sessionStorage"] as const;
const optedOutWindows = new WeakSet<Window>();

export function isInternalTraffic() {
  if (new URLSearchParams(window.location.search).get("internal") === "1") {
    if (!optedOutWindows.has(window)) {
      optedOutWindows.add(window);
      for (const name of storageNames) {
        try {
          window[name].setItem(storageKey, "1");
        } catch {
          // Another store may still be available.
        }
      }
    }
    return true;
  }

  if (optedOutWindows.has(window)) return true;
  for (const name of storageNames) {
    try {
      if (window[name].getItem(storageKey) === "1") {
        optedOutWindows.add(window);
        return true;
      }
    } catch {
      // Another store may still hold the opt-out.
    }
  }
  return window.navigator.webdriver === true;
}

export const excludeInternalTraffic: BeforeSend = (event) => (isInternalTraffic() ? null : event);
