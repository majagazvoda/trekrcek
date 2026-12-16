import { describe, it, expect } from 'vitest';
import { mergePeriods, samePeriods, type SyncPeriod } from '../services/syncMerge';

const p = (startDate: string, endDate: string | null = null): SyncPeriod => ({ startDate, endDate });

describe('mergePeriods', () => {
  it('keeps everything from both sides when there is no base (first sync / lost data)', () => {
    const local = [p('2026-12-01', '2026-12-05')];
    const remote = [p('2026-10-14', '2026-10-18'), p('2026-11-15', '2026-11-19')];
    expect(mergePeriods(null, local, remote)).toEqual([
      p('2026-10-14', '2026-10-18'),
      p('2026-11-15', '2026-11-19'),
      p('2026-12-01', '2026-12-05'),
    ]);
  });

  it('restores everything from Drive when this device is empty and has no base', () => {
    const remote = [p('2026-10-14', '2026-10-18'), p('2026-11-15', '2026-11-19')];
    expect(mergePeriods(null, [], remote)).toEqual(remote);
  });

  it('never drops a new period logged on this device', () => {
    const base = [p('2026-10-14', '2026-10-18')];
    const local = [p('2026-10-14', '2026-10-18'), p('2026-11-15', '2026-11-19')];
    const remote = [p('2026-10-14', '2026-10-18')];
    expect(mergePeriods(base, local, remote)).toEqual(local);
  });

  it('brings in a period added on another device', () => {
    const base = [p('2026-10-14', '2026-10-18')];
    const local = [p('2026-10-14', '2026-10-18')];
    const remote = [p('2026-10-14', '2026-10-18'), p('2026-11-15', '2026-11-19')];
    expect(mergePeriods(base, local, remote)).toEqual(remote);
  });

  it('removes a period deleted on this device', () => {
    const base = [p('2026-10-14', '2026-10-18'), p('2026-11-15', '2026-11-19')];
    const local = [p('2026-10-14', '2026-10-18')];
    const remote = base;
    expect(mergePeriods(base, local, remote)).toEqual(local);
  });

  it('removes a period deleted on another device', () => {
    const base = [p('2026-10-14', '2026-10-18'), p('2026-11-15', '2026-11-19')];
    const local = base;
    const remote = [p('2026-11-15', '2026-11-19')];
    expect(mergePeriods(base, local, remote)).toEqual(remote);
  });

  it('takes the end date from the side that changed it', () => {
    const base = [p('2026-12-01', null)];
    const local = [p('2026-12-01', null)];
    const remote = [p('2026-12-01', '2026-12-05')];
    expect(mergePeriods(base, local, remote)).toEqual([p('2026-12-01', '2026-12-05')]);
    expect(mergePeriods(base, remote, local)).toEqual([p('2026-12-01', '2026-12-05')]);
  });

  it('keeps a period edited on one side even if the other side deleted it', () => {
    const base = [p('2026-12-01', null)];
    const local = [p('2026-12-01', '2026-12-04')];
    expect(mergePeriods(base, local, [])).toEqual(local);
  });

  it('treats the same periods in a different order as unchanged', () => {
    expect(samePeriods([p('a', 'b'), p('c', null)], [p('c', null), p('a', 'b')])).toBe(true);
    expect(samePeriods([p('a', 'b')], [p('a', 'c')])).toBe(false);
  });
});
