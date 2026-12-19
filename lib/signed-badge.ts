import { createHmac, timingSafeEqual } from "node:crypto";
import { normalizeDomain } from "./domain";
import type { Report } from "./types";

function signature(value: string) {
  const secret =
    process.env.REPORT_SIGNING_KEY ||
    (!process.env.VERCEL && ["development", "test"].includes(process.env.NODE_ENV ?? "")
      ? "local-development-only-not-a-production-key"
      : "");
  if (secret.length < 32) throw new Error("Badge signing is not configured.");
  return createHmac("sha256", secret).update(`badge-v1:${value}`).digest("base64url");
}
export function badgeToken(report: Report) {
  const value = Buffer.from(
    JSON.stringify({ d: report.domain, s: report.score, t: report.scannedAt }),
  ).toString("base64url");
  return `${value}.${signature(value)}`;
}
export function readBadgeToken(token: string, domain: string, now = Date.now()): number {
  if (token.length > 800 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token))
    throw new Error("Invalid badge.");
  const [value, mac] = token.split(".");
  if (!timingSafeEqual(Buffer.from(mac), Buffer.from(signature(value))))
    throw new Error("Invalid badge.");
  const data = JSON.parse(Buffer.from(value, "base64url").toString());
  if (data.d !== normalizeDomain(domain) || !Number.isInteger(data.s) || data.s < 0 || data.s > 100)
    throw new Error("Invalid badge.");
  const age = now - Date.parse(data.t);
  if (!Number.isFinite(age) || age < -60000 || age > 30 * 86400000)
    throw new Error("Expired badge.");
  return data.s;
}
