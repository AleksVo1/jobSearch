"use client";

import * as React from "react";
import dynamic from "next/dynamic";

import { ChevronLeftIcon, ChevronRightIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFWorker, RenderTask } from "pdfjs-dist";

import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ResumeBuilderModernTwoColumnPdfDocument } from "@/components/resume-builder/resume-builder-modern-two-column-pdf-document";
import { ResumeBuilderPdfDocument } from "@/components/resume-builder/resume-builder-pdf-document";

function LoadingPreview() {
  const uk = useLanguage().language === "uk";
  return (
    <div role="status" data-native-i18n className="flex min-h-32 items-center justify-center rounded-xl bg-muted text-sm text-muted-foreground md:min-h-72">
      {uk ? "Готуємо перегляд PDF…" : "Preparing PDF preview…"}
    </div>
  );
}

const PdfViewer = dynamic(
  () =>
    import("@react-pdf/renderer").then((module) => ({
      default: module.PDFViewer,
    })),
  {
    ssr: false,
    loading: LoadingPreview,
  }
);

// A blob iframe can start a download instead of displaying the file. Do not
// mount one while detecting support, including on landscape phones and tablets.
const touchOrSmall = "(max-width: 767px), (pointer: coarse)";

function watchViewer(change: () => void) {
  const query = window.matchMedia(touchOrSmall);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

function hasNativeViewer() {
  return navigator.pdfViewerEnabled === true && !window.matchMedia(touchOrSmall).matches;
}

type PreviewSource = {
  resume: ResumeBuilderData;
  Template: typeof ResumeBuilderPdfDocument;
};

function PdfPage({ document, page, onFailure }: {
  document: PDFDocumentProxy;
  page: number;
  onFailure: () => void;
}) {
  const uk = useLanguage().language === "uk";
  const ref = React.useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    const canvas = ref.current!;
    let cancelled = false;
    let rendering: RenderTask | undefined;
    const deadline = window.setTimeout(onFailure, 15_000);
    async function paint() {
      const current = await document.getPage(page);
      if (cancelled) return;
      // Keep just one page in memory. Bound the backing store independently
      // of device pixel ratio, CSS zoom and the number of pages in the resume.
      const unit = current.getViewport({ scale: 1 });
      const viewport = current.getViewport({ scale: 1680 / Math.max(unit.height, unit.width) });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      rendering = current.render({ canvas, viewport, background: "#fff" });
      await rendering.promise;
      current.cleanup();
      if (!cancelled) setReady(true);
    }
    void paint().catch(() => {
      if (!cancelled) onFailure();
    }).finally(() => window.clearTimeout(deadline));

    return () => {
      cancelled = true;
      window.clearTimeout(deadline);
      rendering?.cancel();
      canvas.width = canvas.height = 0;
    };
  }, [document, page, onFailure]);

  return (
    <>
      {!ready && <LoadingPreview />}
      <canvas ref={ref} role="img" hidden={!ready}
        aria-label={uk ? `Резюме, сторінка ${page}` : `Resume, page ${page}`}
        data-resume-paper className="h-auto w-full bg-white" />
    </>
  );
}

function InPagePreview({ resume, Template, onRetry }: PreviewSource & { onRetry: () => void }) {
  const uk = useLanguage().language === "uk";
  const [page, setPage] = React.useState(1);
  const [zoom, setZoom] = React.useState(false);
  const [file, setFile] = React.useState<{ blob: Blob; href: string } | null>(null);
  const [document, setDocument] = React.useState<PDFDocumentProxy | null>(null);
  const [failed, setFailed] = React.useState(false);
  const onFailure = React.useCallback(() => setFailed(true), []);

  // Keep a usable local copy even if the browser cannot start a PDF worker.
  React.useEffect(() => {
    let cancelled = false;
    let href: string | undefined;
    const deadline = window.setTimeout(() => {
      cancelled = true;
      onFailure();
    }, 30_000);

    async function prepare() {
      const { pdf } = await import("@react-pdf/renderer");
      if (cancelled) return;
      const blob = await pdf(<Template resume={resume} />).toBlob();
      if (cancelled) return;
      href = URL.createObjectURL(blob);
      setFile({ blob, href });
    }
    void prepare().catch(() => {
      if (!cancelled) onFailure();
    }).finally(() => window.clearTimeout(deadline));

    return () => {
      cancelled = true;
      window.clearTimeout(deadline);
      if (href) URL.revokeObjectURL(href);
    };
  }, [Template, resume, onFailure]);

  React.useEffect(() => {
    if (!file || failed) return;
    let cancelled = false;
    let port: Worker | undefined;
    let worker: PDFWorker | undefined;
    let loading: PDFDocumentLoadingTask | undefined;
    const deadline = window.setTimeout(onFailure, 20_000);

    // A worker per preview avoids a cached rejection in the PDF.js global
    // fallback after a failed script request. Retrying creates a clean worker.
    async function open(blob: Blob) {
      const [pdfjs, data] = await Promise.all([
        import("pdfjs-dist/legacy/build/pdf.mjs"),
        blob.arrayBuffer(),
      ]);
      if (cancelled) return;
      const asset = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url);
      const script = new URL(asset.href, window.location.href);
      if (script.origin !== window.location.origin) throw new Error("PDF worker must be local");
      port = new Worker(script, { type: "module" });
      port.addEventListener("error", onFailure);
      port.addEventListener("messageerror", onFailure);
      worker = pdfjs.PDFWorker.create({ port });
      loading = pdfjs.getDocument({ data, worker, isEvalSupported: false, useWorkerFetch: false });
      const parsed = await loading.promise;
      if (!cancelled) setDocument(parsed);
    }
    void open(file.blob).catch(() => {
      if (!cancelled) onFailure();
    }).finally(() => window.clearTimeout(deadline));

    return () => {
      cancelled = true;
      window.clearTimeout(deadline);
      if (!port) return;
      port.removeEventListener("error", onFailure);
      port.removeEventListener("messageerror", onFailure);
      // Give PDF.js a chance to free resources, but never wait for an
      // unresponsive worker to acknowledge its own termination.
      const stop = () => {
        window.clearTimeout(limit);
        worker?.destroy();
        port?.terminate();
        worker = port = undefined;
      };
      const limit = window.setTimeout(stop, 500);
      if (loading) void loading.destroy().then(stop, stop);
      else stop();
    };
  }, [file, failed, onFailure]);

  const url = file?.href;
  const zoomLabel = zoom ? (uk ? "Умістити за шириною" : "Fit to width") : (uk ? "Збільшити" : "Zoom in");
  const link = "inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-primary underline underline-offset-4";
  return (
    <div className="mx-auto grid min-w-0 max-w-3xl gap-2">
      {failed ? (
        <div className="grid gap-3 rounded-xl border border-border bg-muted p-3">
          <p className="text-sm" role="alert">
            {url
              ? (uk ? "Не вдалося показати сторінку. Відкрийте PDF окремо або завантажте його."
                : "We couldn’t display this page. Open the PDF separately or download it.")
              : (uk ? "Не вдалося підготувати PDF. Спробуйте ще раз." : "We couldn’t prepare the PDF. Try again.")}
          </p>
          <Button type="button" variant="outline" onClick={onRetry}>{uk ? "Спробувати ще раз" : "Try again"}</Button>
          {url && <a className={link} href={url} download="resume.pdf">{uk ? "Завантажити копію PDF" : "Download PDF copy"}</a>}
        </div>
      ) : document ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              {document.numPages > 1 && <Button type="button" variant="outline" size="icon" className="min-h-11 min-w-11"
                aria-label={uk ? "Попередня сторінка" : "Previous page"} disabled={page === 1}
                onClick={() => setPage(page - 1)}><ChevronLeftIcon /></Button>}
              <span role="status" className="px-1 text-sm font-medium tabular-nums">
                <span className="sr-only">{uk ? "Сторінка " : "Page "}</span>{page} / {document.numPages}
              </span>
              {document.numPages > 1 && <Button type="button" variant="outline" size="icon" className="min-h-11 min-w-11"
                aria-label={uk ? "Наступна сторінка" : "Next page"} disabled={page === document.numPages}
                onClick={() => setPage(page + 1)}><ChevronRightIcon /></Button>}
            </div>
            <Button type="button" variant="outline" size="icon" className="min-h-11 min-w-11"
              aria-label={zoomLabel} title={zoomLabel} onClick={() => setZoom(!zoom)}>
              {zoom ? <ZoomOutIcon /> : <ZoomInIcon />}
            </Button>
          </div>
          <div key={page} className="min-w-0 overflow-x-auto overscroll-x-contain rounded-lg border border-border"
            tabIndex={zoom ? 0 : undefined} role="region" aria-label={uk ? "Перегляд резюме" : "Resume preview"}>
            <div className={zoom ? "w-[200%]" : "w-full"}>
              <PdfPage document={document} page={page} onFailure={onFailure} />
            </div>
          </div>
        </>
      ) : <LoadingPreview />}
      {url && <a href={url} target="_blank" rel="noopener noreferrer" className={link}>
        {uk ? "Відкрити PDF окремо" : "Open PDF separately"}
      </a>}
    </div>
  );
}

export function ResumeBuilderPreviewPanel({
  resume,
  templateId,
  pageCount,
  warning,
  atsWarning,
}: {
  resume: ResumeBuilderData;
  templateId: "ats-classic" | "modern-two-column";
  pageCount: number | null;
  warning: string | null;
  atsWarning: string | null;
}) {
  const uk = useLanguage().language === "uk";
  const native = React.useSyncExternalStore(watchViewer, hasNativeViewer, () => false);
  const [attempt, setAttempt] = React.useState(0);
  const PreviewDocument =
    templateId === "modern-two-column"
      ? ResumeBuilderModernTwoColumnPdfDocument
      : ResumeBuilderPdfDocument;
  const experienceOrderKey = resume.workExperience.map((item) => item.id).join(":");

  return (
    <Card className="bg-card">
      <CardHeader data-native-i18n>
        <CardTitle>{uk ? "Перегляд PDF" : "PDF preview"}</CardTitle>
        <CardDescription>
          {uk ? "Перевірте вигляд резюме перед завантаженням." : "Review the layout before downloading your resume."}
        </CardDescription>
      </CardHeader>
      <CardContent data-native-i18n className="space-y-4">
        {native && pageCount ? (
          <div className="text-sm text-muted-foreground">
            {uk ? "Кількість сторінок:" : "Page count:"} <span className="font-medium text-foreground">{pageCount}</span>
          </div>
        ) : null}
        {warning ? (
          <div className="rounded-xl border border-border bg-warning px-4 py-3 text-warning-foreground">
            <p className="text-sm font-semibold">{uk ? "Понад дві сторінки" : "More than two pages"}</p>
            <p className="mt-1 text-sm">{uk
              ? (resume.layout.density === "compact" ? "Скоротіть описи або приберіть менш важливі розділи." : "Виберіть компактну щільність або скоротіть текст резюме.")
              : warning}</p>
          </div>
        ) : null}
        {atsWarning ? (
          <div className="rounded-xl border border-border bg-info px-4 py-3 text-info-foreground">
            <p className="text-sm font-semibold">{uk ? "Порада щодо ATS" : "ATS tip"}</p>
            <p className="mt-1 text-sm">{uk
              ? "Для автоматичного читання резюме частіше підходить одноколонковий ATS Classic."
              : "The single-column ATS Classic is often easier for applicant tracking systems to read."}</p>
          </div>
        ) : null}
        {!native ? (
          <InPagePreview
            key={`${templateId}:${resume.layout.density}:${attempt}`}
            Template={PreviewDocument}
            resume={resume}
            onRetry={() => setAttempt(value => value + 1)}
          />
        ) : (
          <div className="overflow-hidden rounded-[28px] bg-card p-2 shadow-[0_24px_80px_rgba(15,23,42,0.12)] ring-1 ring-border">
            <PdfViewer
              key={`${templateId}:${experienceOrderKey}`}
              className="h-[820px] w-full min-w-0 rounded-[22px] border-0 bg-white"
            >
              <PreviewDocument resume={resume} />
            </PdfViewer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
