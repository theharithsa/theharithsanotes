import assert from "node:assert/strict";
import test from "node:test";
import {
  wrappedRepositories,
  wrappedStats,
  wrappedStories,
} from "../src/lib/coding-wrapped.ts";

test("Wrapped reconciles the supplied contribution snapshot, including ties and the partial month", () => {
  assert.equal(wrappedStats.total, 2294);
  assert.equal(wrappedStats.activeDays, 87);
  assert.equal(wrappedStats.days.length, 353);
  assert.equal(wrappedStats.days.at(-1).iso, "2026-12-19");
  assert.deepEqual(
    wrappedStats.months.map(({ count }) => count),
    [7, 0, 1, 16, 8, 1, 17, 1, 4, 450, 1351, 438],
  );
  assert.deepEqual(
    wrappedStats.weekdays.map(({ count }) => count),
    [300, 383, 245, 343, 391, 375, 257],
  );
  assert.deepEqual(wrappedStats.longest, {
    start: "2026-10-25",
    end: "2026-12-07",
    length: 44,
    count: 1812,
  });
  assert.deepEqual(
    wrappedStats.topDays
      .filter(({ count }) => count === 88)
      .map(({ iso }) => iso),
    ["2026-11-12", "2026-12-12"],
  );
  assert.equal(wrappedStats.weekendsTotal, 632);
});

test("Wrapped repository totals reconcile with the restricted aggregate and story sequence", () => {
  assert.equal(new Set(wrappedRepositories.map(({ name }) => name)).size, 40);
  assert.equal(
    wrappedRepositories.reduce((sum, repo) => sum + repo.total, 0),
    2115,
  );
  assert.deepEqual(
    wrappedStats.categories.map(({ count }) => count),
    [902, 625, 549, 12, 27, 179],
  );
  assert.deepEqual(
    wrappedStories.map(({ number }) => number),
    Array.from({ length: 20 }, (_, index) => index + 1),
  );
  for (const {
    total,
    commits,
    issues,
    pullRequests,
    reviews,
    created,
  } of wrappedRepositories) {
    assert.equal(total, commits + issues + pullRequests + reviews + created);
  }
});
