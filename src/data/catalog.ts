import programsFile from "./programs.json";

export const NICHES = [
  "L1 & Infrastructure",
  "DeFi",
  "Wallets & Payments",
  "AI & Web3",
  "CEX & Exchanges",
  "Gaming & Metaverse",
  "DePIN & RWA",
  "Campus & Student",
  "Creator Networks",
] as const;

export const REWARD_TYPES = [
  "Fixed / Per Post",
  "Monthly USDC",
  "Prize Pool",
  "Stipend / Grants",
  "Commission / RevShare",
  "Perks & Rewards",
] as const;

export const ROLES = [
  "Content Creator",
  "Thread Writer",
  "Video Creator",
  "Community Builder",
  "KOL / Influencer",
  "Developer / Technical",
  "Student / Campus",
  "Trader / DeFi User",
] as const;

export const FOLLOWER_RANGES = [
  "Under 1K",
  "1K – 5K",
  "5K – 10K",
  "10K – 20K",
  "20K – 30K",
  "30K+",
] as const;

export type Niche = (typeof NICHES)[number];
export type RewardType = (typeof REWARD_TYPES)[number];
export type Role = (typeof ROLES)[number];
export type FollowerRange = (typeof FOLLOWER_RANGES)[number];

export type Program = {
  status: string;
  addedAt: string;
  id: string;
  name: string;
  project: string;
  projectHandle: string;
  projectXUrl: string;
  niche: Niche;
  rewardSummary: string;
  rewardType: RewardType;
  summary: string;
  requirements: string[];
  idealRoles: Role[];
  minFollowers: string;
  deadline: string | null;
  deadlineLabel: string;
  verifiedSourceUrl: string;
  verifiedSourceLabel: string;
  applyUrl: string;
  featured?: boolean;
  officialPostUrl?: string | null;
  regions: string[] | null;
};

export const PAID_REWARD_TYPES: RewardType[] = [
  "Fixed / Per Post",
  "Monthly USDC",
  "Prize Pool",
  "Stipend / Grants",
];

export type Catalog = {
  updatedAt: string;
  curatedBy: string;
  programs: Program[];
};

export const catalog = programsFile as Catalog;

export const CURATOR_URL = "https://x.com/Senpai_o1";
export const CURATOR_HANDLE = "@Senpai_o1";

export const NICHE_ACCENT: Record<Niche, string> = {
  "L1 & Infrastructure": "#22D3EE",
  DeFi: "#10E86B",
  "Wallets & Payments": "#A78BFA",
  "AI & Web3": "#06D6A0",
  "CEX & Exchanges": "#F0B429",
  "Gaming & Metaverse": "#F472B6",
  "DePIN & RWA": "#38BDF8",
  "Campus & Student": "#FBBF24",
  "Creator Networks": "#34D399",
};

export const PAGE_SIZE = 24;
