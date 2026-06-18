import { formatDistanceToNow } from "date-fns";
import { ExternalLinkIcon, FileTextIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { resumes } from "@/lib/db/schema";

type ResumeRecord = typeof resumes.$inferSelect;

function formatBytes(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function ResumeList({ items }: { items: ResumeRecord[] }) {
  if (items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No resumes uploaded yet</CardTitle>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="grid gap-4">
      {items.map((item) => (
        <Card key={item.id} className="border-none ring-1 ring-slate-200/80">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <Badge>{item.fileType.toUpperCase()}</Badge>
                {item.isActive && <Badge variant="secondary">Active</Badge>}
              </div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <FileTextIcon className="size-4" />
                <span>{item.fileName}</span>
              </CardTitle>
            </div>
            <div className="text-xs text-muted-foreground">
              {formatDistanceToNow(item.createdAt, { addSuffix: true })}
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-4 text-sm text-muted-foreground">
            <span>{formatBytes(item.fileSizeBytes)}</span>
            <span>{item.detectedSkills.length} detected skills</span>
          </CardContent>
          <CardFooter className="justify-end">
            <Button
              size="sm"
              variant="outline"
              render={<a href={item.fileUrl} target="_blank" rel="noreferrer" />}
            >
              Open file
              <ExternalLinkIcon data-icon="inline-end" />
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
