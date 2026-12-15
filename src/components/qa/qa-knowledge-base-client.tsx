"use client";

import {
  ChevronDownIcon,
  ChevronUpIcon,
  EyeIcon,
  LoaderCircleIcon,
  PencilLineIcon,
  RefreshCwIcon,
  SearchIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Fragment } from "react";
import { ActionMenu } from "@/components/common/action-menu";
import { useLanguage } from "@/components/providers/language-provider";

import { CustomSelect } from "@/components/common/custom-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  qaCategoryLabels,
  qaLevelLabels,
  qaStatusLabels,
  type QaKnowledgeBaseCategory,
  type QaKnowledgeBaseLanguage,
  type QaKnowledgeBaseLevel,
} from "@/features/qa-knowledge-base/types";
import { cn } from "@/lib/utils";
import { QaInterviewTrainer } from "@/components/qa/qa-interview-trainer";

import {
  badgeClassByStatus,
  levelFilterOptions,
  questionCategoryFilterOptions,
  type ImportSummary,
  type ProcessingSummary,
  type QaQuestionDetail,
  type QaQuestionItem,
  type QuestionCounts,
} from "@/components/qa/qa-shared";
import { QaQuestionDetailSheet } from "@/components/qa/qa-question-detail-sheet";
import { QaQuestionEditSheet } from "@/components/qa/qa-question-edit-sheet";
import { QaQuestionImportSheet } from "@/components/qa/qa-question-import-sheet";

async function parseApiPayload<T>(response: Response): Promise<T> {
  const raw = await response.text();

  if (!raw.trim()) {
    throw new Error(
      response.ok
        ? "Server returned an empty response."
        : `Request failed with status ${response.status}.`
    );
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error("Server returned invalid JSON.");
  }
}

async function fetchQaQuestions(paramsInput: {
  search: string;
  status: string;
  category: string;
  level: string;
  limit: number;
  offset: number;
}) {
  const params = new URLSearchParams();
  if (paramsInput.search) params.set("search", paramsInput.search);
  if (paramsInput.status !== "all") params.set("status", paramsInput.status);
  if (paramsInput.category !== "all") params.set("category", paramsInput.category);
  if (paramsInput.level !== "all") params.set("level", paramsInput.level);
  params.set("limit", String(paramsInput.limit));
  params.set("offset", String(paramsInput.offset));

  const response = await fetch(`/api/qa-knowledge-base/questions?${params.toString()}`);
  const payload = await parseApiPayload<{ questions?: QaQuestionItem[]; total?: number; counts?: QuestionCounts; hasMore?: boolean; error?: string }>(
    response
  );

  if (!response.ok) {
    throw new Error(payload.error ?? "Failed to load questions.");
  }

  return { questions: payload.questions ?? [], total: payload.total ?? 0, counts: payload.counts ?? { all: 0, answered: 0, pending: 0, failed: 0 }, hasMore: payload.hasMore ?? false };
}

export function QaKnowledgeBaseClient({ initialSearch = "", initialCategory = "all" }: { initialSearch?: string; initialCategory?: string }) {
  const PAGE_SIZE = 50;
  const [text, setText] = useState("");
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [isQuestionsOpen, setIsQuestionsOpen] = useState(true);
  const [language, setLanguage] = useState<QaKnowledgeBaseLanguage>("uk");
  const [category, setCategory] = useState<QaKnowledgeBaseCategory>("general");
  const [level, setLevel] = useState<QaKnowledgeBaseLevel>("middle");
  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [levelFilter, setLevelFilter] = useState("all");
  const [questions, setQuestions] = useState<QaQuestionItem[]>([]);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [trainerRevision, setTrainerRevision] = useState(0);
  const [questionCounts, setQuestionCounts] = useState<QuestionCounts>({ all: 0, answered: 0, pending: 0, failed: 0 });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [processingAll, setProcessingAll] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [processingSummary, setProcessingSummary] = useState<ProcessingSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [openQuestionId, setOpenQuestionId] = useState<string | null>(null);
  const [openQuestionData, setOpenQuestionData] = useState<QaQuestionDetail | null>(null);
  const [openQuestionLoading, setOpenQuestionLoading] = useState(false);
  const [editQuestionId, setEditQuestionId] = useState<string | null>(null);
  const [editQuestionText, setEditQuestionText] = useState("");
  const [editCategory, setEditCategory] = useState<QaKnowledgeBaseCategory>("general");
  const [editLanguage, setEditLanguage] = useState<QaKnowledgeBaseLanguage>("uk");
  const [editLevel, setEditLevel] = useState<QaKnowledgeBaseLevel>("middle");
  const [editStatus, setEditStatus] = useState("new");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsAddFormOpen(window.localStorage.getItem("qa-add-form-open") === "true");
      setIsQuestionsOpen(window.localStorage.getItem("qa-questions-open") !== "false");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function toggleQuestions() {
    setIsQuestionsOpen((current) => {
      const next = !current;
      window.localStorage.setItem("qa-questions-open", String(next));
      return next;
    });
  }

  async function loadQuestions() {
    setLoading(true);
    setError(null);

    try {
      const result = await fetchQaQuestions({
        search: debouncedSearch,
        status: "all",
        category: categoryFilter,
        level: levelFilter,
        limit: PAGE_SIZE,
        offset: 0,
      });
      setQuestions(result.questions);
      setTotalQuestions(result.total);
      setQuestionCounts(result.counts);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load questions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function run() {
      setLoading(true);
      setError(null);

      try {
        const result = await fetchQaQuestions({
          search: debouncedSearch,
          status: "all",
          category: categoryFilter,
          level: levelFilter,
          limit: PAGE_SIZE,
          offset: 0,
        });

        if (active) {
          setQuestions(result.questions);
          setTotalQuestions(result.total);
          setQuestionCounts(result.counts);
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error ? loadError.message : "Failed to load questions."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void run();

    return () => {
      active = false;
    };
  }, [debouncedSearch, categoryFilter, levelFilter]);

  async function loadMoreQuestions() {
    if (loadingMore || questions.length >= totalQuestions) return;
    setLoadingMore(true);
    try {
      const result = await fetchQaQuestions({ search: debouncedSearch, status: "all", category: categoryFilter, level: levelFilter, limit: PAGE_SIZE, offset: questions.length });
      setQuestions((current) => [...current, ...result.questions]);
      setTotalQuestions(result.total);
      setQuestionCounts(result.counts);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load more questions.");
    } finally {
      setLoadingMore(false);
    }
  }


  async function handleBulkAdd() {
    setSubmitting(true);
    setError(null);
    setSummary(null);

    try {
      const response = await fetch("/api/qa-knowledge-base/questions/bulk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, category, language, level }),
      });
      const payload = await parseApiPayload<ImportSummary & { error?: string }>(response);

      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to import questions.");
      }

      setSummary(payload);
      setText("");
      setIsAddFormOpen(true);
      window.localStorage.setItem("qa-add-form-open", "true");
      await loadQuestions();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Failed to import questions."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleProcessNew() {
    setProcessingAll(true);
    setError(null);
    setProcessingSummary(null);

    try {
      const response = await fetch("/api/qa-knowledge-base/questions/process-new", {
        method: "POST",
      });
      const payload = await parseApiPayload<ProcessingSummary & { error?: string }>(response);

      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to process new questions.");
      }

      setProcessingSummary(payload);
      if (payload.processed > 0) setTrainerRevision(value => value + 1);
      if (payload.processedIds?.length) {
        const processedIds = new Set(payload.processedIds);
        setQuestions((current) => current.map((item) => processedIds.has(item.id)
          ? { ...item, status: "answered", latestAiError: null, processedAt: new Date().toISOString() }
          : item));
      }
    } catch (processError) {
      setError(
        processError instanceof Error
          ? processError.message
          : "Failed to process new questions."
      );
    } finally {
      setProcessingAll(false);
    }
  }

  async function handleAction(id: string, action: "process" | "regenerate" | "archive" | "delete") {
    setBusyId(id);
    setError(null);

    try {
      if (action === "process" || action === "regenerate") {
        const response = await fetch(
          `/api/qa-knowledge-base/questions/${id}/${action}`,
          { method: "POST" }
        );
        const payload = await parseApiPayload<{ error?: string }>(response);
        if (!response.ok) {
          throw new Error(payload.error ?? `Failed to ${action}.`);
        }
      }

      if (action === "archive") {
        const response = await fetch(`/api/qa-knowledge-base/questions/${id}`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: "archived" }),
        });
        const payload = await parseApiPayload<{ error?: string }>(response);
        if (!response.ok) {
          throw new Error(payload.error ?? "Failed to archive question.");
        }
      }

      if (action === "delete") {
        const response = await fetch(`/api/qa-knowledge-base/questions/${id}`, {
          method: "DELETE",
        });
        const payload = await parseApiPayload<{ error?: string }>(response);
        if (!response.ok) {
          throw new Error(payload.error ?? "Failed to delete question.");
        }
      }

      setTrainerRevision(value => value + 1);
      if (action === "delete") {
        setQuestions((current) => current.filter((item) => item.id !== id));
      } else if (action === "archive") {
        setQuestions((current) => current.map((item) => item.id === id ? { ...item, status: "archived" } : item));
      } else {
        const detailResponse = await fetch(`/api/qa-knowledge-base/questions/${id}`);
        const detailPayload = await parseApiPayload<{ question?: QaQuestionItem; error?: string }>(detailResponse);
        if (!detailResponse.ok || !detailPayload.question) throw new Error(detailPayload.error ?? "Failed to refresh processed question.");
        setQuestions((current) => current.map((item) => item.id === id ? detailPayload.question! : item));
      }
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleEditSave() {
    if (!editQuestionId) {
      return;
    }

    setBusyId(editQuestionId);
    setError(null);

    try {
      const response = await fetch(`/api/qa-knowledge-base/questions/${editQuestionId}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          question: editQuestionText,
          category: editCategory,
          language: editLanguage,
          level: editLevel,
          status: editStatus,
        }),
      });
      const payload = await parseApiPayload<{ error?: string }>(response);

      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to update question.");
      }

      setTrainerRevision(value => value + 1);
      setEditQuestionId(null);
      await loadQuestions();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to update question.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleOpenQuestion(id: string) {
    setOpenQuestionId(id);
    setOpenQuestionLoading(true);
    setOpenQuestionData(null);
    setError(null);

    try {
      const response = await fetch(`/api/qa-knowledge-base/questions/${id}`);
      const payload = await parseApiPayload<{ question?: QaQuestionDetail; error?: string }>(
        response
      );

      if (!response.ok || !payload.question) {
        throw new Error(payload.error ?? "Failed to load question details.");
      }

      setOpenQuestionData(payload.question);
    } catch (openError) {
      setError(openError instanceof Error ? openError.message : "Failed to load question.");
      setOpenQuestionId(null);
    } finally {
      setOpenQuestionLoading(false);
    }
  }

  const counts = questionCounts;
  const openedQuestion = openQuestionData;
  const visibleQuestions = questions;
  const hasMore = questions.length < totalQuestions;
  const { language: uiLanguage } = useLanguage();
  const t = (uk: string, en: string) => uiLanguage === "uk" ? uk : en;

  function questionActions(item: (typeof questions)[number]) {
    const isBusy = busyId === item.id;
    return (
      <ActionMenu>
        <Button
          size="sm"
          variant="ghost"
          className="justify-start rounded-xl"
          onClick={() => {
            void handleAction(item.id, "process");
          }}
          disabled={isBusy || item.status === "processing"}
        >
          {isBusy ? <LoaderCircleIcon className="animate-spin" /> : null}
          Process
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="justify-start rounded-xl"
          onClick={() => {
            void handleOpenQuestion(item.id);
          }}
        >
          <EyeIcon />
          Open
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="justify-start rounded-xl"
          onClick={() => {
            void handleAction(item.id, "regenerate");
          }}
          disabled={isBusy || !item.answer}
        >
          <RefreshCwIcon />
          Regenerate
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="justify-start rounded-xl"
          onClick={() => {
            setEditQuestionId(item.id);
            setEditQuestionText(item.question);
            setEditCategory(item.category);
            setEditLanguage(item.language);
            setEditLevel(item.level);
            setEditStatus(item.status);
          }}
        >
          <PencilLineIcon />
          Edit
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="justify-start rounded-xl"
          onClick={() => {
            void handleAction(item.id, "archive");
          }}
          disabled={isBusy || item.status === "archived"}
        >
          Archive
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="justify-start rounded-xl text-rose-700 hover:text-rose-800 dark:text-rose-300 dark:hover:text-rose-200"
          onClick={() => {
            void handleAction(item.id, "delete");
          }}
          disabled={isBusy}
        >
          <Trash2Icon />
          Delete
        </Button>
      </ActionMenu>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <section className="grid gap-4 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-sm sm:p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t("База знань QA", "QA Knowledge Base")}</h1>
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">{t("AI лише для нових питань", "AI for New Questions Only")}</span>
          </div>
          <p className="mt-1 max-w-prose text-sm leading-5 text-muted-foreground">{t("Додавайте та опрацьовуйте запитання для підготовки до QA-співбесід.", "Add and process questions to prepare for QA interviews.")}</p>
        </div>
        <dl className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4 lg:col-span-2">
          {[[t("Усього", "Total"), counts.all], [t("З відповідями", "Answered"), counts.answered], [t("Очікують", "Pending"), counts.pending], [t("Помилки", "Errors"), counts.failed]].map(([label, value]) => (
            <div key={label} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-border bg-muted px-2.5 py-1.5 text-xs sm:px-3">
              <dt className="min-w-0 text-muted-foreground [overflow-wrap:anywhere]">{label}</dt>
              <dd className="shrink-0 text-sm font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="grid min-w-0 gap-2 min-[375px]:grid-cols-2 lg:col-start-2 lg:row-start-1">
          <Button onClick={() => setIsAddFormOpen(true)} disabled={submitting} className="h-auto min-h-11 min-w-0 rounded-xl px-3 py-2 text-center leading-snug whitespace-normal">
            {submitting ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}
            <span className="min-w-0">{t("Додати питання", "Add Questions")}</span>
          </Button>
          <Button variant="secondary" onClick={handleProcessNew} disabled={processingAll} className="h-auto min-h-11 min-w-0 rounded-xl px-3 py-2 text-center leading-snug whitespace-normal">
            {processingAll ? <LoaderCircleIcon className="animate-spin" /> : <RefreshCwIcon />}
            <span className="min-w-0">{t("Опрацювати нові", "Process new")}</span>
          </Button>
        </div>
      </section>

      <QaInterviewTrainer refreshRevision={trainerRevision} />

      <QaQuestionImportSheet
        open={isAddFormOpen}
        onOpenChange={setIsAddFormOpen}
        t={t}
        text={text}
        onTextChange={setText}
        category={category}
        onCategoryChange={setCategory}
        language={language}
        onLanguageChange={setLanguage}
        level={level}
        onLevelChange={setLevel}
        onSubmit={handleBulkAdd}
        submitting={submitting}
        summary={summary}
        processingSummary={processingSummary}
        error={error}
      />

      <Card id="qa-questions-list" className="overflow-visible scroll-mt-6">
        <CardHeader className="flex flex-row items-center justify-between gap-4 overflow-visible py-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <CardTitle>Questions</CardTitle>
              <CardDescription>Filter by category, level, and question or answer text. {questions.length ? `${t("Знайдено", "Found")}: ${questions.length}.` : ""}</CardDescription>
            </div>
          </div>
          <Button type="button" size="icon-sm" variant="outline" aria-expanded={isQuestionsOpen} aria-label={isQuestionsOpen ? t("Сховати питання", "Hide questions") : t("Показати питання", "Show questions")} onClick={toggleQuestions} className="shrink-0 rounded-xl">
            {isQuestionsOpen ? <ChevronUpIcon /> : <ChevronDownIcon />}
          </Button>
        </CardHeader>
        {isQuestionsOpen ? <>
          <CardHeader className="pt-0">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <label className="relative">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search question or answer"
                  className="h-10 rounded-xl pl-9"
                />
              </label>
              <CustomSelect value={categoryFilter} onValueChange={setCategoryFilter} options={questionCategoryFilterOptions} ariaLabel="Category filter" buttonClassName="h-10 rounded-xl" />
              <CustomSelect value={levelFilter} onValueChange={setLevelFilter} options={levelFilterOptions} ariaLabel="Level filter" buttonClassName="h-10 rounded-xl" />
            </div>
          </CardHeader>
        <CardContent className="overflow-visible">
          {loading ? (
            <div className="py-10 text-sm text-muted-foreground">Loading questions...</div>
          ) : questions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
              No questions found for the current filters.
            </div>
          ) : (
            <>
              <div className="hidden min-w-0 overflow-hidden rounded-2xl border border-border md:block">
                <div className="overflow-x-auto">
                  <table className="min-w-full border-collapse text-sm">
                    <thead>
                      <tr className="bg-muted text-left text-foreground">
                        <th className="border-b border-r border-border px-3 py-3 font-semibold">Question</th>
                        <th className="border-b border-r border-border px-3 py-3 font-semibold">Category</th>
                        <th className="border-b border-r border-border px-3 py-3 font-semibold">Level</th>
                        <th className="border-b border-r border-border px-3 py-3 font-semibold">Status</th>
                        <th className="border-b border-border px-3 py-3 text-center font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleQuestions.map((item) => {

                        return (
                          <Fragment key={item.id}>
                            <tr className="align-top">
                              <td className="max-w-[440px] border-b border-r border-border px-3 py-3">
                                <div className="font-medium text-foreground [overflow-wrap:anywhere]">{item.question}</div>
                                {item.latestAiError && ["failed", "archived"].includes(item.status) ? (
                                  <div className="mt-1 text-xs text-rose-700 dark:text-rose-300">{item.latestAiError}</div>
                                ) : null}
                                <div className="mt-2 flex flex-wrap gap-2">
                                </div>
                              </td>
                              <td className="border-b border-r border-border px-3 py-3 text-muted-foreground">{qaCategoryLabels[item.category]}</td>
                              <td className="border-b border-r border-border px-3 py-3 text-muted-foreground">{qaLevelLabels[item.level]}</td>
                              <td className="border-b border-r border-border px-3 py-3">
                                <Badge className={cn("rounded-full", badgeClassByStatus[item.status] ?? badgeClassByStatus.new)}>
                                  {qaStatusLabels[item.status as keyof typeof qaStatusLabels] ?? item.status}
                                </Badge>
                              </td>
                              <td className="border-b border-border px-3 py-3">
                                <div className="flex justify-center">
                                  {questionActions(item)}
                                </div>
                              </td>
                            </tr>
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="grid gap-2 md:hidden">
                {visibleQuestions.map((item) => (
                  <div key={`mobile-${item.id}`} className="rounded-xl border border-border bg-card p-3 text-card-foreground shadow-sm">
                    <div className="font-medium leading-5 [overflow-wrap:anywhere]">{item.question}</div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap gap-1.5 text-xs">
                        <Badge variant="outline" className="rounded-full">{qaCategoryLabels[item.category]}</Badge>
                        <Badge variant="outline" className="rounded-full">{qaLevelLabels[item.level]}</Badge>
                        <Badge className={cn("rounded-full", badgeClassByStatus[item.status] ?? badgeClassByStatus.new)}>{qaStatusLabels[item.status as keyof typeof qaStatusLabels] ?? item.status}</Badge>
                      </div>
                      {questionActions(item)}
                    </div>
                  </div>
                ))}
              </div>
              {hasMore ? (
                <div className="flex justify-center pt-4">
                  <Button
                    variant="outline"
                    className="rounded-xl"
                    disabled={loadingMore}
                    onClick={() => void loadMoreQuestions()}
                  >
                    {loadingMore ? <LoaderCircleIcon className="animate-spin" /> : null}
                    {loadingMore ? "Loading..." : `Load more (${questions.length}/${totalQuestions})`}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </CardContent>
        </> : null}
      </Card>

      <QaQuestionDetailSheet
        open={Boolean(openQuestionId)}
        onClose={() => {
          setOpenQuestionId(null);
          setOpenQuestionData(null);
          setOpenQuestionLoading(false);
        }}
        loading={openQuestionLoading}
        question={openedQuestion}
      />

      <QaQuestionEditSheet
        open={Boolean(editQuestionId)}
        onClose={() => setEditQuestionId(null)}
        text={editQuestionText}
        onTextChange={setEditQuestionText}
        category={editCategory}
        onCategoryChange={setEditCategory}
        language={editLanguage}
        onLanguageChange={setEditLanguage}
        level={editLevel}
        onLevelChange={setEditLevel}
        status={editStatus}
        onStatusChange={setEditStatus}
        onSave={handleEditSave}
        saving={busyId === editQuestionId}
      />
    </div>
  );
}
