const LIST_QUERY_KEYS = ["search", "itDomain", "subSpecialization", "qaType", "experienceLevel", "workFormat", "source", "sort", "onlyRelevant", "limit", "page"] as const;

export function vacancyDetailsHref(vacancyId: string, listHref: string) {
  return `/vacancies/${encodeURIComponent(vacancyId)}?${new URLSearchParams({ fromList: listHref })}`;
}

export function resolveVacancyListReturn(fromList: string | string[] | undefined) {
  const fallback = { href: "/vacancies", hidden: false };
  if (typeof fromList !== "string" || !/^\/(?:vacancies|hidden)(?:[?#]|$)/.test(fromList)) return fallback;

  const list = new URL(fromList, "https://job-search.local");
  const hidden = list.pathname === "/hidden";
  const query = new URLSearchParams();
  for (const key of LIST_QUERY_KEYS) {
    const value = list.searchParams.get(key);
    if (value !== null) query.set(key, value);
  }
  const search = query.size ? `?${query}` : "";
  return {
    href: hidden ? `/hidden${search}#hidden-list` : `/vacancies${search}#vacancy-list`,
    hidden,
  };
}
