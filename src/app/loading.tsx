import { LoaderCircleIcon } from "lucide-react";

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-[1440px] space-y-5 py-6"
      role="status"
      aria-live="polite"
      aria-label="Loading page"
      aria-busy="true"
    >
      <span className="sr-only">Loading page…</span>
      <div className="relative flex min-h-9 items-center">
        <div className="h-9 w-52 animate-pulse rounded-lg bg-muted" />
        <LoaderCircleIcon className="absolute left-1/2 size-6 -translate-x-1/2 animate-spin text-primary" aria-hidden="true" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-xl border bg-muted/60" />)}</div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="h-[28rem] animate-pulse rounded-xl border bg-muted/60" />
        <div className="h-[28rem] animate-pulse rounded-xl border bg-muted/60" />
      </div>
    </div>
  );
}
