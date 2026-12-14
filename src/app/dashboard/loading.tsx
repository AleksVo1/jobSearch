import { JobText } from "@/components/common/job-text";

export default function DashboardLoading() {
  return <section className="grid min-w-0 gap-3" aria-busy="true">
    <h1 className="text-2xl font-semibold"><JobText uk="Робочий простір" en="Workspace" /></h1>
    <p role="status" className="text-muted-foreground"><JobText uk="Завантажуємо огляд…" en="Loading overview…" /></p>
  </section>;
}
