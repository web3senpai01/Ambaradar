import auditFile from "./profileAudit.json";

export type AuditSource = {
  id: string;
  author: string;
  role: string;
  category: string;
  url: string;
  date: string;
  tip: string;
};

export type AuditCriterion = {
  id: string;
  section: string;
  title: string;
  good: string;
  mistakes: string[];
  sourceIds: string[];
  scored: boolean;
  optional: boolean;
  weight: number;
  note?: string;
};

export type AuditTip = {
  text: string;
  sourceIds: string[];
};

export type AuditTemplate = {
  id: string;
  title: string;
  bestFor: string;
  body: string;
  sourceIds: string[];
};

export type SoftTip = {
  id: string;
  text: string;
  sourceIds: string[];
};

export type ProfileAuditData = {
  researchedAt: string;
  timezoneNote: string;
  sourceCount: number;
  disclaimer: string;
  sections: string[];
  sources: AuditSource[];
  criteria: AuditCriterion[];
  newbieTips: AuditTip[];
  templates: Record<string, AuditTemplate>;
  softTips: SoftTip[];
};

export const profileAudit = auditFile as ProfileAuditData;

export const auditSourcesById = Object.fromEntries(
  profileAudit.sources.map((source) => [source.id, source]),
) as Record<string, AuditSource>;

export const auditCriteriaById = Object.fromEntries(
  profileAudit.criteria.map((criterion) => [criterion.id, criterion]),
) as Record<string, AuditCriterion>;
