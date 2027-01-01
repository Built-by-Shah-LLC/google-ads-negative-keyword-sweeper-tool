import assert from "node:assert/strict";
import { test } from "node:test";
import { aggregateCandidates } from "../src/google-ads/search-terms.js";
import { filterLocationSweepRows, readLocationSweepScope } from "../src/pipeline/location-sweep-scope.js";
import { buildManualSweepOptions, parseManualSweepCliArguments } from "../src/manual-sweep-options.js";
import type { SearchTermRow } from "../src/types.js";

test("a campaign reassigned mid-period contributes only the location's daily facts before aggregation", () => {
  const scope = { locationId: "north", workDate: "2027-01-01", campaigns: [{ campaignId: "123", startDate: "2026-12-01", endDate: "2026-12-15" }] };
  const row = { customerId: "1000000000", campaignId: "123", channel: "SEARCH", searchTerm: "body repair", date: "2026-12-15", impressions: 10, clicks: 1, costMicros: 1000, conversions: 0.5, conversionValue: 4 } as SearchTermRow;
  const rows = [row, { ...row, date: "2026-12-16", impressions: 900 }, { ...row, campaignId: "456", searchTerm: "sibling only" }];
  const selected = filterLocationSweepRows(rows, scope);
  assert.deepEqual(selected, [row]);
  const aggregate = aggregateCandidates(selected);
  assert.equal(aggregate.length, 1);
  assert.equal(aggregate[0]?.impressions, 10);
  assert.equal(aggregate[0]?.conversions, 0.5);
  assert.deepEqual(filterLocationSweepRows(rows, { ...scope, campaigns: [] }), []);
  assert.equal(filterLocationSweepRows(rows, null), rows);
});

test("missing or corrupt location identity fails closed instead of running the whole account", () => {
  assert.equal(readLocationSweepScope(null, null, null), null);
  for (const value of [null, {}, { locationId: "south", workDate: "2027-01-01", campaigns: [] }]) {
    assert.throws(() => readLocationSweepScope(value, "north", "2027-01-01"));
  }
  assert.throws(() => parseManualSweepCliArguments(["--location-scope-required"]));
  const cli = parseManualSweepCliArguments(["--location-scope-required", "--manual-request-id", "00000000-0000-4000-8000-000000000001", "--customer", "1000000000", "--request-source", "built-ads-manager-ui"]);
  assert.equal(cli.locationScopeRequired, true);
  const options = buildManualSweepOptions({...cli,startDate:"2026-12-01",endDate:"2026-12-15"}, ".", "UTC", new Date("2027-01-01T12:00:00Z"));
  assert.equal(options.locationScopeRequired, true);
  assert.equal(options.productionMutationAuthorized, false);
});
