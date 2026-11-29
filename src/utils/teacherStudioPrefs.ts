export type TeacherVoiceGender = 'female' | 'male';

export interface TeacherStudioPrefs {
  teacherName: string;
  teacherPhotoDataUrl: string | null;
  voiceGender: TeacherVoiceGender;
  autoSpeakInQuiz: boolean;
}

const STORAGE_KEY = 'tet_master_teacher_studio_prefs_v1';
export const TEACHER_PREFS_UPDATED_EVENT = 'tm-teacher-prefs-updated';

const DEFAULT_PREFS: TeacherStudioPrefs = {
  teacherName: 'Guruji AI',
  teacherPhotoDataUrl: null,
  voiceGender: 'female',
  autoSpeakInQuiz: true,
};

export function loadTeacherStudioPrefs(): TeacherStudioPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<TeacherStudioPrefs>;
    return {
      teacherName:
        typeof parsed.teacherName === 'string' && parsed.teacherName.trim()
          ? parsed.teacherName.trim().slice(0, 40)
          : DEFAULT_PREFS.teacherName,
      teacherPhotoDataUrl:
        typeof parsed.teacherPhotoDataUrl === 'string' &&
        (parsed.teacherPhotoDataUrl.startsWith('data:image/') ||
          /^https?:\/\//i.test(parsed.teacherPhotoDataUrl))
          ? parsed.teacherPhotoDataUrl
          : null,
      voiceGender: parsed.voiceGender === 'male' ? 'male' : 'female',
      autoSpeakInQuiz:
        typeof parsed.autoSpeakInQuiz === 'boolean' ? parsed.autoSpeakInQuiz : true,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveTeacherStudioPrefs(
  patch: Partial<TeacherStudioPrefs>
): TeacherStudioPrefs {
  const current = loadTeacherStudioPrefs();
  const next: TeacherStudioPrefs = {
    ...current,
    ...patch,
    teacherName:
      typeof (patch.teacherName ?? current.teacherName) === 'string' &&
      (patch.teacherName ?? current.teacherName).trim()
        ? (patch.teacherName ?? current.teacherName).trim().slice(0, 40)
        : DEFAULT_PREFS.teacherName,
    voiceGender: (patch.voiceGender ?? current.voiceGender) === 'male' ? 'male' : 'female',
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(TEACHER_PREFS_UPDATED_EVENT, { detail: next }));
    } catch {
      // Ignore storage quota issues cleanly
    }
  }
  return next;
}

export async function processTeacherPhotoUpload(file: File): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected photo.'));
    reader.readAsDataURL(file);
  });

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image file.'));
      el.src = rawUrl;
    });

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Center-crop square headshot so face fits nicely inside the cartoon teacher frame
      const minSide = Math.min(img.width || size, img.height || size);
      const sx = Math.max(0, ((img.width || size) - minSide) / 2);
      const sy = Math.max(0, ((img.height || size) - minSide) / 2);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
      return canvas.toDataURL('image/jpeg', 0.88);
    }
  } catch {
    // Fallback to raw data URL
  }
  return rawUrl;
}

/**
 * Pick the best matching OS speechSynthesis voice by gender & language
 * as a secondary browser voice option alongside Gemini neural TTS.
 */
export function selectBrowserVoiceByGender(
  gender: TeacherVoiceGender,
  language: 'hi' | 'en'
): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const langPrefix = language === 'hi' ? 'hi' : 'en';
  const langVoices = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
  const pool = langVoices.length > 0 ? langVoices : voices;

  const maleHints = /\b(male|man|rishi|prabhat|madhur|hemant|david|mark|alex|daniel|george|ravi|arjun|vikram|guy|chris|adam)\b/i;
  const femaleHints = /\b(female|woman|lekha|swara|kalpana|heera|neerja|priya|zira|samantha|victoria|karen|tessa|aria|jenny|libby|susan)\b/i;

  const preferred = pool.find((v) =>
    gender === 'male' ? maleHints.test(v.name) : femaleHints.test(v.name)
  );
  if (preferred) return preferred;

  // Pick a consistent distinct voice if gender name tags aren't exposed
  if (pool.length >= 2) {
    return gender === 'male' ? pool[pool.length - 1] : pool[0];
  }
  return pool[0] || null;
}
