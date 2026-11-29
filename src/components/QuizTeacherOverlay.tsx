import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Flag,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AaravBrandLogo } from './AaravBrandLogo';
import { CircularAvatar } from './CircularAvatar';
import aiTeacherMentorImg from '../assets/images/ai_teacher_mentor_1795312691757.jpg';
import {
  loadTeacherStudioPrefs,
  processTeacherPhotoUpload,
  saveTeacherStudioPrefs,
  TEACHER_PREFS_UPDATED_EVENT,
  TeacherStudioPrefs,
  TeacherVoiceGender,
} from '../utils/teacherStudioPrefs';
import { speakAsTeacher, stopTeacherVoicePlayback, unlockTeacherAudio } from '../utils/teacherVoicePlayer';

export interface TeacherOverlayFeedback {
  headline: string;
  spokenScript: string;
  visualCueType:
    | 'hint-bulb'
    | 'step-elimination'
    | 'concept-map'
    | 'section-trophy'
    | 'pedagogy-tip';
  teacherMood: 'encouraging' | 'thinking' | 'pointing' | 'celebrating';
  visualSteps: string[];
  encouragement: string;
}

export interface QuizTeacherOverlayProps {
  isOpen: boolean;
  isMinimized: boolean;
  onToggleMinimize: () => void;
  onClose: () => void;
  triggerType: 'flag' | 'section_complete' | 'hint';
  questionIndex: number;
  sectionLabel?: string;
  language: 'hi' | 'en';
  profilePhotoUrl?: string | null;
  loading: boolean;
  error: string | null;
  feedback: TeacherOverlayFeedback | null;
  onRetry: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export const QuizTeacherOverlay: React.FC<QuizTeacherOverlayProps> = ({
  isOpen,
  isMinimized,
  onToggleMinimize,
  onClose,
  triggerType,
  questionIndex,
  sectionLabel,
  language,
  profilePhotoUrl,
  loading,
  error,
  feedback,
  onRetry,
}) => {
  const [prefs, setPrefs] = useState<TeacherStudioPrefs>(() => loadTeacherStudioPrefs());
  const [showCustomize, setShowCustomize] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsLoading, setTtsLoading] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoImgRef = useRef<HTMLImageElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const lastSpokenScriptRef = useRef<string>('');

  // Sync Teacher Studio Preferences across components
  useEffect(() => {
    const onUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<TeacherStudioPrefs>).detail;
      if (detail) setPrefs(detail);
      else setPrefs(loadTeacherStudioPrefs());
    };
    window.addEventListener(TEACHER_PREFS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(TEACHER_PREFS_UPDATED_EVENT, onUpdated);
  }, []);

  // Load uploaded photo image for canvas cartoon framing
  useEffect(() => {
    photoImgRef.current = null;
    if (!prefs.teacherPhotoDataUrl) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      photoImgRef.current = img;
    };
    img.src = prefs.teacherPhotoDataUrl;
  }, [prefs.teacherPhotoDataUrl]);

  // Step highlight cycling for board notes
  useEffect(() => {
    const count = feedback?.visualSteps?.length || 0;
    if (!isOpen || isMinimized || count === 0) return;
    setActiveStepIdx(0);
    const id = window.setInterval(() => {
      setActiveStepIdx((prev) => (prev + 1) % count);
    }, 2400);
    return () => window.clearInterval(id);
  }, [feedback, isOpen, isMinimized]);

  const handlePlayVoice = async (scriptOverride?: string, genderOverride?: TeacherVoiceGender) => {
    const text = (scriptOverride ?? feedback?.spokenScript ?? '').trim();
    if (!text) return;
    const gender = genderOverride ?? prefs.voiceGender;

    ttsAbortRef.current?.abort();
    const ac = new AbortController();
    ttsAbortRef.current = ac;

    setTtsLoading(true);
    setVoiceNote(null);
    try {
      await speakAsTeacher({
        text,
        voiceGender: gender,
        language,
        signal: ac.signal,
        onStart: () => {
          setTtsLoading(false);
          setIsSpeaking(true);
        },
        onEnd: () => {
          setTtsLoading(false);
          setIsSpeaking(false);
        },
        onError: (msg) => {
          setVoiceNote(msg);
        },
      });
    } catch {
      setTtsLoading(false);
      setIsSpeaking(false);
    }
  };

  // Auto-speak feedback whenever Gemini finishes generating new feedback
  useEffect(() => {
    if (!isOpen || loading || !feedback?.spokenScript) return;
    const key = `${triggerType}:${questionIndex}:${feedback.spokenScript}`;
    if (lastSpokenScriptRef.current === key) return;
    lastSpokenScriptRef.current = key;

    if (prefs.autoSpeakInQuiz) {
      void handlePlayVoice(feedback.spokenScript, prefs.voiceGender);
    }
  }, [isOpen, loading, feedback, triggerType, questionIndex, prefs.autoSpeakInQuiz, prefs.voiceGender]);

  // Stop voice on close or unmount
  useEffect(() => {
    if (!isOpen) {
      ttsAbortRef.current?.abort();
      stopTeacherVoicePlayback();
      setIsSpeaking(false);
      setTtsLoading(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      ttsAbortRef.current?.abort();
      stopTeacherVoicePlayback();
    };
  }, []);

  // 60fps Animated Cartoon Teacher + Mini Chalkboard Canvas
  useEffect(() => {
    if (!isOpen || isMinimized) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startTs = performance.now();

    const renderFrame = (now: number) => {
      const t = (now - startTs) / 1000;
      const w = canvas.width;
      const h = canvas.height;

      // Classroom gradient backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, '#0F172A');
      bgGrad.addColorStop(1, '#1E293B');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Decorative Chalkboard on Right Side
      const boardX = w * 0.38;
      const boardY = 12;
      const boardW = w - boardX - 12;
      const boardH = h - 24;
      ctx.fillStyle = '#133A2A';
      drawRoundedRect(ctx, boardX, boardY, boardW, boardH, 12);
      ctx.fill();
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Chalkboard Header
      ctx.fillStyle = '#F59E0B';
      ctx.font = '800 11px "Poppins", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(
        triggerType === 'section_complete'
          ? '★ SECTION MILESTONE'
          : '💡 SMART TEACHER HINT',
        boardX + 12,
        boardY + 10
      );

      // Visual Steps / Loading Chalk Lines on Mini-Board
      const steps = loading
        ? ['Analyzing question...', 'Preparing hint...', 'Drawing concept...']
        : feedback?.visualSteps?.length
          ? feedback.visualSteps
          : [feedback?.encouragement || 'Keep going, focus cleanly!'];

      steps.slice(0, 3).forEach((step, idx) => {
        const sy = boardY + 34 + idx * 36;
        const isFocused = !loading && idx === activeStepIdx % steps.length;
        ctx.fillStyle = isFocused ? 'rgba(245, 158, 11, 0.22)' : 'rgba(255, 255, 255, 0.06)';
        drawRoundedRect(ctx, boardX + 10, sy, boardW - 20, 29, 8);
        ctx.fill();
        if (isFocused) {
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        ctx.fillStyle = isFocused ? '#FDE047' : '#34D399';
        ctx.font = '900 11px "Poppins", sans-serif';
        ctx.fillText(`${idx + 1}.`, boardX + 18, sy + 8);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '600 11px "Poppins", "Noto Sans Devanagari", sans-serif';
        ctx.fillText(step, boardX + 34, sy + 8, boardW - 50);
      });

      // Celebratory Stars for section_complete
      if (triggerType === 'section_complete' || feedback?.teacherMood === 'celebrating') {
        for (let s = 0; s < 6; s++) {
          const sx = boardX + 24 + ((s * 43 + t * 28) % (boardW - 36));
          const sy = boardY + 14 + Math.abs(Math.sin(t * 2.5 + s)) * (boardH - 28);
          ctx.fillStyle = s % 2 === 0 ? '#FDE047' : '#38BDF8';
          ctx.beginPath();
          ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Cartoon Teacher on Left Side
      const tx = w * 0.19;
      const bob = Math.sin(t * (isSpeaking ? 4.5 : 2.2)) * 2.5;
      const baseY = h * 0.93 + bob;
      const scale = Math.min(w / 460, h / 175) * 0.68;

      ctx.save();
      ctx.translate(tx, baseY);
      ctx.scale(scale, scale);

      // Navy Teacher Blazer
      ctx.fillStyle = '#1D4ED8';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, -40, -96, 80, 98, 20);
      ctx.fill();
      ctx.stroke();

      // Shirt Collar + Amber Tie
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-16, -96);
      ctx.lineTo(0, -60);
      ctx.lineTo(16, -96);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-6, -88);
      ctx.lineTo(6, -88);
      ctx.lineTo(8, -42);
      ctx.lineTo(0, -32);
      ctx.lineTo(-8, -42);
      ctx.closePath();
      ctx.fill();

      // Animated Pointing Arm + Pointer Stick aiming at focused chalkboard step
      const targetBoardY = boardY + 46 + (activeStepIdx % 3) * 36;
      const localTargetX = (boardX + 14 - tx) / scale;
      const localTargetY = (targetBoardY - baseY) / scale;
      const armAngle = Math.max(-0.9, Math.min(0.4, Math.atan2(localTargetY - (-78), localTargetX - 36)));

      ctx.save();
      ctx.translate(34, -78);
      ctx.rotate(armAngle);
      ctx.fillStyle = '#2563EB';
      drawRoundedRect(ctx, -4, -9, 46, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F2B88D';
      ctx.beginPath();
      ctx.arc(44, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(46, 0);
      ctx.lineTo(96, 0);
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(98, 0, 5 + Math.sin(t * 6) * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Head (Uploaded Real Teacher Photo OR Vector Male/Female Cartoon Teacher)
      ctx.save();
      ctx.translate(0, -142);
      ctx.rotate(Math.sin(t * 1.9) * 0.04);

      const userPhoto = photoImgRef.current;
      if (userPhoto && userPhoto.width > 0) {
        if (isSpeaking || loading) {
          ctx.strokeStyle = isSpeaking ? '#34D399' : '#F59E0B';
          ctx.lineWidth = 3.5;
          ctx.globalAlpha = 0.55 + Math.sin(t * 8) * 0.3;
          ctx.beginPath();
          ctx.arc(0, 0, 44 + Math.sin(t * 9) * 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, 39, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        const cover = Math.max(78 / userPhoto.width, 78 / userPhoto.height);
        ctx.drawImage(
          userPhoto,
          -(userPhoto.width * cover) / 2,
          -(userPhoto.height * cover) / 2,
          userPhoto.width * cover,
          userPhoto.height * cover
        );
        ctx.restore();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 39, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Cartoon Hair
        ctx.fillStyle = '#1E293B';
        if (prefs.voiceGender === 'female') {
          ctx.beginPath();
          ctx.arc(0, -6, 40, Math.PI * 0.78, Math.PI * 2.22);
          ctx.lineTo(40, 30);
          ctx.lineTo(-40, 30);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, -8, 38, Math.PI * 0.85, Math.PI * 2.15);
          ctx.fill();
        }

        // Face
        ctx.fillStyle = '#F4C29F';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, 34, 38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Hair bangs
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.moveTo(-33, -10);
        ctx.quadraticCurveTo(-15, -42, 12, -40);
        ctx.quadraticCurveTo(34, -35, 33, -10);
        ctx.quadraticCurveTo(8, -22, -33, -10);
        ctx.fill();

        // Eyes with blink
        const blink = t % 3.2 > 3.05;
        [-12, 12].forEach((ex) => {
          if (blink) {
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(ex - 5, -3);
            ctx.lineTo(ex + 5, -3);
            ctx.stroke();
          } else {
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.ellipse(ex, -3, 5.5, 6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0F172A';
            ctx.beginPath();
            ctx.arc(ex + 1.5, -3, 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        // Glasses
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, -21, -10, 18, 13, 3);
        ctx.stroke();
        drawRoundedRect(ctx, 3, -10, 18, 13, 3);
        ctx.stroke();

        // Animated Talking Mouth
        const open = isSpeaking ? Math.abs(Math.sin(t * 13)) : 0;
        if (open > 0.28) {
          ctx.fillStyle = '#9F1239';
          ctx.beginPath();
          ctx.ellipse(0, 18, 7.5, 2.5 + open * 5, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 14, 9, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
      }
      ctx.restore();
      ctx.restore();

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, isMinimized, triggerType, loading, feedback, activeStepIdx, isSpeaking, prefs.voiceGender, prefs.teacherPhotoDataUrl]);

  if (!isOpen) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processTeacherPhotoUpload(file);
      const updated = saveTeacherStudioPrefs({ teacherPhotoDataUrl: processed });
      setPrefs(updated);
      setVoiceNote(null);
    } catch {
      setVoiceNote(
        language === 'hi'
          ? 'फोटो लोड नहीं हो सकी। कृपया JPG या PNG चुनें।'
          : 'Could not process photo. Please try a JPG or PNG image.'
      );
    }
  };

  if (isMinimized) {
    return (
      <div className="fixed bottom-20 right-4 z-40">
        <button
          type="button"
          onClick={() => {
            unlockTeacherAudio();
            onToggleMinimize();
          }}
          className="flex items-center gap-2.5 bg-slate-900 text-white border-2 border-amber-400 px-3.5 py-2 rounded-2xl shadow-2xl hover:scale-[1.02] transition-transform"
        >
          <CircularAvatar
            src={prefs.teacherPhotoDataUrl || aiTeacherMentorImg}
            alt={prefs.teacherName}
            fallbackText={prefs.teacherName}
            size="sm"
            ringTone="amber"
            animatedPulse={isSpeaking}
            className="!p-0.5"
          />
          <div className="text-left leading-tight">
            <p className="text-xs font-black text-amber-300">{prefs.teacherName}</p>
            <p className="text-[10px] text-slate-300">
              {language === 'hi' ? 'AI शिक्षक हिंट खोलें' : 'Open Teacher Overlay'}
            </p>
          </div>
          <ChevronUp className="w-4 h-4 text-amber-300" />
        </button>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="AI Cartoon Teacher Assistant"
      className="fixed bottom-4 right-3 sm:right-5 z-40 w-[calc(100vw-1.5rem)] sm:w-[440px] max-w-md bg-tm-surface border-2 border-amber-500/80 rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200"
    >
      {/* Header Bar with Aarav IT Solutions Brand Logo & Controls */}
      <div className="bg-slate-950 text-white px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-0.5 shrink-0">
            <AaravBrandLogo variant="icon" className="w-7 h-7 shrink-0" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-black text-amber-300 truncate">
                {prefs.teacherName}
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-600/30 text-blue-300 border border-blue-500/40 whitespace-nowrap">
                {triggerType === 'section_complete'
                  ? sectionLabel || 'Section Done'
                  : `Q.${questionIndex + 1}`}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 truncate">
              Aarav IT Solutions · TET Master Apps
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Quick Male / Female Voice Toggle */}
          <div className="inline-flex bg-slate-900 border border-slate-700 rounded-lg p-0.5 text-[10px] font-black">
            <button
              type="button"
              onClick={() => {
                unlockTeacherAudio();
                const next = saveTeacherStudioPrefs({ voiceGender: 'female' });
                setPrefs(next);
                if (feedback?.spokenScript) void handlePlayVoice(feedback.spokenScript, 'female');
              }}
              className={`px-2 py-0.5 rounded-md transition-colors ${
                prefs.voiceGender === 'female'
                  ? 'bg-pink-500 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
              title={language === 'hi' ? 'महिला शिक्षक आवाज़' : 'Female Teacher Voice'}
            >
              {language === 'hi' ? 'महिला' : 'Female'}
            </button>
            <button
              type="button"
              onClick={() => {
                unlockTeacherAudio();
                const next = saveTeacherStudioPrefs({ voiceGender: 'male' });
                setPrefs(next);
                if (feedback?.spokenScript) void handlePlayVoice(feedback.spokenScript, 'male');
              }}
              className={`px-2 py-0.5 rounded-md transition-colors ${
                prefs.voiceGender === 'male'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
              title={language === 'hi' ? 'पुरुष शिक्षक आवाज़' : 'Male Teacher Voice'}
            >
              {language === 'hi' ? 'पुरुष' : 'Male'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowCustomize((v) => !v)}
            title={language === 'hi' ? 'अपनी शिक्षक फोटो और आवाज़ सेट करें' : 'Set Your Teacher Photo & Voice'}
            className={`p-1.5 rounded-lg border transition-colors ${
              showCustomize
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleMinimize}
            title={language === 'hi' ? 'छोटा करें' : 'Minimize'}
            className="p-1.5 rounded-lg bg-slate-900 text-slate-300 hover:text-white border border-slate-700"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            title={language === 'hi' ? 'बंद करें' : 'Close'}
            className="p-1.5 rounded-lg bg-slate-900 text-slate-300 hover:text-rose-400 border border-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Collapsible Photo & Voice Customization Drawer */}
      {showCustomize && (
        <div className="bg-tm-surface-alt border-b border-tm-border p-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-black text-tm-text flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-tm-accent" />
              {language === 'hi'
                ? 'शिक्षक के रूप में अपनी फोटो और नाम लगाएँ'
                : 'Use Your Own Photo & Name as Teacher'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-tm-accent text-tm-accent-fg font-black text-[11px] hover:bg-tm-accent-hover transition-colors">
              <Camera className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'फोटो चुनें' : 'Upload Photo'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>

            {profilePhotoUrl && (
              <button
                type="button"
                onClick={() => {
                  const next = saveTeacherStudioPrefs({ teacherPhotoDataUrl: profilePhotoUrl });
                  setPrefs(next);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-tm-surface border border-tm-border text-tm-text font-bold text-[11px] hover:border-tm-accent"
              >
                <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>{language === 'hi' ? 'प्रोफ़ाइल फोटो उपयोग करें' : 'Use Profile Photo'}</span>
              </button>
            )}

            {prefs.teacherPhotoDataUrl && (
              <button
                type="button"
                onClick={() => {
                  const next = saveTeacherStudioPrefs({ teacherPhotoDataUrl: null });
                  setPrefs(next);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 font-bold text-[11px]"
              >
                {language === 'hi' ? 'कार्टून पर वापस जाएं' : 'Reset Cartoon'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={prefs.teacherName}
              onChange={(e) => {
                const next = saveTeacherStudioPrefs({ teacherName: e.target.value });
                setPrefs(next);
              }}
              placeholder={language === 'hi' ? 'शिक्षक का नाम' : 'Teacher Name'}
              maxLength={32}
              className="flex-1 bg-tm-bg border border-tm-border rounded-xl px-2.5 py-1.5 text-xs font-bold text-tm-text focus:outline-none focus:border-tm-accent"
            />
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-tm-text-soft cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={prefs.autoSpeakInQuiz}
                onChange={(e) => {
                  const next = saveTeacherStudioPrefs({ autoSpeakInQuiz: e.target.checked });
                  setPrefs(next);
                }}
                className="accent-blue-600"
              />
              <span>{language === 'hi' ? 'ऑटो बोलें' : 'Auto Voice'}</span>
            </label>
          </div>
        </div>
      )}

      {/* Animated Cartoon Teacher + Mini Chalkboard Stage */}
      <div className="bg-slate-950 p-2.5">
        <canvas
          ref={canvasRef}
          width={440}
          height={165}
          className="w-full h-[155px] rounded-xl border border-slate-800 block"
        />
      </div>

      {/* Feedback Content & Voice Transport */}
      <div className="p-3.5 space-y-2.5 max-h-56 overflow-y-auto">
        {loading ? (
          <div className="flex items-center gap-2.5 text-xs font-bold text-tm-accent py-2">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>
              {triggerType === 'section_complete'
                ? language === 'hi'
                  ? 'शिक्षक आपके सेक्शन प्रदर्शन का विश्लेषण कर रहे हैं...'
                  : 'Teacher is preparing your section feedback...'
                : language === 'hi'
                  ? 'शिक्षक इस प्रश्न के लिए स्मार्ट संकेत तैयार कर रहे हैं...'
                  : 'Teacher is sketching a concept hint for you...'}
            </span>
          </div>
        ) : error ? (
          <div className="bg-rose-500/10 border border-rose-500/40 rounded-xl p-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
            <span className="font-semibold">{error}</span>
            <button
              type="button"
              onClick={() => {
                unlockTeacherAudio();
                onRetry();
              }}
              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold text-[11px] inline-flex items-center gap-1 shrink-0"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{language === 'hi' ? 'पुनः प्रयास' : 'Retry'}</span>
            </button>
          </div>
        ) : feedback ? (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-black text-tm-text">
                {triggerType === 'section_complete' ? (
                  <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                ) : (
                  <Flag className="w-4 h-4 text-amber-500 shrink-0" />
                )}
                <span>{feedback.headline}</span>
              </div>

              <button
                type="button"
                disabled={ttsLoading}
                onClick={() => {
                  unlockTeacherAudio();
                  if (isSpeaking) {
                    ttsAbortRef.current?.abort();
                    stopTeacherVoicePlayback();
                    setIsSpeaking(false);
                  } else {
                    void handlePlayVoice(feedback.spokenScript, prefs.voiceGender);
                  }
                }}
                className={`px-2.5 py-1 rounded-xl border text-[11px] font-black inline-flex items-center gap-1 shrink-0 transition-colors ${
                  isSpeaking
                    ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                    : 'bg-tm-surface-alt text-tm-text border-tm-border hover:border-tm-accent'
                }`}
              >
                {ttsLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : isSpeaking ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-tm-accent" />
                )}
                <span>
                  {ttsLoading
                    ? language === 'hi'
                      ? 'लोड...'
                      : 'Voice...'
                    : isSpeaking
                      ? language === 'hi'
                        ? 'रोकें'
                        : 'Stop'
                      : language === 'hi'
                        ? 'सुनें'
                        : 'Speak'}
                </span>
              </button>
            </div>

            <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed font-medium">
              {feedback.spokenScript}
            </p>

            {feedback.encouragement && (
              <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                ★ {feedback.encouragement}
              </p>
            )}

            {voiceNote && (
              <p className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                {voiceNote}
              </p>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
};
