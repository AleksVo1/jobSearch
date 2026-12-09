import { normalizeVacancy } from "@/server/services/vacancy-normalization";

import type { RobotaVacancy } from "./client";

const kyivOffset = new Intl.DateTimeFormat("en", { timeZone: "Europe/Kyiv", timeZoneName: "longOffset" });

export function parseRobotaDate(value: string | null | undefined) {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    return value;
  }
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value)) return null;
  // The provider returns Kyiv wall time when the offset is absent.
  const asUtc = new Date(`${value}Z`);
  if (!Number.isFinite(asUtc.getTime())) return null;
  const offset = kyivOffset.formatToParts(asUtc).find((part) => part.type === "timeZoneName")?.value.slice(3);
  return offset ? `${value}${offset}` : null;
}

function positiveSalary(value: number | null | undefined) {
  return value && Number.isFinite(value) && value > 0 ? value : null;
}

export function mapRobotaVacancy(job: RobotaVacancy) {
  const salary = positiveSalary(job.salary);
  return normalizeVacancy({
    source: "robota",
    externalId: String(job.id),
    title: job.name,
    companyName: job.companyName,
    location: job.cityName,
    description: job.description,
    vacancyUrl: `https://robota.ua/company${job.notebookId}/vacancy${job.id}`,
    salaryMin: positiveSalary(job.salaryFrom) ?? salary,
    salaryMax: positiveSalary(job.salaryTo) ?? salary,
    salaryCurrency: (positiveSalary(job.salaryFrom) ?? positiveSalary(job.salaryTo) ?? salary) ? "UAH" : null,
    publishedAt: parseRobotaDate(job.date),
    payload: job,
  });
}
