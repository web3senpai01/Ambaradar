const SAVED_KEY = "ambaradar.saved.v1";
const APPLIED_KEY = "ambaradar.applied.v1";

function readIds(key: string): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.length > 0);
  } catch {
    return [];
  }
}

function writeIds(key: string, ids: string[]) {
  localStorage.setItem(key, JSON.stringify([...new Set(ids)]));
}

export function loadSavedIds() {
  return readIds(SAVED_KEY);
}

export function loadAppliedIds() {
  return readIds(APPLIED_KEY);
}

export function saveSavedIds(ids: string[]) {
  writeIds(SAVED_KEY, ids);
}

export function saveAppliedIds(ids: string[]) {
  writeIds(APPLIED_KEY, ids);
}

export function toggleId(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
}

export function programShareUrl(id: string) {
  return `${window.location.origin}/?program=${encodeURIComponent(id)}`;
}
