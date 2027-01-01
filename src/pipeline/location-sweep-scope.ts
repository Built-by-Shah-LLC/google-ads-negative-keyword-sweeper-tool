import type { SearchTermRow } from "../types.js";

export interface LocationSweepScope {
  readonly locationId: string;
  readonly workDate: string;
  readonly campaigns: readonly { campaignId: string; startDate: string; endDate: string }[];
}

/** A missing/corrupt stored scope must never become an account-wide run. */
export function readLocationSweepScope(value: unknown, locationId: string | null, workDate: string | null): LocationSweepScope | null {
  if (locationId === null && value === null && workDate === null) return null;
  const scope = value as LocationSweepScope | null;
  const date = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)
    && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0,10) === v;
  if (!scope || scope.locationId !== locationId || !date(workDate) || scope.workDate !== workDate
    || !Array.isArray(scope.campaigns) || scope.campaigns.some(item => !item || !/^\d+$/.test(item.campaignId)
      || !date(item.startDate) || !date(item.endDate) || item.startDate > item.endDate)) {
    throw new Error("The stored manual location scope is invalid.");
  }
  return scope;
}

export function filterLocationSweepRows(rows: SearchTermRow[], scope: LocationSweepScope | null | undefined): SearchTermRow[] {
  if (!scope) return rows;
  return rows.filter(row => scope.campaigns.some(allocation => allocation.campaignId === row.campaignId
    && allocation.startDate <= row.date && allocation.endDate >= row.date));
}
