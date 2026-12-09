"use client";

import {
  AlertCircleIcon,
  BookOpenCheckIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleStopIcon,
  HeadphonesIcon,
  LightbulbIcon,
  LoaderCircleIcon,
  Mic2Icon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UploadIcon,
  Volume2Icon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  SPEAKING_ANSWER_LIMIT_SECONDS,
  SPEAKING_STALL_THRESHOLD_MS,
  speakingRoles,
} from "@/features/english-learning/speaking";
import type { PersonalizedSpeakingQuestions, SpeakingEvaluationResult, SpeakingSessionSummary } from "@/features/english-learning/schemas";
import { cn } from "@/lib/utils";

type RecorderState = "idle" | "requesting" | "recording" | "paused" | "review";

const ui = {
  uk: {
    eyebrow: "Speaking Studio · етап 2",
    title: "Відповідайте у своєму темпі",
    description: "Запитання не перебиває вас. Запишіть відповідь, прослухайте її та перезапишіть до відправлення на аналіз.",
    role: "Роль і напрямок",
    question: "Запитання",
    questionCounter: (current: number, total: number) => `Запитання ${current} з ${total}`,
    previous: "Попереднє",
    next: "Наступне",
    grammar: "Граматична місія",
    recommended: "Рекомендовано 60–120 секунд",
    idle: "Мікрофон ще не активний",
    requesting: "Запитую доступ до мікрофона…",
    recording: "Запис триває",
    paused: "Запис на паузі",
    review: "Запис готовий до прослуховування",
    start: "Почати запис",
    pause: "Пауза",
    resume: "Продовжити",
    stop: "Завершити",
    retry: "Записати ще раз",
    upload: "Завантажити аудіо",
    uploadHint: "Fallback, якщо браузер не надає доступ до мікрофона.",
    privacy: "Аудіо залишається у браузері, доки ви не відправите його на аналіз.",
    stallTitle: "Можна спертися на ці фрази",
    stallDescription: "Пауза довша за 4 секунди — це нормально. Продовжуйте з будь-якої опори.",
    unsupported: "Цей браузер не підтримує запис через MediaRecorder. Завантажте готовий аудіофайл.",
    denied: "Не вдалося отримати доступ до мікрофона. Дозвольте доступ у налаштуваннях браузера або завантажте аудіо.",
    empty: "Запис не містить аудіоданих. Спробуйте ще раз.",
    analyze: "Проаналізувати відповідь",
    analyzing: "Транскрибую та оцінюю…",
    report: "Звіт Speaking",
    transcript: "Транскрипт",
    metrics: "Метрики мовлення",
    corrections: "Точкові виправлення",
    vocabulary: "Vocabulary Booster",
    original: "Ваша фраза",
    grammarFix: "Grammar fix",
    seniorUpgrade: "Natural / Senior phrasing",
    history: "Останні Speaking-сесії",
    personalize: "Запитання з мого резюме",
    personalizing: "Створюю запитання…",
    personalized: "Персональний фокус",
    practiceMistakes: "Відпрацювати помилки",
    closePractice: "Закрити тренування",
    drillTitle: "3-хвилинний Grammar Fix",
    drillDescription: "Виправте фразу, перевірте відповідь і проговоріть правильний варіант уголос.",
    drillPrompt: "Об'єднайте думки в одне речення",
    yourCorrection: "Ваш виправлений варіант",
    checkAnswer: "Перевірити",
    correctAnswer: "Правильно",
    tryAgain: "Ще не збігається. Звіртеся з варіантом нижче й спробуйте ще раз.",
    expectedAnswer: "Очікуваний варіант",
    voiceSprint: "Voice Sprint: проговоріть правильну фразу 3 рази",
    markSpoken: "Я проговорив(-ла)",
    spokenDone: "Проговорено",
    drillProgress: (done: number, total: number) => `${done} з ${total} завершено`,
  },
  en: {
    eyebrow: "Speaking Studio · stage 2",
    title: "Answer at your own pace",
    description: "The interviewer will not interrupt you. Record, review, and retry your answer before sending it for analysis.",
    role: "Role and track",
    question: "Question",
    questionCounter: (current: number, total: number) => `Question ${current} of ${total}`,
    previous: "Previous",
    next: "Next",
    grammar: "Grammar mission",
    recommended: "Recommended: 60–120 seconds",
    idle: "Microphone is not active",
    requesting: "Requesting microphone access…",
    recording: "Recording",
    paused: "Recording paused",
    review: "Recording ready for review",
    start: "Start recording",
    pause: "Pause",
    resume: "Resume",
    stop: "Finish",
    retry: "Record again",
    upload: "Upload audio",
    uploadHint: "Fallback when the browser cannot access your microphone.",
    privacy: "Audio stays in your browser until you send it for analysis.",
    stallTitle: "Use one of these prompts",
    stallDescription: "A pause longer than four seconds is fine. Continue with any prompt.",
    unsupported: "This browser does not support MediaRecorder. Upload an existing audio file instead.",
    denied: "Microphone access failed. Allow it in browser settings or upload an audio file.",
    empty: "The recording contains no audio. Please try again.",
    analyze: "Analyze answer",
    analyzing: "Transcribing and evaluating…",
    report: "Speaking report",
    transcript: "Transcript",
    metrics: "Speech metrics",
    corrections: "Focused corrections",
    vocabulary: "Vocabulary Booster",
    original: "Your phrase",
    grammarFix: "Grammar fix",
    seniorUpgrade: "Natural / Senior phrasing",
    history: "Recent speaking sessions",
    personalize: "Questions from my resume",
    personalizing: "Creating questions…",
    personalized: "Personal focus",
    practiceMistakes: "Practice mistakes",
    closePractice: "Close practice",
    drillTitle: "3-minute Grammar Fix",
    drillDescription: "Correct each sentence, check it, then say the correct version aloud.",
    drillPrompt: "Combine the ideas into one sentence",
    yourCorrection: "Your corrected version",
    checkAnswer: "Check",
    correctAnswer: "Correct",
    tryAgain: "Not quite yet. Compare with the answer below and try again.",
    expectedAnswer: "Expected answer",
    voiceSprint: "Voice Sprint: say the correct sentence 3 times",
    markSpoken: "I said it aloud",
    spokenDone: "Spoken",
    drillProgress: (done: number, total: number) => `${done} of ${total} complete`,
  },
} as const;

function formatTime(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function preferredMimeType() {
  if (typeof MediaRecorder === "undefined") return "";
  return ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

export function SpeakingStudio() {
  const { language } = useLanguage();
  const text = ui[language];
  const [roleId, setRoleId] = useState(speakingRoles[0].id);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [state, setState] = useState<RecorderState>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [volume, setVolume] = useState(0);
  const [showStallHints, setShowStallHints] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [report, setReport] = useState<SpeakingEvaluationResult | null>(null);
  const [recentSessions, setRecentSessions] = useState<SpeakingSessionSummary[]>([]);
  const [personalizedQuestions, setPersonalizedQuestions] = useState<Partial<Record<string, PersonalizedSpeakingQuestions>>>({});
  const [personalizing, setPersonalizing] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const lastVoiceAtRef = useRef(0);
  const lastMeterPaintRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const role = useMemo(() => speakingRoles.find((item) => item.id === roleId) ?? speakingRoles[0], [roleId]);
  const personalized = personalizedQuestions[role.id];
  const activeQuestions = personalized?.questions ?? role.questions;
  const statusText = text[state];

  const loadRecentSessions = useCallback(async () => {
    try {
      const response = await fetch("/api/english/speaking-sessions", { cache: "no-store" });
      if (!response.ok) return;
      const payload = await response.json() as { sessions?: SpeakingSessionSummary[] };
      setRecentSessions(payload.sessions ?? []);
    } catch {
      // History is supplementary and must not block the recorder.
    }
  }, []);

  const stopMeter = useCallback(() => {
    if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current = null;
    void audioContextRef.current?.close().catch(() => undefined);
    audioContextRef.current = null;
    setVolume(0);
  }, []);

  const releaseStream = useCallback(() => {
    stopMeter();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, [stopMeter]);

  const clearRecording = useCallback(() => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioBlob(null);
    setElapsedSeconds(0);
    setShowStallHints(false);
    setError(null);
    setReport(null);
    chunksRef.current = [];
  }, [audioUrl]);

  useEffect(() => () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    releaseStream();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  }, [audioUrl, releaseStream]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadRecentSessions(), 0);
    return () => window.clearTimeout(timeout);
  }, [loadRecentSessions]);

  useEffect(() => {
    if (state !== "recording") return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((current) => Math.min(current + 1, SPEAKING_ANSWER_LIMIT_SECONDS));
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [state]);

  useEffect(() => {
    if (state !== "recording" || elapsedSeconds < SPEAKING_ANSWER_LIMIT_SECONDS) return;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }, [elapsedSeconds, state]);

  const startMeter = useCallback((stream: MediaStream) => {
    const AudioContextClass = window.AudioContext;
    const context = new AudioContextClass();
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    context.createMediaStreamSource(stream).connect(analyser);
    audioContextRef.current = context;
    const samples = new Uint8Array(analyser.frequencyBinCount);
    lastVoiceAtRef.current = performance.now();

    const measure = (now: number) => {
      analyser.getByteTimeDomainData(samples);
      const level = samples.reduce((sum, sample) => sum + Math.abs(sample - 128), 0) / samples.length / 42;
      const normalized = Math.min(1, level);
      if (normalized > 0.075) {
        lastVoiceAtRef.current = now;
        setShowStallHints(false);
      } else if (now - lastVoiceAtRef.current >= SPEAKING_STALL_THRESHOLD_MS) {
        setShowStallHints(true);
      }
      if (now - lastMeterPaintRef.current > 70) {
        setVolume(normalized);
        lastMeterPaintRef.current = now;
      }
      animationFrameRef.current = requestAnimationFrame(measure);
    };
    animationFrameRef.current = requestAnimationFrame(measure);
  }, []);

  async function startRecording() {
    clearRecording();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError(text.unsupported);
      return;
    }

    setState("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mimeType = preferredMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      streamRef.current = stream;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        releaseStream();
        if (!blob.size) {
          setError(text.empty);
          setState("idle");
          return;
        }
        setAudioUrl(URL.createObjectURL(blob));
        setAudioBlob(blob);
        setState("review");
      };
      recorder.start(250);
      startMeter(stream);
      setState("recording");
    } catch {
      releaseStream();
      setState("idle");
      setError(text.denied);
    }
  }

  function pauseRecording() {
    if (recorderRef.current?.state !== "recording") return;
    recorderRef.current.pause();
    setState("paused");
    setShowStallHints(false);
    stopMeter();
  }

  function resumeRecording() {
    if (recorderRef.current?.state !== "paused" || !streamRef.current) return;
    recorderRef.current.resume();
    startMeter(streamRef.current);
    setState("recording");
  }

  function stopRecording() {
    if (!recorderRef.current || recorderRef.current.state === "inactive") return;
    recorderRef.current.stop();
  }

  function retryRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    recorderRef.current = null;
    releaseStream();
    clearRecording();
    setState("idle");
  }

  function changeQuestion(direction: -1 | 1) {
    retryRecording();
    setQuestionIndex((current) => Math.min(activeQuestions.length - 1, Math.max(0, current + direction)));
  }

  function selectRole(nextRoleId: typeof roleId) {
    if (nextRoleId === roleId) return;
    retryRecording();
    setRoleId(nextRoleId);
    setQuestionIndex(0);
  }

  function loadAudioFile(file: File | undefined) {
    if (!file || !file.type.startsWith("audio/")) return;
    clearRecording();
    const objectUrl = URL.createObjectURL(file);
    const metadataAudio = document.createElement("audio");
    metadataAudio.preload = "metadata";
    metadataAudio.src = objectUrl;
    metadataAudio.onloadedmetadata = () => {
      if (Number.isFinite(metadataAudio.duration) && metadataAudio.duration > 0) {
        setElapsedSeconds(Math.min(SPEAKING_ANSWER_LIMIT_SECONDS, Math.ceil(metadataAudio.duration)));
      }
    };
    setAudioUrl(objectUrl);
    setAudioBlob(file);
    setState("review");
  }

  async function personalizeQuestions() {
    if (personalizing) return;
    setPersonalizing(true);
    setError(null);
    try {
      const response = await fetch("/api/english/speaking-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleId: role.id }),
      });
      const payload = await response.json() as Partial<PersonalizedSpeakingQuestions> & { error?: string };
      if (!response.ok || !payload.questions || !payload.focusLabel) {
        throw new Error(payload.error || "Question generation failed.");
      }
      retryRecording();
      setPersonalizedQuestions((current) => ({
        ...current,
        [role.id]: { questions: payload.questions!, focusLabel: payload.focusLabel! },
      }));
      setQuestionIndex(0);
    } catch (personalizationError) {
      setError(personalizationError instanceof Error ? personalizationError.message : "Question generation failed.");
    } finally {
      setPersonalizing(false);
    }
  }

  async function analyzeRecording() {
    if (!audioBlob || analyzing) return;
    setAnalyzing(true);
    setError(null);
    setReport(null);
    try {
      const formData = new FormData();
      const extension = audioBlob.type.includes("mp4") ? "mp4" : audioBlob.type.includes("mpeg") ? "mp3" : audioBlob.type.includes("wav") ? "wav" : audioBlob.type.includes("ogg") ? "ogg" : "webm";
      formData.set("audio", audioBlob, `speaking.${extension}`);
      formData.set("roleId", role.id);
      formData.set("questionIndex", String(questionIndex));
      formData.set("question", activeQuestions[questionIndex]);
      formData.set("durationSeconds", String(Math.max(1, elapsedSeconds)));
      const response = await fetch("/api/english/evaluate-speech", { method: "POST", body: formData });
      const payload = await response.json() as { result?: SpeakingEvaluationResult; saved?: boolean; error?: string };
      if (!response.ok || !payload.result) throw new Error(payload.error || "Speaking evaluation failed.");
      setReport(payload.result);
      if (payload.saved) void loadRecentSessions();
    } catch (analysisError) {
      setError(analysisError instanceof Error ? analysisError.message : "Speaking evaluation failed.");
    } finally {
      setAnalyzing(false);
    }
  }

  const bars = Array.from({ length: 18 }, (_, index) => {
    const shape = 0.35 + ((index * 7) % 11) / 15;
    return Math.max(0.12, Math.min(1, volume * 2.1 * shape));
  });

  return (
    <div className="grid gap-5" data-native-i18n>
      <section className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge className="rounded-md bg-cyan-100 text-cyan-900 hover:bg-cyan-100"><Mic2Icon className="mr-1 size-3.5" />{text.eyebrow}</Badge>
          <h3 className="mt-3 text-2xl font-medium tracking-[-0.025em] text-slate-950">{text.title}</h3>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">{text.description}</p>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[17rem_minmax(0,1fr)]">
        <Card className="h-fit">
          <CardHeader><CardTitle className="text-base">{text.role}</CardTitle></CardHeader>
          <CardContent className="grid gap-2">
            {speakingRoles.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={state === "requesting" || state === "recording" || state === "paused"}
                onClick={() => selectRole(item.id)}
                className={cn(
                  "flex min-h-10 items-center rounded-lg border px-3 text-left text-sm font-medium transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
                  item.id === role.id ? "border-slate-950 bg-slate-950 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                )}
              >
                {item.shortTitle}
              </button>
            ))}
          </CardContent>
        </Card>

        <div className="grid min-w-0 gap-5">
          <Card>
            <CardHeader className="gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{role.title}</Badge><span className="text-xs text-muted-foreground">{text.questionCounter(questionIndex + 1, activeQuestions.length)}</span>{personalized ? <Badge className="bg-violet-100 text-violet-900 hover:bg-violet-100">{text.personalized}: {personalized.focusLabel}</Badge> : null}</div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={questionIndex === 0 || state === "recording" || state === "paused"} onClick={() => changeQuestion(-1)}><ChevronLeftIcon />{text.previous}</Button>
                  <Button variant="outline" size="sm" disabled={questionIndex === activeQuestions.length - 1 || state === "recording" || state === "paused"} onClick={() => changeQuestion(1)}>{text.next}<ChevronRightIcon data-icon="inline-end" /></Button>
                </div>
              </div>
              <div>
                <CardDescription>{text.question}</CardDescription>
                <CardTitle className="mt-2 max-w-prose text-2xl font-medium leading-8">{activeQuestions[questionIndex]}</CardTitle>
              </div>
              <div><Button type="button" size="sm" variant="outline" disabled={personalizing || state === "recording" || state === "paused"} onClick={() => void personalizeQuestions()}>{personalizing ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}{personalizing ? text.personalizing : text.personalize}</Button></div>
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-indigo-50 px-3 py-2.5 text-sm text-indigo-950">
                <ShieldCheckIcon className="size-4 shrink-0 text-indigo-700" /><span className="font-medium">{text.grammar}:</span><span>{role.grammarTarget}</span>
              </div>
            </CardHeader>
          </Card>

          <Card className="overflow-hidden">
            <CardContent className="grid gap-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={cn("size-2.5 rounded-full", state === "recording" ? "bg-rose-500" : state === "paused" ? "bg-amber-500" : state === "review" ? "bg-emerald-500" : "bg-slate-300")} />
                  <div><p className="text-sm font-semibold text-slate-950">{statusText}</p><p className="text-xs text-slate-500">{text.recommended}</p></div>
                </div>
                <span className="font-mono text-2xl tabular-nums text-slate-950">{formatTime(elapsedSeconds)}</span>
              </div>

              <div className="flex h-24 items-center justify-center gap-1 rounded-xl bg-slate-950 px-5" aria-label="Microphone level">
                {bars.map((scale, index) => <span key={index} className="h-12 w-1.5 origin-center rounded-full bg-cyan-300 transition-transform duration-100" style={{ transform: `scaleY(${scale})` }} />)}
              </div>

              {showStallHints && state === "recording" ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
                  <div className="flex gap-3"><LightbulbIcon className="mt-0.5 size-4 shrink-0" /><div><p className="text-sm font-semibold">{text.stallTitle}</p><p className="mt-1 text-xs leading-5 text-amber-900/80">{text.stallDescription}</p></div></div>
                  <div className="mt-3 flex flex-wrap gap-2">{role.hints.map((hint) => <Badge key={hint} variant="outline" className="border-amber-300 bg-white text-amber-950">{hint}</Badge>)}</div>
                </div>
              ) : null}

              {error ? <div className="flex gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertCircleIcon className="mt-0.5 size-4 shrink-0" /><span>{error}</span></div> : null}

              {audioUrl ? <audio className="w-full" controls src={audioUrl}><track kind="captions" /></audio> : null}

              <div className="flex flex-wrap gap-2">
                {state === "idle" ? <Button onClick={() => void startRecording()}><Mic2Icon />{text.start}</Button> : null}
                {state === "requesting" ? <Button disabled><Mic2Icon />{text.requesting}</Button> : null}
                {state === "recording" ? <><Button variant="outline" onClick={pauseRecording}><PauseIcon />{text.pause}</Button><Button variant="destructive" onClick={stopRecording}><CircleStopIcon />{text.stop}</Button></> : null}
                {state === "paused" ? <><Button onClick={resumeRecording}><PlayIcon />{text.resume}</Button><Button variant="destructive" onClick={stopRecording}><CircleStopIcon />{text.stop}</Button></> : null}
                {state === "review" ? <><Button onClick={() => void analyzeRecording()} disabled={!audioBlob || analyzing}>{analyzing ? <LoaderCircleIcon className="animate-spin" /> : <HeadphonesIcon />}{analyzing ? text.analyzing : text.analyze}</Button><Button variant="outline" onClick={retryRecording} disabled={analyzing}><RotateCcwIcon />{text.retry}</Button></> : null}
                {state === "idle" || state === "review" ? <Button variant="ghost" onClick={() => fileInputRef.current?.click()}><UploadIcon />{text.upload}</Button> : null}
                <input ref={fileInputRef} type="file" accept="audio/*" className="sr-only" onChange={(event) => loadAudioFile(event.target.files?.[0])} />
              </div>

              <div className="flex items-start gap-2 text-xs leading-5 text-slate-500"><CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />{text.privacy}</div>
              <div className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-600"><HeadphonesIcon className="mt-0.5 size-3.5 shrink-0" /><span>{text.uploadHint}</span></div>
            </CardContent>
          </Card>

          {report ? <SpeakingReport report={report} text={text} /> : null}
          {recentSessions.length ? <RecentSpeakingSessions sessions={recentSessions} title={text.history} /> : null}
        </div>
      </section>
    </div>
  );
}

function RecentSpeakingSessions({ sessions, title }: { sessions: SpeakingSessionSummary[]; title: string }) {
  return <Card><CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader><CardContent className="grid gap-2">{sessions.map((session) => {
    const average = Math.round((session.scores.grammar + session.scores.fluency + session.scores.vocabulary + session.scores.relevance) / 4);
    return <div key={session.id} className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-3"><div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-cyan-50 text-sm font-semibold text-cyan-900">{session.overallCefr}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-900">{session.question}</p><p className="mt-0.5 text-xs text-slate-500">{new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(session.createdAt))}</p></div><span className="text-sm font-semibold tabular-nums text-slate-700">{average}/100</span></div>;
  })}</CardContent></Card>;
}

function SpeakingReport({ report, text }: { report: SpeakingEvaluationResult; text: (typeof ui)["uk"] | (typeof ui)["en"] }) {
  const drills = (report.autoGeneratedDrills.length
    ? report.autoGeneratedDrills
    : report.sentenceComparisons.map((item) => ({
        type: "sentence_combining" as const,
        prompt: item.original,
        expectedAnswer: item.grammarFix,
        ruleUk: item.ruleUk,
      }))).slice(0, 3);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [spoken, setSpoken] = useState<Record<number, boolean>>({});
  const scoreCards = [
    ["Grammar", report.scores.grammar],
    ["Fluency", report.scores.fluency],
    ["Vocabulary", report.scores.vocabulary],
    ["Relevance", report.scores.relevance],
  ] as const;
  const completedDrills = drills.filter((item, index) =>
    checked[index] && answersMatch(answers[index] ?? "", item.expectedAnswer) && spoken[index]
  ).length;

  return (
    <section className="grid gap-4" aria-labelledby="speaking-report-title">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan-700">{text.report}</p><h3 id="speaking-report-title" className="mt-1 text-2xl font-medium text-slate-950">CEFR {report.overallCefr}</h3></div>
        <p className="max-w-2xl text-sm leading-6 text-slate-600">{report.summaryUk}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {scoreCards.map(([label, score]) => <Card key={label} size="sm"><CardContent className="p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-2xl font-semibold text-slate-950">{score}<span className="text-sm font-normal text-slate-400">/100</span></p><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-cyan-600" style={{ width: `${score}%` }} /></div></CardContent></Card>)}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">{text.metrics}</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
          <Metric label="WPM" value={report.metrics.wordsPerMinute} />
          <Metric label="Words" value={report.metrics.wordCount} />
          <Metric label="Seconds" value={Math.round(report.metrics.durationSeconds)} />
          <Metric label="Pauses >1.5s" value={report.metrics.pauseCount} />
          <Metric label="Filler words" value={report.metrics.fillerWordCount} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{text.transcript}</CardTitle></CardHeader>
        <CardContent><p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">{report.transcript}</p></CardContent>
      </Card>

      {report.sentenceComparisons.length ? <Card><CardHeader className="flex-row items-center justify-between gap-3"><CardTitle className="text-base">{text.corrections}</CardTitle><Button size="sm" variant={practiceOpen ? "outline" : "default"} onClick={() => setPracticeOpen((value) => !value)}><BookOpenCheckIcon />{practiceOpen ? text.closePractice : text.practiceMistakes}</Button></CardHeader><CardContent className="grid gap-3">{practiceOpen ? <div className="grid gap-3 rounded-xl border border-cyan-200 bg-cyan-50/50 p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold text-slate-950">{text.drillTitle}</p><p className="mt-1 text-xs leading-5 text-slate-600">{text.drillDescription}</p></div><Badge variant="outline" className="bg-white">{text.drillProgress(completedDrills, drills.length)}</Badge></div>{drills.map((item, index) => { const isCorrect = checked[index] && answersMatch(answers[index] ?? "", item.expectedAnswer); return <div key={`drill-${item.prompt}-${index}`} className="grid gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200"><div><p className="text-xs font-medium text-slate-500">{index + 1}. {text.drillPrompt}</p><p className="mt-1 text-sm text-slate-900">{item.prompt}</p></div><div className="flex flex-col gap-2 sm:flex-row"><input value={answers[index] ?? ""} onChange={(event) => { setAnswers((current) => ({ ...current, [index]: event.target.value })); setChecked((current) => ({ ...current, [index]: false })); }} placeholder={text.yourCorrection} className="min-h-10 min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none transition-colors focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100" /><Button type="button" variant="outline" onClick={() => setChecked((current) => ({ ...current, [index]: true }))} disabled={!answers[index]?.trim()}>{text.checkAnswer}</Button></div>{checked[index] ? <div className={cn("rounded-lg px-3 py-2.5 text-xs leading-5", isCorrect ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900")}><p className="font-semibold">{isCorrect ? text.correctAnswer : text.tryAgain}</p>{!isCorrect ? <p className="mt-1"><span className="font-semibold">{text.expectedAnswer}:</span> {item.expectedAnswer}</p> : null}<p className="mt-1 opacity-80">{item.ruleUk}</p></div> : null}{isCorrect ? <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3"><p className="flex items-center gap-2 text-xs text-slate-600"><Volume2Icon className="size-4 text-cyan-700" />{text.voiceSprint}</p><Button type="button" size="sm" variant={spoken[index] ? "secondary" : "outline"} onClick={() => setSpoken((current) => ({ ...current, [index]: !current[index] }))}><CheckCircle2Icon />{spoken[index] ? text.spokenDone : text.markSpoken}</Button></div> : null}</div>; })}</div> : report.sentenceComparisons.map((item, index) => <div key={`${item.original}-${index}`} className="grid gap-2 rounded-xl border border-slate-200 p-4"><Comparison label={text.original} value={item.original} tone="slate" /><Comparison label={text.grammarFix} value={item.grammarFix} tone="amber" /><Comparison label={text.seniorUpgrade} value={item.seniorUpgrade} tone="emerald" /><p className="text-xs leading-5 text-slate-500">{item.ruleUk}</p></div>)}</CardContent></Card> : null}

      {report.vocabularyBooster.length ? <Card><CardHeader><CardTitle className="text-base">{text.vocabulary}</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-2">{report.vocabularyBooster.map((item) => <div key={`${item.basic}-${item.upgrade}`} className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500"><span className="line-through">{item.basic}</span> → <span className="font-semibold text-cyan-800">{item.upgrade}</span></p><p className="mt-2 text-sm leading-6 text-slate-700">{item.example}</p></div>)}</CardContent></Card> : null}
    </section>
  );
}

function answersMatch(answer: string, expected: string) {
  const normalize = (value: string) => value
    .normalize("NFKC")
    .toLocaleLowerCase("en")
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9'\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return normalize(answer) === normalize(expected);
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-lg font-semibold tabular-nums text-slate-950">{value}</p></div>;
}

function Comparison({ label, value, tone }: { label: string; value: string; tone: "slate" | "amber" | "emerald" }) {
  return <div className={cn("rounded-lg px-3 py-2.5", tone === "slate" ? "bg-slate-50" : tone === "amber" ? "bg-amber-50" : "bg-emerald-50")}><p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">{label}</p><p className="mt-1 text-sm leading-6 text-slate-800">{value}</p></div>;
}
