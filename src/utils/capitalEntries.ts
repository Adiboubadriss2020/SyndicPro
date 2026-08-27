import { CapitalEntry } from "../types";

export const CAPITAL_HISTORY_HOURS = 24;
export const CAPITAL_HISTORY_MS = CAPITAL_HISTORY_HOURS * 60 * 60 * 1000;

export function isCapitalEntryPending(
  entry: Pick<CapitalEntry, "createdAt">,
  now = Date.now()
): boolean {
  const created = new Date(entry.createdAt).getTime();
  if (isNaN(created)) return false;
  return now - created < CAPITAL_HISTORY_MS;
}

export function isCapitalEntryInHistory(
  entry: Pick<CapitalEntry, "createdAt">,
  now = Date.now()
): boolean {
  return !isCapitalEntryPending(entry, now);
}

export function sumCapitalEntries(entries: Pick<CapitalEntry, "amount">[]): number {
  return entries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
}

export function splitCapitalBuckets(entries: CapitalEntry[], now = Date.now()) {
  const pending: CapitalEntry[] = [];
  const history: CapitalEntry[] = [];
  for (const e of entries) {
    if (isCapitalEntryPending(e, now)) pending.push(e);
    else history.push(e);
  }
  // Newest first
  pending.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  history.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return { pending, history };
}

export function hoursUntilHistory(entry: Pick<CapitalEntry, "createdAt">, now = Date.now()): number {
  const created = new Date(entry.createdAt).getTime();
  if (isNaN(created)) return 0;
  const remaining = CAPITAL_HISTORY_MS - (now - created);
  return Math.max(0, remaining / (60 * 60 * 1000));
}
