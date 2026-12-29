"use client";

import { memo, useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  CURATOR_HANDLE,
  CURATOR_URL,
  FOLLOWER_RANGES,
  NICHE_ACCENT,
  NICHES,
  PAGE_SIZE,
  PAID_REWARD_TYPES,
  REWARD_TYPES,
  ROLES,
  type Catalog,
  type FollowerRange,
  type Niche,
  type Program,
  type RewardType,
  type Role,
} from "@/data/catalog";
import {
  activePrograms,
  isClosingSoon,
  isClosingWithin,
  isNewProgram,
  localTodayISO,
  urgencyLabel,
  utcTodayISO,
} from "@/lib/deadlines";
import {
  loadAppliedIds,
  loadSavedIds,
  programShareUrl,
  saveAppliedIds,
  saveSavedIds,
  toggleId,
} from "@/lib/tracker";
import {
  matchTier,
  scoreCatalog,
  type MatchProfile,
  type MatchResult,
} from "@/lib/match";
import { HeroRadar } from "@/components/HeroRadar";
import { SiteMenu } from "@/components/SiteMenu";

type SortKey = "best" | "closing" | "newest" | "az";
type ViewTab = "open" | "new" | "closing" | "paid" | "saved" | "applied";
type RadarSignal = "verified" | "tokens";

function isTokenPool(program: Program) {
  const text = `${program.rewardSummary} ${program.summary}`;
  return /\b(tokens?|tge|airdrop)\b/i.test(text) || /\$[A-Za-z][A-Za-z0-9]{1,11}\b/.test(text);
}

function scrollToDirectory() {
  document.getElementById("directory")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

const STORAGE_KEY = "ambaradar.match.v2";
const SCAN_STEPS = [
  "Scanning niches…",
  "Matching requirements…",
  "Ranking programs…",
];

function formatVerified(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(date);
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function loadProfile(): MatchProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MatchProfile;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      name: typeof parsed.name === "string" ? parsed.name.slice(0, 40) : "",
      roles: Array.isArray(parsed.roles)
        ? parsed.roles.filter((role): role is Role => ROLES.includes(role as Role))
        : [],
      niches: Array.isArray(parsed.niches)
        ? parsed.niches.filter((niche): niche is Niche => NICHES.includes(niche as Niche))
        : [],
      followerRange: FOLLOWER_RANGES.includes(parsed.followerRange as FollowerRange)
        ? (parsed.followerRange as FollowerRange)
        : null,
    };
  } catch {
    return null;
  }
}

function RadarMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="#0c1210" stroke="#10E86B" strokeOpacity="0.35" />
      <circle cx="32" cy="32" r="18" fill="none" stroke="#22D3EE" strokeOpacity="0.4" />
      <circle cx="32" cy="32" r="8" fill="none" stroke="#10E86B" strokeOpacity="0.7" />
      <g className="radar-sweep">
        <path d="M32 32 L32 6 A26 26 0 0 1 54 20 Z" fill="#10E86B" fillOpacity="0.28" />
      </g>
      <circle cx="32" cy="32" r="3" fill="#10E86B" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M18.9 2H22l-6.8 7.8L23 22h-6.5l-5.1-6.7L5.6 22H2.5l7.3-8.3L1 2h6.7l4.6 6.1L18.9 2Zm-1.1 18h1.8L6.3 3.9H4.4L17.8 20Z" />
    </svg>
  );
}

function officialPostUrl(program: Program) {
  const url = program.officialPostUrl?.trim() ?? "";
  return isHttpUrl(url) ? url : null;
}

function programRegions(program: Program) {
  return Array.isArray(program.regions) ? program.regions.filter((region) => region.trim()) : [];
}

function PinIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <circle cx="12" cy="11" r="2.1" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function RegionTag({ program, compact = false }: { program: Program; compact?: boolean }) {
  const regions = programRegions(program);
  if (regions.length === 0) return null;
  const visible = compact && regions.length > 3 ? regions.slice(0, 3) : regions;
  const extra = compact && regions.length > 3 ? regions.length - 3 : 0;
  const label = `Region: ${visible.join(", ")}${extra ? ` +${extra}` : ""}`;
  return (
    <span
      className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#243038] px-2.5 py-1 text-[11px] leading-4 text-[#c5d0d8]"
      title={`Region: ${regions.join(", ")}`}
    >
      <PinIcon />
      <span className="min-w-0 break-words">{label}</span>
    </span>
  );
}

function ShieldIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3 5 6v6c0 4.2 2.8 7.4 7 8.8 4.2-1.4 7-4.6 7-8.8V6l-7-3Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path d="m8.8 12 2.1 2.1 4.3-4.4" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function tickerLabel(program: Program) {
  const reward = program.rewardSummary.length > 42
    ? `${program.rewardSummary.slice(0, 40).trim()}…`
    : program.rewardSummary;
  return `${program.project} · ${reward}`;
}

export function Directory({ catalog }: { catalog: Catalog }) {
  const [today, setToday] = useState<string>(utcTodayISO);
  const programs = useMemo(
    () => activePrograms(catalog.programs, today),
    [catalog.programs, today],
  );
  const [niche, setNiche] = useState<Niche | "All">("All");
  const [reward, setReward] = useState<RewardType | "All">("All");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("closing");
  const [shown, setShown] = useState(PAGE_SIZE);
  const [matcherOpen, setMatcherOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [profile, setProfile] = useState<MatchProfile | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<ViewTab>("open");
  const [radarSignal, setRadarSignal] = useState<RadarSignal | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const [spotlightId, setSpotlightId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [under1kOnly, setUnder1kOnly] = useState(false);

  useEffect(() => {
    setToday(localTodayISO());
    const saved = loadProfile();
    if (saved) {
      setProfile(saved);
      setSort("best");
    }
    setSavedIds(loadSavedIds());
    setAppliedIds(loadAppliedIds());
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("program");
    if (requested) setSpotlightId(requested);
    if (params.get("followers") === "under1k") setUnder1kOnly(true);
    setHydrated(true);
  }, []);

  useEffect(() => {
    setShown(PAGE_SIZE);
  }, [niche, reward, query, sort, profile, view, radarSignal, under1kOnly]);

  const scores = useMemo(() => {
    if (!profile) return null;
    return scoreCatalog(programs, profile);
  }, [profile, programs]);

  const appliedSet = useMemo(() => new Set(appliedIds), [appliedIds]);
  const savedSet = useMemo(() => new Set(savedIds), [savedIds]);

  const openPrograms = useMemo(
    () => programs.filter((program) => !appliedSet.has(program.id)),
    [programs, appliedSet],
  );

  const tabPrograms = useMemo(() => {
    if (view === "saved") {
      return catalog.programs.filter((program) => savedSet.has(program.id));
    }
    if (view === "applied") {
      return catalog.programs.filter((program) => appliedSet.has(program.id));
    }
    if (view === "new") {
      return openPrograms.filter((program) => isNewProgram(program, today));
    }
    if (view === "closing") {
      return openPrograms
        .filter((program) => isClosingWithin(program, today, 30))
        .sort((a, b) => (a.deadline ?? "").localeCompare(b.deadline ?? ""));
    }
    if (view === "paid") {
      return openPrograms.filter((program) => PAID_REWARD_TYPES.includes(program.rewardType));
    }
    return openPrograms;
  }, [view, catalog.programs, savedSet, appliedSet, openPrograms, today]);

  const scopedPrograms = useMemo(() => {
    if (radarSignal === "verified") {
      return tabPrograms.filter((program) => Boolean(officialPostUrl(program)));
    }
    if (radarSignal === "tokens") {
      return tabPrograms.filter((program) => isTokenPool(program));
    }
    return tabPrograms;
  }, [radarSignal, tabPrograms]);

  const tabCounts = useMemo(
    () => ({
      open: openPrograms.length,
      new: openPrograms.filter((program) => isNewProgram(program, today)).length,
      closing: openPrograms.filter((program) => isClosingWithin(program, today, 30)).length,
      paid: openPrograms.filter((program) => PAID_REWARD_TYPES.includes(program.rewardType)).length,
      saved: catalog.programs.filter((program) => savedSet.has(program.id)).length,
      applied: catalog.programs.filter((program) => appliedSet.has(program.id)).length,
    }),
    [openPrograms, today, catalog.programs, savedSet, appliedSet],
  );

  const nicheCounts = useMemo(() => {
    const counts = Object.fromEntries(NICHES.map((item) => [item, 0])) as Record<Niche, number>;
    for (const program of scopedPrograms) counts[program.niche] += 1;
    return counts;
  }, [scopedPrograms]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = scopedPrograms.filter((program) => {
      if (niche !== "All" && program.niche !== niche) return false;
      if (reward !== "All" && program.rewardType !== reward) return false;
      if (under1kOnly && program.minFollowers !== "Under 1K") return false;
      if (!q) return true;
      const haystack = [
        program.name,
        program.project,
        program.projectHandle,
        program.rewardSummary,
        program.rewardType,
        program.summary,
        program.requirements.join(" "),
        program.niche,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    const ranked = [...filtered];
    ranked.sort((a, b) => {
      if (view === "closing") {
        return (a.deadline ?? "").localeCompare(b.deadline ?? "") || a.name.localeCompare(b.name);
      }
      if (sort === "best" && scores) {
        return (scores.get(b.id)?.score ?? 0) - (scores.get(a.id)?.score ?? 0);
      }
      if (sort === "az") return a.name.localeCompare(b.name);
      if (sort === "newest" || view === "new") {
        return b.addedAt.localeCompare(a.addedAt) || a.name.localeCompare(b.name);
      }
      const aTime = a.deadline ? Date.parse(a.deadline) : Number.POSITIVE_INFINITY;
      const bTime = b.deadline ? Date.parse(b.deadline) : Number.POSITIVE_INFINITY;
      return aTime - bTime || a.name.localeCompare(b.name);
    });
    return ranked;
  }, [scopedPrograms, niche, reward, query, sort, scores, view, under1kOnly]);

  const featured = useMemo(
    () => openPrograms.filter((program) => program.featured),
    [openPrograms],
  );

  const tickerItems = useMemo(() => {
    const soon = openPrograms.filter((program) => isClosingSoon(program, today));
    const hot = [...featured, ...soon];
    const unique = hot.filter(
      (program, index) => hot.findIndex((item) => item.id === program.id) === index,
    );
    return unique.length > 0 ? unique : openPrograms.slice(0, 8);
  }, [featured, openPrograms, today]);

  const spotlight = spotlightId
    ? catalog.programs.find((program) => program.id === spotlightId) ?? null
    : null;

  const toggleSaved = useCallback((id: string) => {
    setSavedIds((current) => {
      const next = toggleId(current, id);
      saveSavedIds(next);
      return next;
    });
  }, []);

  const toggleApplied = useCallback((id: string) => {
    setAppliedIds((current) => {
      const next = toggleId(current, id);
      saveAppliedIds(next);
      return next;
    });
  }, []);

  const openMatcher = useCallback(() => setMatcherOpen(true), []);

  const copyProgramLink = useCallback(async (id: string) => {
    const url = programShareUrl(id);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const input = document.createElement("textarea");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current));
    }, 1600);
  }, []);

  function closeSpotlight() {
    setSpotlightId(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has("program")) {
      url.searchParams.delete("program");
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }

  function persist(next: MatchProfile | null) {
    setProfile(next);
    if (next) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setSort("best");
    } else {
      localStorage.removeItem(STORAGE_KEY);
      setSort("closing");
    }
  }

  const matched = Boolean(profile && scores);
  const displayName = profile?.name.trim() || "you";
  const page = visible.slice(0, shown);
  const closingSoonCount = programs.filter((program) => isClosingSoon(program, today)).length;

  return (
    <div className="relative z-10 min-h-screen">
      <header className="sticky top-0 z-30 border-b border-[#243038]/80 bg-[#06080b] md:bg-[#06080b]/82 md:backdrop-blur-md">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 sm:flex sm:justify-between sm:px-6">
          <a href="#top" className="flex items-center gap-3">
            <RadarMark />
            <div>
              <div className="font-[family-name:var(--font-syne)] text-xl tracking-tight">
                Amba<span className="text-[#10E86B]">Radar</span>
              </div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-[#8b98a5]">
                Live ambassador directory
              </div>
            </div>
          </a>
          <div className="justify-self-end sm:order-3">
            <SiteMenu />
          </div>
          <div className="col-span-2 flex flex-wrap items-center gap-2 sm:order-2 sm:ml-auto">
            <button
              type="button"
              onClick={() => setMatcherOpen(true)}
              className="rounded-full bg-[#10E86B] px-4 py-2 text-sm font-semibold text-[#04110a] shadow-[0_0_24px_rgba(16,232,107,0.28)] hover:bg-[#00E57A]"
            >
              Find My Match %
            </button>
            <a
              href={CURATOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-[#243038] px-4 py-2 text-sm text-[#e8eef2] hover:border-[#10E86B]/60"
            >
              Follow {CURATOR_HANDLE}
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <section className="relative mb-6 overflow-visible rounded-[28px] border border-[#243038] bg-[#0b1114]/70 px-5 py-8 sm:px-8">
          <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="max-w-3xl">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#243038] bg-[#10151a]/90 px-3 py-1 text-xs text-[#8b98a5]">
              <span className="radar-pulse" />
              Last verified {formatVerified(catalog.updatedAt)}
            </p>
            <h1 className="font-[family-name:var(--font-syne)] text-4xl leading-tight tracking-tight sm:text-5xl">
              Catch the ambassador drops that actually fit.
            </h1>
            <p className="mt-3 max-w-2xl text-[#c5d0d8]">
              Source-verified Web3 ambassador and creator programs across nine niches.
              Expired listings drop off automatically. Filter, search, or run a 10-second match.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <a
                href="/profile-audit"
                className="stat-pill"
                style={{ borderColor: "rgba(16,232,107,0.35)", background: "rgba(16,232,107,0.1)", color: "#d9ffe9" }}
              >
                X Profile & Bio Audit
              </a>
              <span className="stat-pill">{programs.length} Verified Open</span>
              <span className="stat-pill" style={{ borderColor: "rgba(34,211,238,0.28)", background: "rgba(34,211,238,0.08)", color: "#d7f7ff" }}>
                {NICHES.length} Niches
              </span>
              <span className="stat-pill" style={{ borderColor: "rgba(240,180,41,0.28)", background: "rgba(240,180,41,0.08)", color: "#ffe9b0" }}>
                Auto-Cleaned
              </span>
              <span className="stat-pill" style={{ borderColor: "rgba(255,122,89,0.28)", background: "rgba(255,122,89,0.08)", color: "#ffd2c6" }}>
                {closingSoonCount} closing soon
              </span>
            </div>
          </div>
          <HeroRadar
            liveCount={programs.length}
            onPaidClick={() => {
              setRadarSignal(null);
              setView("paid");
              setNiche("All");
              setReward("All");
              setQuery("");
              scrollToDirectory();
            }}
            onDirectoryClick={(signal) => {
              setRadarSignal(signal);
              setView("open");
              setNiche("All");
              setReward("All");
              setQuery("");
              scrollToDirectory();
            }}
          />
          </div>
        </section>

        <section className="ticker mb-6 rounded-2xl border border-[#243038] bg-[#0d1318]/90 py-2.5" aria-label="Live drops and hot rewards">
          <div className="mb-1 px-4 text-[11px] uppercase tracking-[0.16em] text-[#8b98a5]">
            Live drops / hot rewards
          </div>
          <div className="ticker-track px-4">
            {[...tickerItems, ...tickerItems].map((program, index) => (
              <a
                key={`${program.id}-${index}`}
                href={program.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#243038] bg-[#10181d] px-3 py-1.5 text-xs text-[#e8eef2] hover:border-[#10E86B]/50"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#10E86B]" />
                {tickerLabel(program)}
              </a>
            ))}
          </div>
        </section>

        {featured.length > 0 ? (
          <section className="mb-8">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2 className="font-[family-name:var(--font-syne)] text-2xl">Hot & Featured Drops</h2>
                <p className="text-sm text-[#8b98a5]">Spotlight programs with standout rewards or campus deadlines.</p>
              </div>
              <span className="text-xs text-[#10E86B]">{featured.length} featured</span>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {featured.map((program) => (
                <FeaturedCard
                  key={program.id}
                  program={program}
                  today={today}
                />
              ))}
            </div>
          </section>
        ) : null}

        {matched && profile ? (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#10E86B]/30 bg-[#10E86B]/10 px-4 py-3">
            <div>
              <div className="text-sm font-medium text-[#10E86B]">Top matches for {displayName}</div>
              <div className="text-xs text-[#8b98a5]">
                Ranked by niche, role, and follower fit. Scores stay on this device.
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMatcherOpen(true)}
                className="rounded-full border border-[#10E86B]/40 px-3 py-1.5 text-sm text-[#10E86B]"
              >
                Edit Match
              </button>
              <button
                type="button"
                onClick={() => persist(null)}
                className="rounded-full border border-[#243038] px-3 py-1.5 text-sm text-[#8b98a5]"
              >
                Clear
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setMatcherOpen(true)}
            className="mb-5 flex w-full items-center justify-between gap-3 rounded-2xl border border-dashed border-[#243038] bg-[#10151a]/70 px-4 py-3 text-left hover:border-[#10E86B]/40"
          >
            <span className="text-sm text-[#c5d0d8]">
              Match your profile in 10 seconds and unlock a compatibility score for every program.
            </span>
            <span className="shrink-0 text-sm text-[#10E86B]">Find My Match % →</span>
          </button>
        )}

        <section id="directory" className="mb-4 flex flex-wrap gap-2 scroll-mt-24" aria-label="Quick views">
          {(
            [
              ["open", "All Open", tabCounts.open],
              ["new", "New in 24h", tabCounts.new],
              ["closing", "Closing Soon", tabCounts.closing],
              ["paid", "Paid / USDC", tabCounts.paid],
              ["saved", "Saved", tabCounts.saved],
              ["applied", "Applied", tabCounts.applied],
            ] as const
          ).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              className="view-tab"
              data-active={view === id}
              onClick={() => {
                setRadarSignal(null);
                setView(id);
              }}
            >
              {label}
              <span className="view-count">{count}</span>
            </button>
          ))}
        </section>

        <section className="mb-6 space-y-3 rounded-2xl border border-[#243038] bg-[#10151a]/80 p-4">
          <div className="flex flex-wrap gap-2">
            <FilterChip
              active={niche === "All"}
              onClick={() => setNiche("All")}
              label={`All · ${scopedPrograms.length}`}
            />
            {NICHES.map((item) => (
              <FilterChip
                key={item}
                active={niche === item}
                onClick={() => setNiche(item)}
                label={`${item} · ${nicheCounts[item]}`}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <FilterChip active={reward === "All"} onClick={() => setReward("All")} label="All rewards" />
            {REWARD_TYPES.map((item) => (
              <FilterChip
                key={item}
                active={reward === item}
                onClick={() => setReward(item)}
                label={item}
              />
            ))}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search project, handle, reward, summary, requirements"
              className="w-full rounded-xl border border-[#243038] bg-[#0b1014] px-3 py-2.5 text-sm outline-none placeholder:text-[#66727d] focus:border-[#10E86B]/60"
            />
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              className="rounded-xl border border-[#243038] bg-[#0b1014] px-3 py-2.5 text-sm outline-none focus:border-[#10E86B]/60"
            >
              {matched ? <option value="best">Best Match</option> : null}
              <option value="closing">Closing Soon</option>
              <option value="newest">Newest</option>
              <option value="az">A–Z</option>
            </select>
          </div>
        </section>

        {radarSignal ? (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-[#243038] bg-[#10151a]/80 px-4 py-2.5">
            <div className="text-sm text-[#c5d0d8]">
              {radarSignal === "verified" ? "Official X Post" : "Token Pool"}
            </div>
            <button
              type="button"
              onClick={() => setRadarSignal(null)}
              className="text-sm text-[#10E86B]"
            >
              Clear
            </button>
          </div>
        ) : null}

        {under1kOnly ? (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-[#243038] bg-[#10151a]/80 px-4 py-2.5">
            <div className="text-sm text-[#c5d0d8]">Under 1K programs</div>
            <button
              type="button"
              onClick={() => {
                setUnder1kOnly(false);
                const url = new URL(window.location.href);
                url.searchParams.delete("followers");
                window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
              }}
              className="text-sm text-[#10E86B]"
            >
              Clear
            </button>
          </div>
        ) : null}

        <div className="mb-4 text-sm text-[#8b98a5]">
          Showing {page.length} of {visible.length} matching · {radarSignal ? scopedPrograms.length : tabCounts[view]} in this view
        </div>

        {visible.length === 0 ? (
          <div className="rounded-2xl border border-[#243038] bg-[#10151a] px-4 py-12 text-center text-[#8b98a5]">
            No programs match those filters. Clear search or pick another niche.
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {page.map((program) => (
                <ProgramCard
                  key={program.id}
                  program={program}
                  today={today}
                  match={matched && hydrated ? scores?.get(program.id) : undefined}
                  saved={savedSet.has(program.id)}
                  applied={appliedSet.has(program.id)}
                  copied={copiedId === program.id}
                  onUnlock={openMatcher}
                  onToggleSaved={toggleSaved}
                  onToggleApplied={toggleApplied}
                  onCopy={copyProgramLink}
                />
              ))}
            </div>
            {shown < visible.length ? (
              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShown((count) => count + PAGE_SIZE)}
                  className="rounded-full border border-[#10E86B]/40 bg-[#10E86B]/10 px-5 py-2.5 text-sm font-medium text-[#10E86B] hover:bg-[#10E86B]/16"
                >
                  Show more · {visible.length - shown} remaining
                </button>
              </div>
            ) : null}
          </>
        )}
      </main>

      <footer className="mt-12 border-t border-[#243038] px-4 py-8 text-sm text-[#8b98a5] sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <p>
            Curated by{" "}
            <a
              href={CURATOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#10E86B] hover:underline"
            >
              {CURATOR_HANDLE}
            </a>
          </p>
          <button
            type="button"
            onClick={() => setSubmitOpen(true)}
            className="rounded-full border border-[#243038] px-4 py-2 text-[#e8eef2] hover:border-[#10E86B]/50"
          >
            Submit a Program
          </button>
        </div>
      </footer>

      {spotlight ? (
        <ProgramSpotlight
          program={spotlight}
          today={today}
          saved={savedSet.has(spotlight.id)}
          applied={appliedSet.has(spotlight.id)}
          copied={copiedId === spotlight.id}
          onClose={closeSpotlight}
          onToggleSaved={() => toggleSaved(spotlight.id)}
          onToggleApplied={() => toggleApplied(spotlight.id)}
          onCopy={() => copyProgramLink(spotlight.id)}
        />
      ) : null}

      {matcherOpen ? (
        <MatcherModal
          initial={profile}
          onClose={() => setMatcherOpen(false)}
          onComplete={(next) => {
            persist(next);
            setMatcherOpen(false);
          }}
        />
      ) : null}

      {submitOpen ? <SubmitModal onClose={() => setSubmitOpen(false)} /> : null}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button type="button" className="chip" data-active={active} onClick={onClick}>
      {label}
    </button>
  );
}

function deadlinePill(program: Program, today: string | null) {
  const urgent = today ? urgencyLabel(program, today) : null;
  if (urgent) {
    return (
      <span className="rounded-full bg-[#ff7a59]/16 px-2.5 py-1 text-[11px] font-medium text-[#ffb199]">
        {urgent}
      </span>
    );
  }
  return (
    <span className="rounded-full border border-[#243038] px-2.5 py-1 text-[11px] text-[#8b98a5]">
      {program.deadlineLabel}
    </span>
  );
}

function FeaturedCard({ program, today }: { program: Program; today: string }) {
  const accent = NICHE_ACCENT[program.niche];
  const postUrl = officialPostUrl(program);
  return (
    <article
      className="featured-card card min-w-[280px] max-w-[320px] shrink-0 p-4"
      style={{ "--card-accent": accent } as CSSProperties}
    >
      <div className="text-[11px] uppercase tracking-[0.14em]" style={{ color: accent }}>
        Featured · {program.niche}
      </div>
      <h3 className="mt-2 font-[family-name:var(--font-syne)] text-lg leading-snug">{program.project}</h3>
      {isHttpUrl(program.projectXUrl) ? (
        <a
          href={program.projectXUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="x-link mt-1 text-sm hover:underline"
          style={{ color: accent }}
        >
          <XIcon />
          {program.projectHandle}
        </a>
      ) : null}
      <p className="mt-2 text-sm text-[#c5d0d8]">{program.rewardSummary}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {deadlinePill(program, today)}
        <RegionTag program={program} compact />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {postUrl ? (
          <a
            href={postUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-[#22D3EE] hover:underline"
          >
            <XIcon />
            Official X Post
          </a>
        ) : null}
        {isHttpUrl(program.applyUrl) ? (
          <a
            href={program.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="apply-btn"
          >
            Apply <span className="arrow">→</span>
          </a>
        ) : null}
      </div>
    </article>
  );
}

function CardActions({
  saved,
  applied,
  copied,
  onToggleSaved,
  onToggleApplied,
  onCopy,
}: {
  saved: boolean;
  applied: boolean;
  copied: boolean;
  onToggleSaved: () => void;
  onToggleApplied: () => void;
  onCopy: () => void;
}) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" className="card-action" data-active={saved} onClick={onToggleSaved}>
        {saved ? "Saved" : "Save"}
      </button>
      <button type="button" className="card-action" data-active={applied} onClick={onToggleApplied}>
        {applied ? "Undo / Not Applied" : "Mark as Applied"}
      </button>
      <button type="button" className="card-action" data-active={copied} onClick={onCopy}>
        {copied ? "Link copied!" : "Copy Link"}
      </button>
    </div>
  );
}

const ProgramCard = memo(function ProgramCard({
  program,
  today,
  match,
  saved,
  applied,
  copied,
  onUnlock,
  onToggleSaved,
  onToggleApplied,
  onCopy,
}: {
  program: Program;
  today: string;
  match?: MatchResult;
  saved: boolean;
  applied: boolean;
  copied: boolean;
  onUnlock: () => void;
  onToggleSaved: (id: string) => void;
  onToggleApplied: (id: string) => void;
  onCopy: (id: string) => void;
}) {
  const applyOk = isHttpUrl(program.applyUrl);
  const sourceOk = isHttpUrl(program.verifiedSourceUrl);
  const projectOk = isHttpUrl(program.projectXUrl);
  const postUrl = officialPostUrl(program);
  const tier = match ? matchTier(match.score) : null;
  const accent = NICHE_ACCENT[program.niche];

  return (
    <article
      id={`program-${program.id}`}
      className="card flex flex-col p-4"
      style={{ "--card-accent": accent } as CSSProperties}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-syne)] text-lg leading-snug">{program.name}</h2>
          {projectOk ? (
            <a
              href={program.projectXUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="x-link text-sm hover:underline"
              style={{ color: accent }}
            >
              <XIcon />
              {program.projectHandle}
            </a>
          ) : (
            <span className="text-sm text-[#8b98a5]">{program.projectHandle}</span>
          )}
        </div>
        <span className="rounded-full border border-[#243038] px-2 py-0.5 text-[11px] text-[#8b98a5]">
          {program.status}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <span
          className="rounded-full px-2.5 py-1 text-[11px]"
          style={{ background: `${accent}22`, color: accent }}
        >
          {program.niche}
        </span>
        {deadlinePill(program, today)}
        <span className="rounded-full border border-[#243038] px-2.5 py-1 text-[11px] text-[#c5d0d8]">
          {program.minFollowers}
        </span>
        <RegionTag program={program} compact />
      </div>

      <div className="mt-4 rounded-xl border border-[#243038] bg-[#0b1014] p-3">
        <div className="text-[11px] uppercase tracking-[0.14em] text-[#8b98a5]">{program.rewardType}</div>
        <div className="mt-1 text-sm font-medium text-[#e8eef2]">{program.rewardSummary}</div>
      </div>

      <p className="mt-3 text-sm leading-6 text-[#c5d0d8]">{program.summary}</p>
      <ul className="mt-3 space-y-1.5 text-sm text-[#8b98a5]">
        {program.requirements.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full" style={{ background: accent }} />
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          {sourceOk ? (
            <a
              href={program.verifiedSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-[#10E86B] hover:underline"
            >
              <ShieldIcon />
              Verified · {program.verifiedSourceLabel}
            </a>
          ) : (
            <span className="text-xs text-[#8b98a5]">Verified source unavailable</span>
          )}
          {postUrl ? (
            <a
              href={postUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-[#22D3EE] hover:underline"
            >
              <XIcon />
              Official X Post
            </a>
          ) : null}
        </div>
        {applyOk ? (
          <a
            href={program.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="apply-btn"
          >
            Apply <span className="arrow">→</span>
          </a>
        ) : null}
      </div>

      <CardActions
        saved={saved}
        applied={applied}
        copied={copied}
        onToggleSaved={() => onToggleSaved(program.id)}
        onToggleApplied={() => onToggleApplied(program.id)}
        onCopy={() => onCopy(program.id)}
      />

      <div className="mt-4 flex items-end justify-between gap-3 border-t border-[#243038] pt-3">
        {match ? (
          <div className="group relative">
            <span
              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                tier === "high"
                  ? "bg-[#10E86B]/15 text-[#10E86B]"
                  : tier === "mid"
                    ? "bg-[#f0b429]/15 text-[#f0b429]"
                    : "bg-[#7d8b99]/15 text-[#9aa8b5]"
              }`}
              title={match.note}
            >
              {match.score}% match
            </span>
            <span className="pointer-events-none absolute bottom-full left-0 mb-2 hidden w-56 rounded-lg border border-[#243038] bg-[#0b1014] p-2 text-[11px] leading-4 text-[#c5d0d8] group-hover:block">
              {match.note}
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onUnlock}
            className="rounded-full border border-[#243038] px-2.5 py-1 text-[11px] text-[#8b98a5] hover:border-[#10E86B]/40 hover:text-[#10E86B]"
          >
            Unlock your match % →
          </button>
        )}
        <span className="text-[11px] text-[#66727d]">{program.project}</span>
      </div>
    </article>
  );
});

function ProgramSpotlight({
  program,
  today,
  saved,
  applied,
  copied,
  onClose,
  onToggleSaved,
  onToggleApplied,
  onCopy,
}: {
  program: Program;
  today: string;
  saved: boolean;
  applied: boolean;
  copied: boolean;
  onClose: () => void;
  onToggleSaved: () => void;
  onToggleApplied: () => void;
  onCopy: () => void;
}) {
  const accent = NICHE_ACCENT[program.niche];
  const postUrl = officialPostUrl(program);
  return (
    <div className="modal-backdrop fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div
        className="card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-5 shadow-2xl"
        style={{ "--card-accent": accent } as CSSProperties}
        role="dialog"
        aria-label={program.name}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em]" style={{ color: accent }}>
              Shared program
            </div>
            <h2 className="mt-1 font-[family-name:var(--font-syne)] text-2xl leading-snug">{program.name}</h2>
            {isHttpUrl(program.projectXUrl) ? (
              <a
                href={program.projectXUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="x-link mt-1 text-sm hover:underline"
                style={{ color: accent }}
              >
                <XIcon />
                {program.projectHandle}
              </a>
            ) : null}
          </div>
          <button type="button" onClick={onClose} className="text-sm text-[#8b98a5]">
            Close
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-full px-2.5 py-1 text-[11px]" style={{ background: `${accent}22`, color: accent }}>
            {program.niche}
          </span>
          {deadlinePill(program, today)}
          <RegionTag program={program} />
        </div>
        <div className="mt-4 rounded-xl border border-[#243038] bg-[#0b1014] p-3">
          <div className="text-[11px] uppercase tracking-[0.14em] text-[#8b98a5]">{program.rewardType}</div>
          <div className="mt-1 text-sm font-medium">{program.rewardSummary}</div>
        </div>
        <p className="mt-3 text-sm leading-6 text-[#c5d0d8]">{program.summary}</p>
        <ul className="mt-3 space-y-1.5 text-sm text-[#8b98a5]">
          {program.requirements.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {isHttpUrl(program.verifiedSourceUrl) ? (
            <a
              href={program.verifiedSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-[#10E86B] hover:underline"
            >
              <ShieldIcon />
              Verified · {program.verifiedSourceLabel}
            </a>
          ) : null}
          {postUrl ? (
            <a
              href={postUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-[#22D3EE] hover:underline"
            >
              <XIcon />
              Official X Post
            </a>
          ) : null}
          {isHttpUrl(program.applyUrl) ? (
            <a href={program.applyUrl} target="_blank" rel="noopener noreferrer" className="apply-btn">
              Apply <span className="arrow">→</span>
            </a>
          ) : null}
        </div>
        <CardActions
          saved={saved}
          applied={applied}
          copied={copied}
          onToggleSaved={onToggleSaved}
          onToggleApplied={onToggleApplied}
          onCopy={onCopy}
        />
      </div>
    </div>
  );
}

function MatcherModal({
  initial,
  onClose,
  onComplete,
}: {
  initial: MatchProfile | null;
  onClose: () => void;
  onComplete: (profile: MatchProfile) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [roles, setRoles] = useState<Role[]>(initial?.roles ?? []);
  const [niches, setNiches] = useState<Niche[]>(initial?.niches ?? []);
  const [followerRange, setFollowerRange] = useState<FollowerRange | null>(
    initial?.followerRange ?? null,
  );
  const [scanning, setScanning] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");

  function toggle<T>(list: T[], value: T, setter: (next: T[]) => void) {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  function submit() {
    if (roles.length === 0 && niches.length === 0 && !followerRange) {
      setError("Pick at least one role, niche, or follower range.");
      return;
    }
    setError("");
    setScanning(true);
    setStep(0);
    window.setTimeout(() => setStep(1), 330);
    window.setTimeout(() => setStep(2), 660);
    window.setTimeout(() => {
      onComplete({
        name: name.trim().slice(0, 40),
        roles,
        niches,
        followerRange,
      });
    }, 1000);
  }

  return (
    <div className="modal-backdrop fixed inset-0 z-40 flex items-end justify-center p-4 sm:items-center">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#243038] bg-[#10151a] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-syne)] text-2xl">Find My Match %</h2>
            <p className="mt-1 text-sm text-[#8b98a5]">Quick chips. About 10 seconds.</p>
          </div>
          <button type="button" onClick={onClose} className="text-sm text-[#8b98a5]">
            Close
          </button>
        </div>

        {scanning ? (
          <div className="py-12 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center">
              <RadarMark size={56} />
            </div>
            <div className="text-[#10E86B]">{SCAN_STEPS[step]}</div>
            <div className="mx-auto mt-4 w-48 overflow-hidden rounded-full bg-[#0b1014]">
              <div className="scan-bar" />
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <label className="block">
              <span className="text-sm text-[#c5d0d8]">Name or handle (optional)</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="@yourhandle"
                className="mt-2 w-full rounded-xl border border-[#243038] bg-[#0b1014] px-3 py-2.5 text-sm outline-none focus:border-[#10E86B]/60"
              />
            </label>

            <fieldset>
              <legend className="text-sm text-[#c5d0d8]">What do you do?</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {ROLES.map((role) => (
                  <button
                    key={role}
                    type="button"
                    className="chip"
                    data-active={roles.includes(role)}
                    onClick={() => toggle(roles, role, setRoles)}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm text-[#c5d0d8]">Which niches are you into?</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {NICHES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className="chip"
                    data-active={niches.includes(item)}
                    onClick={() => toggle(niches, item, setNiches)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm text-[#c5d0d8]">Follower range</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {FOLLOWER_RANGES.map((range) => (
                  <button
                    key={range}
                    type="button"
                    className="chip"
                    data-active={followerRange === range}
                    onClick={() => setFollowerRange(range)}
                  >
                    {range}
                  </button>
                ))}
              </div>
            </fieldset>

            {error ? <p className="text-sm text-[#f0b429]">{error}</p> : null}

            <button
              type="button"
              onClick={submit}
              className="w-full rounded-full bg-[#10E86B] py-2.5 text-sm font-semibold text-[#04110a] hover:bg-[#00E57A]"
            >
              Scan programs
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function SubmitModal({ onClose }: { onClose: () => void }) {
  const [programName, setProgramName] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [niche, setNiche] = useState<Niche>(NICHES[0]);
  const [reward, setReward] = useState("");
  const [officialLink, setOfficialLink] = useState("");
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("saving");
    setMessage("");
    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          programName,
          xHandle,
          niche,
          reward,
          officialLink,
          company,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setStatus("error");
        setMessage(data.error ?? "Could not save that submission.");
        return;
      }
      setStatus("done");
    } catch {
      setStatus("error");
      setMessage("Could not reach the submission desk. Try again.");
    }
  }

  return (
    <div className="modal-backdrop fixed inset-0 z-40 flex items-end justify-center p-4 sm:items-center">
      <div className="w-full max-w-lg rounded-2xl border border-[#243038] bg-[#10151a] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-syne)] text-2xl">Submit a Program</h2>
            <p className="mt-1 text-sm text-[#8b98a5]">
              Projects and curators can send a live program for review.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-sm text-[#8b98a5]">
            Close
          </button>
        </div>

        {status === "done" ? (
          <div className="mt-6 rounded-xl border border-[#10E86B]/30 bg-[#10E86B]/10 p-4">
            <div className="font-medium text-[#10E86B]">Submission received</div>
            <p className="mt-1 text-sm text-[#c5d0d8]">
              Thanks. The program is stored for curator review and is not added to the live catalog yet.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 rounded-full bg-[#10E86B] px-4 py-2 text-sm font-semibold text-[#04110a]"
            >
              Back to the directory
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-3">
            <input
              tabIndex={-1}
              autoComplete="off"
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              className="hidden"
              aria-hidden="true"
            />
            <Field label="Program name" value={programName} onChange={setProgramName} required />
            <Field label="X handle" value={xHandle} onChange={setXHandle} placeholder="@project" required />
            <label className="block text-sm">
              <span className="text-[#c5d0d8]">Niche</span>
              <select
                value={niche}
                onChange={(event) => setNiche(event.target.value as Niche)}
                className="mt-1 w-full rounded-xl border border-[#243038] bg-[#0b1014] px-3 py-2.5 outline-none"
              >
                {NICHES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <Field label="Reward" value={reward} onChange={setReward} placeholder="Monthly USDC, prize pool…" required />
            <Field
              label="Official link"
              value={officialLink}
              onChange={setOfficialLink}
              placeholder="https://"
              required
            />
            {status === "error" ? <p className="text-sm text-[#f0b429]">{message}</p> : null}
            <button
              type="submit"
              disabled={status === "saving"}
              className="w-full rounded-full bg-[#10E86B] py-2.5 text-sm font-semibold text-[#04110a] disabled:opacity-60"
            >
              {status === "saving" ? "Sending…" : "Send submission"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className="text-[#c5d0d8]">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        className="mt-1 w-full rounded-xl border border-[#243038] bg-[#0b1014] px-3 py-2.5 outline-none focus:border-[#10E86B]/60"
      />
    </label>
  );
}
