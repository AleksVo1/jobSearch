import type {
  EmploymentModel,
  HrEnglishLevel,
  HrJobOffer,
  HrRoleFamily,
  HrSalaryBenchmark,
  HrTargetSeniority,
} from "./copilot-schemas";

// Calibrated to public 2026 DOU & Djinni Ukrainian/EU-remote IT market reports (USD/month gross/net-contractor medians).
const MONTHLY_USD_BENCHMARKS: Record<HrRoleFamily, Record<HrTargetSeniority, [number, number, number]>> = {
  backend: {
    junior: [900, 1300, 1750],
    middle: [2300, 3100, 3900],
    senior: [4000, 4800, 5800],
    lead_staff: [5200, 6200, 7600],
  },
  frontend: {
    junior: [800, 1150, 1550],
    middle: [2000, 2700, 3400],
    senior: [3500, 4300, 5200],
    lead_staff: [4600, 5600, 6800],
  },
  fullstack: {
    junior: [850, 1250, 1650],
    middle: [2200, 2950, 3700],
    senior: [3700, 4500, 5500],
    lead_staff: [4900, 5900, 7200],
  },
  mobile: {
    junior: [900, 1300, 1700],
    middle: [2400, 3200, 4000],
    senior: [4000, 4900, 5900],
    lead_staff: [5200, 6200, 7400],
  },
  qa_manual: {
    junior: [650, 950, 1300],
    middle: [1500, 2000, 2500],
    senior: [2500, 3100, 3800],
    lead_staff: [3300, 4100, 4900],
  },
  qa_automation: {
    junior: [900, 1300, 1700],
    middle: [2200, 2900, 3600],
    senior: [3400, 4200, 5000],
    lead_staff: [4400, 5300, 6400],
  },
  devops: {
    junior: [1000, 1450, 1900],
    middle: [2500, 3400, 4200],
    senior: [4100, 5000, 6200],
    lead_staff: [5400, 6500, 8000],
  },
  data_ai: {
    junior: [950, 1400, 1850],
    middle: [2400, 3250, 4100],
    senior: [4000, 5000, 6300],
    lead_staff: [5500, 6800, 8500],
  },
  product: {
    junior: [900, 1300, 1700],
    middle: [2200, 3000, 3900],
    senior: [3800, 4700, 5800],
    lead_staff: [5200, 6500, 8200],
  },
  business_analysis: {
    junior: [800, 1150, 1500],
    middle: [1900, 2500, 3200],
    senior: [3200, 4000, 4900],
    lead_staff: [4200, 5100, 6200],
  },
  design: {
    junior: [700, 1050, 1450],
    middle: [1800, 2450, 3100],
    senior: [3000, 3800, 4700],
    lead_staff: [4000, 4900, 6000],
  },
  security: {
    junior: [1000, 1400, 1800],
    middle: [2600, 3500, 4400],
    senior: [4300, 5300, 6500],
    lead_staff: [5600, 6800, 8400],
  },
  other: {
    junior: [800, 1150, 1500],
    middle: [1900, 2600, 3300],
    senior: [3300, 4100, 5000],
    lead_staff: [4400, 5400, 6600],
  },
};

const ENGLISH_MULTIPLIER: Record<HrEnglishLevel, number> = {
  A2: 0.78,
  B1: 0.88,
  B2: 1.0,
  C1: 1.14,
  C2: 1.2,
};

export function computeSalaryBenchmark(input: {
  roleFamily: HrRoleFamily;
  seniority: HrTargetSeniority;
  englishLevel: HrEnglishLevel;
  liveStats?: { count: number; median: number | null; min: number | null; max: number | null };
}): HrSalaryBenchmark {
  const [p25, median, p75] = MONTHLY_USD_BENCHMARKS[input.roleFamily][input.seniority];
  const englishFactor = ENGLISH_MULTIPLIER[input.englishLevel];
  const englishAdjustedMedian = Math.round((median * englishFactor) / 50) * 50;

  return {
    roleFamily: input.roleFamily,
    seniority: input.seniority,
    currency: "USD",
    p25,
    median,
    p75,
    englishAdjustedMedian,
    englishFactor,
    sourceNote: "DOU / Djinni IT market benchmark (2026) + локальна база вакансій",
    liveSampleCount: input.liveStats?.count ?? 0,
    liveMedian: input.liveStats?.median ?? null,
    liveMin: input.liveStats?.min ?? null,
    liveMax: input.liveStats?.max ?? null,
  };
}

export interface OfferTotalCompBreakdown {
  annualGross: number;
  monthlyGross: number;
  annualNetEstimate: number;
  monthlyNetEstimate: number;
  effectiveTaxRatePercent: number;
  ptoDollarValueAnnual: number;
  weightedFitScore: number; // 0-100
}

// Effective approximate tax & social deductions by engagement model (2026 UA/EU norms).
const MODEL_TAX_PROFILE: Record<EmploymentModel, { variableRate: number; fixedMonthlyUsd: number }> = {
  // ФОП 3 група: 5% ЄП + 1% ВЗ + ~45 USD/міс ЄСВ
  fop_3: { variableRate: 0.06, fixedMonthlyUsd: 45 },
  // Дія.City гіг-контракт: 5% ПДФО + 5% ВЗ + ~45 USD/міс ЄСВ
  diia_city: { variableRate: 0.10, fixedMonthlyUsd: 45 },
  // EU B2B contractor (average effective ~18%)
  b2b_eu: { variableRate: 0.18, fixedMonthlyUsd: 120 },
  // Standard payroll / employment (~23% UA or ~28% EU blended)
  employment: { variableRate: 0.23, fixedMonthlyUsd: 0 },
};

export function calculateOfferTotalComp(offer: Pick<
  HrJobOffer,
  "baseSalary" | "period" | "employmentModel" | "bonusAnnual" | "equityAnnual" | "ptoDays" | "priorityScores"
>): OfferTotalCompBreakdown {
  const annualBase = offer.period === "annual" ? offer.baseSalary : offer.baseSalary * 12;
  const annualGross = annualBase + (offer.bonusAnnual || 0) + (offer.equityAnnual || 0);
  const monthlyGross = Math.round(annualGross / 12);

  const tax = MODEL_TAX_PROFILE[offer.employmentModel];
  const annualTax = Math.round(annualGross * tax.variableRate + tax.fixedMonthlyUsd * 12);
  const annualNetEstimate = Math.max(0, annualGross - annualTax);
  const monthlyNetEstimate = Math.round(annualNetEstimate / 12);
  const effectiveTaxRatePercent = annualGross > 0 ? Math.round((annualTax / annualGross) * 1000) / 10 : 0;

  const dailyRate = annualBase / 260;
  const ptoDollarValueAnnual = Math.round(dailyRate * (offer.ptoDays || 0));

  const scores = offer.priorityScores ?? {
    compensation: 7,
    growth: 7,
    flexibility: 7,
    product: 7,
    stability: 7,
  };
  const values = [scores.compensation, scores.growth, scores.flexibility, scores.product, scores.stability];
  const weightedFitScore = Math.round((values.reduce((sum, v) => sum + v, 0) / (values.length * 10)) * 100);

  return {
    annualGross,
    monthlyGross,
    annualNetEstimate,
    monthlyNetEstimate,
    effectiveTaxRatePercent,
    ptoDollarValueAnnual,
    weightedFitScore,
  };
}
