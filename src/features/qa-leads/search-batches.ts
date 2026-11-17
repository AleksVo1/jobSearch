export const MAX_LEAD_QUERIES = 6;
export const GOOGLE_RESULTS_PER_PAGE = 10;
export const RESULTS_PER_RUN = 10;
export const MAX_GOOGLE_PAGES = 10;
export const MAX_SEARCH_BATCH = MAX_LEAD_QUERIES * MAX_GOOGLE_PAGES * (GOOGLE_RESULTS_PER_PAGE / RESULTS_PER_RUN) - 1;

export function getLeadSearchBatch(batch: number, queryCount: number) {
  const batchesPerGooglePage = GOOGLE_RESULTS_PER_PAGE / RESULTS_PER_RUN;
  const queryIndex = Math.floor(batch / batchesPerGooglePage) % queryCount;
  const googlePage = Math.floor(batch / (batchesPerGooglePage * queryCount));
  const resultOffset = (batch % batchesPerGooglePage) * RESULTS_PER_RUN;
  return { queryIndex, googlePage, resultOffset };
}
