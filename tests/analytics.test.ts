import { afterEach, expect, it, vi } from "vitest";
import { excludeInternalTraffic } from "../lib/analytics";

const page = { type: "pageview", url: "https://readyforagents.dev/" } as const;
const report = { type: "pageview", url: "https://readyforagents.dev/completed-scan" } as const;

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

function browser(search: string, localStorage = memoryStorage(), sessionStorage = memoryStorage()) {
  return { location: { search }, navigator: { webdriver: false }, localStorage, sessionStorage };
}

function blocked(): never {
  throw new Error("Storage is blocked");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it("passes ordinary public views unchanged and drops WebDriver views", () => {
  const tab = browser("");
  vi.stubGlobal("window", tab);
  expect(excludeInternalTraffic(page)).toBe(page);
  expect(excludeInternalTraffic(report)).toBe(report);
  tab.navigator.webdriver = true;
  expect(excludeInternalTraffic(page)).toBeNull();
});

it("does not let a stale reset tab undo another tab's opt-out", () => {
  const local = memoryStorage();
  const stale = browser("?internal=0", local);
  vi.stubGlobal("window", stale);
  expect(excludeInternalTraffic(page)).toBe(page);

  const owner = browser("?internal=1", local);
  vi.stubGlobal("window", owner);
  expect(excludeInternalTraffic(page)).toBeNull();
  expect(local.getItem("internal-traffic")).toBe("1");

  vi.stubGlobal("window", stale);
  expect(excludeInternalTraffic(report)).toBeNull();
  expect(local.getItem("internal-traffic")).toBe("1");
  vi.stubGlobal("window", browser("", local));
  expect(excludeInternalTraffic(report)).toBeNull();
});

it("uses session storage across a reload when local storage is blocked", () => {
  const session = memoryStorage();
  const tab = (search: string) => ({
    ...browser(search, undefined, session),
    get localStorage() {
      return blocked();
    },
  });
  vi.stubGlobal("window", tab("?internal=1"));
  expect(excludeInternalTraffic(page)).toBeNull();

  vi.stubGlobal("window", tab(""));
  expect(excludeInternalTraffic(report)).toBeNull();
});

it("keeps an explicit opt-out across in-app navigation with both stores blocked", () => {
  const tab = (search: string) => ({
    ...browser(search),
    get localStorage() {
      return blocked();
    },
    get sessionStorage() {
      return blocked();
    },
  });
  const owner = tab("?internal=1");
  vi.stubGlobal("window", owner);
  expect(excludeInternalTraffic(page)).toBeNull();
  owner.location.search = "";
  expect(excludeInternalTraffic(report)).toBeNull();

  vi.stubGlobal("window", tab(""));
  expect(excludeInternalTraffic(report)).toBe(report);
});
