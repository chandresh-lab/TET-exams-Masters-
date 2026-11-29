import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  MicOff,
  Search,
  Video,
  ImagePlus,
  Sparkles,
  ExternalLink,
  Volume2,
  Send,
  Download,
  AlertCircle,
  Loader2,
  Radio,
  Trash2,
  Clock,
  SlidersHorizontal,
  ShieldAlert,
  Play,
  Square,
  Layers,
  RefreshCw,
  Camera,
  UserCheck,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { DropdownOption, SelectDropdown } from './DropdownMenu';
import { AaravBrandLogo } from './AaravBrandLogo';
import { CircularAvatar } from './CircularAvatar';
import aiTeacherMentorImg from '../assets/images/ai_teacher_mentor_1795312691757.jpg';
import heroClassroomImg from '../assets/images/hero_indian_classroom_1795312691662.jpg';
import {
  AnimationStyle,
  ConceptStoryboard,
  drawStoryboardFrame,
  getCanvasDimensions,
  renderStoryboardToWebM,
} from '../utils/storyboardVideoRenderer';
import { ClientAIError, fetchJsonWithRetry } from '../utils/aiRetry';
import {
  loadTeacherStudioPrefs,
  processTeacherPhotoUpload,
  saveTeacherStudioPrefs,
  TEACHER_PREFS_UPDATED_EVENT,
  TeacherStudioPrefs,
} from '../utils/teacherStudioPrefs';
import {
  speakAsTeacher,
  stopTeacherVoicePlayback,
  unlockTeacherAudio,
} from '../utils/teacherVoicePlayer';

function formatClockSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const StoryboardCanvasPlayer: React.FC<{
  storyboard: ConceptStoryboard;
  sourceImageDataUrl?: string | null;
  teacherPrefs: TeacherStudioPrefs;
  language: 'hi' | 'en';
  jumpToSceneIdx?: number | null;
  suppressAutoVoice?: boolean;
}> = ({
  storyboard,
  sourceImageDataUrl,
  teacherPrefs,
  language,
  jumpToSceneIdx,
  suppressAutoVoice = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dims = getCanvasDimensions(storyboard.aspectRatio, storyboard.resolution, false);
  const totalSec = Math.max(3, storyboard.durationSec || 30);

  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [voiceoverEnabled, setVoiceoverEnabled] = useState(true);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);

  const elapsedRef = useRef(0);
  const lastFrameTsRef = useRef<number | null>(null);
  const lastSpokenSceneRef = useRef<number>(-1);
  const uploadedImgRef = useRef<HTMLImageElement | null>(null);
  const teacherPhotoImgRef = useRef<HTMLImageElement | null>(null);
  const sceneVoiceAbortRef = useRef<AbortController | null>(null);

  const getSceneIndexAtTime = (sec: number): number => {
    let acc = 0;
    for (let i = 0; i < storyboard.scenes.length; i++) {
      const dur = Math.max(1, storyboard.scenes[i].durationSec || totalSec / storyboard.scenes.length);
      if (sec <= acc + dur || i === storyboard.scenes.length - 1) return i;
      acc += dur;
    }
    return 0;
  };

  const getSceneStartTime = (idx: number): number => {
    let acc = 0;
    for (let i = 0; i < idx && i < storyboard.scenes.length; i++) {
      acc += Math.max(1, storyboard.scenes[i].durationSec || totalSec / storyboard.scenes.length);
    }
    return acc;
  };

  const currentSceneIdx = getSceneIndexAtTime(elapsedSec);

  const speakSceneByIndex = (idx: number) => {
    const sc = storyboard.scenes[idx];
    if (!sc) return;
    lastSpokenSceneRef.current = idx;
    sceneVoiceAbortRef.current?.abort();
    const ac = new AbortController();
    sceneVoiceAbortRef.current = ac;
    const text = `${sc.heading}. ${sc.teacherSpeech || sc.caption}`;
    void speakAsTeacher({
      text,
      voiceGender: teacherPrefs.voiceGender,
      language,
      playbackRate,
      signal: ac.signal,
      onStart: () => {
        setVoiceNotice(null);
        setVoiceSpeaking(true);
      },
      onEnd: () => {
        setVoiceSpeaking(false);
      },
      onError: (msg) => {
        setVoiceNotice(msg);
        setVoiceSpeaking(false);
      },
    }).catch(() => {
      setVoiceSpeaking(false);
    });
  };

  useEffect(() => {
    if (jumpToSceneIdx !== null && jumpToSceneIdx !== undefined && jumpToSceneIdx >= 0) {
      const targetSec = getSceneStartTime(jumpToSceneIdx);
      elapsedRef.current = targetSec;
      setElapsedSec(targetSec);
      lastSpokenSceneRef.current = -1;
      setVoiceNotice(null);
      setIsPlaying(true);
    }
  }, [jumpToSceneIdx]);

  useEffect(() => {
    elapsedRef.current = 0;
    setElapsedSec(0);
    setIsPlaying(true);
    lastSpokenSceneRef.current = -1;
    setVoiceNotice(null);
    setVoiceSpeaking(false);
  }, [storyboard]);

  useEffect(() => {
    uploadedImgRef.current = null;
    if (sourceImageDataUrl) {
      const img = new Image();
      img.onload = () => {
        uploadedImgRef.current = img;
      };
      img.src = sourceImageDataUrl;
    }
  }, [sourceImageDataUrl]);

  useEffect(() => {
    teacherPhotoImgRef.current = null;
    if (teacherPrefs.teacherPhotoDataUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        teacherPhotoImgRef.current = img;
      };
      img.src = teacherPrefs.teacherPhotoDataUrl;
    }
  }, [teacherPrefs.teacherPhotoDataUrl]);

  // Stop scene narration cleanly ONLY when muted, paused, or full-script speech takes over
  useEffect(() => {
    if (!voiceoverEnabled || !isPlaying || suppressAutoVoice) {
      sceneVoiceAbortRef.current?.abort();
      if (!suppressAutoVoice) {
        stopTeacherVoicePlayback();
      }
      lastSpokenSceneRef.current = -1;
      setVoiceSpeaking(false);
    }
  }, [voiceoverEnabled, isPlaying, suppressAutoVoice]);

  // Synchronized Gemini Male/Female Teacher Voiceover ONLY when active chapter changes
  useEffect(() => {
    if (!voiceoverEnabled || !isPlaying || suppressAutoVoice) {
      return;
    }
    if (currentSceneIdx !== lastSpokenSceneRef.current) {
      speakSceneByIndex(currentSceneIdx);
    }
  }, [
    currentSceneIdx,
    voiceoverEnabled,
    isPlaying,
    suppressAutoVoice,
    playbackRate,
    language,
    storyboard,
    teacherPrefs.voiceGender,
  ]);

  useEffect(() => {
    return () => {
      sceneVoiceAbortRef.current?.abort();
      stopTeacherVoicePlayback();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    lastFrameTsRef.current = performance.now();

    const loop = (now: number) => {
      const prevTs = lastFrameTsRef.current ?? now;
      const dt = Math.min(0.1, Math.max(0, (now - prevTs) / 1000));
      lastFrameTsRef.current = now;

      if (isPlaying) {
        const nextSec = elapsedRef.current + dt * playbackRate;
        if (nextSec >= totalSec) {
          elapsedRef.current = 0;
          lastSpokenSceneRef.current = -1;
        } else {
          elapsedRef.current = nextSec;
        }
        setElapsedSec(elapsedRef.current);
      }

      drawStoryboardFrame(ctx, dims.width, dims.height, storyboard, elapsedRef.current, uploadedImgRef.current, {
        isPlaying,
        teacherPhotoImg: teacherPhotoImgRef.current,
        voiceGender: teacherPrefs.voiceGender,
        teacherName: teacherPrefs.teacherName,
      });
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [storyboard, dims.width, dims.height, isPlaying, playbackRate, totalSec, teacherPrefs.voiceGender, teacherPrefs.teacherName]);

  return (
    <div className="space-y-3 w-full">
      <div className="relative rounded-2xl bg-slate-950 border border-tm-border shadow-xl p-2 sm:p-2.5">
        <div className="rounded-xl overflow-hidden bg-slate-950">
          <canvas
            ref={canvasRef}
            width={dims.width}
            height={dims.height}
            onClick={() => {
              unlockTeacherAudio();
              setIsPlaying((p) => !p);
            }}
            className="w-full max-h-[410px] object-contain cursor-pointer block mx-auto"
          />
        </div>
      </div>

      {/* Classroom Video Transport Controls */}
      <div className="bg-tm-bg border border-tm-border rounded-2xl p-3 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              unlockTeacherAudio();
              setIsPlaying((p) => !p);
            }}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-9 h-9 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg flex items-center justify-center shrink-0 font-black transition-transform active:scale-95"
          >
            {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          </button>

          <input
            type="range"
            min={0}
            max={totalSec}
            step={0.1}
            value={Math.min(totalSec, elapsedSec)}
            onPointerDown={() => unlockTeacherAudio()}
            onChange={(e) => {
              unlockTeacherAudio();
              const v = Number(e.target.value);
              elapsedRef.current = v;
              setElapsedSec(v);
              lastSpokenSceneRef.current = -1;
            }}
            className="flex-1 accent-blue-600 cursor-pointer"
          />

          <span className="px-2 py-0.5 rounded-md bg-tm-surface border border-tm-border text-[10px] font-black tracking-wider uppercase text-tm-accent shrink-0">
            {language === 'hi'
              ? `अध्याय ${currentSceneIdx + 1}/${storyboard.scenes.length}`
              : `Ch ${currentSceneIdx + 1}/${storyboard.scenes.length}`}
          </span>

          <span className="text-[11px] font-mono font-bold text-tm-text-soft tabular-nums shrink-0">
            {formatClockSeconds(elapsedSec)} / {formatClockSeconds(totalSec)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentSceneIdx === 0}
              onClick={() => {
                unlockTeacherAudio();
                const target = getSceneStartTime(Math.max(0, currentSceneIdx - 1));
                elapsedRef.current = target;
                setElapsedSec(target);
                lastSpokenSceneRef.current = -1;
              }}
              className="px-2.5 py-1 rounded-lg bg-tm-surface border border-tm-border text-tm-text-soft hover:text-tm-text disabled:opacity-40 font-bold text-[11px]"
            >
              ← {language === 'hi' ? 'पिछला दृश्य' : 'Prev Scene'}
            </button>
            <button
              type="button"
              disabled={currentSceneIdx >= storyboard.scenes.length - 1}
              onClick={() => {
                unlockTeacherAudio();
                const target = getSceneStartTime(Math.min(storyboard.scenes.length - 1, currentSceneIdx + 1));
                elapsedRef.current = target;
                setElapsedSec(target);
                lastSpokenSceneRef.current = -1;
              }}
              className="px-2.5 py-1 rounded-lg bg-tm-surface border border-tm-border text-tm-text-soft hover:text-tm-text disabled:opacity-40 font-bold text-[11px]"
            >
              {language === 'hi' ? 'अगला दृश्य' : 'Next Scene'} →
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                unlockTeacherAudio();
                setVoiceNotice(null);
                setVoiceoverEnabled((v) => {
                  const next = !v;
                  if (next) {
                    lastSpokenSceneRef.current = -1;
                  }
                  return next;
                });
              }}
              className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] flex items-center gap-1 transition-colors ${
                voiceoverEnabled
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/50'
                  : 'bg-tm-surface text-tm-text-soft border-tm-border hover:text-tm-text'
              }`}
            >
              <Volume2 className={`w-3.5 h-3.5 ${voiceSpeaking ? 'animate-pulse' : ''}`} />
              <span>
                {voiceoverEnabled
                  ? language === 'hi'
                    ? `शिक्षक आवाज़ (${teacherPrefs.voiceGender === 'male' ? 'पुरुष' : 'महिला'}): चालू`
                    : `Teacher Voice (${teacherPrefs.voiceGender === 'male' ? 'Male' : 'Female'}): ON`
                  : language === 'hi'
                  ? 'AI शिक्षक आवाज़ सुनें'
                  : 'Auto Teacher Voice'}
              </span>
            </button>

            <div className="inline-flex items-center bg-tm-surface border border-tm-border rounded-lg p-0.5 text-[11px]">
              {[0.75, 1, 1.25, 1.5].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => {
                    unlockTeacherAudio();
                    setPlaybackRate(spd);
                  }}
                  className={`px-2 py-0.5 rounded-md font-bold transition-colors ${
                    playbackRate === spd
                      ? 'bg-tm-accent text-tm-accent-fg'
                      : 'text-tm-text-muted hover:text-tm-text'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>
        </div>

        {voiceNotice && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-500/10 border border-amber-500/40 rounded-xl px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200 font-semibold">
            <span>{voiceNotice}</span>
            <button
              type="button"
              onClick={() => {
                unlockTeacherAudio();
                setVoiceNotice(null);
                setVoiceoverEnabled(true);
                setIsPlaying(true);
                speakSceneByIndex(currentSceneIdx);
              }}
              className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] shrink-0"
            >
              {language === 'hi' ? 'आवाज़ चालू करें' : 'Enable / Replay Voice'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

interface TranscriptEntry {
  id: string;
  role: 'user' | 'tutor';
  text: string;
}

interface SearchSource {
  title: string;
  uri: string;
}

function floatTo16BitPCMBase64(float32Array: Float32Array): string {
  const int16 = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32Array[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64PCMToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer, 0, Math.floor(bytes.byteLength / 2));
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

async function optimizeImageForVideoUpload(file: File): Promise<{
  dataUrl: string;
  base64: string;
  mimeType: string;
}> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image.'));
      el.src = rawDataUrl;
    });

    const maxEdge = 1280;
    const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round((img.width || 1) * scale));
    const targetH = Math.max(1, Math.round((img.height || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const outputMime = 'image/jpeg';
      const optimizedUrl = canvas.toDataURL(outputMime, 0.88);
      const commaIndex = optimizedUrl.indexOf(',');
      return {
        dataUrl: optimizedUrl,
        base64: commaIndex >= 0 ? optimizedUrl.slice(commaIndex + 1) : optimizedUrl,
        mimeType: outputMime,
      };
    }
  } catch {
    // Fall back cleanly to original dataUrl if canvas optimization fails
  }

  const commaIndex = rawDataUrl.indexOf(',');
  return {
    dataUrl: rawDataUrl,
    base64: commaIndex >= 0 ? rawDataUrl.slice(commaIndex + 1) : rawDataUrl,
    mimeType: file.type || 'image/png',
  };
}

function formatClientVideoError(rawErr: string, code: string | null, language: 'hi' | 'en'): string {
  const trimmed = (rawErr || '').trim();
  const lower = trimmed.toLowerCase();

  if (
    code === 'SERVICE_UNAVAILABLE' ||
    lower.includes('"code":503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  ) {
    return language === 'hi'
      ? 'AI सर्वर पर अभी अस्थायी रूप से अधिक ट्रैफ़िक (503 High Demand) है। यह समस्या कुछ सेकंड में ठीक हो जाती है — कृपया "पुनः प्रयास करें" दबाएँ।'
      : 'AI servers are experiencing temporary high demand (503). Traffic spikes usually clear within seconds — please tap Retry.';
  }

  if (
    code === 'QUOTA_EXCEEDED' ||
    lower.includes('"code":429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota')
  ) {
    return language === 'hi'
      ? 'AI मॉडल की अस्थायी कोटा सीमा (429) पूरी हो गई है। स्वचालित पुनः प्रयास के बाद भी सर्वर व्यस्त है — कृपया कुछ सेकंड बाद "पुनः प्रयास करें" दबाएँ।'
      : 'Free-tier API quota limit reached (429) even after automatic backoff retries. Please wait a few seconds and tap Retry.';
  }

  if (code === 'TIMEOUT' || lower.includes('timed out') || lower.includes('timeout')) {
    return language === 'hi'
      ? 'वीडियो विश्लेषण में समय सीमा समाप्त हो गई। कृपया पुनः प्रयास करें या छोटी छवि का उपयोग करें।'
      : 'The AI request timed out under current load. Please tap Retry or use a smaller diagram.';
  }

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      const msg = parsed?.error?.message || parsed?.message;
      if (typeof msg === 'string' && msg.trim()) {
        return msg.trim();
      }
    } catch {
      // ignore JSON parse errors
    }
  }

  return trimmed || (language === 'hi' ? 'कॉन्सेप्ट वीडियो बनाने में त्रुटि हुई।' : 'Failed to generate concept video.');
}

export const AIStudioView: React.FC = () => {
  const { language } = useLanguage();
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'voice' | 'search' | 'video'>('voice');
  const [teacherPrefs, setTeacherPrefs] = useState<TeacherStudioPrefs>(() => loadTeacherStudioPrefs());

  useEffect(() => {
    const onUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<TeacherStudioPrefs>).detail;
      setTeacherPrefs(detail || loadTeacherStudioPrefs());
    };
    window.addEventListener(TEACHER_PREFS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(TEACHER_PREFS_UPDATED_EVENT, onUpdated);
  }, []);

  // ---------------------------------------------------------------------------
  // 1. LIVE VOICE TUTOR STATE (gemini-3.8-live via /api/live-ws)
  // ---------------------------------------------------------------------------
  const [voiceStatus, setVoiceStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceTextInput, setVoiceTextInput] = useState('');
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [isTutorSpeaking, setIsTutorSpeaking] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const isLiveRef = useRef(false);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const stopPlaybackQueue = () => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // Ignore already stopped sources
      }
    });
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    setIsTutorSpeaking(false);
  };

  const stopVoiceSession = () => {
    isLiveRef.current = false;
    stopPlaybackQueue();

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }
    setVoiceStatus('idle');
    setIsTutorSpeaking(false);
  };

  useEffect(() => {
    return () => {
      stopVoiceSession();
      pollingCancelRef.current = true;
      renderAbortRef.current?.abort();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const appendTranscript = (role: 'user' | 'tutor', textChunk: string) => {
    if (!textChunk) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role) {
        const updated = [...prev];
        updated[updated.length - 1] = {
          ...last,
          text: `${last.text}${textChunk}`,
        };
        return updated;
      }
      return [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role,
          text: textChunk,
        },
      ];
    });
  };

  const scheduleAudioChunk = (base64Pcm: string) => {
    const outCtx = outputCtxRef.current;
    if (!outCtx) return;

    if (outCtx.state === 'suspended') {
      outCtx.resume().catch(() => {});
    }

    const float32 = base64PCMToFloat32(base64Pcm);
    if (float32.length === 0) return;

    const audioBuffer = outCtx.createBuffer(1, float32.length, 24000);
    audioBuffer.getChannelData(0).set(float32);

    const source = outCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(outCtx.destination);

    const now = outCtx.currentTime;
    const startAt = Math.max(now, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.add(source);
    setIsTutorSpeaking(true);

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        setIsTutorSpeaking(false);
      }
    };
  };

  const startVoiceSession = async () => {
    unlockTeacherAudio();
    setVoiceError(null);
    setVoiceStatus('connecting');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          language === 'hi'
            ? 'आपके ब्राउज़र में माइक्रोफ़ोन एक्सेस उपलब्ध नहीं है।'
            : 'Microphone capture is not supported in this browser.'
        );
      }

      // Create & resume output AudioContext synchronously in the click stack before getUserMedia prompt
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      outputCtxRef.current = outputCtx;
      if (outputCtx.state === 'suspended') {
        void outputCtx.resume().catch(() => {});
      }
      nextStartTimeRef.current = outputCtx.currentTime;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      inputCtxRef.current = inputCtx;

      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(
        `${wsProtocol}//${window.location.host}/api/live-ws?lang=${language}&voice=${teacherPrefs.voiceGender}`
      );
      wsRef.current = ws;

      ws.onopen = () => {
        isLiveRef.current = true;
        setVoiceStatus('live');

        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (event) => {
          if (!isLiveRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
            return;
          }
          const samples = event.inputBuffer.getChannelData(0);
          const base64Audio = floatTo16BitPCMBase64(samples);
          wsRef.current.send(JSON.stringify({ type: 'audio', data: base64Audio }));
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type: string;
            data?: string;
            text?: string;
            message?: string;
          };

          if (msg.type === 'audio' && msg.data) {
            scheduleAudioChunk(msg.data);
          } else if (msg.type === 'input_transcript' && msg.text) {
            appendTranscript('user', msg.text);
          } else if (msg.type === 'output_transcript' && msg.text) {
            appendTranscript('tutor', msg.text);
          } else if (msg.type === 'interrupted') {
            stopPlaybackQueue();
          } else if (msg.type === 'error') {
            setVoiceError(msg.message || 'Voice session error.');
            setVoiceStatus('error');
          } else if (msg.type === 'closed' && isLiveRef.current) {
            stopVoiceSession();
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onerror = () => {
        setVoiceError(
          language === 'hi'
            ? 'लाइव वॉइस सर्वर से कनेक्ट नहीं हो सका।'
            : 'Unable to connect to live voice tutor server.'
        );
        stopVoiceSession();
        setVoiceStatus('error');
      };

      ws.onclose = () => {
        if (isLiveRef.current) {
          stopVoiceSession();
        }
      };
    } catch (err: any) {
      stopVoiceSession();
      setVoiceError(err?.message || 'Microphone permission denied.');
      setVoiceStatus('error');
    }
  };

  const sendVoiceTextPrompt = (textToSend?: string) => {
    const clean = (textToSend ?? voiceTextInput).trim();
    if (!clean || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'text', text: clean }));
    appendTranscript('user', `${clean}\n`);
    if (!textToSend) setVoiceTextInput('');
  };

  // ---------------------------------------------------------------------------
  // 2. LIVE EXAM SEARCH GROUNDING STATE (gemini-4-hydrogen + googleSearch)
  // ---------------------------------------------------------------------------
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchRetryNotice, setSearchRetryNotice] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchAnswer, setSearchAnswer] = useState<string | null>(null);
  const [searchSources, setSearchSources] = useState<SearchSource[]>([]);

  const handleRunSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? searchQuery).trim();
    if (!q) return;
    if (overrideQuery) setSearchQuery(overrideQuery);
    setSearchLoading(true);
    setSearchRetryNotice(null);
    setSearchError(null);
    setSearchAnswer(null);
    setSearchSources([]);

    try {
      const { data } = await fetchJsonWithRetry<{
        text?: string;
        sources?: SearchSource[];
      }>(
        '/api/ai/search',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: q, language }),
        },
        {
          maxRetries: 2,
          baseDelayMs: 1200,
          factor: 2,
          maxDelayMs: 7000,
          onRetry: ({ attempt, maxRetries, delayMs, status }) => {
            const sec = Math.max(1, Math.ceil(delayMs / 1000));
            setSearchRetryNotice(
              language === 'hi'
                ? `AI सेवा व्यस्त है (${status}) — ${sec} सेकंड में स्वतः पुनः प्रयास (${attempt}/${maxRetries})...`
                : `AI service temporarily busy (${status}) — retrying automatically in ${sec}s (${attempt}/${maxRetries})...`
            );
          },
        }
      );
      setSearchRetryNotice(null);
      setSearchAnswer(data.text || '');
      setSearchSources(Array.isArray(data.sources) ? data.sources : []);
    } catch (err: any) {
      setSearchRetryNotice(null);
      setSearchError(err?.message || 'Unable to fetch grounded search results.');
    } finally {
      setSearchLoading(false);
    }
  };

  // ---------------------------------------------------------------------------
  // 3. CONCEPT VIDEO STUDIO STATE (100% Free-Tier Cartoon & Diagram Video Studio)
  // ---------------------------------------------------------------------------
  const videoEngine = 'free' as const;
  const [videoStyle, setVideoStyle] = useState<AnimationStyle>('cartoon-teacher');
  const [videoMode, setVideoMode] = useState<'text' | 'image'>('text');
  const [videoPrompt, setVideoPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [videoDuration, setVideoDuration] = useState<'15s' | '30s' | '45s' | '60s' | '120s'>('30s');
  const [videoResolution, setVideoResolution] = useState<'360p' | '720p' | '1080p'>('720p');
  const [sourceImageDataUrl, setSourceImageDataUrl] = useState<string | null>(null);
  const [sourceImageBase64, setSourceImageBase64] = useState<string | null>(null);
  const [sourceImageMime, setSourceImageMime] = useState<string>('image/png');
  const [videoLoading, setVideoLoading] = useState(false);
  const [exportingWebM, setExportingWebM] = useState(false);
  const [videoPhase, setVideoPhase] = useState<'idle' | 'submitting' | 'rendering' | 'finalizing'>('idle');
  const [videoRetryNotice, setVideoRetryNotice] = useState<string | null>(null);
  const [videoRenderPct, setVideoRenderPct] = useState<number>(0);
  const [videoElapsedSec, setVideoElapsedSec] = useState(0);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoErrorCode, setVideoErrorCode] = useState<string | null>(null);
  const [freeFallbackNotice, setFreeFallbackNotice] = useState<string | null>(null);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [generatedMimeType, setGeneratedMimeType] = useState<string>('video/webm');
  const [generatedStoryboard, setGeneratedStoryboard] = useState<ConceptStoryboard | null>(null);
  const [canvasFallbackActive, setCanvasFallbackActive] = useState(false);
  const [jumpSceneIdx, setJumpSceneIdx] = useState<number | null>(null);
  const [isSpeakingStoryboard, setIsSpeakingStoryboard] = useState(false);
  const [scriptVoiceNotice, setScriptVoiceNotice] = useState<string | null>(null);
  const pollingCancelRef = useRef(false);
  const renderAbortRef = useRef<AbortController | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  const fullScriptAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      fullScriptAbortRef.current?.abort();
      renderAbortRef.current?.abort();
      stopTeacherVoicePlayback();
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!videoLoading) {
      setVideoElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setVideoElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [videoLoading]);

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setVideoError(
        language === 'hi'
          ? 'कृपया 12MB से छोटी छवि चुनें।'
          : 'Please choose an image smaller than 12MB.'
      );
      return;
    }
    setVideoError(null);
    setVideoErrorCode(null);
    try {
      const optimized = await optimizeImageForVideoUpload(file);
      setSourceImageDataUrl(optimized.dataUrl);
      setSourceImageMime(optimized.mimeType);
      setSourceImageBase64(optimized.base64);
    } catch {
      setVideoError(
        language === 'hi'
          ? 'छवि लोड नहीं हो सकी। कृपया दूसरी PNG या JPG छवि चुनें।'
          : 'Could not read that image. Please choose another PNG or JPG file.'
      );
    }
  };

  const handleCancelVideoGeneration = () => {
    pollingCancelRef.current = true;
    renderAbortRef.current?.abort();
    setVideoLoading(false);
    setVideoPhase('idle');
    setVideoRetryNotice(null);
    setVideoRenderPct(0);
  };

  const applyPlayableVideoResponse = (data: {
    dataBase64?: string | null;
    mimeType?: string;
    uri?: string | null;
  }) => {
    if (data.dataBase64) {
      setGeneratedMimeType(data.mimeType || 'video/mp4');
      setGeneratedVideoUrl(`data:${data.mimeType || 'video/mp4'};base64,${data.dataBase64}`);
      return true;
    }
    if (data.uri) {
      setGeneratedMimeType(data.mimeType || 'video/mp4');
      setGeneratedVideoUrl(data.uri);
      return true;
    }
    return false;
  };

  const toggleSpeakStoryboard = () => {
    unlockTeacherAudio();
    if (!generatedStoryboard) return;
    if (isSpeakingStoryboard) {
      fullScriptAbortRef.current?.abort();
      stopTeacherVoicePlayback();
      setIsSpeakingStoryboard(false);
      setScriptVoiceNotice(null);
      return;
    }
    fullScriptAbortRef.current?.abort();
    const ac = new AbortController();
    fullScriptAbortRef.current = ac;
    setScriptVoiceNotice(null);

    const scriptText = [
      generatedStoryboard.title,
      ...generatedStoryboard.scenes.map((s) => `${s.heading}. ${s.teacherSpeech || s.caption}`),
    ].join('. ');

    setIsSpeakingStoryboard(true);
    void speakAsTeacher({
      text: scriptText,
      voiceGender: teacherPrefs.voiceGender,
      language,
      signal: ac.signal,
      onStart: () => {
        setScriptVoiceNotice(null);
        setIsSpeakingStoryboard(true);
      },
      onEnd: () => setIsSpeakingStoryboard(false),
      onError: (msg) => {
        setScriptVoiceNotice(msg);
      },
    }).catch(() => {
      setIsSpeakingStoryboard(false);
    });
  };

  const handleTeacherPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processTeacherPhotoUpload(file);
      const next = saveTeacherStudioPrefs({ teacherPhotoDataUrl: processed });
      setTeacherPrefs(next);
    } catch {
      setVideoError(
        language === 'hi'
          ? 'शिक्षक फोटो लोड नहीं हो सकी। कृपया JPG या PNG चुनें।'
          : 'Could not load teacher photo. Please pick a PNG or JPG image.'
      );
    }
  };

  const handleExportStoryboardWebM = async () => {
    if (!generatedStoryboard || exportingWebM) return;
    renderAbortRef.current?.abort();
    const controller = new AbortController();
    renderAbortRef.current = controller;
    setExportingWebM(true);
    setVideoRenderPct(0);
    setVideoError(null);
    try {
      const rendered = await renderStoryboardToWebM({
        storyboard: generatedStoryboard,
        sourceImageDataUrl: videoMode === 'image' ? sourceImageDataUrl : null,
        teacherPhotoDataUrl: teacherPrefs.teacherPhotoDataUrl,
        voiceGender: teacherPrefs.voiceGender,
        teacherName: teacherPrefs.teacherName,
        onProgress: (pct) => setVideoRenderPct(pct),
        signal: controller.signal,
      });
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
      blobUrlRef.current = rendered.blobUrl;
      setGeneratedMimeType(rendered.mimeType);
      setGeneratedVideoUrl(rendered.blobUrl);
    } catch (renderErr: any) {
      if (renderErr?.message !== 'Cancelled' && renderErr?.name !== 'AbortError') {
        setVideoError(renderErr?.message || 'Unable to export WebM video in this browser.');
      }
    } finally {
      setExportingWebM(false);
      setVideoRenderPct(0);
    }
  };

  const runVideoGeneration = async () => {
    setVideoError(null);
    setVideoErrorCode(null);
    setVideoRetryNotice(null);

    if (videoMode === 'image' && !sourceImageBase64) {
      setVideoError(
        language === 'hi'
          ? 'कृपया एनिमेट करने के लिए एक चित्र या आरेख अपलोड करें।'
          : 'Please upload an image or classroom diagram to animate.'
      );
      return;
    }
    if (!videoPrompt.trim() && videoMode === 'text') {
      setVideoError(
        language === 'hi'
          ? 'कृपया वीडियो बनाने के लिए विषय या प्रॉम्प्ट लिखें।'
          : 'Please enter a concept prompt to generate a video.'
      );
      return;
    }

    pollingCancelRef.current = false;
    renderAbortRef.current?.abort();
    const requestController = new AbortController();
    renderAbortRef.current = requestController;

    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    fullScriptAbortRef.current?.abort();
    stopTeacherVoicePlayback();
    setIsSpeakingStoryboard(false);
    setScriptVoiceNotice(null);

    setVideoLoading(true);
    setExportingWebM(false);
    setVideoPhase('submitting');
    setVideoRenderPct(0);
    setFreeFallbackNotice(null);
    setGeneratedVideoUrl(null);
    setGeneratedStoryboard(null);
    setCanvasFallbackActive(false);
    setJumpSceneIdx(null);

    let capturedCode: string | null = null;
    try {
      const { status: resStatus, data } = await fetchJsonWithRetry<any>(
        '/api/ai/video',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: videoPrompt.trim(),
            aspectRatio,
            duration: videoDuration,
            resolution: videoResolution,
            language,
            engine: videoEngine,
            visualStyle: videoStyle,
            imageBase64: videoMode === 'image' ? sourceImageBase64 : undefined,
            imageMimeType: videoMode === 'image' ? sourceImageMime : undefined,
          }),
        },
        {
          maxRetries: 2,
          baseDelayMs: 1400,
          factor: 2,
          maxDelayMs: 8000,
          signal: requestController.signal,
          onRetry: ({ attempt, maxRetries, delayMs, status }) => {
            const sec = Math.max(1, Math.ceil(delayMs / 1000));
            setVideoRetryNotice(
              language === 'hi'
                ? `AI सेवा पर अधिक ट्रैफ़िक (${status}) — ${sec} सेकंड में स्वतः पुनः प्रयास (${attempt}/${maxRetries})...`
                : `AI service temporarily busy (${status}) — retrying with backoff in ${sec}s (${attempt}/${maxRetries})...`
            );
          },
        }
      );
      setVideoRetryNotice(null);

      if (data.freeFallbackNotice) {
        setFreeFallbackNotice(String(data.freeFallbackNotice));
      }

      if (data.mode === 'free-storyboard' && data.storyboard) {
        const sb = {
          ...(data.storyboard as ConceptStoryboard),
          visualStyle: videoStyle,
        };
        setGeneratedStoryboard(sb);
        // Launch interactive Cartoon Teacher & Sketch classroom theater immediately
        setCanvasFallbackActive(true);
        return;
      }

      if (applyPlayableVideoResponse(data)) {
        return;
      }

      if ((resStatus === 202 || data.status === 'in_progress' || data.status === 'requires_action') && data.interactionId) {
        setVideoPhase('rendering');
        const interactionId = String(data.interactionId);
        const deadline = Date.now() + 5 * 60 * 1000;

        while (Date.now() < deadline && !pollingCancelRef.current) {
          await new Promise((resolve) => setTimeout(resolve, 4000));
          if (pollingCancelRef.current) return;

          const { data: pollData } = await fetchJsonWithRetry<any>(
            `/api/ai/video/status/${encodeURIComponent(interactionId)}`,
            {},
            {
              maxRetries: 2,
              baseDelayMs: 1200,
              factor: 2,
              maxDelayMs: 6000,
              signal: requestController.signal,
              onRetry: ({ attempt, maxRetries, delayMs, status }) => {
                const sec = Math.max(1, Math.ceil(delayMs / 1000));
                setVideoRetryNotice(
                  language === 'hi'
                    ? `स्टेटस जाँच पुनः प्रयास (${status}) — ${sec}s (${attempt}/${maxRetries})...`
                    : `Status check retrying (${status}) in ${sec}s (${attempt}/${maxRetries})...`
                );
              },
            }
          );
          setVideoRetryNotice(null);

          if (pollData.status === 'completed') {
            setVideoPhase('finalizing');
            if (applyPlayableVideoResponse(pollData)) {
              return;
            }
            throw new Error('Render finished without a playable video stream.');
          }
        }

        if (!pollingCancelRef.current) {
          throw new Error(
            language === 'hi'
              ? 'वीडियो रेंडरिंग में अपेक्षा से अधिक समय लगा। कृपया 5s या 360p विकल्प के साथ पुनः प्रयास करें।'
              : 'Video rendering timed out after 5 minutes. Try a shorter duration (5s) or 360p resolution.'
          );
        }
      } else {
        throw new Error('No playable video returned from server.');
      }
    } catch (err: any) {
      if (!pollingCancelRef.current && err?.message !== 'Cancelled' && err?.name !== 'AbortError') {
        if (err instanceof ClientAIError && err.code) {
          capturedCode = err.code;
          setVideoErrorCode(err.code);
        }
        const rawMsg = err?.message || 'Failed to generate concept video.';
        const lowerMsg = String(rawMsg).toLowerCase();
        if (!capturedCode && (lowerMsg.includes('503') || lowerMsg.includes('unavailable') || lowerMsg.includes('high demand'))) {
          capturedCode = 'SERVICE_UNAVAILABLE';
          setVideoErrorCode('SERVICE_UNAVAILABLE');
        } else if (!capturedCode && (lowerMsg.includes('429') || lowerMsg.includes('quota') || lowerMsg.includes('resource_exhausted'))) {
          capturedCode = 'QUOTA_EXCEEDED';
          setVideoErrorCode('QUOTA_EXCEEDED');
        }
        setVideoError(formatClientVideoError(rawMsg, capturedCode, language));
      }
    } finally {
      setVideoRetryNotice(null);
      if (!pollingCancelRef.current) {
        setVideoLoading(false);
        setVideoPhase('idle');
      }
    }
  };

  const handleGenerateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockTeacherAudio();
    await runVideoGeneration();
  };

  const voiceQuickPrompts =
    language === 'hi'
      ? [
          'पियाजे के संज्ञानात्मक विकास की 4 अवस्थाएं संक्षेप में बताएं',
          'CTET Paper 1 के लिए NCF 2005 के मुख्य बिंदु समझाएं',
          'गणित शिक्षाशास्त्र में वेन हीले का ज्यामितीय चिंतन क्या है?',
        ]
      : [
          'Explain Piaget’s 4 stages of cognitive development for UPTET',
          'Key highlights of NCF 2005 and NEP 2020 for CTET Paper 1',
          'Explain Van Hiele levels of geometric thinking simply',
        ];

  const searchQuickQueries =
    language === 'hi'
      ? [
          'UPTET 2026 नवीनतम परीक्षा तिथि और पाठ्यक्रम',
          'CTET 2026 अधिसूचना व आवेदन प्रक्रिया',
          'NEP 2020 5+3+3+4 मॉडल परीक्षा प्रश्न',
          'UPTET पर्यावरण अध्ययन मुख्य अधिनियम व वर्ष',
        ]
      : [
          'Latest CTET 2026 exam notification dates and syllabus',
          'UPTET 2026 official exam pattern and eligibility rules',
          'NEP 2020 5+3+3+4 structure key points for TET exams',
          'Important Environmental Acts India for UPTET EVS',
        ];

  const videoSamplePrompts =
    language === 'hi'
      ? [
          'एक स्पष्ट 3D शैक्षिक एनिमेशन जो जल चक्र (वाष्पीकरण, संघनन और वर्षा) को दर्शाता है',
          'सौर मंडल के ग्रहों का सूर्य के चारों ओर परिक्रमा करते हुए कक्षा आरेख वीडियो',
          'पौधों में प्रकाश संश्लेषण प्रक्रिया का रंगीन विज्ञान कक्षा एनिमेशन',
        ]
      : [
          'Clean 3D educational classroom animation showing the water cycle: evaporation, condensation, and rainfall over green hills',
          'Solar system diagram animation showing planets orbiting the sun with clear glowing paths',
          'Colorful school science animation illustrating photosynthesis inside a leaf',
        ];

  const [selectedVoicePrompt, setSelectedVoicePrompt] = useState<string>('');
  const [selectedSearchPrompt, setSelectedSearchPrompt] = useState<string>('');
  const [selectedVideoSample, setSelectedVideoSample] = useState<string>('');

  const studioTabOptions: DropdownOption<'voice' | 'search' | 'video'>[] = [
    {
      value: 'voice',
      label: language === 'hi' ? 'वॉइस ट्यूटर' : 'Live Voice Tutor',
      icon: <Mic className="w-3.5 h-3.5 text-tm-accent" />,
    },
    {
      value: 'search',
      label: language === 'hi' ? 'लाइव परीक्षा सर्च' : 'Grounded Web Search',
      icon: <Search className="w-3.5 h-3.5 text-tm-accent" />,
    },
    {
      value: 'video',
      label: language === 'hi' ? 'वीडियो स्टूडियो' : 'Concept Video Studio',
      icon: <Video className="w-3.5 h-3.5 text-tm-accent" />,
    },
  ];

  const voiceQuickOptions: DropdownOption<string>[] = voiceQuickPrompts.map((promptText, idx) => ({
    value: promptText,
    label: promptText,
    badge: `#${idx + 1}`,
  }));

  const searchQuickOptions: DropdownOption<string>[] = searchQuickQueries.map((q, idx) => ({
    value: q,
    label: q,
    badge: `#${idx + 1}`,
  }));

  const videoSampleOptions: DropdownOption<string>[] = videoSamplePrompts.map((sample, idx) => ({
    value: sample,
    label: sample,
    badge: `#${idx + 1}`,
  }));

  const videoModeOptions: DropdownOption<'text' | 'image'>[] = [
    {
      value: 'text',
      label: language === 'hi' ? 'टेक्स्ट से वीडियो बनाएं' : 'Generate from Text Prompt',
      icon: <Video className="w-3.5 h-3.5 text-tm-accent" />,
    },
    {
      value: 'image',
      label: language === 'hi' ? 'चित्र / आरेख एनिमेट करें' : 'Animate Uploaded Image',
      icon: <ImagePlus className="w-3.5 h-3.5 text-tm-accent" />,
    },
  ];

  const aspectRatioOptions: DropdownOption<'16:9' | '9:16'>[] = [
    {
      value: '16:9',
      label: language === 'hi' ? '16:9 (लैंडस्केप / कक्षा)' : '16:9 (Landscape)',
      sublabel: 'Widescreen',
    },
    {
      value: '9:16',
      label: language === 'hi' ? '9:16 (पोर्ट्रेट / मोबाइल)' : '9:16 (Portrait)',
      sublabel: 'Vertical',
    },
  ];

  const videoStyleOptions: DropdownOption<AnimationStyle>[] = [
    {
      value: 'cartoon-teacher',
      label:
        language === 'hi'
          ? 'कार्टून शिक्षक + ब्लैकबोर्ड स्केच (Teacher Class)'
          : 'Cartoon Teacher + Blackboard Sketches',
      sublabel: language === 'hi' ? 'पॉइंटर स्टिक व बोलने वाले शिक्षक' : 'Animated teacher, pointer & chalk art',
      badge: 'TOP',
    },
    {
      value: 'sketchbook',
      label:
        language === 'hi'
          ? 'स्केचबुक + पेंसिल डूडल (Hand-Drawn)'
          : 'Sketchbook & Hand-Drawn Doodles',
      sublabel: language === 'hi' ? 'सफेद कागज़ पर रंगीन स्केच' : 'Ivory notebook with live ink sketches',
    },
    {
      value: 'diagram-pro',
      label:
        language === 'hi'
          ? 'स्टूडियो मोशन डायग्राम (Studio Pro)'
          : 'Studio Motion Diagrams',
      sublabel: language === 'hi' ? 'डार्क डिजिटल बोर्ड' : 'Sleek dark-slate visual board',
    },
  ];

  const durationOptions: DropdownOption<'15s' | '30s' | '45s' | '60s' | '120s'>[] = [
    {
      value: '15s',
      label: language === 'hi' ? '15 सेकंड (त्वरित सारांश)' : '15 Seconds (Quick Recap)',
      sublabel: '4 Scenes',
    },
    {
      value: '30s',
      label: language === 'hi' ? '30 सेकंड (कक्षा पाठ)' : '30 Seconds (Standard Lesson)',
      sublabel: '5 Scenes',
      badge: 'POPULAR',
    },
    {
      value: '45s',
      label: language === 'hi' ? '45 सेकंड (विस्तृत शिक्षण)' : '45 Seconds (Detailed Class)',
      sublabel: '6 Scenes',
    },
    {
      value: '60s',
      label: language === 'hi' ? '1 मिनट (पूर्ण अध्याय)' : '1 Minute (60s Full Lesson)',
      sublabel: '7 Scenes',
    },
    {
      value: '120s',
      label: language === 'hi' ? '2 मिनट (गहन मास्टरक्लास)' : '2 Minutes (120s Masterclass)',
      sublabel: '8 Scenes',
    },
  ];

  const resolutionOptions: DropdownOption<'360p' | '720p' | '1080p'>[] = [
    {
      value: '360p',
      label: '360p (Data Saver)',
      sublabel: 'Fastest download',
    },
    {
      value: '720p',
      label: '720p HD (Default)',
      sublabel: '1280 × 720 Crisp',
    },
    {
      value: '1080p',
      label: '1080p Full HD',
      sublabel: 'High detail',
    },
  ];

  return (
    <div className="space-y-6 pb-16">
      {/* Header Banner */}
      <div className="bg-tm-surface border border-tm-border border-t-2 border-t-tm-accent/70 rounded-3xl p-6 sm:p-8 shadow-xl shadow-black/5 dark:shadow-black/30 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center px-3.5 py-2 rounded-full bg-tm-bg border border-tm-border shadow-sm shrink-0">
                <AaravBrandLogo variant="compact" />
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-tm-accent bg-tm-bg border border-tm-accent/40 px-3 py-1.5 rounded-full">
                <Sparkles className="w-3.5 h-3.5" />
                {language === 'hi' ? 'AI अध्ययन प्रयोगशाला' : 'AI LEARNING STUDIO'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-tm-text text-balance">
              {language === 'hi'
                ? 'लाइव वॉइस ट्यूटर, परीक्षा सर्च व कॉन्सेप्ट वीडियो'
                : 'Live Voice Tutor, Exam Search & Concept Videos'}
            </h1>
            <p className="text-xs sm:text-sm text-tm-text-soft max-w-2xl">
              {language === 'hi'
                ? 'बोलकर सीधे AI शिक्षक से पूछें, नवीनतम UPTET/CTET परीक्षा अपडेट खोजें, या कठिन विषयों के शैक्षिक वीडियो बनाएं।'
                : 'Speak directly with an interactive voice tutor, search verified latest TET updates, or turn concepts and diagrams into visual videos.'}
            </p>
          </div>

          {/* Authentic Circular Mentor Avatar Showcase (Desktop/Tablet) */}
          <div className="hidden md:flex items-center gap-3.5 bg-tm-bg border border-tm-border rounded-2xl px-4 py-3 shrink-0 shadow-sm">
            <CircularAvatar
              src={teacherPrefs.teacherPhotoDataUrl || aiTeacherMentorImg}
              alt={teacherPrefs.teacherName}
              fallbackText={teacherPrefs.teacherName}
              size="lg"
              ringTone="amber"
              animatedPulse={isTutorSpeaking || isSpeakingStoryboard}
            />
            <div className="min-w-0 max-w-[170px] space-y-0.5">
              <p className="text-xs font-black text-tm-text truncate">
                {teacherPrefs.teacherName || 'Guruji AI'}
              </p>
              <p className="text-[11px] font-semibold text-tm-accent truncate">
                {teacherPrefs.voiceGender === 'male'
                  ? language === 'hi'
                    ? 'पुरुष शिक्षक · Charon'
                    : 'Male Mentor · Charon'
                  : language === 'hi'
                  ? 'महिला शिक्षिका · Kore'
                  : 'Female Mentor · Kore'}
              </p>
              <p className="text-[10px] text-tm-text-muted truncate">
                {teacherPrefs.teacherPhotoDataUrl
                  ? language === 'hi'
                    ? 'आपकी अपलोड फोटो सक्रिय'
                    : 'Custom photo active'
                  : language === 'hi'
                  ? 'स्टूडियो डिफ़ॉल्ट शिक्षक'
                  : 'Studio mentor portrait'}
              </p>
            </div>
          </div>

          {/* Mobile Dropdown + Quick Tab Selector */}
          <div className="w-full md:w-64 md:hidden">
            <SelectDropdown
              label={language === 'hi' ? 'AI टूल मोड' : 'Studio Workspace'}
              value={activeTab}
              options={studioTabOptions}
              onChange={(val) => setActiveTab(val)}
              compact
            />
          </div>
        </div>

        {/* Clean Desktop/Tablet Workspace Tabs */}
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          {studioTabOptions.map((tab) => {
            const active = activeTab === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setActiveTab(tab.value)}
                className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-black transition-all ${
                  active
                    ? 'bg-tm-accent text-tm-accent-fg border-tm-accent shadow-md shadow-tm-accent/20'
                    : 'bg-tm-bg hover:bg-tm-surface-alt border-tm-border text-tm-text-soft hover:text-tm-text'
                }`}
              >
                {tab.value === 'voice' && <Mic className="w-4 h-4 shrink-0" />}
                {tab.value === 'search' && <Search className="w-4 h-4 shrink-0" />}
                {tab.value === 'video' && <Video className="w-4 h-4 shrink-0" />}
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: REAL-TIME VOICE TUTOR */}
      {activeTab === 'voice' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-tm-surface border border-tm-border rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-tm-text flex items-center gap-2">
                <Radio
                  className={`w-5 h-5 ${
                    voiceStatus === 'live' ? 'text-emerald-700 dark:text-emerald-400 animate-pulse' : 'text-tm-accent'
                  }`}
                />
                <span>{language === 'hi' ? 'वॉइस सत्र नियंत्रण' : 'Voice Session'}</span>
              </h2>
              <span
                className={`text-[11px] font-black px-2.5 py-1 rounded-full ${
                  voiceStatus === 'live'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                    : voiceStatus === 'connecting'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/40'
                    : voiceStatus === 'error'
                    ? 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/40'
                    : 'bg-tm-bg text-tm-text-muted border border-tm-border'
                }`}
              >
                {voiceStatus === 'live'
                  ? language === 'hi'
                    ? 'लाइव चालू'
                    : 'LIVE'
                  : voiceStatus === 'connecting'
                  ? language === 'hi'
                    ? 'जोड़ रहा है...'
                    : 'CONNECTING'
                  : voiceStatus === 'error'
                  ? language === 'hi'
                    ? 'त्रुटि'
                    : 'ERROR'
                  : language === 'hi'
                  ? 'तैयार'
                  : 'READY'}
              </span>
            </div>

            {/* Male / Female Voice Persona Selector for Live Tutor */}
            <div className="flex items-center justify-between gap-2 bg-tm-bg border border-tm-border rounded-2xl px-3 py-2 text-xs">
              <span className="font-bold text-tm-text-soft">
                {language === 'hi' ? 'शिक्षक आवाज़:' : 'Tutor Voice:'}
              </span>
              <div className="inline-flex bg-tm-surface border border-tm-border rounded-xl p-0.5 font-black text-[11px]">
                <button
                  type="button"
                  disabled={voiceStatus === 'live'}
                  onClick={() => setTeacherPrefs(saveTeacherStudioPrefs({ voiceGender: 'female' }))}
                  className={`px-2.5 py-1 rounded-lg transition-colors disabled:opacity-60 ${
                    teacherPrefs.voiceGender === 'female'
                      ? 'bg-pink-500 text-white'
                      : 'text-tm-text-muted hover:text-tm-text'
                  }`}
                >
                  {language === 'hi' ? 'महिला (Kore)' : 'Female (Kore)'}
                </button>
                <button
                  type="button"
                  disabled={voiceStatus === 'live'}
                  onClick={() => setTeacherPrefs(saveTeacherStudioPrefs({ voiceGender: 'male' }))}
                  className={`px-2.5 py-1 rounded-lg transition-colors disabled:opacity-60 ${
                    teacherPrefs.voiceGender === 'male'
                      ? 'bg-blue-600 text-white'
                      : 'text-tm-text-muted hover:text-tm-text'
                  }`}
                >
                  {language === 'hi' ? 'पुरुष (Charon)' : 'Male (Charon)'}
                </button>
              </div>
            </div>

            <div className="bg-tm-bg border border-tm-border rounded-2xl p-6 text-center space-y-4">
              <div className="relative inline-flex items-center justify-center p-2">
                <CircularAvatar
                  src={teacherPrefs.teacherPhotoDataUrl || aiTeacherMentorImg}
                  alt={teacherPrefs.teacherName}
                  fallbackText={teacherPrefs.teacherName}
                  size="xl"
                  ringTone={
                    voiceStatus === 'live'
                      ? isTutorSpeaking
                        ? 'emerald'
                        : 'accent'
                      : 'neutral'
                  }
                  animatedPulse={voiceStatus === 'live' && isTutorSpeaking}
                />
                <span
                  className={`absolute bottom-1.5 right-1.5 w-7 h-7 rounded-full border-2 border-tm-bg flex items-center justify-center shadow-md ${
                    voiceStatus === 'live'
                      ? isTutorSpeaking
                        ? 'bg-emerald-500 text-white'
                        : 'bg-tm-accent text-tm-accent-fg'
                      : 'bg-tm-surface text-tm-text-muted'
                  }`}
                >
                  {voiceStatus === 'live' ? (
                    isTutorSpeaking ? (
                      <Volume2 className="w-3.5 h-3.5" />
                    ) : (
                      <Mic className="w-3.5 h-3.5" />
                    )
                  ) : (
                    <MicOff className="w-3.5 h-3.5" />
                  )}
                </span>
              </div>

              <p className="text-xs text-tm-text-soft">
                {voiceStatus === 'live'
                  ? isTutorSpeaking
                    ? language === 'hi'
                      ? 'AI शिक्षक बोल रहे हैं... बीच में बोलकर रोक सकते हैं।'
                      : 'Tutor is speaking... You can interrupt anytime by speaking.'
                    : language === 'hi'
                    ? 'माइक्रोफ़ोन सुन रहा है। UPTET / CTET से जुड़ा कोई भी प्रश्न पूछें!'
                    : 'Listening via microphone. Ask any UPTET or CTET question!'
                  : language === 'hi'
                  ? 'बोलकर रीयल-टाइम ट्यूशन शुरू करने के लिए नीचे क्लिक करें।'
                  : 'Start a real-time spoken study session using your microphone.'}
              </p>

              {voiceStatus !== 'live' ? (
                <button
                  type="button"
                  disabled={voiceStatus === 'connecting'}
                  onClick={startVoiceSession}
                  className="w-full py-3.5 bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg font-black text-sm rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all"
                >
                  {voiceStatus === 'connecting' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                  <span>
                    {language === 'hi' ? 'लाइव वॉइस ट्यूटर शुरू करें' : 'Start Live Voice Conversation'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopVoiceSession}
                  className="w-full py-3.5 bg-red-600 hover:bg-red-500 text-white font-black text-sm rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all"
                >
                  <MicOff className="w-4 h-4" />
                  <span>{language === 'hi' ? 'सत्र समाप्त करें' : 'End Voice Session'}</span>
                </button>
              )}
            </div>

            {voiceError && (
              <div className="bg-red-500/10 border border-red-500/40 text-red-700 dark:text-red-300 text-xs p-3 rounded-xl flex items-start gap-2 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
                <span>{voiceError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <SelectDropdown
                label={
                  language === 'hi'
                    ? 'त्वरित विषय (सत्र चालू होने पर चुनें)'
                    : 'Quick Topics (During Live Session)'
                }
                value={selectedVoicePrompt}
                options={voiceQuickOptions}
                placeholder={
                  language === 'hi' ? 'त्वरित प्रश्न चुनें...' : 'Select a quick topic prompt...'
                }
                disabled={voiceStatus !== 'live'}
                compact
                onChange={(promptText) => {
                  setSelectedVoicePrompt(promptText);
                  sendVoiceTextPrompt(promptText);
                }}
              />
            </div>
          </div>

          {/* Live Transcript Panel */}
          <div className="lg:col-span-2 bg-tm-surface border border-tm-border rounded-3xl p-6 flex flex-col justify-between min-h-[420px]">
            <div className="flex items-center justify-between border-b border-tm-border pb-3 mb-4">
              <h3 className="text-base font-black text-tm-text">
                {language === 'hi' ? 'लाइव संवाद प्रतिलेख (Transcript)' : 'Live Conversation Transcript'}
              </h3>
              {transcripts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTranscripts([])}
                  className="text-xs text-tm-text-muted hover:text-tm-text flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{language === 'hi' ? 'साफ़ करें' : 'Clear'}</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 max-h-[340px] pr-1">
              {transcripts.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 text-tm-text-muted space-y-2">
                  <Volume2 className="w-10 h-10 text-tm-text-muted/60" />
                  <p className="text-sm font-bold text-tm-text-soft">
                    {language === 'hi'
                      ? 'संवाद यहाँ दिखाई देगा'
                      : 'Your live spoken conversation will appear here'}
                  </p>
                  <p className="text-xs max-w-md">
                    {language === 'hi'
                      ? 'हिंदी या अंग्रेजी में बाल विकास, गणित, पर्यावरण या हिंदी व्याकरण का कोई भी प्रश्न पूछें।'
                      : 'Speak naturally in Hindi or English about Child Development, Math Pedagogy, EVS, or Language.'}
                  </p>
                </div>
              ) : (
                transcripts.map((entry) => (
                  <div
                    key={entry.id}
                    className={`p-3.5 rounded-2xl text-sm whitespace-pre-wrap ${
                      entry.role === 'user'
                        ? 'bg-tm-surface-alt border border-tm-accent/30 text-tm-text ml-8'
                        : 'bg-tm-bg border border-emerald-500/30 text-tm-text mr-8'
                    }`}
                  >
                    <span className="text-[10px] font-black uppercase tracking-wider block mb-1 text-tm-accent">
                      {entry.role === 'user'
                        ? language === 'hi'
                          ? 'आप'
                          : 'You'
                        : language === 'hi'
                        ? 'TET ट्यूटर'
                        : 'TET Tutor'}
                    </span>
                    {entry.text}
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendVoiceTextPrompt();
              }}
              className="mt-4 pt-3 border-t border-tm-border flex items-center gap-2"
            >
              <input
                type="text"
                disabled={voiceStatus !== 'live'}
                value={voiceTextInput}
                onChange={(e) => setVoiceTextInput(e.target.value)}
                placeholder={
                  voiceStatus === 'live'
                    ? language === 'hi'
                      ? 'बोलने के साथ-साथ लिखकर भी भेज सकते हैं...'
                      : 'Type a follow-up question in this live session...'
                    : language === 'hi'
                    ? 'पहले ऊपर से वॉइस सत्र शुरू करें'
                    : 'Start the voice session first to send live prompts'
                }
                className="flex-1 bg-tm-bg border border-tm-border text-tm-text px-4 py-2.5 rounded-xl text-sm focus:border-tm-accent focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={voiceStatus !== 'live' || !voiceTextInput.trim()}
                className="px-4 py-2.5 bg-tm-accent disabled:opacity-50 text-tm-accent-fg font-black rounded-xl flex items-center gap-1.5 text-sm"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: GOOGLE SEARCH GROUNDING */}
      {activeTab === 'search' && (
        <div className="bg-tm-surface border border-tm-border rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="text-xl font-black text-tm-text flex items-center gap-2">
              <Search className="w-5 h-5 text-tm-accent" />
              <span>
                {language === 'hi'
                  ? 'Google सर्च आधारित TET परीक्षा सहायक'
                  : 'Grounded Web Search for Latest TET Updates'}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-tm-text-soft">
              {language === 'hi'
                ? 'नवीनतम UPTET / CTET परीक्षा तिथियां, पाठ्यक्रम बदलाव, और प्रमाणित वेब स्रोतों सहित उत्तर प्राप्त करें।'
                : 'Get real-time answers backed by live web sources for UPTET/CTET notifications, cut-offs, syllabus changes, and policies.'}
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleRunSearch();
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === 'hi'
                  ? 'उदा. CTET 2026 परीक्षा तिथि व आधिकारिक वेबसाइट क्या है?'
                  : 'e.g. Latest CTET 2026 exam date, syllabus updates & official portal'
              }
              className="flex-1 bg-tm-bg border border-tm-border text-tm-text px-4 py-3.5 rounded-2xl text-sm focus:border-tm-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={searchLoading || !searchQuery.trim()}
              className="px-6 py-3.5 bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg font-black text-sm rounded-2xl flex items-center justify-center gap-2 shrink-0"
            >
              {searchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span>{language === 'hi' ? 'वेब पर खोजें' : 'Search Web'}</span>
            </button>
          </form>

          <div className="max-w-md">
            <SelectDropdown
              label={language === 'hi' ? 'लोकप्रिय TET खोज विषय' : 'Suggested TET Search Topics'}
              value={selectedSearchPrompt}
              options={searchQuickOptions}
              placeholder={
                language === 'hi' ? 'त्वरित खोज विषय चुनें...' : 'Choose a quick exam query...'
              }
              compact
              onChange={(q) => {
                setSelectedSearchPrompt(q);
                void handleRunSearch(q);
              }}
            />
          </div>

          {searchLoading && searchRetryNotice && (
            <div className="bg-amber-500/10 border border-amber-500/40 text-amber-800 dark:text-amber-200 text-xs p-3 rounded-xl flex items-center gap-2 font-medium">
              <RefreshCw className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 animate-spin" />
              <span>{searchRetryNotice}</span>
            </div>
          )}

          {searchError && (
            <div className="bg-red-500/10 border border-red-500/40 text-red-700 dark:text-red-300 text-xs p-3.5 rounded-xl flex items-center justify-between gap-3 font-medium">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
                <span>{searchError}</span>
              </div>
              <button
                type="button"
                disabled={searchLoading || !searchQuery.trim()}
                onClick={() => void handleRunSearch()}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-black text-[11px] shrink-0"
              >
                {language === 'hi' ? 'पुनः प्रयास करें' : 'Retry'}
              </button>
            </div>
          )}

          {searchAnswer && (
            <div className="bg-tm-bg border border-tm-border rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="max-w-none text-sm text-tm-text whitespace-pre-wrap leading-relaxed">
                {searchAnswer}
              </div>

              {searchSources.length > 0 && (
                <div className="border-t border-tm-border pt-4 space-y-2.5">
                  <p className="text-xs font-black uppercase tracking-wider text-tm-accent">
                    {language === 'hi' ? 'सत्यापित वेब स्रोत (Sources)' : 'Grounded Web Sources'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {searchSources.map((src, idx) => (
                      <a
                        key={idx}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 bg-tm-surface hover:bg-tm-surface-alt border border-tm-border hover:border-tm-accent/50 px-3.5 py-2.5 rounded-xl text-xs text-sky-700 dark:text-sky-300 transition-colors"
                      >
                        <span className="truncate font-semibold">{src.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-tm-text-muted" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TEXT-TO-VIDEO & ANIMATE IMAGE TO VIDEO */}
      {activeTab === 'video' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleGenerateVideo}
            className="bg-tm-surface border border-tm-border rounded-3xl p-6 space-y-5"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-xl font-black text-tm-text flex items-center gap-2">
                  <Video className="w-5 h-5 text-tm-accent" />
                  <span>
                    {language === 'hi' ? 'AI कॉन्सेप्ट वीडियो जनरेटर' : 'Concept & Diagram Video Studio'}
                  </span>
                </h2>
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40">
                  {language === 'hi' ? 'निःशुल्क (FREE TIER)' : '100% FREE TIER ACTIVE'}
                </span>
              </div>
              <p className="text-xs text-tm-text-soft">
                {language === 'hi'
                  ? 'फ्री टियर AI के साथ पाठ या अपलोड किए गए चित्र/आरेख से एनिमेटेड शैक्षिक वीडियो (WebM) तुरंत बनाएं।'
                  : 'Create animated educational concept videos from text prompts or uploaded classroom diagrams with zero billing required.'}
              </p>
            </div>

            {true && (
              <>
                <SelectDropdown
                  label={language === 'hi' ? 'शिक्षण एनिमेशन शैली (Cartoon & Sketch)' : 'Classroom Animation Style'}
                  value={videoStyle}
                  options={videoStyleOptions}
                  onChange={(st) => {
                    setVideoStyle(st);
                    if (generatedStoryboard) {
                      setGeneratedStoryboard({ ...generatedStoryboard, visualStyle: st });
                    }
                  }}
                />

                {/* Custom Teacher Photo + Male/Female Voice Studio */}
                <div className="bg-tm-bg border border-tm-border rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-black text-tm-text flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-tm-accent" />
                      {language === 'hi'
                        ? 'शिक्षक फोटो व आवाज़ (पुरुष / महिला)'
                        : 'Teacher Avatar Photo & Male/Female Voice'}
                    </span>
                    <div className="inline-flex bg-tm-surface border border-tm-border rounded-xl p-0.5 text-[10px] font-black">
                      <button
                        type="button"
                        onClick={() => {
                          unlockTeacherAudio();
                          setTeacherPrefs(saveTeacherStudioPrefs({ voiceGender: 'female' }));
                        }}
                        className={`px-2 py-0.5 rounded-lg ${
                          teacherPrefs.voiceGender === 'female'
                            ? 'bg-pink-500 text-white'
                            : 'text-tm-text-muted'
                        }`}
                      >
                        {language === 'hi' ? 'महिला (Female)' : 'Female'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          unlockTeacherAudio();
                          setTeacherPrefs(saveTeacherStudioPrefs({ voiceGender: 'male' }));
                        }}
                        className={`px-2 py-0.5 rounded-lg ${
                          teacherPrefs.voiceGender === 'male'
                            ? 'bg-blue-600 text-white'
                            : 'text-tm-text-muted'
                        }`}
                      >
                        {language === 'hi' ? 'पुरुष (Male)' : 'Male'}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <CircularAvatar
                      src={teacherPrefs.teacherPhotoDataUrl || aiTeacherMentorImg}
                      alt={teacherPrefs.teacherName}
                      fallbackText={teacherPrefs.teacherName}
                      size="md"
                      ringTone={teacherPrefs.teacherPhotoDataUrl ? 'amber' : 'accent'}
                    />

                    <input
                      type="text"
                      value={teacherPrefs.teacherName}
                      onChange={(e) => setTeacherPrefs(saveTeacherStudioPrefs({ teacherName: e.target.value }))}
                      placeholder={language === 'hi' ? 'शिक्षक का नाम' : 'Teacher Name'}
                      maxLength={32}
                      className="flex-1 min-w-[120px] bg-tm-surface border border-tm-border rounded-xl px-2.5 py-1.5 text-xs font-bold text-tm-text focus:outline-none focus:border-tm-accent"
                    />

                    <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-tm-accent text-tm-accent-fg font-black text-[11px] hover:bg-tm-accent-hover transition-colors">
                      <Camera className="w-3.5 h-3.5" />
                      <span>{language === 'hi' ? 'मेरी फोटो लगाएं' : 'My Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleTeacherPhotoSelect}
                        className="hidden"
                      />
                    </label>

                    {currentUser?.photoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setTeacherPrefs(saveTeacherStudioPrefs({ teacherPhotoDataUrl: currentUser.photoUrl }))
                        }
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-tm-surface border border-tm-border text-tm-text text-[11px] font-bold hover:border-tm-accent"
                      >
                        <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{language === 'hi' ? 'प्रोफ़ाइल' : 'Profile'}</span>
                      </button>
                    )}

                    {teacherPrefs.teacherPhotoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setTeacherPrefs(saveTeacherStudioPrefs({ teacherPhotoDataUrl: null }))}
                        className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
                      >
                        {language === 'hi' ? 'कार्टून' : 'Cartoon'}
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Mode Selector Dropdown: Text vs Image */}
            <SelectDropdown
              label={language === 'hi' ? 'निर्माण मोड (Generation Mode)' : 'Generation Mode'}
              value={videoMode}
              options={videoModeOptions}
              onChange={(nextMode) => setVideoMode(nextMode)}
            />

            {/* Image Uploader for Image-to-Video */}
            {videoMode === 'image' && (
              <div className="bg-tm-bg border border-dashed border-tm-accent/50 rounded-2xl p-4 space-y-3 text-center">
                {sourceImageDataUrl ? (
                  <div className="space-y-3">
                    <img
                      src={sourceImageDataUrl}
                      alt="Uploaded concept reference"
                      className="max-h-44 mx-auto rounded-xl object-contain border border-tm-border"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSourceImageDataUrl(null);
                        setSourceImageBase64(null);
                      }}
                      className="text-xs text-red-600 dark:text-red-400 font-bold hover:underline"
                    >
                      {language === 'hi' ? 'छवि हटाएं' : 'Remove Image'}
                    </button>
                  </div>
                ) : (
                  <label className="cursor-pointer block py-4 space-y-2">
                    <ImagePlus className="w-8 h-8 text-tm-accent mx-auto" />
                    <p className="text-xs font-bold text-tm-text">
                      {language === 'hi'
                        ? 'एनिमेट करने के लिए आरेख या फोटो चुनें (PNG/JPG)'
                        : 'Click to upload a diagram or photo (PNG/JPG)'}
                    </p>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageFileSelect}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            )}

            {/* Prompt Input */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-tm-text-soft block">
                {videoMode === 'image'
                  ? language === 'hi'
                    ? 'गति / एनिमेशन निर्देश (Motion Prompt)'
                    : 'Motion Prompt (How should the image animate?)'
                  : language === 'hi'
                  ? 'वीडियो विवरण (Concept Prompt)'
                  : 'Educational Video Prompt'}
              </label>
              <textarea
                rows={4}
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                placeholder={
                  videoMode === 'image'
                    ? language === 'hi'
                      ? 'उदा. तीर धीरे-धीरे आगे बढ़ें और बादल से बारिश की बूंदें गिरें...'
                      : 'e.g. Gently zoom in while arrows animate to show energy flow across the diagram...'
                    : language === 'hi'
                    ? 'उदा. जल चक्र (Water Cycle) समझाते हुए स्पष्ट शैक्षिक एनिमेशन...'
                    : 'e.g. Clean educational animation explaining the water cycle with labeled sun, clouds, and river...'
                }
                className="w-full bg-tm-bg border border-tm-border text-tm-text p-3.5 rounded-2xl text-sm focus:border-tm-accent focus:outline-none"
              />

              {videoMode === 'text' && (
                <div className="pt-1">
                  <SelectDropdown
                    label={language === 'hi' ? 'उदाहरण कॉन्सेप्ट चुनें' : 'Insert Sample Concept Prompt'}
                    value={selectedVideoSample}
                    options={videoSampleOptions}
                    placeholder={
                      language === 'hi' ? 'तैयार शैक्षिक प्रॉम्प्ट चुनें...' : 'Pick a sample classroom animation prompt...'
                    }
                    compact
                    onChange={(sample) => {
                      setSelectedVideoSample(sample);
                      setVideoPrompt(sample);
                    }}
                  />
                </div>
              )}
            </div>

            {/* Aspect Ratio, Duration & Resolution Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <SelectDropdown
                label={language === 'hi' ? 'अनुपात (Ratio)' : 'Aspect Ratio'}
                value={aspectRatio}
                options={aspectRatioOptions}
                compact
                onChange={(ratio) => setAspectRatio(ratio)}
              />
              <SelectDropdown
                label={language === 'hi' ? 'अवधि (Duration)' : 'Clip Duration'}
                value={videoDuration}
                options={durationOptions}
                compact
                onChange={(dur) => setVideoDuration(dur)}
              />
              <SelectDropdown
                label={language === 'hi' ? 'गुणवत्ता (Quality)' : 'Resolution'}
                value={videoResolution}
                options={resolutionOptions}
                compact
                onChange={(resOpt) => setVideoResolution(resOpt)}
              />
            </div>

            {freeFallbackNotice && (
              <div className="bg-emerald-500/10 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs p-3 rounded-xl flex items-start gap-2 font-semibold">
                <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{freeFallbackNotice}</span>
              </div>
            )}

            {videoError && (
              <div className="bg-red-500/10 border border-red-500/40 text-red-700 dark:text-red-300 text-xs p-3.5 rounded-xl space-y-2.5">
                <div className="flex items-start gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
                  <span>{videoError}</span>
                </div>
                {(videoErrorCode === 'SERVICE_UNAVAILABLE' ||
                  videoErrorCode === 'TIMEOUT' ||
                  videoErrorCode === 'QUOTA_EXCEEDED' ||
                  videoErrorCode === 'MODEL_NOT_FOUND') && (
                  <p className="text-[11px] text-tm-text-soft pl-6 flex items-start gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-tm-accent mt-0.5" />
                    <span>
                      {videoErrorCode === 'SERVICE_UNAVAILABLE' || videoErrorCode === 'TIMEOUT'
                        ? language === 'hi'
                          ? 'सुझाव: सर्वर ने स्वतः 4 बार बैकऑफ़ के साथ प्रयास किया। 5–10 सेकंड रुककर पुनः प्रयास करें।'
                          : 'Tip: The server automatically retried with backoff. Wait 5–10 seconds and tap Retry.'
                        : language === 'hi'
                          ? 'फ़्री-टियर कोटा सीमा क्षणिक रूप से पूरी हो गई है। कृपया कुछ सेकंड बाद पुनः प्रयास करें।'
                          : 'Free-tier API quota is temporarily busy. Please wait a few seconds and tap Retry.'}
                    </span>
                  </p>
                )}
                {(videoErrorCode === 'SERVICE_UNAVAILABLE' ||
                  videoErrorCode === 'TIMEOUT' ||
                  videoErrorCode === 'QUOTA_EXCEEDED') && (
                  <div className="pl-6">
                    <button
                      type="button"
                      disabled={videoLoading}
                      onClick={() => {
                        unlockTeacherAudio();
                        void runVideoGeneration();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-tm-accent text-tm-accent-fg font-bold text-[11px] hover:bg-tm-accent-hover transition-colors disabled:opacity-60"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{language === 'hi' ? 'पुनः प्रयास करें (Retry Now)' : 'Retry Now'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="submit"
                disabled={videoLoading}
                className="flex-1 py-3.5 bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg font-black text-sm rounded-2xl shadow-lg flex items-center justify-center gap-2 transition-all"
              >
                {videoLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {videoPhase === 'submitting'
                        ? language === 'hi'
                          ? 'AI स्टोरीबोर्ड बन रहा है...'
                          : 'Authoring AI Storyboard...'
                        : videoPhase === 'finalizing'
                        ? language === 'hi'
                          ? 'वीडियो तैयार किया जा रहा है...'
                          : 'Finalizing Video Stream...'
                        : videoEngine === 'free'
                        ? language === 'hi'
                          ? `एनिमेटेड वीडियो रेंडर (${videoRenderPct}%)...`
                          : `Rendering Video (${videoRenderPct}%)...`
                        : language === 'hi'
                        ? `रेंडर हो रहा है (${videoElapsedSec}s)...`
                        : `Rendering Video (${videoElapsedSec}s)...`}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {videoMode === 'image'
                        ? language === 'hi'
                          ? 'छवि को वीडियो में एनिमेट करें'
                          : 'Animate Image to Video'
                        : language === 'hi'
                        ? 'निःशुल्क शैक्षिक वीडियो बनाएं'
                        : 'Generate Free Concept Video'}
                    </span>
                  </>
                )}
              </button>

              {videoLoading && (
                <button
                  type="button"
                  onClick={handleCancelVideoGeneration}
                  className="px-4 py-3.5 bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text-soft hover:text-tm-text font-bold text-xs rounded-2xl transition-colors"
                >
                  {language === 'hi' ? 'रोकें' : 'Cancel'}
                </button>
              )}
            </div>
          </form>

          {/* Video Output Player */}
          <div className="bg-tm-surface border border-tm-border rounded-3xl p-6 flex flex-col justify-center items-center min-h-[380px]">
            {videoLoading ? (
              <div className="text-center space-y-3 py-12 w-full max-w-xs">
                <Loader2 className="w-12 h-12 text-tm-accent animate-spin mx-auto" />
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tm-bg border border-tm-border text-[11px] font-bold text-tm-accent tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{videoEngine === 'free' && videoPhase === 'rendering' ? `${videoRenderPct}%` : `${videoElapsedSec}s`}</span>
                  <span>·</span>
                  <span>
                    {videoDuration} · {videoResolution} · {aspectRatio}
                  </span>
                </div>
                <p className="text-sm font-bold text-tm-text">
                  {videoRetryNotice
                    ? videoRetryNotice
                    : videoPhase === 'submitting'
                    ? language === 'hi'
                      ? 'AI द्वारा दृश्य व आरेख तैयार किए जा रहे हैं...'
                      : 'Gemini is composing animated educational scenes...'
                    : language === 'hi'
                    ? 'एनिमेटेड वीडियो रेंडर हो रहा है...'
                    : 'Encoding animated educational video...'}
                </p>
                {videoEngine === 'free' && videoPhase === 'rendering' && (
                  <div className="w-full h-2 rounded-full bg-tm-bg border border-tm-border overflow-hidden">
                    <div
                      className="h-full bg-tm-accent transition-all duration-200"
                      style={{ width: `${Math.max(4, videoRenderPct)}%` }}
                    />
                  </div>
                )}
                <p className="text-xs text-tm-text-muted">
                  {language === 'hi'
                    ? 'कृपया पेज खुला रखें। वीडियो तैयार होते ही यहाँ स्वतः प्ले होगा।'
                    : 'Please keep this tab open. Your playable video will appear automatically once encoded.'}
                </p>
              </div>
            ) : generatedVideoUrl || (canvasFallbackActive && generatedStoryboard) ? (
              <div className="w-full space-y-4">
                {generatedStoryboard && canvasFallbackActive ? (
                  <StoryboardCanvasPlayer
                    storyboard={generatedStoryboard}
                    sourceImageDataUrl={videoMode === 'image' ? sourceImageDataUrl : null}
                    teacherPrefs={teacherPrefs}
                    language={language}
                    jumpToSceneIdx={jumpSceneIdx}
                    suppressAutoVoice={isSpeakingStoryboard}
                  />
                ) : (
                  generatedVideoUrl && (
                    <video
                      src={generatedVideoUrl}
                      controls
                      autoPlay
                      loop
                      playsInline
                      className="w-full max-h-[380px] rounded-2xl bg-black border border-tm-border"
                    />
                  )
                )}

                {exportingWebM && (
                  <div className="bg-tm-bg border border-tm-accent/40 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-tm-text">
                      <span className="flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-tm-accent" />
                        {language === 'hi'
                          ? `HD वीडियो फ़ाइल रिकॉर्ड हो रही है (${videoRenderPct}%)...`
                          : `Encoding Downloadable Video (${videoRenderPct}%)...`}
                      </span>
                      <button
                        type="button"
                        onClick={() => renderAbortRef.current?.abort()}
                        className="text-red-600 dark:text-red-400 hover:underline text-[11px]"
                      >
                        {language === 'hi' ? 'रोकें' : 'Cancel'}
                      </button>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-tm-surface overflow-hidden">
                      <div
                        className="h-full bg-tm-accent transition-all duration-200"
                        style={{ width: `${Math.max(4, videoRenderPct)}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-semibold text-tm-text-muted flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-tm-accent" />
                    <span>
                      {videoDuration} · {videoResolution} · {aspectRatio}
                    </span>
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {generatedStoryboard && (
                      <button
                        type="button"
                        onClick={toggleSpeakStoryboard}
                        className="inline-flex items-center gap-1.5 bg-tm-bg hover:bg-tm-surface-alt text-tm-text border border-tm-border px-3.5 py-2 rounded-xl text-xs font-bold transition-colors"
                      >
                        {isSpeakingStoryboard ? (
                          <Square className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                        ) : (
                          <Play className="w-3.5 h-3.5 text-tm-accent" />
                        )}
                        <span>
                          {isSpeakingStoryboard
                            ? language === 'hi'
                              ? 'ऑडियो रोकें'
                              : 'Stop Full Script'
                            : language === 'hi'
                            ? 'पूरा पाठ सुनें'
                            : 'Read Full Script'}
                        </span>
                      </button>
                    )}

                    {generatedStoryboard && !generatedVideoUrl && !exportingWebM && (
                      <button
                        type="button"
                        onClick={() => void handleExportStoryboardWebM()}
                        className="inline-flex items-center gap-1.5 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg px-3.5 py-2 rounded-xl text-xs font-black shadow-sm transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          {language === 'hi' ? 'वीडियो (.webm) सहेजें' : 'Export Video (.webm)'}
                        </span>
                      </button>
                    )}

                    {generatedVideoUrl && (
                      <a
                        href={generatedVideoUrl}
                        download={`tet-master-lesson-${Date.now()}.${generatedMimeType.includes('mp4') ? 'mp4' : 'webm'}`}
                        className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs font-black shadow-sm"
                      >
                        <Download className="w-4 h-4" />
                        <span>
                          {generatedMimeType.includes('mp4')
                            ? language === 'hi'
                              ? 'MP4 डाउनलोड करें'
                              : 'Download MP4'
                            : language === 'hi'
                            ? 'WebM वीडियो डाउनलोड करें'
                            : 'Download WebM Video'}
                        </span>
                      </a>
                    )}
                  </div>
                </div>

                {scriptVoiceNotice && (
                  <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    {scriptVoiceNotice}
                  </p>
                )}

                {generatedStoryboard && generatedStoryboard.scenes.length > 0 && (
                  <div className="bg-tm-bg border border-tm-border rounded-2xl p-3.5 space-y-2">
                    <p className="text-[11px] font-black uppercase tracking-wider text-tm-accent flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" />
                      <span>
                        {language === 'hi'
                          ? `अध्याय सारांश (${generatedStoryboard.scenes.length} दृश्य — क्लिक करके देखें)`
                          : `Lesson Chapters (${generatedStoryboard.scenes.length} Scenes — Click to jump)`}
                      </span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                      {generatedStoryboard.scenes.map((sc, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            unlockTeacherAudio();
                            setJumpSceneIdx(idx);
                          }}
                          className="text-left bg-tm-surface hover:border-tm-accent border border-tm-border rounded-xl p-2.5 text-xs space-y-1 transition-colors"
                        >
                          <p className="font-bold text-tm-text truncate">
                            {idx + 1}. {sc.heading}
                          </p>
                          <p className="text-[11px] text-tm-text-soft line-clamp-2">
                            {sc.teacherSpeech || sc.caption}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full space-y-4">
                <div className="relative rounded-2xl overflow-hidden border border-tm-border shadow-lg aspect-video bg-slate-950 group">
                  <img
                    src={heroClassroomImg}
                    alt={language === 'hi' ? 'AI कक्षा वीडियो स्टूडियो' : 'AI Classroom Video Studio'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-80 group-hover:scale-[1.03] transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/20" />

                  <div className="absolute top-3 right-3 px-2.5 py-1.5 rounded-full bg-slate-950/80 backdrop-blur-sm border border-white/15">
                    <AaravBrandLogo variant="icon" className="w-7 h-7" />
                  </div>

                  <div className="absolute inset-x-4 bottom-4 flex items-center gap-3.5 text-left">
                    <CircularAvatar
                      src={teacherPrefs.teacherPhotoDataUrl || aiTeacherMentorImg}
                      alt={teacherPrefs.teacherName}
                      fallbackText={teacherPrefs.teacherName}
                      size="lg"
                      ringTone="amber"
                      animatedPulse
                    />
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-black uppercase tracking-wider text-amber-300">
                        {teacherPrefs.teacherName || 'Guruji AI'} · {videoStyle === 'cartoon-teacher' ? 'Cartoon Teacher' : videoStyle}
                      </p>
                      <p className="text-sm sm:text-base font-bold text-white leading-snug">
                        {language === 'hi'
                          ? 'इंटरैक्टिव कार्टून शिक्षक व स्केच वीडियो पूर्वावलोकन'
                          : 'Interactive Cartoon Teacher & Sketch Video Stage'}
                      </p>
                      <p className="text-xs text-slate-200/90 line-clamp-2">
                        {language === 'hi'
                          ? 'बाईं ओर से कोई विज्ञान, गणित या पर्यावरण विषय चुनें या अपना आरेख अपलोड करें।'
                          : 'Enter a topic prompt or upload a classroom diagram on the left to start.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
