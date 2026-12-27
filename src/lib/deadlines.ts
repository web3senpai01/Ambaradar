import type { Program } from "@/data/catalog";

export function localTodayISO(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function utcTodayISO(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function parseISODate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

export function daysUntilDeadline(deadline: string, today: string): number | null {
  const end = parseISODate(deadline);
  const start = parseISODate(today);
  if (!end || !start) return null;
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

export function isExpired(program: Program, today: string): boolean {
  if (!program.deadline) return false;
  const days = daysUntilDeadline(program.deadline, today);
  return days !== null && days < 0;
}

export function isClosingSoon(program: Program, today: string): boolean {
  return isClosingWithin(program, today, 14);
}

export function isClosingWithin(program: Program, today: string, windowDays: number): boolean {
  if (!program.deadline) return false;
  const days = daysUntilDeadline(program.deadline, today);
  return days !== null && days >= 0 && days <= windowDays;
}

export function isNewProgram(program: Program, today: string): boolean {
  const days = daysUntilDeadline(program.addedAt, today);
  return days !== null && days <= 0 && days >= -2;
}

export function urgencyLabel(program: Program, today: string): string | null {
  if (!program.deadline) return null;
  const days = daysUntilDeadline(program.deadline, today);
  if (days === null || days < 0 || days > 14) return null;
  if (days === 0) return "Closing Today";
  const end = parseISODate(program.deadline);
  if (!end) return program.deadlineLabel;
  const month = end.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  return `Ends ${month} ${end.getUTCDate()}`;
}

export function activePrograms(programs: Program[], today: string | null): Program[] {
  if (!today) return programs;
  return programs.filter((program) => !isExpired(program, today));
}
