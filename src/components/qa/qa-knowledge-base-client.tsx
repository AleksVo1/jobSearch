"use client";

import { format } from "date-fns";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  EyeIcon,
  LoaderCircleIcon,
  MoreHorizontalIcon,
  PencilLineIcon,
  RefreshCwIcon,
  SearchIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { Fragment } from "react";
import { createPortal } from "react-dom";

import { CustomSelect } from "@/components/common/custom-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  qaCategoryLabels,
  qaKnowledgeBaseCategories,
  qaKnowledgeBaseLanguages,
  qaKnowledgeBaseLevels,
  qaLanguageLabels,
  qaLevelLabels,
  qaStatusLabels,
  type QaKnowledgeBaseCategory,
  type QaKnowledgeBaseLanguage,
  type QaKnowledgeBaseLevel,
} from "@/features/qa-knowledge-base/types";
import { cn } from "@/lib/utils";
import { QaInterviewTrainer } from "@/components/qa/qa-interview-trainer";

type ImportSummary = {
  added: number;
  duplicates: number;
  invalid: number;
  pendingProcessing: number;
};

type ProcessingSummary = {
  processed: number;
  failed: number;
  skipped: number;
  processedIds?: string[];
};

type ActionMenu = { id: string; top: number; left: number };

type QaQuestionItem = {
  id: string;
  question: string;
  category: QaKnowledgeBaseCategory;
  language: QaKnowledgeBaseLanguage;
  level: QaKnowledgeBaseLevel;
  status: string;
  createdAt: string;
  updatedAt: string;
  processedAt: string | null;
  latestAiError: string | null;
  answer: null | {
    shortAnswer: string;
    detailedAnswer: string;
    practicalExample: string | null;
    commonMistakes: string[];
    interviewAnswer: string | null;
    fullAnswer: string;
    model: string;
    createdAt: string;
    updatedAt: string;
  };
};

type QaQuestionDetail = QaQuestionItem & {
  answer: QaQuestionItem["answer"] & {
    promptVersion?: string;
    inputHash?: string;
    tokensUsed?: number | null;
  };
};

const categoryOptions = [
  { value: "all", label: "All categories" },
  ...qaKnowledgeBaseCategories.map((value) => ({
    value,
    label: qaCategoryLabels[value],
  })),
];

const addQuestionCategoryOptions = qaKnowledgeBaseCategories.map((value) => ({
  value,
  label: qaCategoryLabels[value],
}));

const questionCategoryFilterOptions = [
  { value: "all", label: "All categories" },
  ...addQuestionCategoryOptions,
];

const editStatusOptions = [
  { value: "new", label: qaStatusLabels.new },
  { value: "pending", label: qaStatusLabels.pending },
  { value: "processing", label: qaStatusLabels.processing },
  { value: "answered", label: qaStatusLabels.answered },
  { value: "failed", label: qaStatusLabels.failed },
  { value: "archived", label: qaStatusLabels.archived },
];

const languageOptions = qaKnowledgeBaseLanguages.map((value) => ({
  value,
  label: qaLanguageLabels[value],
}));

const levelOptions = qaKnowledgeBaseLevels.map((value) => ({
  value,
  label: qaLevelLabels[value],
}));

const levelFilterOptions = [
  { value: "all", label: "All levels" },
  ...levelOptions,
];

const badgeClassByStatus: Record<string, string> = {
  new: "bg-slate-100 text-slate-700 hover:bg-slate-100",
  pending: "bg-amber-100 text-amber-800 hover:bg-amber-100",
  processing: "bg-sky-100 text-sky-800 hover:bg-sky-100",
  answered: "bg-emerald-100 text-emerald-800 hover:bg-emerald-100",
  failed: "bg-rose-100 text-rose-800 hover:bg-rose-100",
  archived: "bg-slate-200 text-slate-700 hover:bg-slate-200",
};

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
}) {
  const params = new URLSearchParams();
  if (paramsInput.search) params.set("search", paramsInput.search);
  if (paramsInput.status !== "all") params.set("status", paramsInput.status);
  if (paramsInput.category !== "all") params.set("category", paramsInput.category);
  if (paramsInput.level !== "all") params.set("level", paramsInput.level);

  const response = await fetch(`/api/qa-knowledge-base/questions?${params.toString()}`);
  const payload = await parseApiPayload<{ questions?: QaQuestionItem[]; error?: string }>(
    response
  );

  if (!response.ok) {
    throw new Error(payload.error ?? "Failed to load questions.");
  }

  return payload.questions ?? [];
}

export function QaKnowledgeBaseClient({ initialSearch = "", initialCategory = "all" }: { initialSearch?: string; initialCategory?: string }) {
  const PAGE_SIZE = 10;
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
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [processingAll, setProcessingAll] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [processingSummary, setProcessingSummary] = useState<ProcessingSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [isLoadingMore, startLoadMore] = useTransition();
  const [actionMenu, setActionMenu] = useState<ActionMenu | null>(null);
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

  function toggleAddForm() {
    setIsAddFormOpen((current) => {
      const next = !current;
      window.localStorage.setItem("qa-add-form-open", String(next));
      return next;
    });
  }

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
      const nextQuestions = await fetchQaQuestions({
        search: debouncedSearch,
        status: "all",
        category: categoryFilter,
        level: levelFilter,
      });
      setQuestions(nextQuestions);
      setVisibleCount(PAGE_SIZE);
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
        const nextQuestions = await fetchQaQuestions({
          search: debouncedSearch,
          status: "all",
          category: categoryFilter,
          level: levelFilter,
        });

        if (active) {
          setQuestions(nextQuestions);
          setVisibleCount(PAGE_SIZE);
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

  useEffect(() => {
    const closeMenu = () => setActionMenu(null);
    window.addEventListener("resize", closeMenu);
    window.addEventListener("scroll", closeMenu, true);
    return () => {
      window.removeEventListener("resize", closeMenu);
      window.removeEventListener("scroll", closeMenu, true);
    };
  }, []);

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

  const counts = {
    all: questions.length,
    answered: questions.filter((item) => item.status === "answered").length,
    pending: questions.filter((item) => ["new", "pending"].includes(item.status)).length,
    failed: questions.filter((item) => item.status === "failed").length,
  };
  const openedQuestion = openQuestionData;
  const visibleQuestions = questions.slice(0, visibleCount);
  const hasMore = questions.length > visibleCount;

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
        <Card className="bg-white">
          <CardHeader className="gap-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">База знань QA</Badge>
              <Badge variant="outline">AI лише для нових питань</Badge>
            </div>
            <div>
              <CardTitle className="text-2xl">База знань QA</CardTitle>
              <CardDescription className="mt-2 max-w-2xl">
                Додавайте питання списком. Відповіді генеруються лише для нових записів, а результат зберігається для всіх користувачів.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                if (!text.trim()) {
                  if (!isAddFormOpen) toggleAddForm();
                  document.getElementById("qa-bulk-import-card")?.scrollIntoView({ behavior: "smooth", block: "center" });
                  return;
                }
                void handleBulkAdd();
              }}
              disabled={submitting}
              className="rounded-xl"
            >
              {submitting ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}
              Додати питання
            </Button>
            <Button
              variant="secondary"
              onClick={handleProcessNew}
              disabled={processingAll}
              className="rounded-xl"
            >
              {processingAll ? <LoaderCircleIcon className="animate-spin" /> : <RefreshCwIcon />}
              Опрацювати нові питання
            </Button>
          </CardContent>
        </Card>

        <section className="grid grid-cols-2 gap-3">
          <Card size="sm"><CardHeader className="px-3 pb-1 pt-3"><CardTitle className="text-sm text-muted-foreground">Усього</CardTitle></CardHeader><CardContent className="px-3 pb-3 text-2xl font-semibold">{counts.all}</CardContent></Card>
          <Card size="sm"><CardHeader className="px-3 pb-1 pt-3"><CardTitle className="text-sm text-muted-foreground">З відповідями</CardTitle></CardHeader><CardContent className="px-3 pb-3 text-2xl font-semibold">{counts.answered}</CardContent></Card>
          <Card size="sm"><CardHeader className="px-3 pb-1 pt-3"><CardTitle className="text-sm text-muted-foreground">Очікують</CardTitle></CardHeader><CardContent className="px-3 pb-3 text-2xl font-semibold">{counts.pending}</CardContent></Card>
          <Card size="sm"><CardHeader className="px-3 pb-1 pt-3"><CardTitle className="text-sm text-muted-foreground">Помилки</CardTitle></CardHeader><CardContent className="px-3 pb-3 text-2xl font-semibold">{counts.failed}</CardContent></Card>
        </section>
      </section>

      <QaInterviewTrainer />

      <Card id="qa-bulk-import-card" className="overflow-visible border border-slate-200 bg-white/92 shadow-sm">
        <CardHeader className="flex-row items-center justify-between gap-4 py-4">
          <div>
            <CardTitle className="text-base">Додати питання</CardTitle>
            <CardDescription className="mt-1">Масовий імпорт із перевіркою дублів.</CardDescription>
          </div>
          <Button type="button" variant="outline" onClick={toggleAddForm} className="shrink-0 rounded-xl">
            {isAddFormOpen ? <ChevronUpIcon /> : <ChevronDownIcon />}
            {isAddFormOpen ? "Сховати" : "Додати питання"}
          </Button>
        </CardHeader>
        {isAddFormOpen ? <CardContent className="grid gap-3 pt-0">
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={"1. What is smoke testing?\n2. What is regression testing?\n3. How do you test an API endpoint?"}
            className="min-h-28 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-sm outline-none transition focus:border-slate-300"
          />
          <div className="grid gap-3 md:grid-cols-4">
            <CustomSelect
              value={category}
              onValueChange={(value) => setCategory(value as QaKnowledgeBaseCategory)}
              options={[...addQuestionCategoryOptions]}
              ariaLabel="Category"
              buttonClassName="h-10 rounded-xl"
            />
            <CustomSelect
              value={language}
              onValueChange={(value) => setLanguage(value as QaKnowledgeBaseLanguage)}
              options={languageOptions}
              ariaLabel="Language"
              buttonClassName="h-10 rounded-xl"
            />
            <CustomSelect
              value={level}
              onValueChange={(value) => setLevel(value as QaKnowledgeBaseLevel)}
              options={levelOptions}
              ariaLabel="Level"
              buttonClassName="h-10 rounded-xl"
            />
            <Button onClick={handleBulkAdd} disabled={submitting || !text.trim()} className="h-10 rounded-xl px-5">
              {submitting ? <LoaderCircleIcon className="animate-spin" /> : null}
              Add Questions
            </Button>
          </div>
          {summary ? (
            <div className="grid gap-2 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700 sm:grid-cols-2 xl:grid-cols-4">
              <div>Added: <span className="font-semibold text-slate-950">{summary.added}</span></div>
              <div>Already exists: <span className="font-semibold text-slate-950">{summary.duplicates}</span></div>
              <div>Invalid / empty: <span className="font-semibold text-slate-950">{summary.invalid}</span></div>
              <div>New for AI processing: <span className="font-semibold text-slate-950">{summary.pendingProcessing}</span></div>
            </div>
          ) : null}
          {processingSummary ? (
            <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              AI processing: {processingSummary.processed} answered, {processingSummary.failed} rejected or failed, {processingSummary.skipped} skipped.
            </div>
          ) : null}
          {error ? <div className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
        </CardContent> : null}
      </Card>

      <Card id="qa-questions-list" className="overflow-visible scroll-mt-6">
        <CardHeader className="flex-row items-center justify-between gap-4 overflow-visible py-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <CardTitle>Questions</CardTitle>
              <CardDescription>Filter by category, level, and question or answer text. {questions.length ? `Знайдено: ${questions.length}.` : ""}</CardDescription>
            </div>
          </div>
          <Button type="button" variant="outline" onClick={toggleQuestions} className="shrink-0 rounded-xl">
            {isQuestionsOpen ? <ChevronUpIcon /> : <ChevronDownIcon />}
            {isQuestionsOpen ? "Сховати" : "Показати"}
          </Button>
        </CardHeader>
        {isQuestionsOpen ? <>
          <CardHeader className="pt-0">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <label className="relative">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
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
            <div className="py-10 text-sm text-slate-500">Loading questions...</div>
          ) : questions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 px-6 py-12 text-center text-sm text-slate-500">
              No questions found for the current filters.
            </div>
          ) : (
            <>
              <div className="overflow-hidden rounded-2xl border border-slate-200">
                <div className="overflow-x-auto">
                  <table className="min-w-full border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-left text-slate-900">
                        <th className="border-b border-r border-slate-200 px-3 py-3 font-semibold">Question</th>
                        <th className="border-b border-r border-slate-200 px-3 py-3 font-semibold">Category</th>
                        <th className="border-b border-r border-slate-200 px-3 py-3 font-semibold">Level</th>
                        <th className="border-b border-r border-slate-200 px-3 py-3 font-semibold">Status</th>
                        <th className="border-b border-slate-200 px-3 py-3 text-center font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleQuestions.map((item) => {
                        const isBusy = busyId === item.id;

                        return (
                          <Fragment key={item.id}>
                            <tr className="align-top">
                              <td className="max-w-[440px] border-b border-r border-slate-200 px-3 py-3">
                                <div className="font-medium text-slate-900">{item.question}</div>
                                {item.latestAiError && ["failed", "archived"].includes(item.status) ? (
                                  <div className="mt-1 text-xs text-rose-600">{item.latestAiError}</div>
                                ) : null}
                                <div className="mt-2 flex flex-wrap gap-2">
                                  <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-600">
                                    {qaLanguageLabels[item.language]}
                                  </Badge>
                                  {item.answer?.model ? (
                                    <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-600">
                                      {item.answer.model}
                                    </Badge>
                                  ) : null}
                                </div>
                              </td>
                              <td className="border-b border-r border-slate-200 px-3 py-3 text-slate-600">{qaCategoryLabels[item.category]}</td>
                              <td className="border-b border-r border-slate-200 px-3 py-3 text-slate-600">{qaLevelLabels[item.level]}</td>
                              <td className="border-b border-r border-slate-200 px-3 py-3">
                                <Badge className={cn("rounded-full", badgeClassByStatus[item.status] ?? badgeClassByStatus.new)}>
                                  {qaStatusLabels[item.status as keyof typeof qaStatusLabels] ?? item.status}
                                </Badge>
                              </td>
                              <td className="border-b border-slate-200 px-3 py-3">
                                <div className="flex justify-center">
                                  <Button
                                    size="icon-sm"
                                    variant="outline"
                                    className="rounded-xl"
                                    onClick={(event) => {
                                      const rect = event.currentTarget.getBoundingClientRect();
                                      const menuHeight = 264;
                                      const top = rect.bottom + menuHeight > window.innerHeight
                                        ? Math.max(8, rect.top - menuHeight - 8)
                                        : rect.bottom + 8;
                                      setActionMenu((current) => current?.id === item.id ? null : {
                                        id: item.id,
                                        top,
                                        left: Math.max(8, Math.min(window.innerWidth - 184, rect.right - 176)),
                                      });
                                    }}
                                  >
                                    <MoreHorizontalIcon />
                                  </Button>
                                  {actionMenu?.id === item.id ? createPortal(
                                    <div className="fixed z-[100] flex min-w-44 flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg" style={{ top: actionMenu.top, left: actionMenu.left }}>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="justify-start rounded-xl"
                                        onClick={() => {
                                          setActionMenu(null);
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
                                          setActionMenu(null);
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
                                          setActionMenu(null);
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
                                          setActionMenu(null);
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
                                          setActionMenu(null);
                                          void handleAction(item.id, "archive");
                                        }}
                                        disabled={isBusy || item.status === "archived"}
                                      >
                                        Archive
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="justify-start rounded-xl text-rose-600 hover:text-rose-700"
                                        onClick={() => {
                                          setActionMenu(null);
                                          void handleAction(item.id, "delete");
                                        }}
                                        disabled={isBusy}
                                      >
                                        <Trash2Icon />
                                        Delete
                                      </Button>
                                    </div>,
                                    document.body
                                  ) : null}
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
              {hasMore ? (
                <div className="flex justify-center pt-4">
                  <Button
                    variant="outline"
                    className="rounded-xl"
                    disabled={isLoadingMore}
                    onClick={() => startLoadMore(() => setVisibleCount((current) => current + PAGE_SIZE))}
                  >
                    {isLoadingMore ? <LoaderCircleIcon className="animate-spin" /> : null}
                    {isLoadingMore ? "Loading..." : "Load more"}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </CardContent>
        </> : null}
      </Card>

      <Sheet
        open={Boolean(openQuestionId)}
        onOpenChange={(open) => {
          if (!open) {
            setOpenQuestionId(null);
            setOpenQuestionData(null);
            setOpenQuestionLoading(false);
          }
        }}
      >
        <SheetContent side="right" className="w-full max-w-2xl overflow-y-auto border-slate-200 bg-white">
          {openQuestionLoading ? (
            <div className="flex min-h-48 items-center justify-center p-6 text-sm text-slate-500">
              <LoaderCircleIcon className="mr-2 animate-spin" />
              Loading question...
            </div>
          ) : openedQuestion ? (
            <>
              <SheetHeader>
                <SheetTitle>{openedQuestion.question}</SheetTitle>
                <SheetDescription>
                  {qaCategoryLabels[openedQuestion.category]} · {qaLevelLabels[openedQuestion.level]} · {qaLanguageLabels[openedQuestion.language]}
                </SheetDescription>
              </SheetHeader>
              <div className="grid gap-4 p-4 pt-0">
                <div className="flex flex-wrap gap-2">
                  <Badge className={cn("rounded-full", badgeClassByStatus[openedQuestion.status] ?? badgeClassByStatus.new)}>
                    {qaStatusLabels[openedQuestion.status as keyof typeof qaStatusLabels] ?? openedQuestion.status}
                  </Badge>
                  {openedQuestion.answer?.model ? (
                    <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-600">
                      {openedQuestion.answer.model}
                    </Badge>
                  ) : null}
                </div>
                <section className="space-y-3 rounded-2xl bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Short Answer</div>
                  <div className="text-sm text-slate-700">{openedQuestion.answer?.shortAnswer ?? "No answer yet."}</div>
                </section>
                <section className="space-y-3 rounded-2xl bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Detailed Explanation</div>
                  <div className="whitespace-pre-wrap text-sm text-slate-700">{openedQuestion.answer?.detailedAnswer ?? "—"}</div>
                </section>
                <section className="space-y-3 rounded-2xl bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Practical Example</div>
                  <div className="whitespace-pre-wrap text-sm text-slate-700">{openedQuestion.answer?.practicalExample ?? "—"}</div>
                </section>
                <section className="space-y-3 rounded-2xl bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Common Mistakes</div>
                  <ul className="space-y-1 text-sm text-slate-700">
                    {(openedQuestion.answer?.commonMistakes ?? []).length > 0 ? (
                      openedQuestion.answer!.commonMistakes.map((mistake) => (
                        <li key={mistake}>- {mistake}</li>
                      ))
                    ) : (
                      <li>- —</li>
                    )}
                  </ul>
                </section>
                <section className="space-y-3 rounded-2xl bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Interview Answer</div>
                  <div className="whitespace-pre-wrap text-sm text-slate-700">{openedQuestion.answer?.interviewAnswer ?? "—"}</div>
                </section>
                <section className="grid gap-3 rounded-2xl border border-slate-200 p-4 text-sm text-slate-600 sm:grid-cols-2">
                  <div>Created: {format(new Date(openedQuestion.createdAt), "dd MMM yyyy HH:mm")}</div>
                  <div>Updated: {format(new Date(openedQuestion.updatedAt), "dd MMM yyyy HH:mm")}</div>
                  <div>Processed: {openedQuestion.processedAt ? format(new Date(openedQuestion.processedAt), "dd MMM yyyy HH:mm") : "—"}</div>
                  <div>Status: {qaStatusLabels[openedQuestion.status as keyof typeof qaStatusLabels] ?? openedQuestion.status}</div>
                </section>
              </div>
            </>
          ) : (
            <div className="p-6 text-sm text-slate-500">Question details are unavailable.</div>
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={Boolean(editQuestionId)} onOpenChange={(open) => !open && setEditQuestionId(null)}>
        <SheetContent side="right" className="w-full max-w-xl overflow-y-auto border-slate-200 bg-white">
          <SheetHeader>
            <SheetTitle>Edit Question</SheetTitle>
            <SheetDescription>Update the question text, category, language, level, or status.</SheetDescription>
          </SheetHeader>
          <div className="grid gap-4 p-4 pt-0">
            <textarea
              value={editQuestionText}
              onChange={(event) => setEditQuestionText(event.target.value)}
              className="min-h-40 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-sm outline-none transition focus:border-slate-300"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <CustomSelect
                value={editCategory}
                onValueChange={(value) => setEditCategory(value as QaKnowledgeBaseCategory)}
                options={categoryOptions.filter((item) => item.value !== "all")}
                ariaLabel="Edit category"
                buttonClassName="h-10 rounded-xl"
              />
              <CustomSelect
                value={editLanguage}
                onValueChange={(value) => setEditLanguage(value as QaKnowledgeBaseLanguage)}
                options={languageOptions}
                ariaLabel="Edit language"
                buttonClassName="h-10 rounded-xl"
              />
              <CustomSelect
                value={editLevel}
                onValueChange={(value) => setEditLevel(value as QaKnowledgeBaseLevel)}
                options={levelOptions}
                ariaLabel="Edit level"
                buttonClassName="h-10 rounded-xl"
              />
              <CustomSelect
                value={editStatus}
                onValueChange={setEditStatus}
                options={editStatusOptions}
                ariaLabel="Edit status"
                buttonClassName="h-10 rounded-xl"
              />
            </div>
          </div>
          <SheetFooter className="border-t border-slate-200">
            <Button variant="outline" className="rounded-xl" onClick={() => setEditQuestionId(null)}>
              Cancel
            </Button>
            <Button
              className="rounded-xl"
              onClick={handleEditSave}
              disabled={!editQuestionId || !editQuestionText.trim() || busyId === editQuestionId}
            >
              {busyId === editQuestionId ? <LoaderCircleIcon className="animate-spin" /> : null}
              Save
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
