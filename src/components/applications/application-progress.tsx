import Link from "next/link";
import { JobText } from "@/components/common/job-text";
import type { ApplicationProgress, buildApplicationProgress } from "@/features/applications/progress";
import type { ApplicationResponseStatus } from "@/features/applications/constants";

export function ApplicationProgressSummary({
  counts,
  retryHref,
}: {
  counts: ReturnType<typeof buildApplicationProgress>["counts"] | null;
  retryHref: string;
}) {
  return (
    <section data-testid="application-stage-history" className="col-span-full min-w-0 space-y-2 px-3 py-3 text-xs [overflow-wrap:anywhere]">
      <h2 className="text-sm font-semibold">
        <JobText uk="Історія етапів" en="Application stage history" />
      </h2>
      {counts ? (
        <>
          <p className="text-muted-foreground">
            <JobText
              uk="Показано відгуки за фільтрами таблиці. Заплановані співбесіди теж враховуємо. HR-скринінг і технічна на одному відгуку не подвоюють підсумок."
              en="Counts follow the table filters and include scheduled interviews. An HR screening and a technical interview on the same application count only once in the total."
            />
          </p>
          <dl className="grid min-w-0 gap-2 sm:grid-cols-2">
            <div data-history-stage="interview" className="min-w-0 rounded-lg bg-muted px-3 py-2">
              <dt className="font-medium"><JobText uk="Відгуки зі співбесідою" en="Applications with an interview" /></dt>
              <dd className="mt-1 grid min-w-0 gap-1">
                <strong className="text-base tabular-nums">{counts.interviews}</strong>
                <div className="text-muted-foreground">
                  <JobText uk="Технічна співбесіда відбулася:" en="Technical interview completed:" /> <b data-confirmed="technical" className="tabular-nums">{counts.completedInterviews}</b>
                </div>
                <div className="text-muted-foreground">
                  <JobText uk="HR-скринінг відбувся:" en="HR screening completed:" /> <b data-confirmed="screening" className="tabular-nums">{counts.completedScreenings}</b>
                </div>
              </dd>
            </div>
            <div data-history-stage="test_task" className="min-w-0 rounded-lg bg-muted px-3 py-2">
              <dt className="font-medium"><JobText uk="Відгуки з тестовим завданням" en="Applications with a test task" /></dt>
              <dd className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <strong className="text-base tabular-nums">{counts.testTasks}</strong>
                <span className="text-muted-foreground">
                  <JobText uk="З них виконано:" en="Tasks completed:" /> <b className="tabular-nums">{counts.completedTestTasks}</b>
                </span>
              </dd>
            </div>
          </dl>
          <p className="text-muted-foreground">
            <JobText
              uk="Щоб зарахувати завершення, запишіть подію в картці відгуку. Нотатки й поточний статус не підтверджують завершення."
              en="To count a completed stage, record it in the application workspace. Notes and current statuses do not confirm completion."
            />
          </p>
        </>
      ) : (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-warning px-3 py-2 text-warning-foreground">
          <JobText uk="Не вдалося завантажити історію етапів." en="Could not load the stage history." />
          <a href={retryHref} className="inline-flex min-h-11 items-center font-medium underline">
            <JobText uk="Оновити сторінку" en="Reload page" />
          </a>
        </div>
      )}
    </section>
  );
}

export function ApplicationProgressTrail({
  applicationId,
  progress,
  status,
}: {
  applicationId: string;
  progress: ApplicationProgress;
  status: ApplicationResponseStatus;
}) {
  const interview = progress.interview === "completed" || (progress.interview && status !== "interview_scheduled");
  const task = progress.testTask === "completed" || (progress.testTask && status !== "test_task");
  const screening = progress.screeningCompleted;
  const canRecord = status === "screening" || status === "interview_scheduled" || status === "test_task";
  if (!screening && !interview && !task && !canRecord) return null;
  return (
    <Link
      href={`/applications/${applicationId}`}
      prefetch={false}
      data-testid="application-progress-trail"
      className="mt-1 grid min-w-0 gap-1 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground [overflow-wrap:anywhere]"
    >
      {screening && <JobText uk="HR-скринінг відбувся" en="HR screening completed" />}
      {interview && (progress.interview === "completed"
        ? <JobText uk="Технічна співбесіда відбулася" en="Technical interview completed" />
        : <JobText uk="Співбесіду було заплановано" en="Interview was scheduled" />)}
      {task && (progress.testTask === "completed"
        ? <JobText uk="Тестове завдання виконано" en="Test task completed" />
        : <JobText uk="Тестове завдання отримано" en="Test task received" />)}
      {!screening && !interview && !task && canRecord && (
        <JobText uk="Відкрити картку відгуку" en="Open application workspace" />
      )}
    </Link>
  );
}
