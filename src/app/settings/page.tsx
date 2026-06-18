import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { runArbeitnowSync } from "@/server/cron/run-arbeitnow-sync";
import { runDjinniSync } from "@/server/cron/run-djinni-sync";
import { runDouSync } from "@/server/cron/run-dou-sync";
import { runGreenhouseSync } from "@/server/cron/run-greenhouse-sync";
import { runJoobleSync } from "@/server/cron/run-jooble-sync";
import { listSourceStatuses } from "@/server/services/source-monitoring-service";

export const dynamic = "force-dynamic";

function envStatus() {
  return {
    database: Boolean(process.env.DATABASE_URL?.trim()),
    cron: Boolean(process.env.CRON_SECRET?.trim()),
    jooble: Boolean(process.env.JOOBLE_API_KEY?.trim()),
    greenhouse: Boolean(process.env.GREENHOUSE_BOARDS?.trim()),
    openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
    blob: Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim()),
    publicUrl: Boolean(process.env.NEXT_PUBLIC_APP_URL?.trim()),
  };
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const status = typeof params.status === "string" ? params.status : undefined;
  const message = typeof params.message === "string" ? params.message : undefined;
  const [sources] = await Promise.all([listSourceStatuses()]);
  const env = envStatus();

  async function runSourceAction(formData: FormData) {
    "use server";

    const source = formData.get("source");
    if (typeof source !== "string") {
      redirect("/settings?status=error&message=Unknown+source");
    }

    try {
      if (source === "jooble") await runJoobleSync({ triggerType: "manual" });
      if (source === "arbeitnow") await runArbeitnowSync({ triggerType: "manual" });
      if (source === "dou") await runDouSync({ triggerType: "manual" });
      if (source === "greenhouse") await runGreenhouseSync({ triggerType: "manual" });
      if (source === "djinni") await runDjinniSync({ triggerType: "manual" });

      revalidatePath("/sources");
      revalidatePath("/parser-runs");
      revalidatePath("/dashboard");
      revalidatePath("/vacancies");

      redirect(`/settings?status=success&message=${encodeURIComponent(`${source} sync completed`)}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Manual sync failed";
      redirect(
        `/settings?status=error&message=${encodeURIComponent(
          `${source}: ${errorMessage}`
        )}`
      );
    }
  }

  const envCards = [
    { label: "Database", ready: env.database, keyName: "DATABASE_URL" },
    { label: "Cron", ready: env.cron, keyName: "CRON_SECRET" },
    { label: "Jooble", ready: env.jooble, keyName: "JOOBLE_API_KEY" },
    { label: "Greenhouse", ready: env.greenhouse, keyName: "GREENHOUSE_BOARDS" },
    { label: "OpenAI", ready: env.openai, keyName: "OPENAI_API_KEY" },
    { label: "Blob", ready: env.blob, keyName: "BLOB_READ_WRITE_TOKEN" },
    { label: "Public URL", ready: env.publicUrl, keyName: "NEXT_PUBLIC_APP_URL" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#1f2937_0%,#334155_48%,#93c5fd_100%)] text-white ring-0">
          <CardHeader>
            <Badge variant="secondary">Settings</Badge>
            <CardTitle className="text-3xl">Operational configuration and manual sync</CardTitle>
            <CardDescription className="max-w-2xl text-white/78">
              Verify environment readiness and trigger source syncs manually without opening external dashboards.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardTitle>Configured env blocks</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">
            {envCards.filter((item) => item.ready).length}/{envCards.length}
          </CardContent>
        </Card>
      </section>

      {message ? (
        <Card className={status === "error" ? "ring-1 ring-red-200" : "ring-1 ring-emerald-200"}>
          <CardContent className="py-4 text-sm">{message}</CardContent>
        </Card>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {envCards.map((item) => (
          <Card key={item.keyName} size="sm">
            <CardHeader>
              <CardTitle className="text-base">{item.label}</CardTitle>
              <CardDescription>{item.keyName}</CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant={item.ready ? "secondary" : "outline"}>
                {item.ready ? "configured" : "missing"}
              </Badge>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Manual source sync</CardTitle>
            <CardDescription>
              Trigger one source at a time. Results will appear in Sources, Parser Runs, and Vacancies after completion.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {sources
              .filter((source) => source.mode !== "planned")
              .map((source) => (
                <div
                  key={source.source}
                  className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <Badge>{source.name}</Badge>
                      <Badge variant="outline">{source.state}</Badge>
                      <Badge variant={source.configured ? "secondary" : "outline"}>
                        {source.configured ? "configured" : "missing env"}
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {source.description}
                    </div>
                  </div>

                  <form action={runSourceAction}>
                    <input type="hidden" name="source" value={source.source} />
                    <Button type="submit" variant="outline">
                      Run {source.name} sync
                    </Button>
                  </form>
                </div>
              ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
