"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type VacancyDetailTab = "description" | "comparison" | "letter";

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
  const [activeTab, setActiveTab] = useState<VacancyDetailTab>("description");
  const tabs: Array<{ id: VacancyDetailTab; label: string }> = [
    { id: "description", label: "Опис" },
    { id: "comparison", label: "Порівняння" },
    { id: "letter", label: "Супровідний лист" },
  ];

  return (
    <div className="grid gap-3">
      <div role="tablist" aria-label="Інструменти вакансії" className="grid grid-cols-3 rounded-xl border border-slate-200 bg-white p-1 lg:hidden">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "min-h-10 rounded-lg px-2 text-xs font-medium transition-colors",
              activeTab === tab.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
        <div className={cn("min-w-0", activeTab !== "description" && "hidden lg:block")}>{description}</div>
        <aside className="grid content-start gap-4 lg:sticky lg:top-20 lg:self-start">
          <div className={cn(activeTab !== "description" && "hidden lg:block")}>{details}</div>
          <div className={cn(activeTab !== "comparison" && "hidden lg:block")}>{comparison}</div>
          <div className={cn(activeTab !== "letter" && "hidden lg:block")}>{coverLetter}</div>
        </aside>
      </section>
    </div>
  );
}
