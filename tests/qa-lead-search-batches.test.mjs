import assert from "node:assert/strict";
import { test } from "node:test";

import { getLeadSearchBatch, GOOGLE_RESULTS_PER_PAGE, MAX_GOOGLE_PAGES, RESULTS_PER_RUN } from "../src/features/qa-leads/search-batches.ts";

for (const queryCount of [1, 3, 6]) {
  test(`covers each search result exactly once with ${queryCount} queries`, () => {
    const seen = new Set();
    const batchCount = queryCount * MAX_GOOGLE_PAGES * GOOGLE_RESULTS_PER_PAGE / RESULTS_PER_RUN;
    for (let batch = 0; batch < batchCount; batch += 1) {
      const { queryIndex, googlePage, resultOffset } = getLeadSearchBatch(batch, queryCount);
      for (let position = resultOffset; position < resultOffset + RESULTS_PER_RUN; position += 1) {
        const key = `${queryIndex}:${googlePage}:${position}`;
        assert.equal(seen.has(key), false, `duplicate result ${key}`);
        seen.add(key);
      }
    }
    assert.equal(seen.size, queryCount * MAX_GOOGLE_PAGES * GOOGLE_RESULTS_PER_PAGE);
    for (let query = 0; query < queryCount; query += 1) {
      for (let page = 0; page < MAX_GOOGLE_PAGES; page += 1) {
        for (let position = 0; position < GOOGLE_RESULTS_PER_PAGE; position += 1) {
          assert.equal(seen.has(`${query}:${page}:${position}`), true);
        }
      }
    }
  });
}
