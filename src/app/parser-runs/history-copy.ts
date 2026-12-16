const seconds = {
  uk: new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 1 }),
  en: new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 }),
};

export function durationLabel(ms: number | null) {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return null;
  if (ms < 1000) return { uk: `${ms} мс`, en: `${ms} ms` };
  return { uk: `${seconds.uk.format(ms / 1000)} с`, en: `${seconds.en.format(ms / 1000)} s` };
}

export function triggerLabel(trigger: string) {
  if (trigger === "manual") return { uk: "Вручну", en: "Manual" };
  if (trigger === "cron") return { uk: "За розкладом", en: "Scheduled" };
  return { uk: "Інший запуск", en: "Other" };
}

export function statusLabel(status: string) {
  switch (status) {
    case "running": return { uk: "Оновлюємо", en: "Syncing", color: "bg-info text-info-foreground" };
    case "success": return { uk: "Оновлено", en: "Synced", color: "bg-success text-success-foreground" };
    case "partial": return { uk: "Частково", en: "Partial sync", color: "bg-warning text-warning-foreground" };
    case "failed": return { uk: "Збій оновлення", en: "Sync failed", color: "bg-destructive/10 text-card-foreground" };
    default: return { uk: "Статус невідомий", en: "Unknown status", color: "bg-muted text-foreground" };
  }
}

// The log is shared. Never render raw provider messages or exception text:
// they can contain private search terms, URLs or database query parameters.
export function errorReason(code: string | null) {
  switch (code) {
    case "djinni_timeout": case "dou_timeout": case "robota_timeout": case "sync_stale_timeout":
      return { uk: "Час очікування минув.", en: "The request timed out." };
    case "djinni_rate_limited": case "dou_rate_limited": case "robota_rate_limited":
      return { uk: "Джерело тимчасово обмежило кількість запитів.", en: "The source temporarily limited requests." };
    case "djinni_network_error": case "dou_network_error": case "robota_network_error":
      return { uk: "Не вдалося під’єднатися до джерела.", en: "Could not connect to the source." };
    case "djinni_forbidden":
      return { uk: "Джерело відхилило запит на доступ.", en: "The source denied access." };
    case "djinni_http_error": case "dou_http_error": case "robota_http_error":
      return { uk: "Джерело повернуло помилку.", en: "The source returned an error." };
    case "dou_detail_error": case "robota_detail_structure":
      return { uk: "Не вдалося завантажити опис однієї або кількох вакансій.", en: "Could not load one or more job descriptions." };
    case "dou_listing_partial":
      return { uk: "Завантажено не всі сторінки з вакансіями.", en: "Some pages of job listings could not be loaded." };
    case "dou_listing_error":
      return { uk: "Не вдалося завантажити список вакансій.", en: "Could not load the job listings." };
    case "dou_structure_error": case "dou_rss_structure_error": case "djinni_html_structure_error":
    case "robota_invalid_json": case "robota_search_structure": case "robota_listing_structure":
      return { uk: "Не вдалося розпізнати формат даних джерела.", en: "Could not read the source’s data format." };
    default:
      return { uk: "Під час оновлення сталася помилка.", en: "An error occurred during the sync." };
  }
}
