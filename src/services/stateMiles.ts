/**
 * Per-state loaded miles for IFTA / IRP reporting.
 */

export interface StateMileSegment {
  state: string;
  miles: number;
}

/** Round to hundredths of a mile. */
function roundMiles(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Build state mile segments from origin/dest + total miles.
 * Same state → 100% there. Different → 50/50 (until GPS polyline segmentation exists).
 */
export function allocateStateMiles(input: {
  originState?: string;
  destState?: string;
  miles?: number;
  existing?: StateMileSegment[] | null;
  /** Every stop's state in route order (pickups, then deliveries). */
  stopStates?: string[];
}): StateMileSegment[] {
  if (input.existing && input.existing.length > 0) {
    return input.existing
      .map(s => ({
        state: String(s.state || '').toUpperCase().trim(),
        miles: roundMiles(Number(s.miles) || 0),
      }))
      .filter(s => s.state && s.miles > 0);
  }

  const miles = Number(input.miles) || 0;
  if (miles <= 0) return [];

  const route = routeStates(input.stopStates);
  if (route.length > 2) return splitAcrossStops(route, miles);

  const origin = String(input.originState || '').toUpperCase().trim();
  const dest = String(input.destState || '').toUpperCase().trim();
  if (!origin && !dest) return [];
  if (origin && (!dest || origin === dest)) {
    return [{ state: origin, miles: roundMiles(miles) }];
  }
  if (dest && !origin) {
    return [{ state: dest, miles: roundMiles(miles) }];
  }

  const half = roundMiles(miles / 2);
  const remainder = roundMiles(miles - half);
  return [
    { state: origin, miles: half },
    { state: dest, miles: remainder },
  ];
}

/** Stop states in order, upper case, blanks dropped, repeats in a row merged. */
function routeStates(stops?: string[]): string[] {
  const out: string[] = [];
  for (const raw of stops || []) {
    const st = String(raw || '').toUpperCase().trim();
    if (st && out[out.length - 1] !== st) out.push(st);
  }
  return out;
}

/**
 * Multi-stop load (owner rule): each leg between stops gets an equal share of
 * the miles, split half to each end state, so middle states get miles too.
 */
function splitAcrossStops(route: string[], miles: number): StateMileSegment[] {
  const legs = route.length - 1;
  const byState = new Map<string, number>();
  route.forEach((st, i) => {
    const ends = (i === 0 ? 0 : 1) + (i === legs ? 0 : 1);
    byState.set(st, (byState.get(st) || 0) + (miles / legs / 2) * ends);
  });
  const out = Array.from(byState, ([state, m]) => ({ state, miles: roundMiles(m) }));
  const diff = roundMiles(miles - out.reduce((s, r) => s + r.miles, 0));
  out[out.length - 1].miles = roundMiles(out[out.length - 1].miles + diff);
  return out;
}

/** Aggregate segments across loads into state → miles. */
export function sumStateMiles(
  rows: Array<{ stateMiles?: StateMileSegment[]; originState?: string; destState?: string; miles?: number }>
): Record<string, { miles: number; loads: number }> {
  const byState: Record<string, { miles: number; loads: number }> = {};
  rows.forEach(row => {
    const segments = allocateStateMiles({
      originState: row.originState,
      destState: row.destState,
      miles: row.miles,
      existing: row.stateMiles,
    });
    const touched = new Set<string>();
    segments.forEach(seg => {
      if (!byState[seg.state]) byState[seg.state] = { miles: 0, loads: 0 };
      byState[seg.state].miles += seg.miles;
      touched.add(seg.state);
    });
    touched.forEach(st => {
      byState[st].loads += 1;
    });
  });
  Object.keys(byState).forEach(k => {
    byState[k].miles = roundMiles(byState[k].miles);
  });
  return byState;
}

const sameSegments = (a?: StateMileSegment[] | null, b?: StateMileSegment[] | null) =>
  JSON.stringify(allocateStateMiles({ existing: a || [] })) === JSON.stringify(allocateStateMiles({ existing: b || [] }));

/**
 * State miles for a load edit. A split the user changed is kept. If the old
 * split comes back unchanged: a new route rebuilds it, new miles scale it.
 */
export function stateMilesForUpdate(
  oldLoad: { originState?: string; destState?: string; miles?: number; stateMiles?: StateMileSegment[] | null },
  updates: { originState?: string; destState?: string; miles?: number; stateMiles?: StateMileSegment[] | null }
): StateMileSegment[] {
  const merged = { ...oldLoad, ...updates };
  const miles = Number(merged.miles) || 0;
  const incoming = updates.stateMiles !== undefined ? updates.stateMiles : oldLoad.stateMiles;
  const userEdited = updates.stateMiles !== undefined && !sameSegments(updates.stateMiles, oldLoad.stateMiles);
  if (userEdited) return allocateStateMiles({ ...merged, miles, existing: incoming });
  const norm = (s?: string) => String(s || '').toUpperCase().trim();
  const routeChanged = norm(merged.originState) !== norm(oldLoad.originState) || norm(merged.destState) !== norm(oldLoad.destState);
  const existing = allocateStateMiles({ existing: incoming || [] });
  if (routeChanged || existing.length === 0) return allocateStateMiles({ ...merged, miles, existing: null });
  const total = existing.reduce((s, r) => s + r.miles, 0);
  if (miles <= 0 || Math.abs(total - miles) < 0.01) return existing;
  const scaled = existing.map(r => ({ state: r.state, miles: roundMiles((r.miles / total) * miles) }));
  const diff = roundMiles(miles - scaled.reduce((s, r) => s + r.miles, 0));
  scaled[scaled.length - 1].miles = roundMiles(scaled[scaled.length - 1].miles + diff);
  return scaled;
}

/**
 * Whole-mile display values that add up to the rounded total (largest
 * remainder). Rounding each state on its own could show rows that sum to a
 * few miles more or less than the total line.
 */
export function roundMilesToTotal(values: number[]): number[] {
  const target = Math.round(values.reduce((a, b) => a + b, 0));
  const floors = values.map(v => Math.floor(v));
  let left = target - floors.reduce((a, b) => a + b, 0);
  const order = values.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i] += 1;
    left -= 1;
  }
  return floors;
}
