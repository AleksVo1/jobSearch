"use client";

import type { ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { CircleAlertIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export function VacancyAnalysisDialog({
  title,
  description,
  closeLabel,
  children,
}: {
  title: string;
  description: string;
  closeLabel: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Portal>
      <Dialog.Backdrop className="fixed inset-0 z-[60] bg-black/60" />
      <Dialog.Viewport className="fixed inset-0 z-[61] grid place-items-center p-3 sm:p-4">
        <Dialog.Popup
          data-native-i18n
          data-slot="vacancy-analysis-dialog"
          className="flex max-h-[calc(100dvh-1.5rem)] w-full min-w-0 max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-xl outline-none sm:max-h-[min(85dvh,calc(100dvh-2rem))]"
        >
          <header className="flex shrink-0 items-start gap-2 border-b border-border p-4">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-lg font-semibold leading-tight">{title}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">{description}</Dialog.Description>
            </div>
            <Dialog.Close render={<Button variant="outline" size="icon" aria-label={closeLabel} />}>
              <XIcon aria-hidden="true" />
            </Dialog.Close>
          </header>
          <div data-slot="vacancy-analysis-content" className="grid min-h-0 min-w-0 auto-rows-max content-start gap-4 overflow-y-auto overscroll-contain p-4">
            {children}
          </div>
        </Dialog.Popup>
      </Dialog.Viewport>
    </Dialog.Portal>
  );
}

export function VacancyAnalysisError({ children }: { children: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-card-foreground">
      <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </p>
  );
}
