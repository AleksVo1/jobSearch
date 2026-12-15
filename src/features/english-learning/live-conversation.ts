import {
  consentVersion, encodePcm, localEnglishVoice, maxTurnSeconds, openingQuestion, previousTurns, sampleRate,
  type ConversationTurn,
} from "./live-speaking";

type Phase = "idle" | "permission" | "recording" | "finishing" | "review" | "sending" | "speaking" | "ready" | "quota" | "blocked";
type Notice = "mic" | "unsupported" | "noSpeech" | "shorter" | "unavailable" | "busy" | "auth" |
  "noVoice" | "tap" | "hidden" | null;

export type LiveState = {
  phase: Phase;
  turns: ConversationTurn[];
  notice: Notice;
  seconds: number;
};

export const initialLiveState: LiveState = { phase: "idle", turns: [], notice: null, seconds: 0 };

const maxRecordingBytes = 1_500_000;

// One session owns one microphone, request or utterance at a time. Every
// async continuation checks the generation, including late permission grants.
export class LiveConversation {
  private scope: string;
  private notify: (state: LiveState) => void;
  private state = initialLiveState;
  private generation = 0;
  private clip?: Blob;
  private releaseCapture?: () => void;
  private finishCapture?: (send: boolean) => void;
  private stopPlayback?: () => void;
  private afterPlayback: "idle" | "ready" = "ready";
  private request?: AbortController;

  constructor(scope: string, notify: (state: LiveState) => void) {
    this.scope = scope;
    this.notify = notify;
  }

  private show(phase: Phase, notice: Notice = null, seconds = 0) {
    this.state = { ...this.state, phase, notice, seconds };
    this.notify(this.state);
  }

  end(hidden = false, notify = true) {
    this.generation++;
    this.releaseCapture?.();
    this.request?.abort();
    this.request = undefined;
    this.stopPlayback?.();
    this.clip = undefined;
    const limited = this.state.phase === "quota";
    this.state = initialLiveState;
    if (notify) this.show(limited ? "quota" : "idle", hidden && !limited ? "hidden" : null);
  }

  async record(consent: boolean) {
    if (!consent || !["idle", "ready"].includes(this.state.phase)) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined" ||
        typeof OfflineAudioContext === "undefined") {
      this.show("blocked", "unsupported");
      return;
    }
    const generation = ++this.generation;
    // Some engines populate local voices only after their first enumeration.
    try { window.speechSynthesis?.getVoices(); } catch { /* Captions still work. */ }
    this.show("permission");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 }, video: false });
      const tracks = stream.getTracks();
      if (generation !== this.generation) {
        tracks.forEach(track => track.stop());
        return;
      }
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"]
        .find(type => MediaRecorder.isTypeSupported?.(type));
      const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 64_000 });
      const parts: Blob[] = [];
      let bytes = 0;
      let timer = 0;
      let tick = 0;
      let stopping = false;
      let shouldSend = false;
      const release = () => {
        window.clearTimeout(timer);
        window.clearInterval(tick);
        this.finishCapture = this.releaseCapture = undefined;
        recorder.onstop = recorder.onerror = recorder.ondataavailable = null;
        tracks.forEach(track => { track.onended = null; if (track.readyState !== "ended") track.stop(); });
        if (recorder.state !== "inactive") {
          try { recorder.stop(); } catch { /* Already interrupted. */ }
        }
        parts.length = 0;
      };
      this.releaseCapture = release;
      const fail = () => {
        if (generation !== this.generation || !this.releaseCapture) return;
        release();
        this.show("ready", "mic");
      };
      recorder.onerror = fail;
      tracks.forEach(track => { track.onended = fail; });
      recorder.ondataavailable = ({ data }) => {
        bytes += data.size;
        if (bytes > maxRecordingBytes) return fail();
        if (data.size) parts.push(data);
      };
      recorder.onstop = () => {
        if (generation !== this.generation || !this.releaseCapture) return;
        if (!stopping || !bytes) return fail();
        this.clip = new Blob(parts, { type: recorder.mimeType });
        release();
        if (shouldSend) void this.upload();
        else this.show("review");
      };
      this.finishCapture = (send: boolean) => {
        if (stopping) return;
        stopping = true;
        shouldSend = send;
        window.clearInterval(tick);
        window.clearTimeout(timer);
        this.show(send ? "sending" : "finishing");
        // Release the mic now, not after upload or playback.
        try {
          recorder.stop();
          tracks.forEach(track => { track.onended = null; track.stop(); });
          timer = window.setTimeout(fail, 2500);
        } catch { fail(); }
      };
      recorder.start(750);
      this.show("recording");
      tick = window.setInterval(() => {
        if (!stopping && generation === this.generation && this.state.phase === "recording") {
          this.show("recording", null, Math.min(maxTurnSeconds, this.state.seconds + 1));
        }
      }, 1000);
      timer = window.setTimeout(() => this.finishCapture?.(false), maxTurnSeconds * 1000);
    } catch {
      if (generation !== this.generation) return;
      if (this.releaseCapture) this.releaseCapture();
      else stream?.getTracks().forEach(track => track.stop());
      this.show("ready", "mic");
    }
  }

  discard() {
    if (!["permission", "recording", "review"].includes(this.state.phase)) return;
    ++this.generation;
    this.releaseCapture?.();
    this.clip = undefined;
    this.show("ready");
  }

  send() {
    if (this.state.phase === "recording") this.finishCapture?.(true);
    else if (this.state.phase === "review" && this.clip) void this.upload();
  }

  private async upload() {
    const audio = this.clip;
    this.clip = undefined;
    if (!audio) return;
    const generation = ++this.generation;
    this.show("sending");
    const request = new AbortController();
    this.request = request;
    const timer = window.setTimeout(() => request.abort(), 35_000);
    try {
      const decoder = new OfflineAudioContext(1, 1, sampleRate);
      const buffer = await decoder.decodeAudioData(await audio.arrayBuffer());
      if (generation !== this.generation) return;
      request.signal.throwIfAborted();
      const response = await fetch("/api/english/live-speaking", {
        method: "POST", cache: "no-store", credentials: "same-origin", redirect: "error",
        signal: request.signal, headers: { "Content-Type": "application/json", "X-Practice-Scope": this.scope },
        body: JSON.stringify({ consent: consentVersion, history: this.state.turns, pcm: encodePcm(buffer) }),
      });
      const data = await response.json();
      if (generation !== this.generation) return;
      if (!response.ok) {
        if (data?.code === "quota") {
          this.state = initialLiveState;
          return this.show("quota");
        }
        if (response.status === 401 || response.status === 403) {
          this.state = initialLiveState;
          return this.show("blocked", "auth");
        }
        const message = data?.code === "no_speech" ? "noSpeech" : data?.code === "shorter" ? "shorter" :
          response.status === 429 ? "busy" : "unavailable";
        return this.show("ready", message);
      }
      if (typeof data?.transcript !== "string" || !data.transcript || data.transcript.length > 360 ||
          typeof data.reply !== "string" || !data.reply || data.reply.length > 224) throw Error("invalid");
      const turn = { transcript: data.transcript, reply: data.reply };
      this.state = { ...this.state, turns: [...this.state.turns, turn].slice(-previousTurns) };
      this.show("ready");
      this.play();
    } catch {
      if (generation === this.generation) this.show("ready", "unavailable");
    } finally {
      window.clearTimeout(timer);
      if (this.request === request) this.request = undefined;
    }
  }

  play() {
    if (this.state.phase !== "ready" && this.state.phase !== "idle") return;
    this.afterPlayback = this.state.phase;
    try {
      const engine = window.speechSynthesis;
      const voice = engine && localEnglishVoice(engine.getVoices());
      if (!voice || typeof SpeechSynthesisUtterance === "undefined") return this.show(this.afterPlayback, "noVoice");
      if (engine.speaking || engine.pending) return this.show(this.afterPlayback, "tap");
      const text = this.state.turns.at(-1)?.reply ?? openingQuestion;
      const speech = new SpeechSynthesisUtterance(text);
      speech.voice = voice;
      speech.lang = voice.lang;
      let timer = 0;
      const finish = (blocked: boolean) => {
        if (this.stopPlayback !== cancel) return;
        cancel(blocked);
        this.show(this.afterPlayback, blocked ? "tap" : null);
      };
      const cancel = (interrupt = true) => {
        window.clearTimeout(timer);
        this.stopPlayback = undefined;
        speech.onstart = speech.onend = speech.onerror = null;
        if (interrupt) {
          try { engine.cancel(); } catch { /* The engine is already gone. */ }
        }
      };
      this.stopPlayback = cancel;
      speech.onstart = () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => finish(true), 30_000);
      };
      speech.onend = () => finish(false);
      speech.onerror = () => finish(true);
      this.show("speaking");
      timer = window.setTimeout(() => finish(true), 3000);
      engine.speak(speech);
    } catch {
      this.stopPlayback?.();
      this.show(this.afterPlayback, "tap");
    }
  }

  skipPlayback() {
    if (this.state.phase !== "speaking") return;
    this.stopPlayback?.();
    this.show(this.afterPlayback);
  }
}
