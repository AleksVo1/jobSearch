// Both application dialogs render in a portal, outside the workspace panel.
const focus = "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const control = `w-full min-w-0 rounded-xl border border-muted-foreground/75 bg-card px-3 text-base text-card-foreground placeholder:text-muted-foreground sm:text-sm dark:bg-background ${focus}`;

export const applicationDialog = {
  content: "border-border bg-card text-card-foreground",
  header: "border-border px-4 py-4 sm:px-6 sm:py-5",
  body: "min-h-0 grid-cols-1 px-4 sm:px-6",
  footer: "border-border px-4 sm:px-6",
  label: "grid min-w-0 grid-cols-1 gap-2 text-sm",
  input: `h-10 pointer-coarse:min-h-11 ${control}`,
  textarea: `py-2 ${control}`,
  select: "border-muted-foreground/75 hover:border-muted-foreground dark:border-muted-foreground/75 dark:bg-background",
  error: "rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 [overflow-wrap:anywhere] dark:border-rose-400/40 dark:bg-rose-950/45 dark:text-rose-200",
  action: `focus-visible:ring-0 ${focus}`,
};
