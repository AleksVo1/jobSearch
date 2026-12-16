import { guardApiRoute } from "@/lib/security/api-guard";
import { listApplications } from "@/server/services/application-service";
import { handleHrCopilotError, hrJson, resolveRequestLanguage } from "@/server/services/hr-copilot-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;

export async function GET(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "hr-copilot:crm", limit: 60, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const language = resolveRequestLanguage(request);
  const uk = language === "uk";

  try {
    const items = await listApplications();
    const now = Date.now();

    const active = items.filter(item => item.responseStatus !== "withdrawn");
    const replied = active.filter(item => item.responseStatus !== "no_response");
    const screeningOrFurther = active.filter(item =>
      ["screening", "interview_scheduled", "test_task", "offer"].includes(item.responseStatus),
    );
    const interviews = active.filter(item =>
      ["interview_scheduled", "test_task", "offer"].includes(item.responseStatus),
    );
    const offers = active.filter(item => item.responseStatus === "offer");
    const rejected = active.filter(item => item.responseStatus === "rejected");

    const dueForFollowUp = active
      .filter((item) => {
        if (item.responseStatus === "rejected" || item.responseStatus === "offer") {
          return false;
        }
        if (item.nextFollowUpAt && item.nextFollowUpAt.getTime() <= now) return true;
        return (
          item.responseStatus === "no_response"
          && now - item.applicationDate.getTime() >= FIVE_DAYS_MS
        );
      })
      .map(item => ({
        id: item.id,
        vacancyId: item.vacancyId,
        title: item.vacancy.title,
        companyName: item.vacancy.companyName,
        applicationDate: item.applicationDate.toISOString(),
        responseStatus: item.responseStatus,
        channel: item.channel,
        nextFollowUpAt: item.nextFollowUpAt?.toISOString() ?? null,
        daysSinceApplied: Math.floor((now - item.applicationDate.getTime()) / (24 * 60 * 60 * 1000)),
      }));

    // Channel-aware funnel metrics
    const channelKeys = ["job_board", "direct_outreach", "referral", "inbound"] as const;
    const byChannel = channelKeys.map((channel) => {
      const group = active.filter(item => (item.channel || "job_board") === channel);
      const groupReplied = group.filter(item => item.responseStatus !== "no_response").length;
      const groupScreens = group.filter(item =>
        ["screening", "interview_scheduled", "test_task", "offer"].includes(item.responseStatus),
      ).length;
      return {
        channel,
        total: group.length,
        replied: groupReplied,
        screenings: groupScreens,
        replyRate: group.length > 0 ? Math.round((groupReplied / group.length) * 100) : null,
        screeningRate: group.length > 0 ? Math.round((groupScreens / group.length) * 100) : null,
      };
    });

    const screeningRate = active.length > 0 ? Math.round((screeningOrFurther.length / active.length) * 100) : null;
    const interviewRate = screeningOrFurther.length > 0 ? Math.round((interviews.length / screeningOrFurther.length) * 100) : null;
    const offerRate = interviews.length > 0 ? Math.round((offers.length / interviews.length) * 100) : null;

    const diagnostics: Array<{ level: "info" | "warning" | "success"; title: string; action: string }> = [];
    if (active.length < 10) {
      diagnostics.push({
        level: "info",
        title: uk
          ? `Накопичуйте статистику (${active.length}/10 відгуків)`
          : `Build sample size (${active.length}/10 applications)`,
        action: uk
          ? "Для надійної діагностики воронки потрібно щонайменше 10–15 відгуків із заповненими каналами та статусами."
          : "Track at least 10–15 applications with channels and statuses for reliable funnel diagnostics.",
      });
    } else {
      if (screeningRate !== null && screeningRate < 7) {
        diagnostics.push({
          level: "warning",
          title: uk
            ? `Вузьке горлечко на вході: конверсія у скрінінг ${screeningRate}%`
            : `Top-of-funnel bottleneck: ${screeningRate}% screening rate`,
          action: uk
            ? "Проблема зазвичай у резюме, першому абзаці листа або виборі каналу. Перевірте Compatibility Score під вакансії та перенесіть 40% зусиль на прямий LinkedIn outreach / реферали."
            : "This usually points to resume alignment, opening message, or cold-board saturation. Check Compatibility Score and shift 40% of effort to direct outreach & referrals.",
        });
      }
      if (interviewRate !== null && screeningOrFurther.length >= 5 && interviewRate < 40) {
        diagnostics.push({
          level: "warning",
          title: uk
            ? `Просідання після HR-скрінінгу (${interviewRate}% → інтерв’ю)`
            : `Drop-off after HR screening (${interviewRate}% → interview)`,
          action: uk
            ? "Сфокусуйтеся на 90-секундній самопрезентації, відповідях на «червоні прапорці» та реалістичності зарплатних очікувань (вкладки «Стратегія» та «Інтерв’ю»)."
            : "Focus on your 90-second pitch, resume red flags, and salary band alignment (Strategy & Interview tabs).",
        });
      }
      if (offerRate !== null && interviews.length >= 4 && offerRate < 20) {
        diagnostics.push({
          level: "warning",
          title: uk
            ? `Потрібне підсилення етапу співбесід (${offerRate}% → офер)`
            : `Interview-to-offer gap (${offerRate}% → offer)`,
          action: uk
            ? "Проженіть 2–3 сесії AI Mock Interview за рубрикою STAR та оновіть Банк кейсів реальними вимірюваними результатами."
            : "Run 2–3 AI Mock Interview sessions using the STAR rubric and strengthen your Case Bank with concrete outcomes.",
        });
      }
    }

    if (dueForFollowUp.length > 0) {
      diagnostics.unshift({
        level: "info",
        title: uk
          ? `${dueForFollowUp.length} відгук(ів) очікують на follow-up (5+ днів без відповіді)`
          : `${dueForFollowUp.length} application(s) due for follow-up (5+ days silent)`,
        action: uk
          ? "Ввічливий follow-up через 5 робочих днів часто повертає резюме вгору черги рекрутера. Згенеруйте короткий скрипт у вкладці «LinkedIn і Скрипти»."
          : "A polite follow-up after 5 business days often revives silent threads. Generate a concise script in the LinkedIn & Scripts tab.",
      });
    }

    return hrJson({
      summary: {
        total: items.length,
        active: active.length,
        replied: replied.length,
        screenings: screeningOrFurther.length,
        interviews: interviews.length,
        offers: offers.length,
        rejected: rejected.length,
        replyRate: active.length > 0 ? Math.round((replied.length / active.length) * 100) : null,
        screeningRate,
        interviewRate,
        offerRate,
      },
      byChannel,
      dueForFollowUp,
      diagnostics,
      applications: items.map(item => ({
        id: item.id,
        vacancyId: item.vacancyId,
        title: item.vacancy.title,
        companyName: item.vacancy.companyName,
        source: item.vacancy.source,
        workFormat: item.vacancy.workFormat,
        applicationDate: item.applicationDate.toISOString(),
        responseStatus: item.responseStatus,
        responseDate: item.responseDate?.toISOString() ?? null,
        notes: item.notes,
        channel: item.channel,
        nextFollowUpAt: item.nextFollowUpAt?.toISOString() ?? null,
      })),
    });
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}
