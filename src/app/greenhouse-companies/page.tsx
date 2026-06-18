import { formatDistanceToNow } from "date-fns";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createGreenhouseCompany,
  deleteGreenhouseCompany,
  getGreenhouseCompanyById,
  listGreenhouseCompanies,
  updateGreenhouseCompany,
} from "@/server/services/greenhouse-company-service";
import { listSourceStatuses } from "@/server/services/source-monitoring-service";
import { runGreenhouseSync } from "@/server/cron/run-greenhouse-sync";

export const dynamic = "force-dynamic";

function getMessage(searchParams: Promise<Record<string, string | string[] | undefined>>) {
  return searchParams.then((params) => ({
    status:
      typeof params.status === "string" && (params.status === "success" || params.status === "error")
        ? params.status
        : null,
    message: typeof params.message === "string" ? params.message : null,
  }));
}

function buildRedirectUrl(status: "success" | "error", message: string) {
  const query = new URLSearchParams({ status, message });
  return `/greenhouse-companies?${query.toString()}`;
}

export default async function GreenhouseCompaniesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ status, message }, boards, statuses] = await Promise.all([
    getMessage(searchParams),
    listGreenhouseCompanies(),
    listSourceStatuses(),
  ]);
  const greenhouse = statuses.find((item) => item.source === "greenhouse") ?? null;
  const usingEnvFallback = boards.some((board) => board.source === "env");

  async function createBoardAction(formData: FormData) {
    "use server";

    try {
      await createGreenhouseCompany({
        token: String(formData.get("token") ?? ""),
        companyName: String(formData.get("companyName") ?? ""),
        isEnabled: formData.get("isEnabled") === "on",
      });
      revalidatePath("/greenhouse-companies");
      revalidatePath("/settings");
      revalidatePath("/sources");
      redirect(buildRedirectUrl("success", "Greenhouse board added."));
    } catch (error) {
      redirect(
        buildRedirectUrl(
          "error",
          error instanceof Error ? error.message : "Could not add Greenhouse board."
        )
      );
    }
  }

  async function updateBoardAction(formData: FormData) {
    "use server";

    const id = String(formData.get("id") ?? "");

    try {
      const updated = await updateGreenhouseCompany(id, {
        token: String(formData.get("token") ?? ""),
        companyName: String(formData.get("companyName") ?? ""),
        isEnabled: formData.get("isEnabled") === "on",
      });

      if (!updated) {
        redirect(buildRedirectUrl("error", "Greenhouse board not found."));
      }

      revalidatePath("/greenhouse-companies");
      revalidatePath("/settings");
      revalidatePath("/sources");
      redirect(buildRedirectUrl("success", "Greenhouse board updated."));
    } catch (error) {
      redirect(
        buildRedirectUrl(
          "error",
          error instanceof Error ? error.message : "Could not update Greenhouse board."
        )
      );
    }
  }

  async function deleteBoardAction(formData: FormData) {
    "use server";

    const id = String(formData.get("id") ?? "");

    try {
      const deleted = await deleteGreenhouseCompany(id);
      if (!deleted) {
        redirect(buildRedirectUrl("error", "Greenhouse board not found."));
      }

      revalidatePath("/greenhouse-companies");
      revalidatePath("/settings");
      revalidatePath("/sources");
      redirect(buildRedirectUrl("success", "Greenhouse board removed."));
    } catch (error) {
      redirect(
        buildRedirectUrl(
          "error",
          error instanceof Error ? error.message : "Could not remove Greenhouse board."
        )
      );
    }
  }

  async function runBoardAction(formData: FormData) {
    "use server";

    const source = String(formData.get("source") ?? "db");
    const token = String(formData.get("token") ?? "");
    const companyName = String(formData.get("companyName") ?? token);

    try {
      let board = null;

      if (source === "db") {
        const id = String(formData.get("id") ?? "");
        board = id ? await getGreenhouseCompanyById(id) : null;
      }

      await runGreenhouseSync({
        triggerType: "manual-single",
        boards: [
          {
            token: board?.token ?? token,
            companyName: board?.companyName ?? companyName,
          },
        ],
      });

      revalidatePath("/greenhouse-companies");
      revalidatePath("/settings");
      revalidatePath("/sources");
      revalidatePath("/parser-runs");
      revalidatePath("/dashboard");
      revalidatePath("/vacancies");
      redirect(buildRedirectUrl("success", `Greenhouse sync finished for ${companyName}.`));
    } catch (error) {
      redirect(
        buildRedirectUrl(
          "error",
          error instanceof Error ? error.message : "Could not run Greenhouse sync."
        )
      );
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#052e16_0%,#15803d_50%,#86efac_100%)] text-white ring-0">
          <CardHeader>
            <Badge variant="secondary">Greenhouse boards</Badge>
            <CardTitle className="text-3xl">Direct employer sources with manual control</CardTitle>
            <CardDescription className="max-w-2xl text-white/78">
              Add board tokens, disable noisy employers, and run a targeted sync without touching project
              environment variables.
            </CardDescription>
          </CardHeader>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card size="sm">
            <CardHeader>
              <CardTitle>Configured boards</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">{boards.length}</CardContent>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>Last success</CardTitle>
            </CardHeader>
            <CardContent className="text-sm font-medium">
              {greenhouse?.lastSuccessAt
                ? formatDistanceToNow(greenhouse.lastSuccessAt, { addSuffix: true })
                : "No successful sync yet"}
            </CardContent>
          </Card>
        </div>
      </section>

      {status && message ? (
        <Card className={status === "success" ? "border-emerald-200 bg-emerald-50/70" : "border-rose-200 bg-rose-50/80"}>
          <CardContent className="py-4 text-sm font-medium">{message}</CardContent>
        </Card>
      ) : null}

      {usingEnvFallback ? (
        <Card className="border-amber-200 bg-amber-50/80">
          <CardHeader>
            <CardTitle>Environment fallback is active</CardTitle>
            <CardDescription className="text-amber-950/80">
              The database table for Greenhouse boards is not available yet, so the page is reading tokens from
              `GREENHOUSE_BOARDS`. Add the migration before using create, edit, or delete actions.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      <section className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
        <Card className="border-none shadow-sm ring-1 ring-slate-200/80">
          <CardHeader>
            <CardTitle>Add Greenhouse board</CardTitle>
            <CardDescription>Store board tokens in Neon instead of managing a JSON env variable.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={createBoardAction} className="grid gap-4">
              <div className="grid gap-2">
                <label className="text-sm font-medium text-slate-900" htmlFor="companyName">
                  Company name
                </label>
                <Input id="companyName" name="companyName" placeholder="BambooHR" required />
              </div>
              <div className="grid gap-2">
                <label className="text-sm font-medium text-slate-900" htmlFor="token">
                  Board token
                </label>
                <Input id="token" name="token" placeholder="bamboohr" required />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  className="size-4 rounded border border-slate-300"
                  defaultChecked
                  name="isEnabled"
                  type="checkbox"
                />
                Enable this board for scheduled syncs
              </label>
              <Button type="submit">Add board</Button>
            </form>
          </CardContent>
        </Card>

        <section className="grid gap-4">
          {boards.length > 0 ? (
            boards.map((board) => (
              <Card key={board.id} className="border-none shadow-sm ring-1 ring-slate-200/80">
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>Greenhouse</Badge>
                    <Badge variant="outline">{board.source === "db" ? "stored in db" : "env fallback"}</Badge>
                    <Badge variant={board.isEnabled ? "secondary" : "outline"}>
                      {board.isEnabled ? "enabled" : "disabled"}
                    </Badge>
                  </div>
                  <CardTitle className="text-xl">{board.companyName}</CardTitle>
                  <CardDescription>
                    Token: <span className="font-mono text-xs">{board.token}</span>
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <div className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-3">
                    <div className="rounded-xl bg-slate-50 px-3 py-3">
                      <div className="text-xs uppercase tracking-wide">Source priority</div>
                      <div className="mt-1 text-lg font-semibold text-slate-950">1</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-3 py-3">
                      <div className="text-xs uppercase tracking-wide">Sync mode</div>
                      <div className="mt-1 text-lg font-semibold text-slate-950">direct board API</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-3 py-3">
                      <div className="text-xs uppercase tracking-wide">Updated</div>
                      <div className="mt-1 text-sm font-semibold text-slate-950">
                        {board.updatedAt
                          ? formatDistanceToNow(board.updatedAt, { addSuffix: true })
                          : "from env"}
                      </div>
                    </div>
                  </div>

                  {board.source === "db" ? (
                    <>
                      <form action={updateBoardAction} className="grid gap-4 rounded-2xl border border-slate-200 p-4">
                      <input name="id" type="hidden" value={board.id} />
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="grid gap-2">
                          <label className="text-sm font-medium text-slate-900" htmlFor={`name-${board.id}`}>
                            Company name
                          </label>
                          <Input
                            defaultValue={board.companyName}
                            id={`name-${board.id}`}
                            name="companyName"
                            required
                          />
                        </div>
                        <div className="grid gap-2">
                          <label className="text-sm font-medium text-slate-900" htmlFor={`token-${board.id}`}>
                            Board token
                          </label>
                          <Input defaultValue={board.token} id={`token-${board.id}`} name="token" required />
                        </div>
                      </div>
                      <label className="flex items-center gap-2 text-sm text-slate-700">
                        <input
                          className="size-4 rounded border border-slate-300"
                          defaultChecked={board.isEnabled}
                          name="isEnabled"
                          type="checkbox"
                        />
                        Include in scheduled Greenhouse syncs
                      </label>
                      <Button type="submit">Save changes</Button>
                      </form>
                      <div className="flex flex-wrap gap-2">
                        <form action={runBoardAction}>
                          <input name="id" type="hidden" value={board.id} />
                          <input name="source" type="hidden" value="db" />
                          <Button type="submit" variant="outline">
                            Run sync now
                          </Button>
                        </form>
                        <form action={deleteBoardAction}>
                          <input name="id" type="hidden" value={board.id} />
                          <Button type="submit" variant="destructive">
                            Delete
                          </Button>
                        </form>
                      </div>
                    </>
                  ) : (
                    <form action={runBoardAction} className="flex flex-wrap gap-2">
                      <input name="source" type="hidden" value="env" />
                      <input name="token" type="hidden" value={board.token} />
                      <input name="companyName" type="hidden" value={board.companyName} />
                      <Button type="submit" variant="outline">
                        Run sync now
                      </Button>
                    </form>
                  )}
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>No Greenhouse boards configured</CardTitle>
                <CardDescription>Add at least one employer board token to enable direct sync.</CardDescription>
              </CardHeader>
            </Card>
          )}
        </section>
      </section>
    </div>
  );
}
