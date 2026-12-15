export const sampleRate = 16_000;
export const maxTurnSeconds = 20;
export const previousTurns = 2;
export const consentVersion = "cloudflare-voice-v1";
export const openingQuestion = "What did you work on today, and how did it go?";
export type ConversationTurn = { transcript: string; reply: string };

// Only the browser's explicitly local English voices qualify. Never use a
// default voice chosen by the browser or send this text to a second provider.
export function localEnglishVoice(voices: readonly SpeechSynthesisVoice[]) {
  const local = voices.filter(voice => voice.localService === true && /^en(?:-[a-z0-9]+)*$/i.test(voice.lang));
  return local.find(voice => voice.default) ?? local[0] ?? null;
}

// The server accepts exactly mono little-endian signed PCM16 at 16 kHz. It can
// verify length without trusting a client duration or decoding arbitrary files.
export function encodePcm(audio: AudioBuffer): string {
  if (audio.sampleRate !== sampleRate || !audio.numberOfChannels || !audio.length) throw Error("bad_audio");
  const frames = Math.min(audio.length, maxTurnSeconds * sampleRate);
  const channel = new Float32Array(frames);
  for (let i = 0; i < audio.numberOfChannels; i++) {
    const data = audio.getChannelData(i);
    for (let j = 0; j < frames; j++) channel[j] += data[j] / audio.numberOfChannels;
  }
  const bytes = new Uint8Array(frames * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < frames; i++) {
    const amplitude = Math.min(1, Math.max(-1, channel[i]));
    view.setInt16(i * 2, Math.round(amplitude * (amplitude < 0 ? 32768 : 32767)), true);
  }
  let encoded = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    encoded += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(encoded);
}
