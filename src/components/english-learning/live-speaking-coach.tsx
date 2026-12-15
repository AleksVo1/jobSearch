"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  LightbulbIcon,
  LoaderCircleIcon,
  MicIcon,
  RotateCcwIcon,
  SendIcon,
  SparklesIcon,
  SquareIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  getLiveCoachScenario,
  liveCoachScenarios,
  type LiveCoachCorrectionStyle,
  type LiveCoachLevel,
  type LiveCoachScenarioId,
  type LiveCoachTurnResponse,
} from "@/features/english-learning/live-coach";
import {
  isSpeechSynthesisSupported,
  speakEnglish,
  stopSpeaking,
} from "@/features/english-learning/tts";
import { cn } from "@/lib/utils";

import { ListenButton } from "./listen-button";

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

interface DialogueTurn {
  id: string;
  transcript: string;
  response: LiveCoachTurnResponse;
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function preferredAudioMime(): string {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return "";
  }
  return (
    ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg"].find((type) =>
      MediaRecorder.isTypeSupported(type)
    ) ?? ""
  );
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const value = typeof reader.result === "string" ? reader.result : "";
      const comma = value.indexOf(",");
      resolve(comma >= 0 ? value.slice(comma + 1) : value);
    };
    reader.onerror = () => reject(new Error("read_failed"));
    reader.readAsDataURL(blob);
  });
}

function countEnglishWords(text: string): number {
  return text.match(/[a-z]+(?:['’][a-z]+)*/gi)?.length ?? 0;
}

const categoryLabelsUk: Record<string, string> = {
  Grammar: "Граматика",
  Tense: "Час дієслова",
  Preposition: "Прийменник",
  Article: "Артикль",
  "Word Choice": "Добір слова",
  Phrasing: "Формулювання",
};

export function LiveSpeakingCoach() {
  const { language } = useLanguage();
  const uk = language === "uk";

  const [scenarioId, setScenarioId] = useState<LiveCoachScenarioId>("daily_standup");
  const [level, setLevel] = useState<LiveCoachLevel>("b1_b2");
  const [correctionStyle, setCorrectionStyle] = useState<LiveCoachCorrectionStyle>("detailed");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voiceRate, setVoiceRate] = useState<0.85 | 1>(1);
  const [showHints, setShowHints] = useState(true);

  const [turns, setTurns] = useState<DialogueTurn[]>([]);
  const [shadowedTurns, setShadowedTurns] = useState<Record<string, boolean>>({});
  const [draftText, setDraftText] = useState("");
  const [interimText, setInterimText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [speechRecognitionAvailable, setSpeechRecognitionAvailable] = useState(false);
  const [ttsAvailable, setTtsAvailable] = useState(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const finalTranscriptRef = useRef("");
  const shouldAutoSendRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const scenario = useMemo(() => getLiveCoachScenario(scenarioId), [scenarioId]);

  const activeHints = useMemo(() => {
    const last = turns.at(-1);
    return last ? last.response.replyHints : scenario.openingHints;
  }, [turns, scenario]);

  const sessionStats = useMemo(() => {
    let words = 0;
    let mistakes = 0;
    let saved = 0;
    for (const turn of turns) {
      words += countEnglishWords(turn.transcript);
      mistakes += turn.response.mistakes.length;
      saved += turn.response.mistakesSaved;
    }
    return { turns: turns.length, words, mistakes, saved };
  }, [turns]);

  useEffect(() => {
    setSpeechRecognitionAvailable(Boolean(getSpeechRecognitionCtor()));
    setTtsAvailable(isSpeechSynthesisSupported());
  }, []);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length, isSending]);

  const cleanupMedia = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.abort();
      } catch {
        // Ignore stop errors.
      }
    }
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = null;
      recorder.ondataavailable = null;
      try {
        recorder.stop();
      } catch {
        // Ignore stop errors.
      }
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    chunksRef.current = [];
    setIsListening(false);
    setIsRecordingAudio(false);
    setRecordingSeconds(0);
    setInterimText("");
  }, []);

  useEffect(() => {
    return () => {
      cleanupMedia();
      stopSpeaking();
    };
  }, [cleanupMedia]);

  const submitTurn = useCallback(
    async (payload: { userText?: string; audioBase64?: string; audioMimeType?: string }) => {
      if (isSending) return;
      const cleanedText = payload.userText?.trim();
      if (!cleanedText && !payload.audioBase64) return;

      setIsSending(true);
      setError(null);
      stopSpeaking();

      const history = [
        { role: "assistant" as const, content: scenario.openingQuestion },
        ...turns.slice(-6).flatMap((turn) => [
          { role: "user" as const, content: turn.transcript },
          { role: "assistant" as const, content: turn.response.reply },
        ]),
      ];

      try {
        const response = await fetch("/api/english/live-coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scenarioId,
            level,
            correctionStyle,
            history,
            ...(cleanedText ? { userText: cleanedText } : {}),
            ...(payload.audioBase64
              ? { audioBase64: payload.audioBase64, audioMimeType: payload.audioMimeType }
              : {}),
          }),
        });

        const data = (await response.json().catch(() => null)) as
          | (LiveCoachTurnResponse & { error?: string; code?: string })
          | null;

        if (!response.ok || !data || !data.reply) {
          if (response.status === 401) {
            setError(
              uk
                ? "Увійдіть у профіль, щоб тренуватися з Live Speaking Coach."
                : "Sign in to practice with Live Speaking Coach."
            );
          } else {
            setError(
              data?.error ||
                (uk
                  ? "Не вдалося отримати відповідь. Спробуйте ще раз."
                  : "Could not get a coach reply. Please try again.")
            );
          }
          return;
        }

        const nextTurn: DialogueTurn = {
          id: crypto.randomUUID(),
          transcript: data.transcript,
          response: data,
        };
        setTurns((current) => [...current, nextTurn]);
        setDraftText("");
        setInterimText("");

        if (autoSpeak && isSpeechSynthesisSupported()) {
          speakEnglish(data.reply, { rate: voiceRate });
        }
      } catch {
        setError(
          uk
            ? "Помилка з'єднання. Перевірте інтернет і повторіть спробу."
            : "Connection error. Check your network and try again."
        );
      } finally {
        setIsSending(false);
      }
    },
    [autoSpeak, correctionStyle, isSending, level, scenario.openingQuestion, scenarioId, turns, uk, voiceRate]
  );

  function startSpeechRecognition() {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      void startAudioRecording();
      return;
    }

    cleanupMedia();
    stopSpeaking();
    setError(null);
    finalTranscriptRef.current = draftText.trim();
    shouldAutoSendRef.current = true;

    try {
      const recognition = new Ctor();
      recognition.lang = "en-US";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognitionRef.current = recognition;

      recognition.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const item = event.results[i];
          const text = item?.[0]?.transcript ?? "";
          if (item?.isFinal) finalChunk += ` ${text}`;
          else interimChunk += ` ${text}`;
        }
        if (finalChunk.trim()) {
          finalTranscriptRef.current = `${finalTranscriptRef.current} ${finalChunk}`.replace(/\s+/g, " ").trim();
          setDraftText(finalTranscriptRef.current);
        }
        setInterimText(interimChunk.trim());
      };

      recognition.onerror = (event) => {
        const code = event.error ?? "";
        shouldAutoSendRef.current = false;
        cleanupMedia();
        if (code === "not-allowed" || code === "service-not-allowed") {
          setError(
            uk
              ? "Доступ до мікрофона заблоковано. Дозвольте мікрофон у браузері або напишіть відповідь нижче."
              : "Microphone permission was denied. Allow mic access in your browser or type below."
          );
        } else if (code === "no-speech") {
          setError(
            uk
              ? "Не почуто слів. Натисніть «Говорити» ще раз і скажіть фразу голосніше."
              : "No speech detected. Tap Speak again and say a short sentence."
          );
        } else if (code !== "aborted") {
          // Offer audio fallback when browser speech engine fails
          setError(
            uk
              ? "Розпізнавання браузера перервалось. Спробуйте кнопку «Записати голос» або повторіть."
              : "Browser speech recognition paused. Try Record voice or retry."
          );
        }
      };

      recognition.onend = () => {
        const spoken = finalTranscriptRef.current.trim();
        const autoSend = shouldAutoSendRef.current;
        shouldAutoSendRef.current = false;
        recognitionRef.current = null;
        setIsListening(false);
        setInterimText("");
        if (autoSend && spoken.length >= 2) {
          void submitTurn({ userText: spoken });
        }
      };

      recognition.start();
      setIsListening(true);
    } catch {
      cleanupMedia();
      void startAudioRecording();
    }
  }

  function stopSpeechRecognition(sendNow: boolean) {
    shouldAutoSendRef.current = sendNow;
    const recognition = recognitionRef.current;
    if (recognition) {
      if (sendNow) {
        const combined = `${finalTranscriptRef.current} ${interimText}`.replace(/\s+/g, " ").trim();
        finalTranscriptRef.current = combined;
        setDraftText(combined);
        recognition.stop();
      } else {
        recognition.abort();
        cleanupMedia();
      }
    } else {
      cleanupMedia();
    }
  }

  async function startAudioRecording() {
    cleanupMedia();
    stopSpeaking();
    setError(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError(
        uk
          ? "Цей браузер не підтримує запис голосу. Ви можете ввести відповідь у полі нижче."
          : "This browser does not support voice recording. You can type your reply below."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;
      const mimeType = preferredAudioMime();
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: 64_000,
      });
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || mimeType || "audio/webm",
        });
        cleanupMedia();
        if (blob.size < 512) {
          setError(
            uk
              ? "Запис порожній. Скажіть коротку фразу англійською."
              : "Recording was empty. Try saying a short sentence."
          );
          return;
        }
        void blobToBase64(blob)
          .then((audioBase64) =>
            submitTurn({
              audioBase64,
              audioMimeType: blob.type || "audio/webm",
            })
          )
          .catch(() =>
            setError(
              uk ? "Не вдалося прочитати аудіозапис." : "Could not read recorded audio."
            )
          );
      };

      recorder.start(250);
      setIsRecordingAudio(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((sec) => {
          if (sec + 1 >= 45) {
            stopAudioRecording(true);
            return 45;
          }
          return sec + 1;
        });
      }, 1000);
    } catch {
      cleanupMedia();
      setError(
        uk
          ? "Не вдалося отримати доступ до мікрофона. Перевірте дозволи браузера."
          : "Could not access microphone. Check browser permissions."
      );
    }
  }

  function stopAudioRecording(sendNow: boolean) {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      cleanupMedia();
      return;
    }
    if (!sendNow) {
      cleanupMedia();
      return;
    }
    recorder.stop();
  }

  function resetDialogue(nextScenarioId?: LiveCoachScenarioId) {
    cleanupMedia();
    stopSpeaking();
    setTurns([]);
    setShadowedTurns({});
    setDraftText("");
    setInterimText("");
    setError(null);
    if (nextScenarioId) setScenarioId(nextScenarioId);
  }

  const busy = isSending;
  const activeMic = isListening || isRecordingAudio;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 [overflow-wrap:anywhere]" data-native-i18n>
      {/* Header & Controls */}
      <section className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Badge className="rounded-md bg-success text-success-foreground hover:bg-success">
            <MicIcon className="mr-1 size-3.5" aria-hidden />
            {uk ? "Live Speaking · Голосовий діалог" : "Live Speaking · Voice dialogue"}
          </Badge>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            {uk ? "Жива розмова з AI-коучем" : "Live voice chat with AI coach"}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            {uk
              ? "Говоріть англійською в реальному часі: ШІ відповідає голосом, підтримує розмову, миттєво виправляє помилки й зберігає їх у Банк помилок."
              : "Speak in English in real time: AI replies aloud, keeps the conversation going, corrects mistakes immediately, and saves them to your Mistake Bank."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ttsAvailable ? (
            <Button
              type="button"
              size="sm"
              variant={autoSpeak ? "secondary" : "outline"}
              onClick={() => {
                if (autoSpeak) stopSpeaking();
                setAutoSpeak((value) => !value);
              }}
            >
              {autoSpeak ? <Volume2Icon className="size-4" aria-hidden /> : <VolumeXIcon className="size-4" aria-hidden />}
              {autoSpeak
                ? uk
                  ? "Автоозвучка: Увімк"
                  : "Auto-voice: On"
                : uk
                  ? "Автоозвучка: Вимк"
                  : "Auto-voice: Off"}
            </Button>
          ) : null}
          {ttsAvailable ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setVoiceRate((rate) => (rate === 1 ? 0.85 : 1))}
            >
              {uk ? `Темп: ${voiceRate}×` : `Speed: ${voiceRate}×`}
            </Button>
          ) : null}
          {turns.length > 0 ? (
            <Button type="button" size="sm" variant="ghost" onClick={() => resetDialogue()}>
              <RotateCcwIcon className="size-4" aria-hidden />
              {uk ? "Новий діалог" : "New chat"}
            </Button>
          ) : null}
        </div>
      </section>

      {/* Scenario Picker + Level / Strictness */}
      <Card>
        <CardContent className="grid gap-3.5 p-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {liveCoachScenarios.map((item) => {
              const selected = item.id === scenario.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={busy || activeMic}
                  aria-pressed={selected}
                  onClick={() => resetDialogue(item.id)}
                  className={cn(
                    "grid gap-1 rounded-xl border p-3 text-left transition-colors disabled:opacity-50",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:border-primary/50 hover:bg-muted/60"
                  )}
                >
                  <span className="text-sm font-bold leading-snug">
                    {uk ? item.titleUk : item.titleEn}
                  </span>
                  <span
                    className={cn(
                      "text-xs leading-snug",
                      selected ? "text-primary-foreground/85" : "text-muted-foreground"
                    )}
                  >
                    {uk ? item.subtitleUk : item.subtitleEn}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-muted-foreground">
                {uk ? "Рівень:" : "Level:"}
              </span>
              {(
                [
                  ["a2_b1", "A2–B1"],
                  ["b1_b2", "B1–B2"],
                  ["b2_c1", "B2–C1"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  disabled={busy}
                  onClick={() => setLevel(id)}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 font-semibold transition-colors",
                    level === id
                      ? "border-primary bg-accent text-primary"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-muted-foreground">
                {uk ? "Виправлення:" : "Corrections:"}
              </span>
              {(
                [
                  ["detailed", uk ? "Детально" : "Detailed"],
                  ["gentle", uk ? "М'яко" : "Gentle"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  disabled={busy}
                  onClick={() => setCorrectionStyle(id)}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 font-semibold transition-colors",
                    correctionStyle === id
                      ? "border-primary bg-accent text-primary"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Session Live Stats Banner */}
      {sessionStats.turns > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span>
              {uk ? "Реплік:" : "Turns:"}{" "}
              <strong className="tabular-nums text-foreground">{sessionStats.turns}</strong>
            </span>
            <span>
              {uk ? "Слів сказано:" : "Words spoken:"}{" "}
              <strong className="tabular-nums text-foreground">{sessionStats.words}</strong>
            </span>
            <span>
              {uk ? "Розібрано помилок:" : "Mistakes caught:"}{" "}
              <strong className="tabular-nums text-foreground">{sessionStats.mistakes}</strong>
            </span>
          </div>
          {sessionStats.saved > 0 ? (
            <Link
              href="/english-learning?tab=mistakes"
              className="font-semibold text-primary underline underline-offset-4"
            >
              {uk
                ? `Відпрацювати ${sessionStats.saved} помилок у Банку →`
                : `Drill ${sessionStats.saved} mistakes in Mistake Bank →`}
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Conversation Thread */}
      <Card>
        <CardContent className="grid gap-4 p-4 sm:p-5">
          {/* Opening AI Message */}
          <div className="max-w-3xl space-y-2 rounded-2xl border border-border bg-accent/60 p-4 text-accent-foreground">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-[0.1em] text-primary">
                {uk ? "AI-співрозмовник" : "AI partner"} · {uk ? scenario.titleUk : scenario.titleEn}
              </span>
              <ListenButton text={scenario.openingQuestion} showSlow compact />
            </div>
            <p lang="en" className="text-base font-medium leading-relaxed text-foreground">
              {scenario.openingQuestion}
            </p>
          </div>

          {/* Dialogue Exchanges */}
          {turns.map((turn) => {
            const shadowed = Boolean(shadowedTurns[turn.id]);
            const shadowTarget = turn.response.naturalUpgrade || turn.response.correctedUserSentence;

            return (
              <div key={turn.id} className="grid gap-3">
                {/* User Spoken Turn */}
                <div className="ml-auto w-full max-w-3xl space-y-2.5 rounded-2xl border border-primary/25 bg-primary/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-primary">
                      {uk ? "Ви сказали" : "You said"}
                    </span>
                    {!turn.response.hasMistakes ? (
                      <Badge variant="outline" className="border-border bg-success text-success-foreground">
                        <CheckCircle2Icon className="mr-1 size-3" aria-hidden />
                        {uk ? "Без помилок!" : "Clean English!"}
                      </Badge>
                    ) : turn.response.mistakesSaved > 0 ? (
                      <Link
                        href="/english-learning?tab=mistakes"
                        className="rounded-full border border-border bg-warning px-2.5 py-0.5 text-[11px] font-semibold text-warning-foreground hover:opacity-90"
                      >
                        {uk
                          ? `+${turn.response.mistakesSaved} у Банк помилок →`
                          : `+${turn.response.mistakesSaved} saved to Mistake Bank →`}
                      </Link>
                    ) : null}
                  </div>
                  <p lang="en" className="text-sm font-medium leading-6 text-foreground">
                    {turn.transcript}
                  </p>

                  {/* Instant Mistake Corrections */}
                  {turn.response.hasMistakes && turn.response.mistakes.length > 0 ? (
                    <div className="grid gap-2 border-t border-border/70 pt-2.5">
                      {turn.response.mistakes.map((mistake, idx) => (
                        <div
                          key={`${turn.id}-m-${idx}`}
                          className="rounded-xl border border-border bg-card px-3 py-2.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span lang="en" className="text-muted-foreground line-through">
                              {mistake.original}
                            </span>
                            <span className="text-muted-foreground">→</span>
                            <span lang="en" className="font-bold text-foreground">
                              {mistake.corrected}
                            </span>
                            <Badge variant="outline" className="text-[10px]">
                              {uk ? categoryLabelsUk[mistake.category] ?? mistake.category : mistake.category}
                            </Badge>
                          </div>
                          <p className="mt-1 leading-5 text-muted-foreground">
                            {uk ? mistake.explanationUk : mistake.explanationEn}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {/* Corrected Full Sentence & Native Upgrade with Shadowing */}
                  {turn.response.correctedUserSentence || turn.response.naturalUpgrade ? (
                    <div className="grid gap-2 rounded-xl border border-border bg-card p-3 text-xs">
                      {turn.response.correctedUserSentence ? (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <span className="font-semibold text-muted-foreground">
                              {uk ? "Правильно сказати: " : "Correct phrasing: "}
                            </span>
                            <span lang="en" className="font-semibold text-foreground">
                              {turn.response.correctedUserSentence}
                            </span>
                          </div>
                          <ListenButton text={turn.response.correctedUserSentence} showSlow compact />
                        </div>
                      ) : null}
                      {turn.response.naturalUpgrade ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
                          <div className="min-w-0 flex-1">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                              {uk ? "Ще природніше (Native): " : "More natural: "}
                            </span>
                            <span lang="en" className="font-semibold text-foreground">
                              {turn.response.naturalUpgrade}
                            </span>
                          </div>
                          <ListenButton text={turn.response.naturalUpgrade} showSlow compact />
                        </div>
                      ) : null}
                      {shadowTarget ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
                          <span className="text-muted-foreground">
                            {uk
                              ? "Shadowing: повторіть уголос за озвучкою 1–2 рази"
                              : "Shadowing: repeat aloud 1–2 times"}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant={shadowed ? "secondary" : "outline"}
                            className="h-7 px-2.5 text-xs"
                            onClick={() =>
                              setShadowedTurns((current) => ({
                                ...current,
                                [turn.id]: !current[turn.id],
                              }))
                            }
                          >
                            <CheckCircle2Icon className="size-3.5" aria-hidden />
                            {shadowed
                              ? uk
                                ? "Проговорено"
                                : "Repeated"
                              : uk
                                ? "Я повторив(-ла)"
                                : "I repeated it"}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {(uk ? turn.response.encouragementUk : turn.response.encouragementEn) ? (
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <SparklesIcon className="mr-1 inline size-3.5" aria-hidden />
                      {uk ? turn.response.encouragementUk : turn.response.encouragementEn}
                    </p>
                  ) : null}
                </div>

                {/* AI Conversational Follow-up */}
                <div className="max-w-3xl space-y-2 rounded-2xl border border-border bg-accent/60 p-4 text-accent-foreground">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-[0.1em] text-primary">
                      {uk ? "AI-співрозмовник" : "AI partner"}
                    </span>
                    <ListenButton text={turn.response.reply} showSlow compact />
                  </div>
                  <p lang="en" className="text-base font-medium leading-relaxed text-foreground">
                    {turn.response.reply}
                  </p>
                </div>
              </div>
            );
          })}

          {isSending ? (
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <LoaderCircleIcon className="size-4 animate-spin text-primary" aria-hidden />
              {uk ? "Співрозмовник слухає й готує відповідь та розбір…" : "Your coach is preparing a reply and feedback…"}
            </div>
          ) : null}
          <div ref={feedEndRef} />
        </CardContent>
      </Card>

      {/* Reply Hints */}
      <div className="rounded-xl border border-border bg-card p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <LightbulbIcon className="size-3.5 text-amber-500" aria-hidden />
            {uk ? "Опорні фрази, щоб не «зависнути»:" : "Reply starters to keep talking:"}
          </span>
          <button
            type="button"
            onClick={() => setShowHints((v) => !v)}
            className="text-xs font-semibold text-primary hover:underline"
          >
            {showHints ? (uk ? "Сховати" : "Hide") : uk ? "Показати" : "Show"}
          </button>
        </div>
        {showHints ? (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {activeHints.map((hint) => (
              <button
                key={hint}
                type="button"
                lang="en"
                disabled={busy}
                onClick={() => setDraftText((current) => (current ? `${current} ${hint}` : hint))}
                className="rounded-lg border border-border bg-muted/60 px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
              >
                {hint}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Error Alert */}
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-card px-4 py-3 text-sm text-foreground"
        >
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Live Voice & Text Input Console */}
      <Card className="border-primary/30">
        <CardContent className="grid gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {!activeMic ? (
              <>
                <Button
                  type="button"
                  size="lg"
                  disabled={busy}
                  onClick={() =>
                    speechRecognitionAvailable ? startSpeechRecognition() : void startAudioRecording()
                  }
                  className="min-h-12 flex-1 gap-2 text-sm font-bold sm:flex-none sm:min-w-52"
                >
                  <MicIcon className="size-4" aria-hidden />
                  {uk ? "Натисни і говори англійською" : "Tap & speak in English"}
                </Button>
                {speechRecognitionAvailable ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void startAudioRecording()}
                    className="min-h-12"
                  >
                    <MicIcon className="size-4" aria-hidden />
                    {uk ? "Або записати аудіо" : "Or record audio"}
                  </Button>
                ) : null}
              </>
            ) : isListening ? (
              <>
                <Button
                  type="button"
                  size="lg"
                  onClick={() => stopSpeechRecognition(true)}
                  className="min-h-12 flex-1 gap-2 bg-rose-600 text-white hover:bg-rose-700 sm:flex-none sm:min-w-52"
                >
                  <SquareIcon className="size-4 fill-current" aria-hidden />
                  {uk ? "Готово — надіслати" : "Done — send"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => stopSpeechRecognition(false)}
                  className="min-h-12"
                >
                  {uk ? "Скасувати" : "Cancel"}
                </Button>
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  <span className="size-2.5 animate-pulse rounded-full bg-rose-500" />
                  {uk ? "Слухаю вас…" : "Listening…"}
                </span>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  size="lg"
                  onClick={() => stopAudioRecording(true)}
                  className="min-h-12 flex-1 gap-2 bg-rose-600 text-white hover:bg-rose-700 sm:flex-none sm:min-w-52"
                >
                  <SquareIcon className="size-4 fill-current" aria-hidden />
                  {uk ? `Надіслати голос (${recordingSeconds}с)` : `Send voice (${recordingSeconds}s)`}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => stopAudioRecording(false)}
                  className="min-h-12"
                >
                  {uk ? "Скасувати" : "Cancel"}
                </Button>
              </>
            )}
          </div>

          {interimText ? (
            <p lang="en" className="rounded-lg bg-muted px-3 py-2 text-sm italic text-muted-foreground">
              {interimText}
            </p>
          ) : null}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void submitTurn({ userText: draftText });
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <input
              lang="en"
              value={draftText}
              disabled={busy || isRecordingAudio}
              onChange={(event) => setDraftText(event.target.value)}
              placeholder={
                uk
                  ? "Або підправте розпізнаний текст / напишіть репліку англійською…"
                  : "Or edit the transcript / type your reply in English…"
              }
              aria-label={uk ? "Ваша репліка англійською" : "Your English reply"}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-input bg-background px-3.5 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/40"
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={busy || activeMic || !draftText.trim()}
              className="min-h-11"
            >
              <SendIcon className="size-4" aria-hidden />
              {uk ? "Надіслати" : "Send"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
