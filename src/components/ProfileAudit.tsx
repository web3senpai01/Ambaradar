"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  auditSourcesById,
  profileAudit,
  type AuditSource,
} from "@/data/profileAudit";
import {
  AUDIT_NICHES,
  AUDIT_ROLES,
  EXPERIENCE_LEVELS,
  scoreProfile,
  type AuditInput,
  type AuditNiche,
  type AuditRole,
  type BannerType,
  type ContentMix,
  type CriterionResult,
  type ExperienceLevel,
  type PfpType,
  type PostingFrequency,
} from "@/lib/profileAudit";
import { CURATOR_HANDLE, CURATOR_URL } from "@/data/catalog";

const EMPTY: AuditInput = {
  handle: "",
  displayName: "",
  role: "Ambassador",
  customRole: "",
  niche: "DeFi",
  experience: "Newbie",
  audience: "",
  proof: "",
  bio: "",
  link: "",
  pinned: "",
  pfp: "avatar",
  banner: "generic",
  visualsMatch: false,
  frequency: "few",
  contentMix: "mix",
  oneNiche: true,
  thoughtfulReplies: false,
  visibleProof: false,
  hasHighlights: false,
  completeClean: false,
};

function RadarMark() {
  return (
    <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true">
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

function Sources({ ids }: { ids: string[] }) {
  const sources = ids
    .map((id) => auditSourcesById[id])
    .filter((source): source is AuditSource => Boolean(source));
  if (sources.length === 0) return null;
  const grouped = new Map<string, AuditSource[]>();
  for (const source of sources) {
    const list = grouped.get(source.author) ?? [];
    list.push(source);
    grouped.set(source.author, list);
  }
  const authors = [...grouped.entries()];
  return (
    <p className="mt-2 text-xs leading-5 text-[#8b98a5]">
      Why: based on posts from{" "}
      {authors.map(([author, posts], index) => (
        <span key={author}>
          {index > 0 ? ", " : ""}
          {posts.map((source, postIndex) => (
            <span key={source.id}>
              {postIndex > 0 ? " " : ""}
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#22D3EE] hover:underline"
              >
                {postIndex === 0 ? author : `post ${postIndex + 1}`}
              </a>
            </span>
          ))}
          <span className="text-[#66727d]"> ({posts[0].role})</span>
        </span>
      ))}
      .
    </p>
  );
}

function CopyBlock({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-2xl border border-[#243038] bg-[#0b1014] p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="text-sm font-medium text-[#e8eef2]">{label}</div>
        <button
          type="button"
          className="card-action"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <textarea
        readOnly
        value={text}
        className="min-h-24 w-full resize-y rounded-xl border border-[#243038] bg-[#10151a] px-3 py-2 text-sm leading-6 text-[#c5d0d8] outline-none"
      />
      <div className="mt-1 text-[11px] text-[#66727d]">{text.length} characters · suggestion, edit before you use it</div>
    </div>
  );
}

function Chip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="chip" data-active={active} onClick={onClick}>
      {label}
    </button>
  );
}

function YesNo({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="rounded-2xl border border-[#243038] bg-[#0b1014] p-3">
      <div className="mb-2 text-sm text-[#c5d0d8]">{label}</div>
      <div className="flex gap-2">
        <Chip active={value} label="Yes" onClick={() => onChange(true)} />
        <Chip active={!value} label="No" onClick={() => onChange(false)} />
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
}) {
  const className =
    "w-full rounded-xl border border-[#243038] bg-[#0b1014] px-3 py-2.5 text-sm outline-none placeholder:text-[#66727d] focus:border-[#10E86B]/60";
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-[#c5d0d8]">{label}</span>
      {multiline ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={`${className} min-h-24`}
        />
      ) : (
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={className}
        />
      )}
    </label>
  );
}

function statusColor(status: CriterionResult["status"]) {
  if (status === "pass") return "#10E86B";
  if (status === "weak") return "#f0b429";
  if (status === "tip") return "#22D3EE";
  return "#ff7a59";
}

export function ProfileAudit() {
  const [input, setInput] = useState<AuditInput>(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const result = useMemo(() => (submitted ? scoreProfile(input) : null), [submitted, input]);

  function update<K extends keyof AuditInput>(key: K, value: AuditInput[K]) {
    setInput((current) => ({ ...current, [key]: value }));
  }

  const weakItems = result?.items.filter((item) => item.status === "fail" || item.status === "weak") ?? [];

  return (
    <div className="relative z-10 min-h-screen">
      <header className="sticky top-0 z-30 border-b border-[#243038]/80 bg-[#06080b]/82 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <RadarMark />
            <div>
              <div className="font-[family-name:var(--font-syne)] text-xl tracking-tight">
                Amba<span className="text-[#10E86B]">Radar</span>
              </div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-[#8b98a5]">
                Live ambassador directory
              </div>
            </div>
          </Link>
          <nav className="flex flex-wrap items-center gap-2" aria-label="Main">
            <Link
              href="/"
              className="rounded-full border border-[#243038] px-4 py-2 text-sm text-[#e8eef2] hover:border-[#10E86B]/60"
            >
              Directory
            </Link>
            <Link
              href="/profile-audit"
              className="rounded-full border border-[#10E86B]/50 bg-[#10E86B]/10 px-4 py-2 text-sm text-[#10E86B]"
            >
              Profile Audit
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#243038] bg-[#10151a]/90 px-3 py-1 text-xs text-[#8b98a5]">
          Free · no sign-in · stays in this browser
        </p>
        <h1 className="font-[family-name:var(--font-syne)] text-4xl leading-tight tracking-tight">
          X Profile & Bio Audit
        </h1>
        <p className="mt-3 text-[#c5d0d8]">
          Paste what is on the profile and answer a few questions we cannot read from the text.
          The score is rule-based and runs on this device.
        </p>
        <p className="mt-4 rounded-2xl border border-[#243038] bg-[#10151a]/80 px-4 py-3 text-sm leading-6 text-[#c5d0d8]">
          {profileAudit.disclaimer}
        </p>

        <form
          className="mt-6 space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <section className="card space-y-4 p-4 sm:p-5">
            <h2 className="font-[family-name:var(--font-syne)] text-xl">Profile basics</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="X handle" value={input.handle} onChange={(value) => update("handle", value)} placeholder="@yourhandle" />
              <Field label="Display name" value={input.displayName} onChange={(value) => update("displayName", value)} placeholder="David | Web3 Community Manager" />
            </div>
            <div>
              <div className="mb-2 text-sm text-[#c5d0d8]">Role you are going for</div>
              <div className="flex flex-wrap gap-2">
                {AUDIT_ROLES.map((role) => (
                  <Chip key={role} active={input.role === role} label={role} onClick={() => update("role", role as AuditRole)} />
                ))}
              </div>
            </div>
            {input.role === "Other" ? (
              <Field label="Your role" value={input.customRole} onChange={(value) => update("customRole", value)} placeholder="Moderator, designer…" />
            ) : null}
            <div>
              <div className="mb-2 text-sm text-[#c5d0d8]">Niche</div>
              <div className="flex flex-wrap gap-2">
                {AUDIT_NICHES.map((niche) => (
                  <Chip key={niche} active={input.niche === niche} label={niche} onClick={() => update("niche", niche as AuditNiche)} />
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 text-sm text-[#c5d0d8]">Experience</div>
              <div className="flex flex-wrap gap-2">
                {EXPERIENCE_LEVELS.map((level) => (
                  <Chip
                    key={level}
                    active={input.experience === level}
                    label={level}
                    onClick={() => update("experience", level as ExperienceLevel)}
                  />
                ))}
              </div>
            </div>
            <Field
              label="Who you help (optional)"
              value={input.audience}
              onChange={(value) => update("audience", value)}
              placeholder="DeFi founders, NFT communities…"
            />
            <Field
              label="One proof point or number (optional)"
              value={input.proof}
              onChange={(value) => update("proof", value)}
              placeholder="Grew a Discord from 400 to 2,100 members"
            />
          </section>

          <section className="card space-y-4 p-4 sm:p-5">
            <h2 className="font-[family-name:var(--font-syne)] text-xl">Paste the profile text</h2>
            <Field label="Bio" value={input.bio} onChange={(value) => update("bio", value)} placeholder="Paste the bio" multiline />
            <Field label="Link in bio" value={input.link} onChange={(value) => update("link", value)} placeholder="https://" />
            <Field label="Pinned post text" value={input.pinned} onChange={(value) => update("pinned", value)} placeholder="Paste the pinned post or thread" multiline />
          </section>

          <section className="card space-y-4 p-4 sm:p-5">
            <h2 className="font-[family-name:var(--font-syne)] text-xl">What we cannot read</h2>
            <div>
              <div className="mb-2 text-sm text-[#c5d0d8]">Profile picture</div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["face", "Clear face photo"],
                    ["avatar", "Original recognizable avatar"],
                    ["generic", "Generic or default"],
                    ["nft", "NFT that is not mine"],
                  ] as const
                ).map(([value, label]) => (
                  <Chip key={value} active={input.pfp === value} label={label} onClick={() => update("pfp", value as PfpType)} />
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 text-sm text-[#c5d0d8]">Banner</div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["work", "Shows niche, project, or results"],
                    ["generic", "Generic"],
                    ["none", "None"],
                  ] as const
                ).map(([value, label]) => (
                  <Chip key={value} active={input.banner === value} label={label} onClick={() => update("banner", value as BannerType)} />
                ))}
              </div>
            </div>
            <YesNo label="Do the profile picture and banner match?" value={input.visualsMatch} onChange={(value) => update("visualsMatch", value)} />
            <div>
              <div className="mb-2 text-sm text-[#c5d0d8]">Posting frequency</div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["daily", "Daily"],
                    ["few", "A few times a week"],
                    ["rarely", "Rarely"],
                  ] as const
                ).map(([value, label]) => (
                  <Chip
                    key={value}
                    active={input.frequency === value}
                    label={label}
                    onClick={() => update("frequency", value as PostingFrequency)}
                  />
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 text-sm text-[#c5d0d8]">Content mix</div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["original", "Mostly original posts"],
                    ["mix", "A mix"],
                    ["reposts", "Mostly reposts"],
                  ] as const
                ).map(([value, label]) => (
                  <Chip
                    key={value}
                    active={input.contentMix === value}
                    label={label}
                    onClick={() => update("contentMix", value as ContentMix)}
                  />
                ))}
              </div>
            </div>
            <YesNo label="Do most posts stay in one main niche?" value={input.oneNiche} onChange={(value) => update("oneNiche", value)} />
            <YesNo label="Do you reply thoughtfully in that niche?" value={input.thoughtfulReplies} onChange={(value) => update("thoughtfulReplies", value)} />
            <YesNo label="Is proof of work or results visible on the profile?" value={input.visibleProof} onChange={(value) => update("visibleProof", value)} />
            <YesNo label="Do you have Highlights?" value={input.hasHighlights} onChange={(value) => update("hasHighlights", value)} />
            <YesNo label="Does the profile look complete and clean?" value={input.completeClean} onChange={(value) => update("completeClean", value)} />
          </section>

          <button
            type="submit"
            className="w-full rounded-full bg-[#10E86B] px-4 py-3 text-sm font-semibold text-[#04110a] shadow-[0_0_24px_rgba(16,232,107,0.28)] hover:bg-[#00E57A]"
          >
            Run the audit
          </button>
        </form>

        {result ? (
          <section className="mt-8 space-y-5" aria-live="polite">
            <p className="rounded-2xl border border-[#243038] bg-[#10151a]/80 px-4 py-3 text-sm leading-6 text-[#c5d0d8]">
              {profileAudit.disclaimer}
            </p>
            <div className="card p-5">
              <div className="text-[11px] uppercase tracking-[0.14em] text-[#8b98a5]">Overall score</div>
              <div className="mt-1 font-[family-name:var(--font-syne)] text-5xl text-[#10E86B]">{result.overall}</div>
              <div className="text-sm text-[#8b98a5]">out of 100 · follower count is not scored</div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {result.sections.map((section) => (
                <div key={section.name} className="rounded-2xl border border-[#243038] bg-[#10151a]/80 p-4">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span>{section.name}</span>
                    <span className="text-[#10E86B]">
                      {section.earned}/{section.max}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#243038]">
                    <div
                      className="h-full rounded-full bg-[#10E86B]"
                      style={{ width: `${section.max ? (section.earned / section.max) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {result.startHere ? (
              <div className="card p-5">
                <h2 className="font-[family-name:var(--font-syne)] text-2xl">Start here</h2>
                <p className="mt-2 text-sm leading-6 text-[#c5d0d8]">
                  You marked yourself as a newbie. Small accounts are not judged by follower count.
                  Use this path, then look at programs that accept Under 1K.
                </p>
                <Link
                  href="/?followers=under1k#directory"
                  className="mt-3 inline-flex rounded-full border border-[#10E86B]/40 bg-[#10E86B]/10 px-4 py-2 text-sm text-[#10E86B]"
                >
                  See Under 1K programs
                </Link>
                <ul className="mt-4 space-y-3">
                  {profileAudit.newbieTips.map((tip) => (
                    <li key={tip.text} className="text-sm leading-6 text-[#c5d0d8]">
                      {tip.text}
                      <Sources ids={tip.sourceIds} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <Link
                href="/?followers=under1k#directory"
                className="inline-flex text-sm text-[#10E86B] hover:underline"
              >
                Browse Under 1K programs
              </Link>
            )}

            <div className="space-y-3">
              <h2 className="font-[family-name:var(--font-syne)] text-2xl">What to fix</h2>
              {weakItems.length === 0 ? (
                <p className="text-sm text-[#c5d0d8]">No weak scored items. Keep the profile current.</p>
              ) : (
                weakItems.map((item) => (
                  <article key={item.id} className="rounded-2xl border border-[#243038] bg-[#10151a]/80 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-medium">{item.title}</h3>
                      <span className="text-xs" style={{ color: statusColor(item.status) }}>
                        {item.status} · {item.earned}/{item.max}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-[#c5d0d8]">{item.finding}</p>
                    <p className="mt-2 text-sm leading-6 text-[#e8eef2]">
                      <span className="text-[#8b98a5]">Good:</span> {item.criterion.good}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-[#e8eef2]">
                      <span className="text-[#8b98a5]">Fix:</span> {item.fix}
                    </p>
                    <Sources ids={item.criterion.sourceIds} />
                  </article>
                ))
              )}
            </div>

            <div className="space-y-3">
              <h2 className="font-[family-name:var(--font-syne)] text-2xl">Suggestions</h2>
              <p className="text-sm text-[#8b98a5]">
                These are drafts you can edit. They are not claims about work you have not done.
              </p>
              {result.bios.map((bio, index) => (
                <CopyBlock key={bio} label={`Bio suggestion ${index + 1}`} text={bio} />
              ))}
              <CopyBlock label={`Pinned post · ${result.pinnedTitle}`} text={result.pinnedBody} />
              <Sources ids={profileAudit.templates[result.pinnedTemplateId]?.sourceIds ?? []} />
            </div>

            <div className="space-y-3">
              <h2 className="font-[family-name:var(--font-syne)] text-2xl">Soft tips</h2>
              {profileAudit.softTips.map((tip) => (
                <article key={tip.id} className="rounded-2xl border border-[#243038] bg-[#10151a]/80 p-4">
                  <p className="text-sm leading-6 text-[#c5d0d8]">{tip.text}</p>
                  <Sources ids={tip.sourceIds} />
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </main>

      <footer className="mt-12 border-t border-[#243038] px-4 py-8 text-sm text-[#8b98a5] sm:px-6">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
          <p>
            Curated by{" "}
            <a href={CURATOR_URL} target="_blank" rel="noopener noreferrer" className="text-[#10E86B] hover:underline">
              {CURATOR_HANDLE}
            </a>
          </p>
          <Link href="/" className="text-[#10E86B] hover:underline">
            Back to the directory
          </Link>
        </div>
      </footer>
    </div>
  );
}
