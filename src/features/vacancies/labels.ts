import { formatItDomainLabel, isItDomain } from "./domains";

const translatedValues: Record<string, readonly [en: string, uk: string]> = {
  all: ["All", "Усі"],
  unknown: ["Not specified", "Не вказано"],
  manual: ["Manual", "Ручне тестування"],
  automation: ["Automation", "Автоматизація"],
  mixed: ["Manual + Automation", "Ручне тестування й автоматизація"],
  remote: ["Remote", "Віддалено"],
  office: ["Office", "Офіс"],
  hybrid: ["Hybrid", "Гібрид"],
  newest: ["Newest", "Найновіші"],
  oldest: ["Oldest", "Найстаріші"],
  discovered: ["Recently found", "Знайдені останніми"],
  trainee: ["Trainee", "Стажер"],
  dou: ["DOU", "DOU"],
  djinni: ["Djinni", "Djinni"],
  robota: ["robota.ua", "robota.ua"],
};

export function formatVacancyFacetLabel(value: string, uk: boolean) {
  if (isItDomain(value)) return formatItDomainLabel(value, uk);
  const localizedValue = Object.hasOwn(translatedValues, value) ? translatedValues[value] : undefined;
  if (localizedValue) return localizedValue[uk ? 1 : 0];
  return value.split("_").map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}
