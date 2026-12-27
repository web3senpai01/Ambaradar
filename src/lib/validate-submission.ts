import { NICHES, type Niche } from "@/data/catalog";

export type SubmissionInput = {
  programName: string;
  xHandle: string;
  niche: Niche;
  reward: string;
  officialLink: string;
};

const CONTROL = /[\u0000-\u001F\u007F]/;

function clean(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed || trimmed.length > max || CONTROL.test(trimmed)) return null;
  return trimmed;
}

function normalizeHandle(raw: string): string | null {
  const stripped = raw.replace(/^@+/, "").trim();
  if (!/^[A-Za-z0-9_]{1,15}$/.test(stripped)) return null;
  return `@${stripped}`;
}

function normalizeUrl(raw: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (!parsed.hostname.includes(".")) return null;
  if (parsed.username || parsed.password) return null;
  return parsed.toString();
}

export function parseSubmission(body: unknown):
  | { ok: true; value: SubmissionInput }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Send the program details as JSON." };
  }
  const data = body as Record<string, unknown>;
  if (typeof data.company === "string" && data.company.trim() !== "") {
    return { ok: false, error: "Submission rejected." };
  }

  const programName = clean(data.programName, 80);
  const handleRaw = clean(data.xHandle, 20);
  const nicheRaw = clean(data.niche, 40);
  const reward = clean(data.reward, 160);
  const linkRaw = clean(data.officialLink, 400);

  if (!programName || programName.length < 2) {
    return { ok: false, error: "Enter a program name." };
  }
  const xHandle = handleRaw ? normalizeHandle(handleRaw) : null;
  if (!xHandle) {
    return { ok: false, error: "Enter a valid X handle." };
  }
  if (!nicheRaw || !NICHES.includes(nicheRaw as Niche)) {
    return { ok: false, error: "Pick a niche from the list." };
  }
  if (!reward || reward.length < 2) {
    return { ok: false, error: "Describe the reward." };
  }
  const officialLink = linkRaw ? normalizeUrl(linkRaw) : null;
  if (!officialLink) {
    return { ok: false, error: "Enter an official http(s) link." };
  }

  return {
    ok: true,
    value: {
      programName,
      xHandle,
      niche: nicheRaw as Niche,
      reward,
      officialLink,
    },
  };
}
