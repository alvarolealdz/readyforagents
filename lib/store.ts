import { COOLDOWN_MS, type Report } from "./types";

export type Reservation = "cached" | "busy" | "limited" | "reserved";
export interface ReportStore {
  get(domain: string): Promise<Report | null>;
  reserve(domain: string, ip: string): Promise<Reservation>;
  save(report: Report): Promise<void>;
  unlock(domain: string): Promise<void>;
}

// No-database mode: best-effort per-instance cache/limits, NOT durable or global.
export class MemoryStore implements ReportStore {
  private reports = new Map<string, Report>();
  private locks = new Map<string, number>();
  private limits = new Map<string, { hits: number; expires: number }>();
  constructor(private now = () => Date.now()) {}
  async get(domain: string) {
    return this.reports.get(domain) ?? null;
  }
  async reserve(domain: string, ip: string): Promise<Reservation> {
    const now = this.now();
    const current = this.reports.get(domain);
    if (current && now < Date.parse(current.scannedAt) + COOLDOWN_MS) return "cached";
    if ((this.locks.get(domain) ?? 0) > now) return "busy";
    const date = new Date(now).toISOString();
    for (const [key, max, ttl] of [
      [`ip:${ip}:${date.slice(0, 13)}`, 10, 7200000],
      [`day:${date.slice(0, 10)}`, 100, 172800000],
      [`month:${date.slice(0, 7)}`, 1000, 2764800000],
    ] as const) {
      const value = this.limits.get(key) ?? { hits: 0, expires: now + ttl };
      if (value.hits >= max) return "limited";
      value.hits++;
      this.limits.set(key, value);
    }
    this.locks.set(domain, now + 30000);
    for (const [key, value] of this.limits) if (value.expires < now) this.limits.delete(key);
    for (const [key, value] of this.reports)
      if (Date.parse(value.scannedAt) < now - 2592000000) this.reports.delete(key);
    return "reserved";
  }
  async save(report: Report) {
    this.reports.set(report.domain, report);
    this.locks.delete(report.domain);
  }
  async unlock(domain: string) {
    this.locks.delete(domain);
  }
}

let memory: MemoryStore | undefined;
export function getStore(): ReportStore {
  memory ??= new MemoryStore();
  return memory;
}
