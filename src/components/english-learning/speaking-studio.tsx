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
  SPEAKING_UPLOAD_LIMIT_BYTES,
  SPEAKING_UPLOAD_LIMIT_SECONDS,
  speakingAudioExtension,
  speakingRoles,
  type SpeakingRoleId,
} from "@/features/english-learning/speaking";
import type { PersonalizedSpeakingQuestions, SpeakingEvaluationResult, SpeakingSessionSummary } from "@/features/english-learning/schemas";
import { cn } from "@/lib/utils";
import { ListenButton } from "./listen-button";

type RecorderState = "idle" | "requesting" | "recording" | "paused" | "review" | "writing";

// The HR prompts are for a general interview, not a recruiter role.
const roleNamesUk: Record<SpeakingRoleId, string> = {
  qa: "Тестувальник",
  automation: "Автоматизація тестування",
  developer: "Розробник",
  product: "Менеджер продукту",
  hr: "Співбесіда з HR",
  workplace: "IT Дейлі та синки",
  negotiation: "Офер і перемовини",
};

const ui = {
  uk: {
    eyebrow: "Speaking Studio",
    title: "Відповідайте у своєму темпі",
    description: "Запишіть відповідь англійською, прослухайте її та за потреби спробуйте ще раз.",
    role: "Роль і напрямок",
    question: "Запитання",
    questionCounter: (current: number, total: number) => `Запитання ${current} з ${total}`,
    previous: "Попереднє",
    next: "Наступне",
    grammar: "Граматична місія",
    recommended: "Запис до 2 хвилин",
    idle: "Мікрофон ще не активний",
    requesting: "Запитую доступ до мікрофона…",
    recording: "Запис триває",
    paused: "Запис на паузі",
    review: "Запис готовий до прослуховування",
    start: "Почати запис",
    cancel: "Скасувати",
    noMic: "Мікрофон не знайдено. Підключіть його або продовжте без запису.",
    busyMic: "Не вдалося підключити мікрофон. Перевірте, чи його не використовує інший застосунок.",
    failed: "Запис перервався. Спробуйте ще раз або виберіть файл.",
    fileType: "Оберіть WebM, MP4, M4A, MP3, WAV або OGG.",
    fileSize: "Максимальний розмір аудіофайлу — 4 МБ.",
    tooLong: "Оберіть запис тривалістю до 3 хвилин.",
    tooShort: "У записі замало слів для розбору. Скажіть принаймні п’ять слів англійською.",
    signIn: "Для аналізу й персональних запитань потрібно увійти в акаунт.",
    resumeMissing: "Додайте або активуйте резюме, щоб отримати запитання за ним.",
    later: "Забагато запитів. Спробуйте трохи пізніше.",
    analysisFailed: "Не вдалося проаналізувати запис. Перевірте з’єднання та повторіть спробу.",
    transcriptionFailed: "Не вдалося розпізнати запис. Спробуйте пізніше або напишіть відповідь.",
    questionsFailed: "Не вдалося створити запитання. Спробуйте пізніше.",
    notSaved: "Не вдалося підтвердити збереження в історії.",
    write: "Написати відповідь",
    writing: "Письмова репетиція",
    writeHint: "Чернетка залишається на цій сторінці. Без запису, надсилання чи оцінки вимови.",
    writePrompt: "Напишіть відповідь англійською",
    writeTip: "Назвіть одну свою дію й поясніть, що вона змінила. Потім повторіть без підказки.",
    voice: "До запису",
    scope: "Розбір лише тексту цієї відповіді. Вимову, плавність мовлення й загальний рівень англійської не оцінюємо.",
    grammarScore: "Граматика",
    vocabularyScore: "Лексика",
    relevance: "За темою",
    wpm: "Слів за хвилину",
    words: "Слів",
    seconds: "Секунд",
    pauses: "Пауз понад 1,5 с",
    fillers: "Um, uh, erm у тексті",
    unknown: "Не виміряно",
    meter: "Рівень сигналу мікрофона",
    pause: "Пауза",
    resume: "Продовжити",
    stop: "Завершити",
    retry: "Записати ще раз",
    upload: "Завантажити аудіо",
    uploadHint: "Без мікрофона можна вибрати аудіофайл до 4 МБ і 3 хвилин або написати відповідь.",
    privacy: "Лише після натискання «Проаналізувати відповідь» аудіо передається ШІ для розпізнавання. Текст і розбір можуть зберегтися у вашому профілі.",
    stallTitle: "Можна спертися на ці фрази",
    stallDescription: "Пауза довша за 4 секунди — це нормально. Продовжуйте з будь-якої опори.",
    unsupported: "У цьому браузері запис недоступний. Виберіть аудіофайл або напишіть відповідь.",
    denied: "Доступ до мікрофона заборонено. Дозвольте його в налаштуваннях браузера або продовжте без мікрофона.",
    empty: "Запис не містить аудіоданих. Спробуйте ще раз.",
    analyze: "Проаналізувати відповідь",
    analyzing: "Транскрибую та оцінюю…",
    analyzeWritten: "Оцінити письмову відповідь",
    analyzingWritten: "Оцінюю письмову відповідь…",
    listenQuestion: "Послухати запитання",
    report: "Розбір відповіді",
    transcript: "Текст запису",
    metrics: "Дані про запис",
    corrections: "Точкові виправлення",
    vocabulary: "Корисні фрази",
    original: "Ваша фраза",
    grammarFix: "Виправлення",
    seniorUpgrade: "Природніший варіант",
    history: "Останні усні відповіді",
    personalize: "Запитання за резюме з ШІ",
    personalizing: "Створюю запитання…",
    personalized: "Персональний фокус",
    practiceMistakes: "Відпрацювати помилки",
    closePractice: "Закрити тренування",
    drillTitle: "Робота над помилками",
    drillDescription: "Виправте фразу, перевірте відповідь і проговоріть правильний варіант уголос.",
    drillPrompt: "Об'єднайте думки в одне речення",
    yourCorrection: "Ваш виправлений варіант",
    checkAnswer: "Перевірити",
    correctAnswer: "Правильно",
    tryAgain: "Ще не збігається. Звіртеся з варіантом нижче й спробуйте ще раз.",
    expectedAnswer: "Очікуваний варіант",
    voiceSprint: "Повторіть виправлену фразу вголос тричі",
    markSpoken: "Я проговорив(-ла)",
    spokenDone: "Проговорено",
    drillProgress: (done: number, total: number) => `${done} з ${total} завершено`,
  },
  en: {
    eyebrow: "Speaking Studio",
    title: "Answer at your own pace",
    description: "Record your answer in English. Listen back and try again whenever you like.",
    role: "Role and track",
    question: "Question",
    questionCounter: (current: number, total: number) => `Question ${current} of ${total}`,
    previous: "Previous",
    next: "Next",
    grammar: "Grammar mission",
    recommended: "Record up to 2 minutes",
    idle: "Microphone is not active",
    requesting: "Requesting microphone access…",
    recording: "Recording",
    paused: "Recording paused",
    review: "Recording ready for review",
    start: "Start recording",
    cancel: "Cancel",
    noMic: "No microphone found. Connect one or continue without recording.",
    busyMic: "Couldn’t use this microphone. Check whether another app is using it.",
    failed: "Recording stopped unexpectedly. Try again or choose a file.",
    fileType: "Choose a WebM, MP4, M4A, MP3, WAV or OGG file.",
    fileSize: "Audio files must be 4 MB or smaller.",
    tooLong: "Choose a recording up to 3 minutes long.",
    tooShort: "There isn’t enough speech to review. Say at least five words in English.",
    signIn: "Sign in for analysis and personalised questions.",
    resumeMissing: "Add or activate a resume to get questions based on it.",
    later: "Too many requests. Please try again later.",
    analysisFailed: "Couldn’t analyse the recording. Check your connection and try again.",
    transcriptionFailed: "Couldn’t transcribe the recording. Try later or write your answer.",
    questionsFailed: "Couldn’t create questions. Please try again later.",
    notSaved: "We couldn’t confirm this session was saved to your history.",
    write: "Write an answer",
    writing: "Written rehearsal",
    writeHint: "This draft stays on this page. No recording, upload or pronunciation assessment.",
    writePrompt: "Write your answer in English",
    writeTip: "Name one action you took and explain what changed. Then say it without reading.",
    voice: "Back to recording",
    scope: "Feedback covers this transcript only. It does not assess pronunciation, fluency or your overall English level.",
    grammarScore: "Grammar",
    vocabularyScore: "Vocabulary",
    relevance: "Relevance",
    wpm: "Words per minute",
    words: "Words",
    seconds: "Seconds",
    pauses: "Pauses over 1.5 s",
    fillers: "Um, uh, erm in text",
    unknown: "Not measured",
    meter: "Microphone level",
    pause: "Pause",
    resume: "Resume",
    stop: "Finish",
    retry: "Record again",
    upload: "Upload audio",
    uploadHint: "No microphone? Choose an audio file up to 4 MB and 3 minutes long, or write your answer.",
    privacy: "Only “Analyze answer” sends your audio to AI for transcription. The transcript and feedback may be saved in your account.",
    stallTitle: "Use one of these prompts",
    stallDescription: "A pause longer than four seconds is fine. Continue with any prompt.",
    unsupported: "Recording isn’t available in this browser. Choose an audio file or write your answer.",
    denied: "Microphone access denied. Allow it in your browser settings or continue without a microphone.",
    empty: "The recording contains no audio. Please try again.",
    analyze: "Analyze answer",
    analyzing: "Transcribing and evaluating…",
    analyzeWritten: "Analyze written answer",
    analyzingWritten: "Evaluating written answer…",
    listenQuestion: "Listen to question",
    report: "Answer feedback",
    transcript: "Transcript",
    metrics: "Speech metrics",
    corrections: "Focused corrections",
    vocabulary: "Vocabulary Booster",
    original: "Your phrase",
    grammarFix: "Grammar fix",
    seniorUpgrade: "More natural wording",
    history: "Recent speaking sessions",
    personalize: "AI questions from my resume",
    personalizing: "Creating questions…",
    personalized: "Personal focus",
    practiceMistakes: "Practice mistakes",
    closePractice: "Close practice",
    drillTitle: "Correction practice",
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

type StudioText = (typeof ui)[keyof typeof ui];
type ErrorKey = {
  [Key in keyof StudioText]: StudioText[Key] extends string ? Key : never;
}[keyof StudioText];

function requestError(code: string | undefined, status: number, defaultKey: ErrorKey): ErrorKey {
  if (status === 401 || code === "auth_required") return "signIn";
  if (status === 429) return "later";
  if (status === 413) return "fileSize";
  switch (code) {
    case "empty_audio": return "empty";
    case "too_short": return "tooShort";
    case "too_long": return "tooLong";
    case "unsupported_audio": return "fileType";
    case "transcription_unavailable": return "transcriptionFailed";
    case "resume_required": return "resumeMissing";
    default: return defaultKey;
  }
}

function formatTime(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function preferredMimeType() {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return "";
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
  const [error, setError] = useState<ErrorKey | null>(null);
  const [draft, setDraft] = useState("");
  const [notSaved, setNotSaved] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [report, setReport] = useState<SpeakingEvaluationResult | null>(null);
  const [recentSessions, setRecentSessions] = useState<SpeakingSessionSummary[]>([]);
  const [personalizedQuestions, setPersonalizedQuestions] = useState<Partial<Record<string, PersonalizedSpeakingQuestions>>>({});
  const [personalizing, setPersonalizing] = useState(false);

  const attempt = useRef(0);
  const elapsedMs = useRef(0);
  const startedAt = useRef<number | null>(null);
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
  const busy = analyzing || personalizing;
  const locked = busy || state === "requesting" || state === "recording" || state === "paused";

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

  const discardCapture = useCallback(() => {
    // getUserMedia can resolve after cancellation/navigation. Invalidate it
    // before touching media so neither late events nor late grants can record.
    attempt.current += 1;
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder) {
      recorder.onstop = null;
      recorder.ondataavailable = null;
      recorder.onerror = null;
      if (recorder.state !== "inactive") recorder.stop();
    }
    releaseStream();
  }, [releaseStream]);

  const clearRecording = useCallback(() => {
    elapsedMs.current = 0;
    startedAt.current = null;
    setNotSaved(false);
    setAudioUrl(null);
    setAudioBlob(null);
    setElapsedSeconds(0);
    setShowStallHints(false);
    setError(null);
    setReport(null);
    chunksRef.current = [];
  }, []);

  useEffect(() => discardCapture, [discardCapture]);

  useEffect(() => () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  }, [audioUrl]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadRecentSessions(), 0);
    return () => window.clearTimeout(timeout);
  }, [loadRecentSessions]);

  useEffect(() => {
    if (state !== "recording") return;
    const timer = window.setInterval(() => {
      const ms = elapsedMs.current + (startedAt.current === null ? 0 : performance.now() - startedAt.current);
      setElapsedSeconds(Math.min(Math.floor(ms / 1000), SPEAKING_ANSWER_LIMIT_SECONDS));
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [state]);

  useEffect(() => {
    if (state !== "recording" || elapsedSeconds < SPEAKING_ANSWER_LIMIT_SECONDS) return;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }, [elapsedSeconds, state]);

  const startMeter = useCallback((stream: MediaStream) => {
    const context = new window.AudioContext();
    audioContextRef.current = context;
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    context.createMediaStreamSource(stream).connect(analyser);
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

  function tryStartMeter(stream: MediaStream) {
    // Recording must remain available even if Web Audio is unsupported.
    if (!window.AudioContext) return;
    try {
      startMeter(stream);
    } catch {
      stopMeter();
    }
  }

  function addRecordedTime() {
    if (startedAt.current === null) return;
    elapsedMs.current += performance.now() - startedAt.current;
    startedAt.current = null;
    setElapsedSeconds(Math.floor(elapsedMs.current / 1000));
  }

  async function startRecording() {
    clearRecording();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("unsupported");
      return;
    }

    const current = ++attempt.current;
    setState("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (current !== attempt.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      // Own the stream before MIME negotiation or recorder construction can fail.
      streamRef.current = stream;
      const mimeType = preferredMimeType();
      const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 96_000 });
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (current === attempt.current && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        if (current !== attempt.current) return;
        discardCapture();
        setError("failed");
        setState("idle");
      };
      recorder.onstop = () => {
        if (current !== attempt.current) return;
        addRecordedTime();
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || chunksRef.current[0]?.type || "audio/webm" });
        recorderRef.current = null;
        releaseStream();
        if (blob.size < 512) {
          setError("empty");
          setState("idle");
          return;
        }
        setAudioUrl(URL.createObjectURL(blob));
        setAudioBlob(blob);
        setState("review");
      };
      recorder.start(250);
      startedAt.current = performance.now();
      tryStartMeter(stream);
      setState("recording");
    } catch (cause) {
      if (current !== attempt.current) return;
      discardCapture();
      setState("idle");
      const name = cause instanceof DOMException ? cause.name : "";
      setError(name === "NotAllowedError" || name === "SecurityError" ? "denied"
        : name === "NotFoundError" ? "noMic"
        : name === "NotReadableError" ? "busyMic" : "failed");
    }
  }

  function pauseRecording() {
    if (recorderRef.current?.state !== "recording") return;
    recorderRef.current.pause();
    addRecordedTime();
    setState("paused");
    setShowStallHints(false);
    stopMeter();
  }

  function resumeRecording() {
    if (recorderRef.current?.state !== "paused" || !streamRef.current) return;
    recorderRef.current.resume();
    startedAt.current = performance.now();
    tryStartMeter(streamRef.current);
    setState("recording");
  }

  function stopRecording() {
    if (!recorderRef.current || recorderRef.current.state === "inactive") return;
    addRecordedTime();
    recorderRef.current.stop();
  }

  function retryRecording() {
    discardCapture();
    clearRecording();
    setState("idle");
  }

  function changeQuestion(direction: -1 | 1) {
    retryRecording();
    setDraft("");
    setQuestionIndex((current) => Math.min(activeQuestions.length - 1, Math.max(0, current + direction)));
  }

  function selectRole(nextRoleId: typeof roleId) {
    if (nextRoleId === roleId) return;
    retryRecording();
    setDraft("");
    setRoleId(nextRoleId);
    setQuestionIndex(0);
  }

  function loadAudioFile(file: File | undefined) {
    if (!file || locked) return;
    if (!speakingAudioExtension(file.type)) return setError("fileType");
    if (file.size < 512) return setError("empty");
    if (file.size > SPEAKING_UPLOAD_LIMIT_BYTES) return setError("fileSize");
    const current = ++attempt.current;
    clearRecording();
    const objectUrl = URL.createObjectURL(file);
    const metadataAudio = document.createElement("audio");
    metadataAudio.preload = "metadata";
    metadataAudio.onloadedmetadata = () => {
      if (attempt.current !== current) return;
      if (Number.isFinite(metadataAudio.duration) && metadataAudio.duration > 0) {
        elapsedMs.current = metadataAudio.duration * 1000;
        setElapsedSeconds(Math.ceil(metadataAudio.duration));
        if (metadataAudio.duration > SPEAKING_UPLOAD_LIMIT_SECONDS) setError("tooLong");
      }
    };
    metadataAudio.src = objectUrl;
    setAudioUrl(objectUrl);
    setAudioBlob(file);
    setState("review");
  }

  async function personalizeQuestions() {
    if (locked) return;
    setPersonalizing(true);
    setError(null);
    try {
      const response = await fetch("/api/english/speaking-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleId: role.id }),
      });
      const payload = await response.json() as Partial<PersonalizedSpeakingQuestions> & { code?: string };
      if (!response.ok || !payload.questions || !payload.focusLabel) {
        return setError(requestError(payload.code, response.status, "questionsFailed"));
      }
      retryRecording();
      setDraft("");
      setPersonalizedQuestions((current) => ({
        ...current,
        [role.id]: { questions: payload.questions!, focusLabel: payload.focusLabel! },
      }));
      setQuestionIndex(0);
    } catch {
      setError("questionsFailed");
    } finally {
      setPersonalizing(false);
    }
  }

  async function analyzeRecording() {
    if (!audioBlob || busy) return;
    const extension = speakingAudioExtension(audioBlob.type);
    if (!extension) return setError("fileType");
    if (audioBlob.size > SPEAKING_UPLOAD_LIMIT_BYTES) return setError("fileSize");
    if (elapsedMs.current > SPEAKING_UPLOAD_LIMIT_SECONDS * 1000) return setError("tooLong");
    setNotSaved(false);
    setAnalyzing(true);
    setError(null);
    setReport(null);
    try {
      const formData = new FormData();
      formData.set("audio", audioBlob, `speaking.${extension}`);
      formData.set("roleId", role.id);
      formData.set("questionIndex", String(questionIndex));
      formData.set("question", activeQuestions[questionIndex]);
      if (elapsedMs.current > 0) formData.set("durationSeconds", String(elapsedMs.current / 1000));
      const response = await fetch("/api/english/evaluate-speech", { method: "POST", body: formData });
      const payload = await response.json().catch(() => ({})) as { result?: SpeakingEvaluationResult; saved?: boolean; code?: string };
      if (!response.ok || !payload.result) return setError(requestError(payload.code, response.status, "analysisFailed"));
      setReport(payload.result);
      setNotSaved(!payload.saved);
      if (payload.saved) void loadRecentSessions();
    } catch {
      setError("analysisFailed");
    } finally {
      setAnalyzing(false);
    }
  }

  async function analyzeWrittenAnswer() {
    const answer = draft.trim();
    if (!answer || busy) return;
    setNotSaved(false);
    setAnalyzing(true);
    setError(null);
    setReport(null);
    try {
      const response = await fetch("/api/english/evaluate-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roleId: role.id,
          questionIndex,
          question: activeQuestions[questionIndex],
          answer,
        }),
      });
      const payload = await response.json().catch(() => ({})) as { result?: SpeakingEvaluationResult; saved?: boolean; code?: string };
      if (!response.ok || !payload.result) return setError(requestError(payload.code, response.status, "analysisFailed"));
      setReport(payload.result);
      setNotSaved(!payload.saved);
      if (payload.saved) void loadRecentSessions();
    } catch {
      setError("analysisFailed");
    } finally {
      setAnalyzing(false);
    }
  }

  const bars = Array.from({ length: 18 }, (_, index) => {
    const shape = 0.35 + ((index * 7) % 11) / 15;
    return Math.max(0.12, Math.min(1, volume * 2.1 * shape));
  });

  return (
    <div className="grid min-w-0 gap-5 [overflow-wrap:anywhere]" data-native-i18n>
      <section className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge className="rounded-md bg-info text-info-foreground hover:bg-info"><Mic2Icon className="mr-1 size-3.5" />{text.eyebrow}</Badge>
          <h2 className="mt-3 text-2xl font-medium tracking-[-0.025em] text-foreground">{text.title}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">{text.description}</p>
        </div>
      </section>

      <section className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[17rem_minmax(0,1fr)]">
        <Card className="h-fit">
          <CardHeader><CardTitle className="text-base">{text.role}</CardTitle></CardHeader>
          <CardContent className="grid gap-2">
            {speakingRoles.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={locked}
                aria-pressed={item.id === role.id}
                onClick={() => selectRole(item.id)}
                className={cn(
                  "flex min-h-10 items-center rounded-lg border px-3 text-left text-sm font-medium transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
                  item.id === role.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-input hover:bg-muted"
                )}
              >
                {language === "uk" ? roleNamesUk[item.id] : item.shortTitle}
              </button>
            ))}
          </CardContent>
        </Card>

        <div className="grid min-w-0 gap-5">
          <Card>
            <CardHeader className="gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{language === "uk" ? roleNamesUk[role.id] : role.title}</Badge><span className="text-xs text-muted-foreground">{text.questionCounter(questionIndex + 1, activeQuestions.length)}</span>{personalized ? <Badge className="max-w-full whitespace-normal bg-accent text-accent-foreground hover:bg-accent">{text.personalized}: {personalized.focusLabel}</Badge> : null}</div>
                <div className="flex min-w-0 flex-wrap gap-2">
                  <Button variant="outline" size="sm" disabled={questionIndex === 0 || locked} onClick={() => changeQuestion(-1)}><ChevronLeftIcon />{text.previous}</Button>
                  <Button variant="outline" size="sm" disabled={questionIndex === activeQuestions.length - 1 || locked} onClick={() => changeQuestion(1)}>{text.next}<ChevronRightIcon data-icon="inline-end" /></Button>
                </div>
              </div>
              <div>
                <CardDescription>{text.question}</CardDescription>
                <CardTitle lang="en" className="mt-2 max-w-prose text-2xl font-medium leading-8">{activeQuestions[questionIndex]}</CardTitle>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ListenButton text={activeQuestions[questionIndex]} showSlow label={text.listenQuestion} />
                <Button type="button" size="sm" className="h-auto min-h-9 max-w-full whitespace-normal py-2" variant="outline" disabled={locked} onClick={() => void personalizeQuestions()}>{personalizing ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}{personalizing ? text.personalizing : text.personalize}</Button>
              </div>
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-sm text-accent-foreground">
                <ShieldCheckIcon className="size-4 shrink-0 text-accent-foreground" /><span className="font-medium">{text.grammar}:</span><span lang="en">{role.grammarTarget}</span>
              </div>
            </CardHeader>
          </Card>

          <Card className="overflow-hidden">
            <CardContent className="grid min-w-0 grid-cols-1 gap-5 p-5 sm:p-6">
              {error ? <div role="alert" className="flex gap-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 p-3 text-sm text-rose-800 dark:text-rose-200"><AlertCircleIcon className="mt-0.5 size-4 shrink-0" /><span>{text[error]}</span></div> : null}
              {state === "writing" ? (
                <>
                  <div>
                    <p className="font-medium">{text.writing}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{text.writeHint}</p>
                  </div>
                  <label className="grid gap-2 text-sm font-medium">
                    {text.writePrompt}
                    <textarea
                      lang="en"
                      rows={5}
                      maxLength={2500}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      className="min-w-0 rounded-lg border border-input bg-background p-3 font-normal focus-visible:outline-2 focus-visible:outline-ring"
                    />
                  </label>
                  <p className="rounded-xl bg-info p-3 text-sm text-info-foreground">
                    {draft.trim() ? text.writeTip : <span lang="en">{role.hints[0]}</span>}
                  </p>
                  <div className="flex flex-wrap gap-2 [&_button]:h-auto [&_button]:min-h-11 [&_button]:max-w-full [&_button]:whitespace-normal [&_button]:py-2">
                    <Button
                      type="button"
                      disabled={busy || !draft.trim()}
                      onClick={() => void analyzeWrittenAnswer()}
                    >
                      {analyzing ? <LoaderCircleIcon className="animate-spin" /> : <SparklesIcon />}
                      {analyzing ? text.analyzingWritten : text.analyzeWritten}
                    </Button>
                    <Button variant="outline" disabled={busy} onClick={() => setState(audioBlob ? "review" : "idle")}>{text.voice}</Button>
                  </div>
                </>
              ) : (
                <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={cn("size-2.5 rounded-full", state === "recording" ? "bg-rose-500" : state === "paused" ? "bg-amber-500" : state === "review" ? "bg-emerald-500" : "bg-slate-300")} />
                  <div><p role="status" className="text-sm font-semibold text-foreground">{statusText}</p><p className="text-xs text-muted-foreground">{text.recommended}</p></div>
                </div>
                <span className="font-mono text-2xl tabular-nums text-foreground">{formatTime(elapsedSeconds)}</span>
              </div>

              <div className="flex h-24 items-center justify-center gap-1 rounded-xl bg-slate-950 px-5" role="img" aria-label={text.meter}>
                {bars.map((scale, index) => <span key={index} className="h-12 w-1.5 origin-center rounded-full bg-cyan-300 transition-transform duration-100" style={{ transform: `scaleY(${scale})` }} />)}
              </div>

              {showStallHints && state === "recording" ? (
                <div className="rounded-xl border border-border bg-warning p-4 text-warning-foreground">
                  <div className="flex gap-3"><LightbulbIcon className="mt-0.5 size-4 shrink-0" /><div><p className="text-sm font-semibold">{text.stallTitle}</p><p className="mt-1 text-xs leading-5 text-warning-foreground">{text.stallDescription}</p></div></div>
                  <div lang="en" className="mt-3 flex flex-wrap gap-2">{role.hints.map((hint) => <Badge key={hint} variant="outline" className="border-border bg-card text-warning-foreground">{hint}</Badge>)}</div>
                </div>
              ) : null}

              {audioUrl ? <audio className="min-w-0 w-full" controls src={audioUrl}><track kind="captions" /></audio> : null}

              <div className="flex flex-wrap gap-2 [&_button]:h-auto [&_button]:min-h-11 [&_button]:max-w-full [&_button]:whitespace-normal [&_button]:py-2">
                {state === "idle" ? <Button disabled={busy} onClick={() => void startRecording()}><Mic2Icon />{text.start}</Button> : null}
                {state === "requesting" ? <Button variant="outline" onClick={retryRecording}>{text.cancel}</Button> : null}
                {state === "recording" ? <><Button variant="outline" onClick={pauseRecording}><PauseIcon />{text.pause}</Button><Button variant="destructive" className="bg-rose-50 text-rose-800 hover:bg-rose-100 dark:bg-rose-950 dark:text-rose-200 dark:hover:bg-rose-900" onClick={stopRecording}><CircleStopIcon />{text.stop}</Button></> : null}
                {state === "paused" ? <><Button onClick={resumeRecording}><PlayIcon />{text.resume}</Button><Button variant="destructive" className="bg-rose-50 text-rose-800 hover:bg-rose-100 dark:bg-rose-950 dark:text-rose-200 dark:hover:bg-rose-900" onClick={stopRecording}><CircleStopIcon />{text.stop}</Button></> : null}
                {state === "review" ? <><Button onClick={() => void analyzeRecording()} disabled={!audioBlob || busy}>{analyzing ? <LoaderCircleIcon className="animate-spin" /> : <HeadphonesIcon />}{analyzing ? text.analyzing : text.analyze}</Button><Button variant="outline" onClick={retryRecording} disabled={busy}><RotateCcwIcon />{text.retry}</Button></> : null}
                {state === "idle" || state === "review" ? <Button variant="ghost" disabled={busy} onClick={() => fileInputRef.current?.click()}><UploadIcon />{text.upload}</Button> : null}
                {state === "idle" || state === "review" ? (
                  <Button variant="outline" disabled={busy} onClick={() => { setError(null); setState("writing"); }}>{text.write}</Button>
                ) : null}
                <input ref={fileInputRef} type="file" accept="audio/*" hidden disabled={locked}
                  onChange={(event) => { loadAudioFile(event.target.files?.[0]); event.target.value = ""; }} />
              </div>

              <div className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-success-foreground" />{text.privacy}</div>
              <div className="flex items-start gap-2 rounded-xl bg-muted px-3 py-2.5 text-xs leading-5 text-muted-foreground"><HeadphonesIcon className="mt-0.5 size-3.5 shrink-0" /><span>{text.uploadHint}</span></div>
                </>
              )}
            </CardContent>
          </Card>

          {notSaved ? <p role="status" className="text-sm text-warning-foreground">{text.notSaved}</p> : null}
          {report ? <SpeakingReport key={report.sessionId} report={report} text={text} language={language} /> : null}
          {recentSessions.length ? <RecentSpeakingSessions sessions={recentSessions} title={text.history} language={language} /> : null}
        </div>
      </section>
    </div>
  );
}

function RecentSpeakingSessions({ sessions, title, language }: { sessions: SpeakingSessionSummary[]; title: string; language: keyof typeof ui }) {
  const date = new Intl.DateTimeFormat(language === "uk" ? "uk-UA" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader>
      <CardContent className="grid gap-2">
        {sessions.map((session) => (
          <div key={session.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
            <HeadphonesIcon className="size-5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p lang="en" className="text-sm font-medium text-foreground">{session.question}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{date.format(new Date(session.createdAt))}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function SpeakingReport({ report, text, language }: { report: SpeakingEvaluationResult; text: StudioText; language: keyof typeof ui }) {
  const drills = (report.autoGeneratedDrills.length
    ? report.autoGeneratedDrills
    : report.sentenceComparisons.map((item) => ({
        type: "sentence_combining" as const,
        prompt: item.original,
        expectedAnswer: item.grammarFix,
        ruleUk: item.ruleUk,
        ruleEn: item.ruleEn,
      }))).slice(0, 3);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [spoken, setSpoken] = useState<Record<number, boolean>>({});
  const scoreCards = [
    [text.grammarScore, report.scores.grammar],
    [text.vocabularyScore, report.scores.vocabulary],
    [text.relevance, report.scores.relevance],
  ] as const;
  const completedDrills = drills.filter((item, index) =>
    checked[index] && answersMatch(answers[index] ?? "", item.expectedAnswer) && spoken[index]
  ).length;

  return (
    <section className="grid gap-4" aria-labelledby="speaking-report-title">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 id="speaking-report-title" className="mt-1 text-2xl font-medium text-foreground">{text.report}</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">{text.scope}</p>
        </div>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{language === "uk" ? report.summaryUk : report.summaryEn}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {scoreCards.map(([label, score]) => <Card key={label} size="sm"><CardContent className="p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold text-foreground">{score}<span className="text-sm font-normal text-muted-foreground">/100</span></p><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${score}%` }} /></div></CardContent></Card>)}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">{text.metrics}</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-5">
          <Metric label={text.wpm} value={report.metrics.wordsPerMinute ?? text.unknown} />
          <Metric label={text.words} value={report.metrics.wordCount} />
          <Metric label={text.seconds} value={report.metrics.durationSeconds === null ? text.unknown : Math.round(report.metrics.durationSeconds)} />
          <Metric label={text.pauses} value={report.metrics.pauseCount ?? text.unknown} />
          <Metric label={text.fillers} value={report.metrics.fillerWordCount} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{text.transcript}</CardTitle></CardHeader>
        <CardContent><p className="whitespace-pre-wrap text-sm leading-7 text-foreground">{report.transcript}</p></CardContent>
      </Card>

      {report.sentenceComparisons.length ? <Card><CardHeader className="flex-row flex-wrap items-center justify-between gap-3"><CardTitle className="text-base">{text.corrections}</CardTitle><Button size="sm" variant={practiceOpen ? "outline" : "default"} onClick={() => setPracticeOpen((value) => !value)}><BookOpenCheckIcon />{practiceOpen ? text.closePractice : text.practiceMistakes}</Button></CardHeader><CardContent className="grid grid-cols-1 gap-3">{practiceOpen ? <div className="grid min-w-0 grid-cols-1 gap-3 rounded-xl border border-border bg-muted/50 p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold text-foreground">{text.drillTitle}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{text.drillDescription}</p></div><Badge variant="outline" className="bg-card">{text.drillProgress(completedDrills, drills.length)}</Badge></div>{drills.map((item, index) => { const isCorrect = checked[index] && answersMatch(answers[index] ?? "", item.expectedAnswer); return <div key={`drill-${item.prompt}-${index}`} className="grid min-w-0 grid-cols-1 gap-3 rounded-xl bg-card p-4 shadow-sm ring-1 ring-border"><div><p className="text-xs font-medium text-muted-foreground">{index + 1}. {text.drillPrompt}</p><p className="mt-1 text-sm text-foreground">{item.prompt}</p></div><div className="flex flex-col gap-2 sm:flex-row"><input value={answers[index] ?? ""} onChange={(event) => { setAnswers((current) => ({ ...current, [index]: event.target.value })); setChecked((current) => ({ ...current, [index]: false })); }} aria-label={text.yourCorrection} placeholder={text.yourCorrection} className="min-h-10 w-full min-w-0 flex-1 rounded-md border border-input bg-card sm:w-auto px-3 text-sm outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring/50" /><Button type="button" variant="outline" onClick={() => setChecked((current) => ({ ...current, [index]: true }))} disabled={!answers[index]?.trim()}>{text.checkAnswer}</Button></div>{checked[index] ? <div className={cn("rounded-lg px-3 py-2.5 text-xs leading-5", isCorrect ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground")}><p className="font-semibold">{isCorrect ? text.correctAnswer : text.tryAgain}</p>{!isCorrect ? <p className="mt-1"><span className="font-semibold">{text.expectedAnswer}:</span> {item.expectedAnswer}</p> : null}<p className="mt-1">{language === "uk" ? item.ruleUk : item.ruleEn}</p></div> : null}{isCorrect ? <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3"><p className="flex items-center gap-2 text-xs text-muted-foreground"><Volume2Icon className="size-4 text-primary" />{text.voiceSprint}</p><Button type="button" size="sm" variant={spoken[index] ? "secondary" : "outline"} onClick={() => setSpoken((current) => ({ ...current, [index]: !current[index] }))}><CheckCircle2Icon />{spoken[index] ? text.spokenDone : text.markSpoken}</Button></div> : null}</div>; })}</div> : report.sentenceComparisons.map((item, index) => <div key={`${item.original}-${index}`} className="grid gap-2 rounded-xl border border-border p-4"><Comparison label={text.original} value={item.original} tone="slate" /><Comparison label={text.grammarFix} value={item.grammarFix} tone="amber" /><Comparison label={text.seniorUpgrade} value={item.seniorUpgrade} tone="emerald" /><p className="text-xs leading-5 text-muted-foreground">{language === "uk" ? item.ruleUk : item.ruleEn}</p></div>)}</CardContent></Card> : null}

      {report.vocabularyBooster.length ? <Card><CardHeader><CardTitle className="text-base">{text.vocabulary}</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-2">{report.vocabularyBooster.map((item) => <div key={`${item.basic}-${item.upgrade}`} className="rounded-xl bg-muted p-4"><p className="text-xs text-muted-foreground"><span className="line-through">{item.basic}</span> → <span className="font-semibold text-primary">{item.upgrade}</span></p><p className="mt-2 text-sm leading-6 text-foreground">{item.example}</p></div>)}</CardContent></Card> : null}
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

function Metric({ label, value }: { label: string; value: number | string }) {
  return <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{value}</p></div>;
}

function Comparison({ label, value, tone }: { label: string; value: string; tone: "slate" | "amber" | "emerald" }) {
  return (
    <div className={cn("rounded-lg px-3 py-2.5", tone === "slate" ? "bg-muted" : tone === "amber" ? "bg-warning" : "bg-success")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
        {tone !== "slate" ? <ListenButton text={value} showSlow compact /> : null}
      </div>
      <p lang="en" className="mt-1 text-sm leading-6 text-foreground">{value}</p>
    </div>
  );
}
