import { fetchJsonWithRetry } from './aiRetry';
import { selectBrowserVoiceByGender, TeacherVoiceGender } from './teacherStudioPrefs';

export interface SpeakTeacherOptions {
  text: string;
  voiceGender: TeacherVoiceGender;
  language: 'hi' | 'en';
  playbackRate?: number;
  signal?: AbortSignal;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

interface CachedAudioClip {
  bytes: Uint8Array;
  mimeType: string;
  voiceName: string;
}

const ttsAudioCache = new Map<string, CachedAudioClip>();
let sharedAudioCtx: AudioContext | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let sharedAudioEl: HTMLAudioElement | null = null;
let activeBlobUrl: string | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let pendingSpeakTimer: number | null = null;
let pendingWatchdogTimer: number | null = null;
let activePlayId = 0;
let geminiTtsCooldownUntil = 0;

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

/**
 * Call synchronously inside any user click/tap handler to permanently unlock
 * Web Audio + HTMLAudio playback before async network fetches run.
 */
export function unlockTeacherAudio(): void {
  if (typeof window === 'undefined') return;
  try {
    const ctx = getOrCreateAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      // Play 1-sample silent buffer to satisfy strict iframe/iOS autoplay gates
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    }
  } catch {
    // Ignore AudioContext unlock errors
  }

  try {
    if (!sharedAudioEl) {
      sharedAudioEl = new Audio();
      sharedAudioEl.setAttribute('playsinline', 'true');
      sharedAudioEl.preload = 'auto';
    }
  } catch {
    // Ignore
  }

  if ('speechSynthesis' in window) {
    try {
      // Warm up voice list asynchronously on first click
      window.speechSynthesis.getVoices();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch {
      // Ignore
    }
  }
}

export function stopTeacherVoicePlayback() {
  activePlayId++;
  if (pendingSpeakTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(pendingSpeakTimer);
    pendingSpeakTimer = null;
  }
  if (pendingWatchdogTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(pendingWatchdogTimer);
    pendingWatchdogTimer = null;
  }
  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // ignore already stopped
    }
    activeBufferSource = null;
  }
  if (sharedAudioEl) {
    try {
      sharedAudioEl.onended = null;
      sharedAudioEl.onerror = null;
      sharedAudioEl.pause();
      sharedAudioEl.removeAttribute('src');
    } catch {
      // ignore
    }
  }
  if (activeBlobUrl) {
    try {
      URL.revokeObjectURL(activeBlobUrl);
    } catch {
      // ignore
    }
    activeBlobUrl = null;
  }
  activeUtterance = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

async function waitForSpeechVoices(timeoutMs = 250): Promise<void> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  if (window.speechSynthesis.getVoices().length > 0) return;
  await new Promise<void>((resolve) => {
    const done = () => {
      window.speechSynthesis.removeEventListener('voiceschanged', onChanged);
      resolve();
    };
    const onChanged = () => done();
    window.speechSynthesis.addEventListener('voiceschanged', onChanged);
    window.setTimeout(done, timeoutMs);
  });
}

async function playViaBrowserSpeech(opts: {
  cleanText: string;
  voiceGender: TeacherVoiceGender;
  language: 'hi' | 'en';
  playbackRate: number;
  playId: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (msg: string) => void;
}): Promise<{ engine: 'browser-speech'; voiceName: string } | null> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }

  await waitForSpeechVoices(250);
  if (opts.playId !== activePlayId) return null;

  const hadActiveSpeech = window.speechSynthesis.speaking || window.speechSynthesis.pending;
  if (hadActiveSpeech) {
    window.speechSynthesis.cancel();
    // Chrome silently drops utterances queued on the exact same tick as cancel()
    await new Promise<void>((r) => {
      pendingSpeakTimer = window.setTimeout(() => {
        pendingSpeakTimer = null;
        r();
      }, 50);
    });
  }

  if (opts.playId !== activePlayId) return null;

  const utterance = new SpeechSynthesisUtterance(opts.cleanText);
  utterance.lang = opts.language === 'hi' ? 'hi-IN' : 'en-IN';
  utterance.volume = 1;
  utterance.rate = Math.min(1.4, Math.max(0.85, opts.playbackRate));
  utterance.pitch = opts.voiceGender === 'male' ? 0.85 : 1.15;
  const matchedVoice = selectBrowserVoiceByGender(opts.voiceGender, opts.language);
  if (matchedVoice) utterance.voice = matchedVoice;

  activeUtterance = utterance;
  let started = false;

  utterance.onstart = () => {
    started = true;
    if (pendingWatchdogTimer !== null) {
      window.clearTimeout(pendingWatchdogTimer);
      pendingWatchdogTimer = null;
    }
    if (opts.playId === activePlayId) opts.onStart?.();
  };
  utterance.onend = () => {
    if (pendingWatchdogTimer !== null) {
      window.clearTimeout(pendingWatchdogTimer);
      pendingWatchdogTimer = null;
    }
    if (activeUtterance === utterance) activeUtterance = null;
    if (opts.playId === activePlayId) opts.onEnd?.();
  };
  utterance.onerror = () => {
    if (pendingWatchdogTimer !== null) {
      window.clearTimeout(pendingWatchdogTimer);
      pendingWatchdogTimer = null;
    }
    if (activeUtterance === utterance) activeUtterance = null;
    if (opts.playId === activePlayId) {
      opts.onEnd?.();
      if (!started) {
        opts.onError?.(
          opts.language === 'hi'
            ? 'ब्राउज़र वॉइस आउटपुट उपलब्ध नहीं है — कृपया आवाज़ बटन दोबारा दबाएं।'
            : 'Device voice output was unavailable. Tap Speak / Unmute to retry.'
        );
      }
    }
  };

  if (window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
  }
  window.speechSynthesis.speak(utterance);

  // Detect silent browser SpeechSynthesis drops (e.g. iframe block / no OS voices)
  pendingWatchdogTimer = window.setTimeout(() => {
    pendingWatchdogTimer = null;
    if (
      opts.playId === activePlayId &&
      !started &&
      !window.speechSynthesis.speaking &&
      !window.speechSynthesis.pending
    ) {
      opts.onEnd?.();
      opts.onError?.(
        opts.language === 'hi'
          ? 'ऑडियो सुनने के लिए स्पीकर/आवाज़ बटन पर क्लिक करें।'
          : 'Audio playback requires tapping the Speak / Voice button.'
      );
    }
  }, 1100);

  return {
    engine: 'browser-speech',
    voiceName:
      matchedVoice?.name || (opts.voiceGender === 'male' ? 'Male Device Voice' : 'Female Device Voice'),
  };
}

async function playAudioClip(
  clip: CachedAudioClip,
  playbackRate: number,
  playId: number,
  onStart?: () => void,
  onEnd?: () => void
): Promise<void> {
  const rate = Math.min(1.5, Math.max(0.75, playbackRate));

  // Primary: Play via AudioContext (survives iframe autoplay restrictions once unlocked)
  const ctx = getOrCreateAudioContext();
  if (ctx) {
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state === 'running') {
        const copy = new ArrayBuffer(clip.bytes.byteLength);
        new Uint8Array(copy).set(clip.bytes);
        const audioBuffer = await ctx.decodeAudioData(copy);
        if (playId !== activePlayId) return;

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = rate;
        source.connect(ctx.destination);
        activeBufferSource = source;

        onStart?.();
        source.onended = () => {
          if (activeBufferSource === source) activeBufferSource = null;
          if (playId === activePlayId) onEnd?.();
        };
        source.start(0);
        return;
      }
    } catch {
      // Fall through to HTMLAudioElement playback
    }
  }

  // Fallback: Play via shared HTMLAudioElement + ObjectURL
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.setAttribute('playsinline', 'true');
  }
  const copy = new Uint8Array(clip.bytes.byteLength);
  copy.set(clip.bytes);
  const blob = new Blob([copy], { type: clip.mimeType || 'audio/wav' });
  const blobUrl = URL.createObjectURL(blob);
  if (activeBlobUrl) {
    try {
      URL.revokeObjectURL(activeBlobUrl);
    } catch {
      // ignore
    }
  }
  activeBlobUrl = blobUrl;

  const audio = sharedAudioEl;
  audio.src = blobUrl;
  audio.playbackRate = rate;
  audio.volume = 1;

  audio.onended = () => {
    if (activeBlobUrl === blobUrl) {
      URL.revokeObjectURL(blobUrl);
      activeBlobUrl = null;
    }
    if (playId === activePlayId) onEnd?.();
  };
  audio.onerror = () => {
    if (activeBlobUrl === blobUrl) {
      URL.revokeObjectURL(blobUrl);
      activeBlobUrl = null;
    }
    if (playId === activePlayId) onEnd?.();
  };

  onStart?.();
  await audio.play();
}

export async function speakAsTeacher(options: SpeakTeacherOptions): Promise<{
  engine: 'gemini-tts' | 'browser-speech';
  voiceName: string;
}> {
  const {
    text,
    voiceGender,
    language,
    playbackRate = 1,
    signal,
    onStart,
    onEnd,
    onError,
  } = options;

  const cleanText = text.trim();
  if (!cleanText) {
    onEnd?.();
    return { engine: 'gemini-tts', voiceName: voiceGender === 'male' ? 'Charon' : 'Kore' };
  }

  stopTeacherVoicePlayback();
  const playId = ++activePlayId;
  const cacheKey = `${voiceGender}:${language}:${cleanText}`;

  try {
    let cached = ttsAudioCache.get(cacheKey);
    if (!cached) {
      if (Date.now() < geminiTtsCooldownUntil) {
        const spoken = await playViaBrowserSpeech({
          cleanText,
          voiceGender,
          language,
          playbackRate,
          playId,
          onStart,
          onEnd,
          onError,
        });
        if (spoken) return spoken;
      }

      const { data } = await fetchJsonWithRetry<{
        audioBase64?: string | null;
        mimeType?: string;
        voiceName?: string;
        fallbackToBrowserSpeech?: boolean;
        quotaExhausted?: boolean;
        retryAfterSec?: number;
        message?: string;
      }>(
        '/api/ai/tts',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cleanText, voiceGender, language }),
          signal,
        },
        {
          maxRetries: 0,
        }
      );

      if (playId !== activePlayId || signal?.aborted) {
        return { engine: 'gemini-tts', voiceName: data.voiceName || 'Kore' };
      }

      if (data.fallbackToBrowserSpeech || data.quotaExhausted || !data.audioBase64) {
        if (data.quotaExhausted) {
          const cooldownMs = Math.min(
            6 * 3600_000,
            Math.max(60_000, (data.retryAfterSec || 300) * 1000)
          );
          geminiTtsCooldownUntil = Date.now() + cooldownMs;
        }
        const spoken = await playViaBrowserSpeech({
          cleanText,
          voiceGender,
          language,
          playbackRate,
          playId,
          onStart,
          onEnd,
          onError,
        });
        if (spoken) {
          if (data.message) onError?.(data.message);
          return spoken;
        }
        throw new Error(data.message || 'Voice synthesis did not return audio.');
      }

      const bytes = base64ToBytes(data.audioBase64);
      cached = {
        bytes,
        mimeType: data.mimeType || 'audio/wav',
        voiceName: data.voiceName || (voiceGender === 'male' ? 'Charon' : 'Kore'),
      };
      if (ttsAudioCache.size > 40) {
        const firstKey = ttsAudioCache.keys().next().value;
        if (firstKey) ttsAudioCache.delete(firstKey);
      }
      ttsAudioCache.set(cacheKey, cached);
    }

    if (playId !== activePlayId || signal?.aborted) {
      return { engine: 'gemini-tts', voiceName: cached.voiceName };
    }

    await playAudioClip(cached, playbackRate, playId, onStart, onEnd);
    return { engine: 'gemini-tts', voiceName: cached.voiceName };
  } catch (err: any) {
    if (signal?.aborted || err?.name === 'AbortError') {
      onEnd?.();
      throw err;
    }

    if (err?.status === 429 || err?.code === 'QUOTA_EXCEEDED') {
      const retryMs = Math.max(60_000, (err?.retryAfterSec || 300) * 1000);
      geminiTtsCooldownUntil = Date.now() + Math.min(6 * 3600_000, retryMs);
    }

    const isAutoplayBlocked =
      err?.name === 'NotAllowedError' ||
      String(err?.message || '').toLowerCase().includes('user didn\'t interact') ||
      String(err?.message || '').toLowerCase().includes('notallowed');

    const errMsg = isAutoplayBlocked
      ? language === 'hi'
        ? 'आवाज़ सुनने के लिए "आवाज़ / सुनें" बटन पर टैप करें।'
        : 'Tap "Speak / Enable Voice" once to allow browser audio playback.'
      : err?.message ||
        (language === 'hi'
          ? 'AI शिक्षक आवाज़ चलाने में समस्या आई।'
          : 'Could not play AI teacher voice.');

    // If audio was blocked strictly due to browser autoplay, do NOT call speechSynthesis blindly;
    // surface the one-tap unlock prompt cleanly. Otherwise attempt browser speech fallback.
    if (!isAutoplayBlocked) {
      try {
        const spoken = await playViaBrowserSpeech({
          cleanText,
          voiceGender,
          language,
          playbackRate,
          playId,
          onStart,
          onEnd,
          onError,
        });
        if (spoken) {
          onError?.(errMsg);
          return spoken;
        }
      } catch {
        // Fall through
      }
    }

    onError?.(errMsg);
    onEnd?.();
    throw err;
  }
}
