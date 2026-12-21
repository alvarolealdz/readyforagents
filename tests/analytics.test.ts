import { afterEach, expect, it, vi } from "vitest";
import { excludeInternalTraffic } from "../lib/analytics";

const view = {
  type: "pageview",
  url: "https://readyforagents.dev/completed-scan",
} as const;

afterEach(() => {
  vi.unstubAllGlobals();
});

it("drops internal views while preserving the normalized public report view", () => {
  const storage = new Map<string, string>();
  const browser = {
    location: { search: "" },
    navigator: { webdriver: false },
    localStorage: {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    },
  };
  vi.stubGlobal("window", browser);

  expect(excludeInternalTraffic(view)).toBe(view);
  browser.location.search = "?internal=1";
  expect(excludeInternalTraffic(view)).toBeNull();
  expect(storage.get("internal-traffic")).toBe("1");
  browser.location.search = "";
  expect(excludeInternalTraffic(view)).toBeNull();
  browser.location.search = "?internal=0";
  expect(excludeInternalTraffic(view)).toBe(view);
  expect(storage.has("internal-traffic")).toBe(false);
  browser.navigator.webdriver = true;
  expect(excludeInternalTraffic(view)).toBeNull();
});

it("respects the current URL and WebDriver if browser storage is blocked", () => {
  const browser = {
    location: { search: "?internal=1" },
    navigator: { webdriver: false },
    get localStorage() {
      throw new Error("Storage is blocked");
    },
  };
  vi.stubGlobal("window", browser);

  expect(excludeInternalTraffic(view)).toBeNull();
  browser.location.search = "";
  expect(excludeInternalTraffic(view)).toBe(view);
  browser.navigator.webdriver = true;
  expect(excludeInternalTraffic(view)).toBeNull();
});
