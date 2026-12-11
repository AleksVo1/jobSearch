import type { ReactNode } from "react";

export function VacancyDetailLayout({
  description,
  details,
  comparison,
  coverLetter,
}: {
  description: ReactNode;
  details: ReactNode;
  comparison: ReactNode;
  coverLetter: ReactNode;
}) {
  return (
    <div className="grid gap-3">
      <section className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
        <div className="min-w-0">{description}</div>
        <aside className="grid content-start gap-4 lg:sticky lg:top-20 lg:self-start">
          {details}
          {comparison}
          {coverLetter}
        </aside>
      </section>
    </div>
  );
}
