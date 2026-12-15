export type SpeechVoiceCandidate = {
  lang: string;
  name: string;
  localService?: boolean;
  default?: boolean;
};

export function clampSpeechRate(rate?: number): number {
  if (typeof rate !== "number" || !Number.isFinite(rate)) return 1;
  return Math.min(1.2, Math.max(0.7, Math.round(rate * 100) / 100));
}

export function selectPreferredEnglishVoice<T extends SpeechVoiceCandidate>(
  voices: readonly T[]
): T | null {
  const english = voices.filter((voice) => /^en(?:-[a-z0-9]+)*$/i.test(voice.lang));
  if (!english.length) return null;

  const score = (voice: T): number => {
    let points = 0;
    if (voice.localService) points += 4;
    if (/^en-US$/i.test(voice.lang)) points += 3;
    else if (/^en-GB$/i.test(voice.lang)) points += 2;
    else points += 1;
    if (voice.default) points += 1;
    if (/natural|samantha|daniel|google us|google uk|aria|guy/i.test(voice.name)) points += 2;
    return points;
  };

  return [...english].sort((a, b) => score(b) - score(a))[0] ?? null;
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof window.SpeechSynthesisUtterance !== "undefined"
  );
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech engine errors.
  }
}

export function speakEnglish(
  text: string,
  options?: {
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }
): boolean {
  const cleaned = text.trim();
  if (!cleaned || !isSpeechSynthesisSupported()) return false;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new window.SpeechSynthesisUtterance(cleaned);
    utterance.lang = "en-US";
    utterance.rate = clampSpeechRate(options?.rate);

    const voices = synth.getVoices();
    const preferred = selectPreferredEnglishVoice(voices);
    if (preferred) {
      utterance.voice = preferred;
      utterance.lang = preferred.lang;
    }

    utterance.onstart = () => options?.onStart?.();
    utterance.onend = () => options?.onEnd?.();
    utterance.onerror = () => options?.onError?.();

    synth.speak(utterance);
    return true;
  } catch {
    options?.onError?.();
    return false;
  }
}
