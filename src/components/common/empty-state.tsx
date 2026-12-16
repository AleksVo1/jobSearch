import type { ReactNode } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="border-dashed bg-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg text-foreground">{title}</CardTitle>
        <CardDescription className="max-w-xl text-muted-foreground">{description}</CardDescription>
      </CardHeader>
      {action ? <CardContent>{action}</CardContent> : null}
    </Card>
  );
}
