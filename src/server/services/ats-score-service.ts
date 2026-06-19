export interface AtsScoreBreakdown {
  fileScore: number;
  parseabilityScore: number;
  structureScore: number;
  formattingScore: number;
  keywordScore: number;
  contactScore: number;
}

function clamp(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function calculateAtsScore(breakdown: AtsScoreBreakdown) {
  const score =
    breakdown.fileScore * 0.15 +
    breakdown.parseabilityScore * 0.25 +
    breakdown.structureScore * 0.2 +
    breakdown.formattingScore * 0.15 +
    breakdown.keywordScore * 0.15 +
    breakdown.contactScore * 0.1;

  return clamp(score);
}

export function getAtsStatus(score: number) {
  if (score >= 85) {
    return "excellent" as const;
  }

  if (score >= 70) {
    return "good" as const;
  }

  if (score >= 50) {
    return "medium" as const;
  }

  return "high_risk" as const;
}
