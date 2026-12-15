"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { jobicyWindowSize } from "@/features/vacancies/jobicy-snapshot-view";

/** Positions refer to the already sorted, authorized server list, not query IDs. */
export function JobicyWindow({ children, positions }: { children: ReactNode[]; positions: number[] }) {
  const uk = useLanguage().language === "uk";
  const [visible, setVisible] = useState(jobicyWindowSize);
  const firstNew = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  const total = positions.length;
  const shown = Math.min(visible, total);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    // The next batch can start above native cards. Don't lose the reader when
    // the button moves down or disappears after revealing the final batch.
    firstNew.current?.focus({ preventScroll: true });
    firstNew.current?.scrollIntoView({ block: "start" });
  }, [visible]);

  return <>
    {children.map((card, index) => {
      const rank = positions.indexOf(index) + 1;
      if (rank <= jobicyWindowSize) return card; // Includes every native row (rank 0).
      if (rank > visible) return null;
      return <div key={`jobicy-rank-${rank}`} data-jobicy-rank={rank} role="group"
        aria-label={`Jobicy: ${rank} / ${total}`} tabIndex={-1}
        ref={rank === visible - jobicyWindowSize + 1 ? firstNew : null}
        className="min-w-0 scroll-mt-24 rounded-xl focus-visible:outline-2 focus-visible:outline-ring">
        {card}
      </div>;
    })}
    <div data-native-i18n className="grid min-w-0 justify-items-center gap-2 text-center">
      <p data-testid="jobicy-window-status" role="status" className="text-sm text-muted-foreground">
        {uk ? `Jobicy: показано ${shown} із ${total} у цій вибірці.`
          : `Jobicy: showing ${shown} of ${total} in this selection.`}
      </p>
      {shown < total ? <Button type="button" variant="outline" data-testid="jobicy-show-more"
        className="h-auto min-h-11 max-w-full whitespace-normal py-2"
        onClick={() => {
          moveFocus.current = true;
          setVisible(visible + jobicyWindowSize);
        }}>
        {uk ? "Показати ще вакансії Jobicy" : "Show more Jobicy listings"}
      </Button> : null}
    </div>
  </>;
}
