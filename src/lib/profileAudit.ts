import {
  auditCriteriaById,
  profileAudit,
  type AuditCriterion,
} from "@/data/profileAudit";

export const AUDIT_ROLES = [
  "KOL",
  "Ambassador",
  "Community Manager",
  "Social Media Manager",
  "Growth/Marketer",
  "Content Creator",
  "KOL Manager",
  "Ambassador Lead",
  "Other",
] as const;

export const AUDIT_NICHES = [
  "RWA",
  "Meme",
  "NFTs",
  "DeFi",
  "L1/Infra",
  "AI",
  "Gaming",
  "CEX",
] as const;

export const EXPERIENCE_LEVELS = ["Newbie", "Some experience", "Experienced"] as const;

export type AuditRole = (typeof AUDIT_ROLES)[number];
export type AuditNiche = (typeof AUDIT_NICHES)[number];
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export type AuditInput = {
  handle: string;
  role: AuditRole;
  customRole: string;
  niche: AuditNiche;
  experience: ExperienceLevel;
  bio: string;
  pinned: string;
};

export type CriterionResult = {
  id: string;
  section: string;
  title: string;
  earned: number;
  max: number;
  status: "pass" | "weak" | "fail" | "tip";
  finding: string;
  fix: string;
  criterion: AuditCriterion;
};

export type SectionScore = {
  name: string;
  earned: number;
  max: number;
};

export type AuditResult = {
  overall: number;
  sections: SectionScore[];
  items: CriterionResult[];
  bios: string[];
  pinnedTitle: string;
  pinnedBody: string;
  pinnedTemplateId: string;
  startHere: boolean;
};

const ROLE_WORDS: Record<AuditRole, string[]> = {
  KOL: ["kol", "creator", "influencer"],
  Ambassador: ["ambassador"],
  "Community Manager": ["community manager", "community", "moderator"],
  "Social Media Manager": ["social media", "smm"],
  "Growth/Marketer": ["growth", "marketer", "marketing"],
  "Content Creator": ["content", "creator", "writer", "thread"],
  "KOL Manager": ["kol manager", "kol"],
  "Ambassador Lead": ["ambassador lead", "ambassador"],
  Other: [],
};

const NICHE_WORDS: Record<AuditNiche, string[]> = {
  RWA: ["rwa", "real world", "tokenized", "tokenised"],
  Meme: ["meme"],
  NFTs: ["nft", "nfts"],
  DeFi: ["defi"],
  "L1/Infra": ["l1", "infra", "infrastructure", "layer 1"],
  AI: ["ai", "artificial intelligence"],
  Gaming: ["gaming", "gamefi", "game"],
  CEX: ["cex", "exchange"],
};

const VAGUE_BIO = [
  "web3 enthusiast",
  "crypto enthusiast",
  "degen",
  "wagmi",
  "ngmi",
  "just here",
];

const CONTACT_WORDS = [
  "dm",
  "dms",
  "open to",
  "available",
  "hiring",
  "collab",
  "contact",
  "email",
  "telegram",
  "reach me",
  "let's talk",
  "lets talk",
];

const PERSONALITY_WORDS = [
  "coffee",
  "music",
  "football",
  "soccer",
  "anime",
  "chess",
  "travel",
  "dad",
  "mom",
  "based in",
  "learning",
  "curious",
  "reader",
  "runner",
];

function cleanHandle(handle: string) {
  return handle.trim().replace(/^@/, "");
}

function roleLabel(input: AuditInput) {
  if (input.role === "Other") return input.customRole.trim() || "Web3 contributor";
  return input.role;
}

function audienceLabel(input: AuditInput) {
  return `${input.niche} teams and communities`;
}

function findLink(text: string) {
  const match = text.match(/https?:\/\/[^\s]+/i) ?? text.match(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?/i);
  return match?.[0]?.replace(/[),.;]+$/, "") ?? "";
}

function proofSnippet(text: string) {
  const sentence = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((part) => part.trim())
    .find((part) => /\d/.test(part) || /grew|built|led|managed|wrote|hosted|launched|result/i.test(part));
  return sentence ?? "";
}

function hasAny(text: string, words: string[]) {
  const hay = text.toLowerCase();
  return words.some((word) => hay.includes(word));
}

function digitRun(handle: string) {
  const digits = handle.replace(/\D/g, "");
  return /\d{4,}/.test(handle) || digits.length >= 5;
}

function looksLikeUrl(value: string) {
  const text = value.trim();
  if (!text) return false;
  return /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(text) || /^https?:\/\//i.test(text);
}

function hasNumber(text: string) {
  return /\d/.test(text);
}

function withArticle(role: string) {
  return /^[aeiou]/i.test(role.trim()) ? `an ${role}` : `a ${role}`;
}

function clampBio(text: string) {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (trimmed.length <= 160) return trimmed;
  return `${trimmed.slice(0, 157).trim()}...`;
}

function result(
  id: string,
  earned: number,
  finding: string,
  fix: string,
): CriterionResult {
  const criterion = auditCriteriaById[id];
  const max = criterion.weight;
  const ratio = max === 0 ? 1 : earned / max;
  const status: CriterionResult["status"] = !criterion.scored
    ? "tip"
    : ratio >= 0.85
      ? "pass"
      : ratio >= 0.4
        ? "weak"
        : "fail";
  return {
    id,
    section: criterion.section,
    title: criterion.title,
    earned: Math.max(0, Math.min(max, earned)),
    max,
    status,
    finding,
    fix,
    criterion,
  };
}

function tip(id: string, finding: string): CriterionResult {
  const item = result(id, 0, finding, auditCriteriaById[id].good);
  return { ...item, status: "tip", earned: 0, max: 0 };
}

export function scoreProfile(input: AuditInput): AuditResult {
  const handle = cleanHandle(input.handle);
  const bio = input.bio.trim();
  const pinned = input.pinned.trim();
  const link = findLink(bio);
  const role = roleLabel(input);
  const nicheWords = NICHE_WORDS[input.niche];
  const roleWords = input.role === "Other"
    ? [input.customRole.trim().toLowerCase()].filter(Boolean)
    : ROLE_WORDS[input.role];
  const newbie = input.experience === "Newbie";
  const bioAndPin = `${bio}\n${pinned}`;

  const items: CriterionResult[] = [];

  items.push(
    tip(
      "display-name",
      "Display name is not collected in this shorter form. Use a readable name or alias, optionally followed by the role.",
    ),
  );

  const handleOk = handle.length >= 2 && handle.length <= 15 && !digitRun(handle) && !/[^A-Za-z0-9_]/.test(handle);
  items.push(
    tip(
      "handle",
      handleOk
        ? "The handle is short and recognizable. Handle is not scored; the score covers the bio and pinned post."
        : "Handle is not scored. A short, recognizable handle still helps people remember the profile.",
    ),
  );

  items.push(
    tip(
      "pfp",
      "Use a clear face photo or an original recognizable avatar. A face photo is not required, and someone else's NFT should not be copied.",
    ),
  );

  items.push(
    tip(
      "banner",
      "Make the banner show your niche, current project, or results. Do not paste the bio onto it.",
    ),
  );

  items.push(
    tip(
      "visual-match",
      "Keep the profile picture and banner visually consistent, with shared colors or style.",
    ),
  );

  const bioHasRole = hasAny(bio, roleWords) || hasAny(bio, [role.toLowerCase()]);
  const bioHasNiche = hasAny(bio, nicheWords) || hasAny(bio, [input.niche.toLowerCase()]);
  const bioHasAudience = /help|for |founder|community|builder|trader|project/.test(bio.toLowerCase());
  const bioVague = hasAny(bio, VAGUE_BIO);
  const bioLenOk = bio.length >= 40 && bio.length <= 160;
  let bioRoleScore = 0;
  if (bioHasRole) bioRoleScore += 3;
  if (bioHasNiche) bioRoleScore += 2;
  if (bioHasAudience) bioRoleScore += 2;
  if (bioLenOk) bioRoleScore += 1;
  if (bioVague) bioRoleScore = Math.max(0, bioRoleScore - 3);
  items.push(
    result(
      "bio-role",
      bioRoleScore,
      bioRoleScore >= 7
        ? "The bio names the role, niche, and who it is for."
        : "The bio does not yet make the role, audience, and niche obvious.",
      "In one or two lines, say what you do, who you help, and which niche you focus on. Avoid “Web3 enthusiast” or “degen”.",
    ),
  );

  const bioProof = hasNumber(bio) || hasAny(bio, ["grew", "built", "led", "managed", "wrote", "hosted", "launched"]);
  const newbieProofSoft = newbie && !bioProof;
  items.push(
    result(
      "bio-proof",
      bioProof ? 5 : newbieProofSoft ? 3 : 1,
      bioProof
        ? "The bio includes a concrete proof point."
        : newbie
          ? "No proof point yet. For a newbie, a sample or community contribution can fill this later."
          : "The bio has no concrete proof.",
      "Add one honest achievement, client, community, or project. Newbies can name a sample, tutorial, or volunteer contribution.",
    ),
  );

  const bioContact = hasAny(bio, CONTACT_WORDS);
  const promoOnly = /dm for promo|paid promo|promo only/.test(bio.toLowerCase());
  items.push(
    result(
      "bio-contact",
      promoOnly ? 1 : bioContact ? 4 : 1,
      promoOnly
        ? "The bio leads with promotional DM wording."
        : bioContact
          ? "The bio shows how to get in touch or that you are open to work."
          : "The bio does not say you are open to work or how to reach you.",
      "Add a short line naming the roles you want, or inviting relevant DMs. Do not make “DM for promo” the main message.",
    ),
  );

  const personality = hasAny(bio, PERSONALITY_WORDS);
  items.push(
    result(
      "bio-personality",
      personality ? 1 : 0,
      personality
        ? "The bio has a small personal detail."
        : "No personal detail yet. This is optional.",
      "Add one brief human detail if it fits. This is a bonus, not a requirement.",
    ),
  );

  items.push(
    result(
      "link",
      looksLikeUrl(link) ? 8 : link ? 3 : 0,
      looksLikeUrl(link)
        ? "The bio includes a link to a portfolio or contact page."
        : "No link was found in the bio text.",
      "Add one working link to a portfolio, Notion or Google Doc, sample work, or contact page.",
    ),
  );

  items.push(tip("location-contact", "Location is optional and is not scored. A contact method matters more."));

  const hasPinned = pinned.length >= 20;
  const stalePin = /giveaway|raffle|ended|closed/.test(pinned.toLowerCase());
  items.push(
    result(
      "pinned-exists",
      hasPinned ? (stalePin ? 3 : 6) : 0,
      hasPinned
        ? stalePin
          ? "There is a pinned post, but it looks like a giveaway or stale announcement."
          : "There is a pinned post."
        : "There is no pinned post text.",
      "Pin a post or thread that shows the skill you want to be hired for. Newbies can pin an introduction or a sample.",
    ),
  );

  const pinHasRole = hasAny(pinned, roleWords) || hasAny(pinned, [role.toLowerCase()]);
  const pinHasNiche = hasAny(pinned, nicheWords);
  items.push(
    result(
      "pinned-story",
      hasPinned && (pinHasRole || pinHasNiche || hasAny(pinned, bio.toLowerCase().split(/\s+/).filter((w) => w.length > 4).slice(0, 6)))
        ? 3
        : hasPinned
          ? 1
          : 0,
      hasPinned && (pinHasRole || pinHasNiche)
        ? "The pinned post lines up with the role or niche in the bio."
        : "The pinned post does not clearly support the bio.",
      "Make the pinned work prove the claim in the bio.",
    ),
  );

  const pinCase = hasPinned && (hasNumber(pinned) || hasAny(pinned, ["result", "grew", "from ", "case study", "what i did"]));
  const pinIntro = hasPinned && hasAny(pinned, ["i'm", "i am", "hi,", "hello", "looking for", "open to", "introduction"]);
  const pinLink = /https?:\/\//i.test(pinned) || looksLikeUrl(link);
  items.push(
    result(
      "pinned-case",
      pinCase ? 4 : newbie && (pinIntro || pinLink) ? 3 : hasPinned ? 1 : 0,
      pinCase
        ? "The pinned post includes a result, number, or case-study structure."
        : newbie
          ? "No case study yet. A newbie sample or introduction can stand in until there is client work."
          : "The pinned post does not show a result or case study.",
      "For experienced profiles, pin a case study: the problem, what you did, and the result. Newbies can pin a sample instead.",
    ),
  );

  items.push(
    result(
      "pinned-intro",
      pinIntro ? 3 : newbie && hasPinned ? 2 : hasPinned ? 1 : 0,
      pinIntro
        ? "The pinned post introduces who you are and what you want."
        : "The pinned post is not an introduction thread.",
      "If you do not have client work yet, pin a short introduction: who you are, the role you want, one or two work links, and how to reach you.",
    ),
  );

  items.push(
    result(
      "pinned-current",
      hasPinned && !stalePin ? 2 : hasPinned ? 0 : 0,
      hasPinned && !stalePin
        ? "The pinned post does not look like an expired giveaway."
        : "The pinned post looks outdated or missing.",
      "Replace an old pin when you publish stronger work or change the role you want.",
    ),
  );

  items.push(
    tip(
      "activity",
      "Post regularly. A steady rhythm matters more than a daily quota, and a few original posts a week is enough.",
    ),
  );

  items.push(
    tip(
      "niche-original",
      "Keep most posts original and focused on one niche.",
    ),
  );

  const proofVisible =
    looksLikeUrl(link) ||
    /https?:\/\//i.test(pinned) ||
    /@\w+/.test(bioAndPin) ||
    hasAny(bioAndPin, ["thread", "campaign", "community", "sample", "portfolio", "case study"]);
  items.push(
    result(
      "proof-visible",
      proofVisible ? 7 : newbie ? 3 : 1,
      proofVisible
        ? "The bio or pinned post mentions work, a project, a sample, or a link."
        : newbie
          ? "No public sample yet. Newbies can publish a sample without waiting for a client."
          : "Proof of work is hard to find in the bio or pinned post.",
      "Show specific threads, campaigns, community work, or samples on the profile. Do not hide the work in a CV.",
    ),
  );

  const measurable = hasNumber(bioAndPin) || hasAny(bioAndPin, ["result", "grew", "from ", "members", "%"]);
  items.push(
    result(
      "proof-results",
      measurable ? 5 : newbie ? 3 : 1,
      measurable
        ? "There is a number or concrete result in the bio or pinned post."
        : newbie
          ? "No metric yet. Newbies can show a sample outcome or what they are learning."
          : "Results are vague or missing from the bio and pinned post.",
      "Add an honest number, screenshot, link, or outcome where you have one. Do not invent metrics.",
    ),
  );

  items.push(tip("highlights", "Highlights are optional and not scored."));

  items.push(
    tip(
      "replies",
      "Leave thoughtful replies in your niche. Replies that add an example, a question, or a useful detail help people find the profile.",
    ),
  );

  items.push(tip("audience", "Follower count is not scored. A genuine, relevant audience matters more than size."));
  items.push(tip("following", "Following-list tidiness is a soft tip only and does not change the score."));

  items.push(
    tip(
      "trust",
      "Trust is not scored from this form. Keep claims matched to visible work, and do not copy another person's picture.",
    ),
  );

  items.push(
    tip(
      "complete",
      handle && bio && pinned
        ? "Handle, bio, and pinned post are filled. A tidy profile still helps the fields tell one story."
        : "A complete profile fills the handle, bio, and pinned post, and keeps recent posts coherent.",
    ),
  );

  items.push(tip("verification", "Paid verification is optional and does not affect this score."));

  for (const item of items) {
    if (item.criterion.optional && item.earned === 0 && item.criterion.scored) {
      item.status = "tip";
    }
  }

  const sections = profileAudit.sections.map((name) => {
    const scored = items.filter((item) => item.section === name && item.criterion.scored);
    return {
      name,
      earned: scored.reduce((sum, item) => sum + item.earned, 0),
      max: scored.reduce((sum, item) => sum + item.max, 0),
    };
  });

  const earned = sections.reduce((sum, section) => sum + section.earned, 0);
  const max = sections.reduce((sum, section) => sum + section.max, 0);
  const overall = max === 0 ? 0 : Math.round((earned / max) * 100);

  return {
    overall,
    sections,
    items,
    bios: buildBios(input),
    ...buildPinned(input),
    startHere: newbie,
  };
}

function buildBios(input: AuditInput) {
  const role = roleLabel(input);
  const audience = audienceLabel(input);
  const proof = proofSnippet(`${input.bio}\n${input.pinned}`);
  const name = cleanHandle(input.handle) || "I";
  const bios = [
    `${role} in ${input.niche}. I help ${audience} with clear posts and community work.${proof ? ` ${proof}.` : ""} DMs open.`,
    `${name} · ${role} focused on ${input.niche}. Here for ${audience}.${proof ? ` ${proof}.` : " Building in public."} Open to ${role} work.`,
    `${role} for ${input.niche} projects. I write, reply, and show the work.${proof ? ` ${proof}.` : ""} If you need ${withArticle(role.toLowerCase())}, send a DM.`,
  ];
  return bios.map(clampBio);
}

function buildPinned(input: AuditInput) {
  const role = roleLabel(input);
  const name = cleanHandle(input.handle) || "[name]";
  const link = findLink(input.bio) || findLink(input.pinned) || "[portfolio link]";
  const proof = proofSnippet(`${input.bio}\n${input.pinned}`) || "[honest number or outcome]";
  const audience = audienceLabel(input);

  if (input.experience === "Newbie") {
    return {
      pinnedTemplateId: "newbieSample",
      pinnedTitle: profileAudit.templates.newbieSample.title,
      pinnedBody: `I wrote this sample thread for a ${input.niche} project, because ${audience} need a clearer first explanation.\n\n[Share the sample itself or link to it]\n\nI'm ${withArticle(role)} and I'm looking for my first ${role} role. Here's more of my work: ${link}`,
    };
  }

  if (input.experience === "Some experience") {
    return {
      pinnedTemplateId: "introduction",
      pinnedTitle: profileAudit.templates.introduction.title,
      pinnedBody: `Hi, I'm ${name}. I'm ${withArticle(role)} focused on ${input.niche}.\n\nI've worked on:\n• ${proof} ${link}\n• [example 2 + link]\n\nI'm open to ${role} roles.\nDMs open.`,
    };
  }

  if (input.role === "Content Creator" || input.role === "Social Media Manager") {
    return {
      pinnedTemplateId: "workShowcase",
      pinnedTitle: profileAudit.templates.workShowcase.title,
      pinnedBody: `A few recent things I've made as ${withArticle(role)}:\n\n1. [Sample + what it achieved]\n2. [Sample + what it achieved]\n\n[Attach strong visuals]\nSee my full portfolio or Highlights: ${link}`,
    };
  }

  return {
    pinnedTemplateId: "caseStudy",
    pinnedTitle: profileAudit.templates.caseStudy.title,
      pinnedBody: `I worked as ${withArticle(role)} for a ${input.niche} project.\n\nStarting point: [problem or situation]\nWhat I did: [2–3 concrete actions]\nResult: ${proof}\n\n[Attach a screenshot or relevant visual]\nMore of my work: ${link}`,
  };
}
