/**
 * Three-way merge of period lists, keyed by start date.
 *
 * base   = what this device and Drive agreed on at the last successful sync
 * local  = what is on this device now
 * remote = what is in Drive now
 *
 * Rules:
 * - A period that exists on only one side is kept, unless it was in base
 *   (then the other side deleted it on purpose, and it is dropped).
 * - With no base (first sync, or after the browser lost its data) nothing is
 *   ever dropped: the result is simply everything from both sides.
 * - When both sides have the same period with a different end date, the side
 *   that changed it since base wins; if both changed it, the later end wins.
 */

export interface SyncPeriod {
  startDate: string;
  endDate: string | null;
}

function laterEnd(a: string | null, b: string | null): string | null {
  if (a === null) return b;
  if (b === null) return a;
  return a > b ? a : b;
}

function byStart(list: SyncPeriod[]): Map<string, SyncPeriod> {
  const map = new Map<string, SyncPeriod>();
  for (const p of list) {
    const existing = map.get(p.startDate);
    map.set(p.startDate, {
      startDate: p.startDate,
      endDate: existing ? laterEnd(existing.endDate, p.endDate ?? null) : p.endDate ?? null,
    });
  }
  return map;
}

export function mergePeriods(
  base: SyncPeriod[] | null,
  local: SyncPeriod[],
  remote: SyncPeriod[],
): SyncPeriod[] {
  const B = byStart(base ?? []);
  const L = byStart(local);
  const R = byStart(remote);
  const keys = new Set([...L.keys(), ...R.keys()]);
  const result: SyncPeriod[] = [];

  for (const key of keys) {
    const l = L.get(key);
    const r = R.get(key);
    const b = B.get(key);

    if (l && r) {
      let endDate: string | null;
      if (l.endDate === r.endDate) endDate = l.endDate;
      else if (b && l.endDate === b.endDate) endDate = r.endDate;
      else if (b && r.endDate === b.endDate) endDate = l.endDate;
      else endDate = laterEnd(l.endDate, r.endDate);
      result.push({ startDate: key, endDate });
    } else if (l) {
      // Only on this device: deleted in Drive since the last sync, unless edited here since
      if (b && b.endDate === l.endDate) continue;
      result.push(l);
    } else if (r) {
      // Only in Drive: deleted on this device since the last sync, unless edited in Drive since
      if (b && b.endDate === r.endDate) continue;
      result.push(r);
    }
  }

  return result.sort((a, z) => a.startDate.localeCompare(z.startDate));
}

export function samePeriods(a: SyncPeriod[], b: SyncPeriod[]): boolean {
  const norm = (list: SyncPeriod[]) =>
    JSON.stringify([...byStart(list).values()].sort((x, y) => x.startDate.localeCompare(y.startDate)));
  return norm(a) === norm(b);
}
