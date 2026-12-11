"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { publicApi, type Club } from "@/lib/api";
import { sitePaths } from "@/lib/site";
import { Reveal } from "./motion";

const TONES = [
  "bg-[#eef0fb] text-primary",
  "bg-[#fff1f8] text-[#c2418b]",
  "bg-[#eefbf5] text-[#0f8a55]",
  "bg-[#fff7e8] text-[#b06a00]",
  "bg-[#f3eefb] text-[#6b3fa0]",
  "bg-[#eef8ff] text-[#1d6fb8]",
  "bg-[#fff0eb] text-[#c2410c]",
  "bg-[#ecfdf3] text-[#067647]",
] as const;

type ClubCard = {
  slug: string;
  name: string;
  college: string;
  logoUrl: string | null;
  initials: string;
  tone: string;
};

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function toneForSlug(slug: string): string {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  return TONES[hash % TONES.length];
}

function toCard(club: Club): ClubCard {
  return {
    slug: club.slug,
    name: club.name,
    college: club.college_name?.trim() || "Campus club",
    logoUrl: club.logo_url ?? null,
    initials: initialsFromName(club.name),
    tone: toneForSlug(club.slug),
  };
}

function ClubPill({ club }: { club: ClubCard }) {
  return (
    <Link
      href={sitePaths.club(club.slug)}
      className="inline-flex shrink-0 items-center gap-2.5 rounded-full border border-line/80 bg-white/90 px-3 py-2 shadow-[var(--shadow-sm)] backdrop-blur-sm transition hover:border-primary/30 hover:bg-white sm:gap-3 sm:px-4 sm:py-2.5"
    >
      {club.logoUrl ? (
         
        <img
          src={club.logoUrl}
          alt=""
          className="h-8 w-8 rounded-full object-cover ring-1 ring-line/60 sm:h-9 sm:w-9"
        />
      ) : (
        <span
          className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-extrabold sm:h-9 sm:w-9 sm:text-xs ${club.tone}`}
          aria-hidden
        >
          {club.initials}
        </span>
      )}
      <span className="min-w-0 text-left">
        <span className="block text-[12px] font-extrabold tracking-tight text-ink sm:text-[13px]">
          {club.name}
        </span>
        <span className="block text-[10px] font-medium text-muted sm:text-[11px]">{club.college}</span>
      </span>
    </Link>
  );
}

/** Repeat clubs until the row is long enough to fill a wide viewport + seamless loop. */
function fillRow(items: ClubCard[], minCount = 16): ClubCard[] {
  if (items.length === 0) return [];
  const out: ClubCard[] = [];
  while (out.length < minCount) out.push(...items);
  return out;
}

function MarqueeRow({
  items,
  reverse = false,
  duration = 42,
}: {
  items: ClubCard[];
  reverse?: boolean;
  duration?: number;
}) {
  // Pad sparse onboarded lists, then duplicate for a seamless CSS loop.
  const filled = fillRow(items);
  const track = filled.length > 0 ? [...filled, ...filled] : [];

  return (
    <div className="club-marquee-mask relative w-full overflow-hidden">
      <div
        className={`club-marquee-track flex w-max min-w-full gap-3 sm:gap-4 ${reverse ? "club-marquee-reverse" : ""}`}
        style={{ ["--marquee-duration" as string]: `${duration}s` }}
      >
        {track.map((club, i) => (
          <ClubPill key={`${club.slug}-${i}`} club={club} />
        ))}
      </div>
    </div>
  );
}

export function ClubCommunitiesMarquee() {
  const reduce = useReducedMotion();
  const [clubs, setClubs] = useState<ClubCard[] | null>(null);

  useEffect(() => {
    let cancelled = false;

    publicApi
      .clubs({ limit: 24 })
      .then((res) => {
        if (cancelled) return;
        const cards = (res.data ?? []).map(toCard);
        setClubs(cards);
      })
      .catch(() => {
        if (!cancelled) setClubs([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Keep the landing clean until enough communities are live to feel like a campus.
  const MIN_CLUBS = 4;
  if (!clubs || clubs.length < MIN_CLUBS) {
    return null;
  }

  const rowA = clubs;
  const rowB = [...clubs].reverse();

  return (
    <section
      id="clubs"
      aria-label="Clubs and communities"
      className="relative scroll-mt-20 overflow-hidden border-t border-line bg-[linear-gradient(180deg,#f7f8fd_0%,#ffffff_100%)] py-8 sm:scroll-mt-24 sm:py-10 lg:py-12"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent" />

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal>
          <p className="text-center text-[10px] font-bold uppercase tracking-[0.18em] text-muted sm:text-[11px]">
            Clubs &amp; communities on Campus
          </p>
        </Reveal>
      </div>

      {reduce ? (
        <div className="mx-auto mt-5 flex w-full max-w-6xl flex-wrap items-center justify-center gap-2.5 px-4 sm:mt-6 sm:gap-3 sm:px-6">
          {rowA.map((club) => (
            <ClubPill key={club.slug} club={club} />
          ))}
        </div>
      ) : (
        <div className="mt-5 w-full space-y-3 sm:mt-6 sm:space-y-3.5">
          <MarqueeRow items={rowA} duration={48} />
          <MarqueeRow items={rowB} reverse duration={56} />
        </div>
      )}
    </section>
  );
}

export default ClubCommunitiesMarquee;
