"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { cn } from "@/lib/utils";
import { ResumeBuilderEditorPanel } from "@/components/resume-builder/resume-builder-editor-panel";
import { ResumeBuilderPreviewPanel } from "@/components/resume-builder/resume-builder-preview-panel";
import { ResumeBuilderTopBar } from "@/components/resume-builder/resume-builder-top-bar";

const tabs = [
  { id: "edit", label: "Edit" },
  { id: "preview", label: "Preview" },
] as const;

type WorkspaceTab = (typeof tabs)[number]["id"];

export function ResumeBuilderWorkspace({
  resume,
  title,
}: {
  resume: ResumeBuilderData;
  title: string;
}) {
  const [activeTab, setActiveTab] = React.useState<WorkspaceTab>("edit");

  return (
    <div className="flex flex-col gap-6">
      <ResumeBuilderTopBar title={title} />

      <div className="flex gap-2 md:hidden">
        {tabs.map((tab) => (
          <Button
            key={tab.id}
            type="button"
            variant={activeTab === tab.id ? "default" : "outline"}
            className="flex-1"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(360px,0.92fr)]">
        <section className={cn(activeTab !== "edit" && "hidden md:block")}>
          <ResumeBuilderEditorPanel resume={resume} />
        </section>
        <section className={cn(activeTab !== "preview" && "hidden md:block")}>
          <ResumeBuilderPreviewPanel resume={resume} />
        </section>
      </div>
    </div>
  );
}
