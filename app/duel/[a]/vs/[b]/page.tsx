import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DuelClient } from "@/components/duel-client";
import { duelPath, normalizeDuel } from "@/lib/duel";

export const revalidate = 3600;
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ a: string; b: string }> };

async function domains(params: Props["params"]) {
  const { a, b } = await params;
  try {
    const [left, right] = normalizeDuel(a, b);
    if (a === left && b === right) return [left, right] as const;
  } catch {
    notFound();
  }
  notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [a, b] = await domains(params);
  return {
    title: `${a} vs ${b}: Domain Duel`,
    robots: { index: false },
    alternates: { canonical: duelPath(a, b) },
  };
}

export default async function DuelResultPage({ params }: Props) {
  const [a, b] = await domains(params);
  return (
    <DuelClient
      key={duelPath(a, b)}
      a={a}
      b={b}
      production={process.env.VERCEL_ENV === "production"}
    />
  );
}
