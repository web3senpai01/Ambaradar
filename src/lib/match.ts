import type { FollowerRange, Niche, Program, Role } from "@/data/catalog";

export type MatchProfile = {
  name: string;
  roles: Role[];
  niches: Niche[];
  followerRange: FollowerRange | null;
};

export type MatchResult = {
  score: number;
  note: string;
  eligible: boolean;
};

const TIER_MIN: Record<FollowerRange, number> = {
  "Under 1K": 0,
  "1K – 5K": 1000,
  "5K – 10K": 5000,
  "10K – 20K": 10000,
  "20K – 30K": 20000,
  "30K+": 30000,
};

const TIER_RANK: Record<FollowerRange, number> = {
  "Under 1K": 0,
  "1K – 5K": 1,
  "5K – 10K": 2,
  "10K – 20K": 3,
  "20K – 30K": 4,
  "30K+": 5,
};

const OPEN_ROLES: Role[] = [
  "Content Creator",
  "Community Builder",
  "Student / Campus",
  "Thread Writer",
  "Video Creator",
];

const ROLE_HINTS: Record<Role, string[]> = {
  "Content Creator": ["content", "post", "creator", "publish"],
  "Thread Writer": ["thread", "write", "write-up", "breakdown"],
  "Video Creator": ["video", "youtube", "tiktok"],
  "Community Builder": ["community", "discord", "telegram", "moderat"],
  "KOL / Influencer": ["kol", "influencer", "audience", "presence"],
  "Developer / Technical": ["developer", "technical", "build", "workshop"],
  "Student / Campus": ["student", "campus", "undergraduate", "university"],
  "Trader / DeFi User": ["trade", "trading", "defi", "liquidity", "lp"],
};

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function programFollowerFloor(minFollowers: string): number {
  const normalized = minFollowers.replace("–", "-").toLowerCase();
  if (normalized.includes("1k") && (normalized.includes("5k") || normalized.includes("+"))) {
    return 1000;
  }
  if (normalized.includes("5k") && normalized.includes("+")) return 5000;
  return 0;
}

function isReachHeavy(program: Program): boolean {
  return (
    program.niche === "CEX & Exchanges" ||
    program.idealRoles.includes("KOL / Influencer") ||
    programFollowerFloor(program.minFollowers) >= 1000
  );
}

function isOpenProgram(program: Program): boolean {
  return (
    programFollowerFloor(program.minFollowers) === 0 &&
    program.idealRoles.some((role) => OPEN_ROLES.includes(role))
  );
}

function followerFit(program: Program, range: FollowerRange | null): {
  points: number;
  eligible: boolean;
  label: string;
  reachBonus: number;
} {
  const floor = programFollowerFloor(program.minFollowers);
  if (!range) {
    return { points: 10, eligible: true, label: "follower bar not set", reachBonus: 0 };
  }

  const userMin = TIER_MIN[range];
  const rank = TIER_RANK[range];
  const eligible = userMin >= floor || (range === "Under 1K" && floor === 0);
  const reachBonus = eligible && isReachHeavy(program) ? Math.min(8, rank * 1.6) : 0;

  if (eligible) {
    const ease = floor === 0 ? 18 : 15;
    return {
      points: ease,
      eligible: true,
      label: "you clear the follower bar",
      reachBonus,
    };
  }

  return {
    points: 3,
    eligible: false,
    label: `needs ${program.minFollowers} followers`,
    reachBonus: 0,
  };
}

function textFit(program: Program, roles: Role[]) {
  if (roles.length === 0) return 3;
  const haystack = `${program.summary} ${program.requirements.join(" ")} ${program.rewardSummary}`.toLowerCase();
  let hits = 0;
  for (const role of roles) {
    if (ROLE_HINTS[role].some((hint) => haystack.includes(hint))) hits += 1;
  }
  return Math.round((hits / roles.length) * 6);
}

export function scoreProgram(program: Program, profile: MatchProfile): MatchResult {
  const nicheSelected = profile.niches.length > 0;
  const nicheHit = profile.niches.includes(program.niche);
  const nichePoints = !nicheSelected ? 14 : nicheHit ? 34 : 3;

  const roleSelected = profile.roles.length > 0;
  const overlap = program.idealRoles.filter((role) => profile.roles.includes(role));
  let rolePoints = 11;
  if (roleSelected) {
    if (overlap.length === 0) {
      rolePoints = 2;
    } else {
      const coverage = overlap.length / Math.max(program.idealRoles.length, 1);
      const affinity = overlap.length / profile.roles.length;
      rolePoints = 5 + 28 * (0.62 * coverage + 0.38 * affinity) + overlap.length;
    }
  }

  const followers = followerFit(program, profile.followerRange);
  const hintPoints = textFit(program, profile.roles);

  let raw = nichePoints + rolePoints + followers.points + hintPoints + followers.reachBonus;
  if (nicheHit && overlap.length > 0 && followers.eligible) {
    raw += 4;
  }
  if (!followers.eligible) {
    raw *= 0.55;
  }

  let score = clamp(Math.round(raw), 1, 100);

  const openOverlap = overlap.filter((role) => OPEN_ROLES.includes(role));
  if (
    profile.followerRange === "Under 1K" &&
    followers.eligible &&
    isOpenProgram(program) &&
    openOverlap.length > 0 &&
    (!nicheSelected || nicheHit)
  ) {
    const lift = 85 + Math.min(11, openOverlap.length * 3 + (nicheHit ? 2 : 0) + (program.idealRoles.includes("Student / Campus") ? 1 : 0));
    score = Math.max(score, clamp(lift, 85, 96));
  }

  if (
    profile.followerRange &&
    TIER_RANK[profile.followerRange] >= 2 &&
    followers.eligible &&
    isReachHeavy(program) &&
    (profile.roles.includes("KOL / Influencer") || nicheHit)
  ) {
    score = clamp(score + TIER_RANK[profile.followerRange], 1, 100);
  }

  const bits: string[] = [];
  if (nicheSelected) {
    bits.push(nicheHit ? `${program.niche} niche match` : "outside your niches");
  }
  if (roleSelected) {
    bits.push(
      overlap.length > 0
        ? `fits ${overlap.slice(0, 2).join(" + ")}`
        : "roles are a stretch",
    );
  }
  bits.push(followers.label);
  if (followers.reachBonus > 0) bits.push("reach helps here");

  const note =
    score >= 80
      ? `Strong fit — ${bits.join(" · ")}`
      : score >= 50
        ? `Partial fit — ${bits.join(" · ")}`
        : `Weaker fit — ${bits.join(" · ")}`;

  return { score, note, eligible: followers.eligible };
}

export function scoreCatalog(programs: Program[], profile: MatchProfile) {
  const map = new Map<string, MatchResult>();
  for (const program of programs) {
    map.set(program.id, scoreProgram(program, profile));
  }
  return map;
}

export function matchTier(score: number): "high" | "mid" | "low" {
  if (score >= 80) return "high";
  if (score >= 50) return "mid";
  return "low";
}
