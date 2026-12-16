import { LoaderCircleIcon } from "lucide-react";

// Mount only in application segments. A root loading.tsx lets React stream
// public documents into a hidden segment that JS-disabled readers cannot reveal.
export default function WorkspaceLoading({ label }: { label?: string } = {}) {
  return (
    <div
      className="mx-auto w-full min-w-0 max-w-[1280px] space-y-5 py-6"
      role="status"
      aria-live="polite"
      data-native-i18n={label ? true : undefined}
      aria-label={label ?? "Loading page"}
      aria-busy="true"
    >
      <span className="sr-only">{label ?? "Loading page…"}</span>
      <div className="pointer-events-none fixed inset-0 z-50 !m-0 flex items-center justify-center" aria-hidden="true">
        <LoaderCircleIcon className="size-8 animate-spin text-primary" />
      </div>
      <div className="h-9 w-52 max-w-full animate-pulse rounded-lg bg-muted" />
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-xl border bg-muted/60" />)}</div>
      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="h-[28rem] animate-pulse rounded-xl border bg-muted/60" />
        <div className="h-[28rem] animate-pulse rounded-xl border bg-muted/60" />
      </div>
    </div>
  );
}
