export type AnimationStyle = 'cartoon-teacher' | 'sketchbook' | 'diagram-pro';
export type VisualType =
  | 'cycle'
  | 'orbit'
  | 'plant'
  | 'flow'
  | 'bars'
  | 'diagram'
  | 'waves'
  | 'network'
  | 'timeline';
export type TeacherPose = 'pointing' | 'explaining' | 'celebrating' | 'writing';

export interface StoryboardScene {
  heading: string;
  caption: string;
  teacherSpeech?: string;
  visualType: VisualType;
  motion: 'zoom-in' | 'pan-right' | 'orbit' | 'pulse' | 'flow-arrows';
  teacherPose?: TeacherPose;
  keyPoints: string[];
  durationSec: number;
}

export interface ConceptStoryboard {
  title: string;
  subtitle: string;
  bgStart: string;
  bgEnd: string;
  accentColor: string;
  visualStyle?: AnimationStyle;
  aspectRatio: '16:9' | '9:16';
  resolution: '360p' | '720p' | '1080p';
  durationSec: number;
  scenes: StoryboardScene[];
}

export function getCanvasDimensions(
  aspectRatio: '16:9' | '9:16',
  resolution: '360p' | '720p' | '1080p',
  forRecording = false
) {
  const presets = {
    '16:9': {
      '360p': { width: 640, height: 360 },
      '720p': { width: 1280, height: 720 },
      '1080p': forRecording ? { width: 1280, height: 720 } : { width: 1600, height: 900 },
    },
    '9:16': {
      '360p': { width: 360, height: 640 },
      '720p': { width: 720, height: 1280 },
      '1080p': forRecording ? { width: 720, height: 1280 } : { width: 900, height: 1600 },
    },
  } as const;
  return presets[aspectRatio][resolution];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = (text || '').trim().split(/\s+/);
  if (!words.length || !words[0]) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// Hand-drawn progressive chalk / ink stroke helpers (deterministic, flicker-free)
function drawSketchLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  progress: number,
  color: string,
  lineWidth = 2.5,
  seed = 1
) {
  const p = clamp01(progress);
  if (p <= 0.01) return;
  const ex = x1 + (x2 - x1) * p;
  const ey = y1 + (y2 - y1) * p;
  const mx = (x1 + ex) / 2 + Math.sin(seed * 3.1) * 2.2;
  const my = (y1 + ey) / 2 + Math.cos(seed * 2.7) * 2.2;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, my, ex, ey);
  ctx.stroke();

  // Subtle hand-sketched secondary stroke
  ctx.globalAlpha *= 0.38;
  ctx.lineWidth = Math.max(1, lineWidth * 0.65);
  ctx.beginPath();
  ctx.moveTo(x1 + 1.2, y1 - 1);
  ctx.quadraticCurveTo(mx - 1.5, my + 1.5, ex - 0.8, ey + 1);
  ctx.stroke();
  ctx.restore();
}

function drawSketchArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  progress: number,
  color: string,
  lineWidth = 2.5,
  seed = 1
) {
  const p = clamp01(progress);
  if (p <= 0.01) return;
  drawSketchLine(ctx, x1, y1, x2, y2, p, color, lineWidth, seed);

  if (p > 0.65) {
    const headScale = clamp01((p - 0.65) / 0.35);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = 10 * headScale + 2;
    const ex = x1 + (x2 - x1) * p;
    const ey = y1 + (y2 - y1) * p;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - headLen * Math.cos(angle - Math.PI / 6), ey - headLen * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - headLen * Math.cos(angle + Math.PI / 6), ey - headLen * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
    ctx.restore();
  }
}

function drawSketchCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  progress: number,
  strokeColor: string,
  fillColor?: string,
  lineWidth = 2.5
) {
  const p = clamp01(progress);
  if (p <= 0.01) return;
  ctx.save();
  if (fillColor && p > 0.25) {
    ctx.globalAlpha = clamp01((p - 0.25) / 0.75);
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
  ctx.stroke();

  if (p > 0.85) {
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = Math.max(1, lineWidth * 0.6);
    ctx.beginPath();
    ctx.arc(cx + 1.2, cy - 0.8, r + 1.2, -Math.PI / 3, Math.PI * 1.45);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSketchBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  progress: number,
  strokeColor: string,
  fillColor: string,
  lineWidth = 2.5
) {
  const p = easeOutCubic(progress);
  if (p <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = clamp01(p * 1.2);
  ctx.fillStyle = fillColor;
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lineWidth;
  ctx.stroke();

  // Offset hand-drawn outer sketch outline
  ctx.globalAlpha *= 0.35;
  ctx.lineWidth = Math.max(1, lineWidth * 0.55);
  drawRoundedRect(ctx, x - 1.8, y + 1.4, w + 3.2, h - 2, r + 1);
  ctx.stroke();
  ctx.restore();
}

function drawCartoonIcon(
  ctx: CanvasRenderingContext2D,
  kind: number,
  cx: number,
  cy: number,
  r: number,
  accent: string,
  ink: string
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const k = kind % 4;
  if (k === 0) {
    // Lightbulb icon
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.12, r * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(cx - r * 0.22, cy + r * 0.36, r * 0.44, r * 0.24);
    // Rays
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * r * 0.45, cy - r * 0.78);
      ctx.lineTo(cx + i * r * 0.6, cy - r * 0.96);
      ctx.stroke();
    }
  } else if (k === 1) {
    // Open Book icon
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.35);
    ctx.lineTo(cx - r * 0.72, cy - r * 0.48);
    ctx.lineTo(cx - r * 0.72, cy + r * 0.4);
    ctx.lineTo(cx, cy + r * 0.5);
    ctx.lineTo(cx + r * 0.72, cy + r * 0.4);
    ctx.lineTo(cx + r * 0.72, cy - r * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.35);
    ctx.lineTo(cx, cy + r * 0.5);
    ctx.stroke();
  } else if (k === 2) {
    // Glowing Star icon
    ctx.fillStyle = accent;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 0.72 : r * 0.34;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Checkmark Medal icon
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.64, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.28, cy + r * 0.02);
    ctx.lineTo(cx - r * 0.06, cy + r * 0.25);
    ctx.lineTo(cx + r * 0.32, cy - r * 0.22);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCartoonTeacher(
  ctx: CanvasRenderingContext2D,
  box: { x: number; y: number; w: number; h: number },
  targetPoint: { x: number; y: number },
  globalTimeSec: number,
  pose: TeacherPose,
  accent: string,
  isLightTheme: boolean,
  isNarrating = true,
  teacherPhotoImg: HTMLImageElement | null = null,
  voiceGender: 'male' | 'female' = 'female',
  teacherName = 'Guruji AI'
) {
  const cx = box.x + box.w * 0.48;
  const scale = Math.min(box.w / 170, box.h / 260);
  const bob = Math.sin(globalTimeSec * 2.2) * 3 * scale;
  const baseY = box.y + box.h * 0.94 + bob;

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  const outline = isLightTheme ? '#1E293B' : '#0F172A';

  // Soft floor shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 56, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torso / Blazer / Kurta Jacket
  ctx.fillStyle = '#1E3A8A'; // Professional educator navy coat
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, -46, -112, 92, 114, 24);
  ctx.fill();
  ctx.stroke();

  // Crisp Shirt Collar & Tie/Scarf
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-20, -112);
  ctx.lineTo(0, -68);
  ctx.lineTo(20, -112);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Saffron/Amber Tie / Stole Accent
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-7, -102);
  ctx.lineTo(7, -102);
  ctx.lineTo(10, -46);
  ctx.lineTo(0, -34);
  ctx.lineTo(-10, -46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pocket Name Tag with Teacher Name
  ctx.fillStyle = '#F8FAFC';
  drawRoundedRect(ctx, 10, -78, 30, 14, 3);
  ctx.fill();
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 6.5px "Poppins", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((teacherName || 'TEACHER').slice(0, 8), 25, -71, 26);

  // Left Arm (holding colorful book or gesturing)
  const leftWave = pose === 'celebrating' ? Math.sin(globalTimeSec * 6) * 0.25 - 0.5 : Math.sin(globalTimeSec * 2) * 0.06;
  ctx.save();
  ctx.translate(-44, -95);
  ctx.rotate(leftWave);
  ctx.fillStyle = '#1E40AF';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, -16, 0, 22, 58, 10);
  ctx.fill();
  ctx.stroke();
  // Hand + Notebook
  ctx.fillStyle = '#F2B88D';
  ctx.beginPath();
  ctx.arc(-5, 62, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (pose !== 'celebrating') {
    ctx.fillStyle = '#F59E0B';
    drawRoundedRect(ctx, -28, 50, 34, 24, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-24, 54, 26, 4);
  }
  ctx.restore();

  // Neck
  ctx.fillStyle = '#E8A87C';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3;
  ctx.fillRect(-12, -130, 24, 22);
  ctx.strokeRect(-12, -130, 24, 22);

  // Head (Custom Uploaded Teacher Photo OR Animated Vector Male/Female Face)
  const headTilt = Math.sin(globalTimeSec * 1.6) * 0.035;
  ctx.save();
  ctx.translate(0, -164);
  ctx.rotate(headTilt);

  if (teacherPhotoImg && teacherPhotoImg.width > 0) {
    // Animated audio-reactive outer speaking ring around real teacher photo
    if (isNarrating) {
      const speakPulse = 47 + Math.sin(globalTimeSec * 10) * 3.5;
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.45 + Math.sin(globalTimeSec * 8) * 0.25;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, speakPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp Circular Cartoon Frame with Uploaded Portrait
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.clip();

    const iw = teacherPhotoImg.width;
    const ih = teacherPhotoImg.height;
    const coverScale = Math.max(84 / iw, 84 / ih);
    const dw = iw * coverScale;
    const dh = ih * coverScale;
    ctx.drawImage(teacherPhotoImg, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.stroke();

    // Animated tiny "TEACHING" indicator cleanly below circular portrait edge
    if (isNarrating) {
      ctx.fillStyle = '#10B981';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, -22, 42, 44, 14, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 7.5px "Poppins", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TEACHING', 0, 49);
    }
  } else {
    // Back hair (Female shoulder length vs Male short)
    ctx.fillStyle = '#1E293B';
    if (voiceGender === 'female') {
      ctx.beginPath();
      ctx.arc(0, -6, 44, Math.PI * 0.78, Math.PI * 2.22);
      ctx.lineTo(44, 34);
      ctx.lineTo(-44, 34);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, -8, 42, Math.PI * 0.85, Math.PI * 2.15);
      ctx.fill();
    }

    // Ears
    ctx.fillStyle = '#E8A87C';
    ctx.beginPath();
    ctx.arc(-38, 2, 8, 0, Math.PI * 2);
    ctx.arc(38, 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Face
    ctx.fillStyle = '#F4C29F';
    ctx.beginPath();
    ctx.ellipse(0, 0, 37, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Stylish Hair Sweep
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(-36, -10);
    ctx.quadraticCurveTo(-20, -48, 12, -45);
    ctx.quadraticCurveTo(38, -40, 36, -12);
    ctx.quadraticCurveTo(10, -24, -14, -18);
    ctx.quadraticCurveTo(-26, -14, -36, -10);
    ctx.fill();

    // Eyebrows (animated expressiveness)
    const browLift = pose === 'explaining' ? -2.5 : Math.sin(globalTimeSec * 3) * 1.2;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-20, -14 + browLift);
    ctx.quadraticCurveTo(-13, -18 + browLift, -6, -14 + browLift);
    ctx.moveTo(6, -14 + browLift);
    ctx.quadraticCurveTo(13, -18 + browLift, 20, -14 + browLift);
    ctx.stroke();

    // Eyes + Periodic Blink
    const blinkCycle = globalTimeSec % 3.4;
    const isBlinking = blinkCycle > 3.24;
    [-13, 13].forEach((ex) => {
      if (isBlinking) {
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(ex - 6, -3);
        ctx.lineTo(ex + 6, -3);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(ex, -3, 6.5, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(ex + 1.8, -3, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex + 2.8, -4.5, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Teacher Glasses
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.4;
    drawRoundedRect(ctx, -23, -11, 20, 15, 4);
    ctx.stroke();
    drawRoundedRect(ctx, 3, -11, 20, 15, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3, -4);
    ctx.lineTo(3, -4);
    ctx.stroke();

    // Rosy Cartoon Cheeks
    ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-22, 9, 6.5, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(22, 9, 6.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute Nose
    ctx.strokeStyle = '#C98A63';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 6, 3.2, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // Animated Speaking Mouth
    const talkFactor = isNarrating
      ? Math.max(0, Math.sin(globalTimeSec * 12) * 0.5 + 0.5) *
        (Math.sin(globalTimeSec * 3.1) > -0.55 ? 1 : 0.15)
      : 0;
    if (talkFactor > 0.28) {
      ctx.fillStyle = '#9F1239';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 20, 8.5, 3 + talkFactor * 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-5, 16, 10, 2.5);
    } else {
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 16, 10, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Right Teaching Arm + Pointer Stick aimed smoothly toward the board target
  const shoulderX = 42;
  const shoulderY = -92;
  const localTargetX = (targetPoint.x - cx) / Math.max(0.25, scale);
  const localTargetY = (targetPoint.y - baseY) / Math.max(0.25, scale);
  const aimAngle = Math.atan2(localTargetY - shoulderY, localTargetX - shoulderX);
  const clampedAngle = Math.max(-1.05, Math.min(0.45, aimAngle));

  ctx.save();
  ctx.translate(shoulderX, shoulderY);
  ctx.rotate(clampedAngle);

  // Upper/Lower Arm
  ctx.fillStyle = '#1E40AF';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, -6, -10, 58, 20, 10);
  ctx.fill();
  ctx.stroke();

  // Hand
  ctx.fillStyle = '#F2B88D';
  ctx.beginPath();
  ctx.arc(54, 0, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Teaching Pointer Stick
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(56, 0);
  ctx.lineTo(132, 0);
  ctx.stroke();

  // Glowing Pointer Tip
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(134, 0, 6.5 + Math.sin(globalTimeSec * 6) * 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  revealProgress: number,
  accent: string,
  tailDirection: 'left' | 'bottom',
  isLightTheme: boolean
) {
  ctx.save();
  ctx.fillStyle = isLightTheme ? '#FFFFFF' : 'rgba(255, 255, 255, 0.96)';
  ctx.strokeStyle = isLightTheme ? '#1E293B' : accent;
  ctx.lineWidth = 2.6;
  drawRoundedRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();

  // Speech bubble pointer tail
  ctx.beginPath();
  if (tailDirection === 'left') {
    ctx.moveTo(x, y + h * 0.52);
    ctx.lineTo(x - 14, y + h * 0.68);
    ctx.lineTo(x + 8, y + h * 0.72);
  } else {
    ctx.moveTo(x + 28, y + h);
    ctx.lineTo(x + 18, y + h + 13);
    ctx.lineTo(x + 44, y + h);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Animated typed/revealed words
  const words = (text || '').trim().split(/\s+/);
  const shownCount = Math.max(1, Math.ceil(words.length * clamp01(revealProgress / 0.75)));
  const revealedText = words.slice(0, shownCount).join(' ');

  const fontSize = Math.max(12, Math.min(18, Math.round(h * 0.22)));
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 ${fontSize}px "Poppins", "Inter", "Noto Sans Devanagari", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const lines = wrapLines(ctx, revealedText, w - 26).slice(0, 3);
  const lineH = Math.round(fontSize * 1.32);
  const startY = y + Math.max(8, (h - lines.length * lineH) / 2);
  lines.forEach((line, idx) => {
    ctx.fillText(line, x + 13, startY + idx * lineH, w - 26);
  });
  ctx.restore();
}

function drawClassroomSketchVisual(
  ctx: CanvasRenderingContext2D,
  scene: StoryboardScene,
  progress: number,
  globalTimeSec: number,
  box: { x: number; y: number; w: number; h: number },
  accent: string,
  inkColor: string,
  cardFill: string,
  uploadedImg: HTMLImageElement | null
) {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const minDim = Math.min(box.w, box.h);
  const points = scene.keyPoints.length > 0 ? scene.keyPoints : ['Concept', 'Mechanism', 'Key Fact'];

  ctx.save();

  // If uploaded classroom image / diagram exists, pin it cleanly on the board and annotate over it!
  if (uploadedImg) {
    const containScale = Math.min((box.w * 0.88) / uploadedImg.width, (box.h * 0.88) / uploadedImg.height);
    const zoom =
      scene.motion === 'zoom-in'
        ? 1 + progress * 0.1
        : scene.motion === 'pulse'
        ? 1 + Math.sin(globalTimeSec * 2.4) * 0.025
        : 1.02;
    const panX = scene.motion === 'pan-right' ? (progress - 0.5) * Math.min(28, box.w * 0.04) : 0;
    const drawW = uploadedImg.width * containScale * zoom;
    const drawH = uploadedImg.height * containScale * zoom;
    const imgX = cx - drawW / 2 + panX;
    const imgY = cy - drawH / 2;

    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, imgX - 8, imgY - 8, drawW + 16, drawH + 16, 12);
    ctx.fill();
    ctx.drawImage(uploadedImg, imgX, imgY, drawW, drawH);

    // Masking tape corners on pinned diagram
    ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.fillRect(imgX - 10, imgY - 12, 26, 10);
    ctx.fillRect(imgX + drawW - 16, imgY - 12, 26, 10);

    // Animated chalk highlight circle moving across diagram
    const hlX = cx + Math.cos(globalTimeSec * 1.1) * (drawW * 0.2);
    const hlY = cy + Math.sin(globalTimeSec * 1.5) * (drawH * 0.16);
    drawSketchCircle(ctx, hlX, hlY, minDim * 0.16, 1, accent, undefined, 3.5);
    ctx.restore();
    return;
  }

  const labelFont = Math.max(12, Math.round(minDim * 0.056));
  ctx.font = `700 ${labelFont}px "Poppins", "Noto Sans Devanagari", sans-serif`;

  if (scene.visualType === 'cycle') {
    // Expressive Cartoon Water / Natural Cycle Sketch
    const sunX = box.x + box.w * 0.18;
    const sunY = box.y + box.h * 0.22;
    const sunR = minDim * 0.11;

    // Animated Smiling Cartoon Sun
    drawSketchCircle(ctx, sunX, sunY, sunR, clamp01(progress * 2.8), '#F59E0B', '#FDE047', 3);
    for (let rIdx = 0; rIdx < 8; rIdx++) {
      const ang = (rIdx * Math.PI) / 4 + globalTimeSec * 0.5;
      drawSketchLine(
        ctx,
        sunX + Math.cos(ang) * (sunR + 6),
        sunY + Math.sin(ang) * (sunR + 6),
        sunX + Math.cos(ang) * (sunR + 17),
        sunY + Math.sin(ang) * (sunR + 17),
        clamp01(progress * 2.4),
        '#FBBF24',
        2.6,
        rIdx
      );
    }
    if (progress > 0.2) {
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(sunX - sunR * 0.3, sunY - 2, 2.2, 0, Math.PI * 2);
      ctx.arc(sunX + sunR * 0.3, sunY - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sunX, sunY + 1, sunR * 0.42, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }

    // Fluffy Cartoon Cloud with animated raindrops
    const cloudDrift = Math.sin(globalTimeSec * 1.1) * 10;
    const cloudX = box.x + box.w * 0.7 + cloudDrift;
    const cloudY = box.y + box.h * 0.22;
    const cFade = clamp01((progress - 0.1) * 2.5);
    if (cFade > 0.05) {
      ctx.save();
      ctx.globalAlpha = cFade;
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.6;
      [
        [-22, 6, 20],
        [0, -8, 25],
        [24, 4, 21],
        [4, 10, 22],
      ].forEach(([ox, oy, rr]) => {
        ctx.beginPath();
        ctx.arc(cloudX + ox, cloudY + oy, rr, 0, Math.PI * 2);
        ctx.fill();
      });
      // Falling cartoon raindrops
      for (let d = 0; d < 5; d++) {
        const dropOffset = ((globalTimeSec * 70 + d * 24) % 72);
        const rx = cloudX - 24 + d * 12;
        const ry = cloudY + 28 + dropOffset;
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Hills & Wavy River at bottom
    const hillBaseY = box.y + box.h * 0.86;
    if (progress > 0.15) {
      ctx.save();
      ctx.globalAlpha = clamp01((progress - 0.15) * 2.2);
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.moveTo(box.x + box.w * 0.56, hillBaseY);
      ctx.quadraticCurveTo(box.x + box.w * 0.72, hillBaseY - box.h * 0.34, box.x + box.w * 0.92, hillBaseY);
      ctx.closePath();
      ctx.fill();

      // Wavy Blue Ocean/River
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.moveTo(box.x + 14, hillBaseY);
      for (let wx = box.x + 14; wx <= box.x + box.w * 0.68; wx += 14) {
        const wy = hillBaseY - 6 + Math.sin(wx * 0.08 + globalTimeSec * 4) * 4;
        ctx.lineTo(wx, wy);
      }
      ctx.lineTo(box.x + box.w * 0.68, hillBaseY + 22);
      ctx.lineTo(box.x + 14, hillBaseY + 22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Curved Evaporation + Condensation Cycle Arrows & Labels
    drawSketchArrow(
      ctx,
      box.x + box.w * 0.28,
      hillBaseY - 14,
      box.x + box.w * 0.45,
      cloudY + 12,
      clamp01((progress - 0.2) * 2.2),
      accent,
      3,
      2
    );
    drawSketchArrow(
      ctx,
      box.x + box.w * 0.55,
      cloudY + 18,
      box.x + box.w * 0.68,
      hillBaseY - 34,
      clamp01((progress - 0.3) * 2.2),
      '#38BDF8',
      3,
      3
    );

    // Place 3 cycle badges
    const badgeCoords = [
      [box.x + box.w * 0.28, box.y + box.h * 0.52],
      [box.x + box.w * 0.52, box.y + box.h * 0.16],
      [box.x + box.w * 0.76, box.y + box.h * 0.55],
    ];
    points.slice(0, 3).forEach((pt, idx) => {
      const [bx, by] = badgeCoords[idx];
      const bw = Math.min(box.w * 0.34, Math.max(94, ctx.measureText(pt).width + 22));
      drawSketchBox(ctx, bx - bw / 2, by - 17, bw, 34, 11, clamp01(progress * 2.2 - idx * 0.15), accent, cardFill, 2.2);
      ctx.fillStyle = inkColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pt, bx, by, bw - 14);
    });
  } else if (scene.visualType === 'plant') {
    // Cartoon Plant / Photosynthesis Sketch
    const stemX = cx;
    const groundY = box.y + box.h * 0.85;
    const topY = box.y + box.h * 0.3;

    // Ground patch
    drawSketchLine(ctx, cx - box.w * 0.35, groundY, cx + box.w * 0.35, groundY, progress * 3, '#D97706', 4, 4);
    // Growing Stem
    drawSketchLine(ctx, stemX, groundY, stemX, topY, clamp01((progress - 0.05) * 2.5), '#22C55E', 6, 5);

    if (progress > 0.2) {
      const leafGrow = easeOutCubic((progress - 0.2) * 2.2);
      ctx.save();
      ctx.globalAlpha = leafGrow;
      // Left & Right Cartoon Leaves
      [-1, 1].forEach((dir, lIdx) => {
        ctx.save();
        ctx.translate(stemX, cy + lIdx * 18);
        ctx.rotate(dir * (-0.45 + Math.sin(globalTimeSec * 2 + lIdx) * 0.04));
        ctx.fillStyle = '#22C55E';
        ctx.strokeStyle = '#15803D';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(dir * 48 * leafGrow, 0, 48 * leafGrow, 20 * leafGrow, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });

      // Cute Smiling Cartoon Flower at Top
      const flowerR = 26 * leafGrow;
      for (let p = 0; p < 6; p++) {
        const ang = (p * Math.PI) / 3 + globalTimeSec * 0.3;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(stemX + Math.cos(ang) * flowerR, topY + Math.sin(ang) * flowerR, 14 * leafGrow, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(stemX, topY, 16 * leafGrow, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Animated Sunbeam & Nutrient Pills
    drawSketchArrow(ctx, box.x + 40, box.y + 30, stemX - 36, cy - 22, clamp01((progress - 0.25) * 2), '#FBBF24', 2.8, 7);
    points.slice(0, 3).forEach((pt, idx) => {
      const py = box.y + box.h * (0.24 + idx * 0.28);
      const px = idx % 2 === 0 ? box.x + box.w * 0.2 : box.x + box.w * 0.8;
      const bw = Math.min(box.w * 0.34, Math.max(92, ctx.measureText(pt).width + 20));
      drawSketchBox(ctx, px - bw / 2, py - 16, bw, 32, 10, clamp01(progress * 2 - idx * 0.15), accent, cardFill, 2.2);
      ctx.fillStyle = inkColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pt, px, py, bw - 12);
    });
  } else if (scene.visualType === 'orbit') {
    const orbitR = minDim * 0.36;
    drawSketchCircle(ctx, cx, cy, orbitR, clamp01(progress * 2.5), accent, undefined, 2.5);
    drawSketchCircle(ctx, cx, cy, orbitR * 0.62, clamp01(progress * 2.2), '#38BDF8', undefined, 2);

    // Core smiling/glowing star
    const pulse = 1 + Math.sin(globalTimeSec * 3.5) * 0.06;
    drawSketchCircle(ctx, cx, cy, minDim * 0.12 * pulse, clamp01(progress * 3), '#F59E0B', accent, 3);

    points.slice(0, 4).forEach((pt, idx) => {
      const ang = (idx / Math.min(4, points.length)) * Math.PI * 2 - Math.PI / 2 + globalTimeSec * 0.55;
      const rad = idx % 2 === 0 ? orbitR : orbitR * 0.62;
      const nx = cx + Math.cos(ang) * rad;
      const ny = cy + Math.sin(ang) * rad;
      const bw = Math.min(box.w * 0.34, Math.max(90, ctx.measureText(pt).width + 22));
      drawSketchBox(ctx, nx - bw / 2, ny - 16, bw, 32, 12, clamp01(progress * 2.4 - idx * 0.12), accent, cardFill, 2.2);
      ctx.fillStyle = inkColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pt, nx, ny, bw - 12);
    });
  } else if (scene.visualType === 'bars') {
    const count = Math.min(4, points.length);
    const gap = box.w * 0.06;
    const barW = Math.min(96, (box.w * 0.72 - gap * (count - 1)) / count);
    const totalW = count * barW + (count - 1) * gap;
    const startX = cx - totalW / 2;
    const baseY = box.y + box.h * 0.8;
    const maxBarH = box.h * 0.56;

    // Hand-drawn X and Y axes
    drawSketchLine(ctx, startX - 18, baseY, startX + totalW + 22, baseY, progress * 3, inkColor, 3, 10);
    drawSketchLine(ctx, startX - 18, baseY, startX - 18, box.y + 24, progress * 3, inkColor, 3, 11);

    points.slice(0, count).forEach((pt, idx) => {
      const targetFrac = 0.44 + ((idx + 1) / (count + 0.5)) * 0.52;
      const anim = easeOutCubic(progress * 1.9 - idx * 0.14);
      const bh = Math.max(12, maxBarH * targetFrac * anim);
      const bx = startX + idx * (barW + gap);
      const by = baseY - bh;
      const barColor = idx % 2 === 0 ? accent : '#38BDF8';
      drawSketchBox(ctx, bx, by, barW, bh, 8, anim, inkColor, barColor, 2.2);

      ctx.fillStyle = inkColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(pt, bx + barW / 2, baseY + 10, barW + gap * 0.65);
    });
  } else if (scene.visualType === 'waves') {
    [accent, '#38BDF8', '#34D399'].forEach((wColor, wIdx) => {
      ctx.save();
      ctx.strokeStyle = wColor;
      ctx.lineWidth = wIdx === 0 ? 4 : 2.5;
      ctx.globalAlpha = (wIdx === 0 ? 0.95 : 0.5) * clamp01(progress * 2.5);
      ctx.beginPath();
      const endX = box.x + 22 + (box.w - 44) * clamp01(progress * 1.6);
      for (let px = box.x + 22; px <= endX; px += 6) {
        const rel = (px - box.x) / box.w;
        const amp = minDim * (0.14 - wIdx * 0.025);
        const py = cy + Math.sin(rel * Math.PI * 3.5 + globalTimeSec * (2.2 + wIdx * 0.4) + wIdx) * amp;
        if (px === box.x + 22) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    });

    points.slice(0, 3).forEach((pt, idx) => {
      const rel = (idx + 1) / 4;
      const px = box.x + box.w * rel;
      const py = cy + Math.sin(rel * Math.PI * 3.5 + globalTimeSec * 2.2) * (minDim * 0.14);
      const bw = Math.min(box.w * 0.3, Math.max(86, ctx.measureText(pt).width + 20));
      drawSketchBox(ctx, px - bw / 2, py - 17, bw, 34, 10, clamp01(progress * 2 - idx * 0.15), accent, cardFill, 2.2);
      ctx.fillStyle = inkColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pt, px, py, bw - 12);
    });
  } else {
    // 'flow' | 'diagram' | 'network' | 'timeline' — Hand-drawn comic step cards with cartoon icons
    const items = points.slice(0, 4);
    const count = items.length;
    const cols = count >= 3 && box.w > 420 ? 2 : 1;
    const rows = Math.ceil(count / cols);
    const padX = Math.max(12, box.w * 0.05);
    const padY = Math.max(12, box.h * 0.06);
    const cellW = (box.w - padX * (cols + 1)) / cols;
    const cellH = Math.min(92, (box.h - padY * (rows + 1)) / rows);
    const startTop = cy - (rows * cellH + (rows - 1) * padY) / 2;

    const centers: Array<{ x: number; y: number }> = [];
    items.forEach((_, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = box.x + padX + c * (cellW + padX);
      const y = startTop + r * (cellH + padY);
      centers.push({ x: x + cellW / 2, y: y + cellH / 2 });
    });

    // Draw connecting sketch arrows first
    for (let i = 0; i < centers.length - 1; i++) {
      const a = centers[i];
      const b = centers[i + 1];
      drawSketchArrow(
        ctx,
        a.x,
        a.y,
        b.x,
        b.y,
        clamp01(progress * 2.1 - i * 0.18),
        accent,
        2.8,
        i + 20
      );
    }

    // Draw sketch step cards with cartoon icon badges
    const activeHighlightIdx = Math.min(items.length - 1, Math.floor(progress * items.length));
    items.forEach((pt, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const floatY = idx === activeHighlightIdx ? Math.sin(globalTimeSec * 4) * 3 : 0;
      const x = box.x + padX + c * (cellW + padX);
      const y = startTop + r * (cellH + padY) + floatY;
      const reveal = clamp01(progress * 2.2 - idx * 0.16);
      const borderCol = idx === activeHighlightIdx ? accent : inkColor;

      drawSketchBox(ctx, x, y, cellW, cellH, 14, reveal, borderCol, cardFill, idx === activeHighlightIdx ? 3.2 : 2);

      if (reveal > 0.25) {
        const iconR = Math.min(20, cellH * 0.28);
        drawCartoonIcon(ctx, idx, x + 28, y + cellH / 2, iconR, accent, inkColor);

        ctx.save();
        ctx.fillStyle = accent;
        ctx.font = `900 ${Math.max(10, Math.round(minDim * 0.036))}px "Poppins", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`STEP ${idx + 1}`, x + 56, y + 10);

        ctx.fillStyle = inkColor;
        ctx.font = `700 ${Math.max(12, Math.round(minDim * 0.048))}px "Poppins", "Noto Sans Devanagari", sans-serif`;
        const lines = wrapLines(ctx, pt, cellW - 68).slice(0, 2);
        const lh = Math.round(minDim * 0.058);
        lines.forEach((line, lIdx) => {
          ctx.fillText(line, x + 56, y + 28 + lIdx * lh, cellW - 68);
        });
        ctx.restore();
      }
    });
  }

  ctx.restore();
}

export function drawStoryboardFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  storyboard: ConceptStoryboard,
  elapsedSec: number,
  uploadedImg: HTMLImageElement | null,
  options?: {
    isPlaying?: boolean;
    teacherPhotoImg?: HTMLImageElement | null;
    voiceGender?: 'male' | 'female';
    teacherName?: string;
  }
) {
  const totalSec = Math.max(1, storyboard.durationSec || 30);
  const clampedElapsed = Math.max(0, Math.min(totalSec, elapsedSec));
  const style: AnimationStyle = storyboard.visualStyle || 'cartoon-teacher';
  const isLightTheme = style === 'sketchbook';
  const isNarrating = options?.isPlaying ?? true;

  // Locate active scene
  let acc = 0;
  let activeIdx = 0;
  let sceneElapsed = 0;
  for (let i = 0; i < storyboard.scenes.length; i++) {
    const dur = Math.max(1, storyboard.scenes[i].durationSec || totalSec / storyboard.scenes.length);
    if (clampedElapsed <= acc + dur || i === storyboard.scenes.length - 1) {
      activeIdx = i;
      sceneElapsed = Math.max(0, clampedElapsed - acc);
      break;
    }
    acc += dur;
  }
  const scene = storyboard.scenes[activeIdx];
  const sceneDur = Math.max(1, scene.durationSec || totalSec / storyboard.scenes.length);
  const sceneProgress = clamp01(sceneElapsed / sceneDur);

  const accent = storyboard.accentColor || (isLightTheme ? '#2563EB' : '#F59E0B');
  const pad = Math.round(Math.min(width, height) * 0.044);
  const isPortrait = height > width;

  // 1. Classroom / Sketchbook Backdrop
  if (style === 'sketchbook') {
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#FFFDF7');
    bgGrad.addColorStop(1, '#F1F5F9');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Notebook grid lines
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else {
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, style === 'cartoon-teacher' ? '#1E293B' : storyboard.bgStart || '#0F172A');
    bgGrad.addColorStop(1, style === 'cartoon-teacher' ? '#0F172A' : storyboard.bgEnd || '#1E293B');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Top Lesson Title & Circular Aarav Logo Watermark Area
  const headerH = Math.round(height * 0.13);
  const wmFont = Math.max(10, Math.round(Math.min(width, height) * 0.016));
  const wmLogoR = Math.max(10, Math.round(wmFont * 0.95));
  const wmPadX = 11;
  ctx.save();
  ctx.font = `800 ${wmFont}px "Poppins", sans-serif`;
  const wmText = isPortrait ? 'AARAV IT · TET MASTER' : 'AARAV IT SOLUTIONS · TET MASTER APPS';
  const measuredTextW = ctx.measureText(wmText).width;
  const wmPillH = Math.max(wmLogoR * 2 + 8, wmFont + 16);
  const wmPillW = Math.min(width * 0.52, wmPadX * 2 + wmLogoR * 2 + 8 + measuredTextW);
  const wmX = width - pad - wmPillW;
  const wmY = Math.round(pad * 0.72);
  ctx.restore();

  const headerTextMaxW = Math.max(140, wmX - pad - 16);

  ctx.fillStyle = isLightTheme ? '#2563EB' : accent;
  ctx.font = `800 ${Math.max(11, Math.round(Math.min(width, height) * 0.021))}px "Poppins", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    `${storyboard.subtitle.toUpperCase()}  ·  CHAPTER ${activeIdx + 1}/${storyboard.scenes.length}`,
    pad,
    pad * 0.78,
    headerTextMaxW
  );

  ctx.fillStyle = isLightTheme ? '#0F172A' : '#FFFFFF';
  ctx.font = `900 ${Math.max(16, Math.round(Math.min(width, height) * 0.038))}px "Poppins", "Noto Sans Devanagari", sans-serif`;
  ctx.fillText(
    storyboard.title,
    pad,
    pad * 0.78 + Math.round(height * 0.034),
    headerTextMaxW
  );

  // 3. Layout: Classroom Blackboard + Teacher Area + Speech Bubble
  const bottomBarH = Math.round(height * 0.055);
  const contentTop = pad + headerH * 0.88;
  const contentH = height - contentTop - bottomBarH - pad * 0.6;

  const boardBox = isPortrait
    ? {
        x: pad,
        y: contentTop,
        w: width - pad * 2,
        h: Math.round(contentH * 0.62),
      }
    : {
        x: Math.round(width * 0.25),
        y: contentTop,
        w: width - Math.round(width * 0.25) - pad,
        h: contentH,
      };

  const teacherBox = isPortrait
    ? {
        x: pad,
        y: boardBox.y + boardBox.h + 10,
        w: Math.round(width * 0.32),
        h: contentH - boardBox.h - 10,
      }
    : {
        x: pad * 0.7,
        y: contentTop + Math.round(contentH * 0.34),
        w: Math.round(width * 0.22),
        h: Math.round(contentH * 0.66),
      };

  const bubbleBox = isPortrait
    ? {
        x: teacherBox.x + teacherBox.w + 10,
        y: boardBox.y + boardBox.h + 12,
        w: width - pad - (teacherBox.x + teacherBox.w + 10),
        h: Math.min(126, contentH - boardBox.h - 18),
      }
    : {
        x: pad * 0.8,
        y: contentTop,
        w: Math.round(width * 0.225),
        h: Math.round(contentH * 0.31),
      };

  // Draw Framed Chalkboard / Whiteboard
  const boardBg =
    style === 'sketchbook'
      ? '#FFFFFF'
      : style === 'cartoon-teacher'
      ? '#133A2A'
      : '#0B172A';
  const boardBorder = style === 'cartoon-teacher' ? '#92400E' : style === 'sketchbook' ? '#CBD5E1' : '#334155';
  const boardInk = isLightTheme ? '#0F172A' : '#F8FAFC';
  const cardFill = isLightTheme ? '#EFF6FF' : 'rgba(15, 23, 42, 0.82)';

  ctx.save();
  ctx.fillStyle = boardBg;
  drawRoundedRect(ctx, boardBox.x, boardBox.y, boardBox.w, boardBox.h, 18);
  ctx.fill();
  ctx.strokeStyle = boardBorder;
  ctx.lineWidth = style === 'cartoon-teacher' ? 8 : 3;
  ctx.stroke();

  // Chalk tray + colored chalks at bottom of wooden blackboard
  if (style === 'cartoon-teacher') {
    ctx.fillStyle = '#78350F';
    drawRoundedRect(ctx, boardBox.x + 28, boardBox.y + boardBox.h - 2, boardBox.w - 56, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(boardBox.x + 58, boardBox.y + boardBox.h - 6, 26, 5);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(boardBox.x + 92, boardBox.y + boardBox.h - 6, 22, 5);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(boardBox.x + boardBox.w - 110, boardBox.y + boardBox.h - 9, 36, 9);
  }
  ctx.restore();

  // Scene Heading Ribbon inside the Board
  const innerPad = 20;
  const headingH = Math.round(boardBox.h * 0.13);
  ctx.save();
  ctx.fillStyle = accent;
  ctx.font = `800 ${Math.max(14, Math.round(Math.min(width, height) * 0.03))}px "Poppins", "Noto Sans Devanagari", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `${activeIdx + 1}. ${scene.heading}`,
    boardBox.x + innerPad,
    boardBox.y + innerPad * 0.9 + headingH * 0.4,
    boardBox.w - innerPad * 2
  );
  drawSketchLine(
    ctx,
    boardBox.x + innerPad,
    boardBox.y + headingH + 6,
    boardBox.x + boardBox.w - innerPad,
    boardBox.y + headingH + 6,
    clamp01(sceneProgress * 4),
    accent,
    2,
    activeIdx + 1
  );
  ctx.restore();

  // Split Board: Sketch Animation Visual + Handwritten Key Notes
  const stageBox = {
    x: boardBox.x + innerPad,
    y: boardBox.y + headingH + 14,
    w: isPortrait ? boardBox.w - innerPad * 2 : Math.round((boardBox.w - innerPad * 3) * 0.67),
    h: isPortrait
      ? Math.round((boardBox.h - headingH - innerPad - 14) * 0.68)
      : boardBox.h - headingH - innerPad - 20,
  };

  const notesBox = isPortrait
    ? {
        x: boardBox.x + innerPad,
        y: stageBox.y + stageBox.h + 8,
        w: boardBox.w - innerPad * 2,
        h: boardBox.y + boardBox.h - (stageBox.y + stageBox.h + 14),
      }
    : {
        x: stageBox.x + stageBox.w + innerPad,
        y: stageBox.y,
        w: boardBox.x + boardBox.w - innerPad - (stageBox.x + stageBox.w + innerPad),
        h: stageBox.h,
      };

  // Scene transition soft reveal in first 0.35s
  const transitionAlpha = clamp01(sceneElapsed / 0.35);
  ctx.save();
  ctx.globalAlpha = transitionAlpha;
  drawClassroomSketchVisual(
    ctx,
    scene,
    sceneProgress,
    clampedElapsed,
    stageBox,
    accent,
    boardInk,
    cardFill,
    uploadedImg
  );

  // Board Key-Points Checklist Panel
  ctx.fillStyle = isLightTheme ? 'rgba(37, 99, 235, 0.06)' : 'rgba(255, 255, 255, 0.06)';
  drawRoundedRect(ctx, notesBox.x, notesBox.y, notesBox.w, notesBox.h, 14);
  ctx.fill();
  ctx.strokeStyle = isLightTheme ? 'rgba(37, 99, 235, 0.25)' : 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const kpPoints = (scene.keyPoints || []).slice(0, 4);
  const noteHeaderFont = Math.max(10, Math.round(Math.min(width, height) * 0.017));
  ctx.fillStyle = accent;
  ctx.font = `900 ${noteHeaderFont}px "Poppins", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('BOARD NOTES', notesBox.x + 14, notesBox.y + 12);

  const noteTextFont = Math.max(11, Math.round(Math.min(width, height) * 0.021));
  ctx.font = `700 ${noteTextFont}px "Poppins", "Noto Sans Devanagari", sans-serif`;
  const rowGap = isPortrait ? 26 : Math.min(64, (notesBox.h - 46) / Math.max(1, kpPoints.length));
  const highlightedNoteIdx = Math.min(Math.max(0, kpPoints.length - 1), Math.floor(sceneProgress * kpPoints.length));

  kpPoints.forEach((pt, idx) => {
    const reveal = clamp01((sceneProgress - idx * 0.12) * 3);
    if (reveal <= 0.05) return;
    ctx.save();
    ctx.globalAlpha = reveal * transitionAlpha;
    const ny = isPortrait ? notesBox.y + 34 + Math.floor(idx / 2) * 26 : notesBox.y + 38 + idx * rowGap;
    const nx = isPortrait ? notesBox.x + 14 + (idx % 2) * (notesBox.w / 2) : notesBox.x + 14;
    const maxW = isPortrait ? notesBox.w / 2 - 22 : notesBox.w - 28;

    const isFocused = idx === highlightedNoteIdx;
    if (isFocused) {
      ctx.fillStyle = isLightTheme ? 'rgba(37, 99, 235, 0.14)' : 'rgba(255, 255, 255, 0.12)';
      drawRoundedRect(ctx, nx - 6, ny - 4, maxW + 10, isPortrait ? 22 : Math.min(46, rowGap - 6), 8);
      ctx.fill();
    }

    ctx.fillStyle = isFocused ? accent : '#10B981';
    ctx.fillText('✓', nx, ny);
    ctx.fillStyle = boardInk;
    const wrapped = wrapLines(ctx, pt, maxW - 18).slice(0, isPortrait ? 1 : 2);
    wrapped.forEach((ln, lIdx) => {
      ctx.fillText(ln, nx + 18, ny + lIdx * (noteTextFont + 3), maxW - 18);
    });
    ctx.restore();
  });
  ctx.restore();

  // 4. Cartoon Teacher + Pointer Aiming at Active Board Stage/Note
  const pointerTarget = {
    x: stageBox.x + stageBox.w * (0.45 + Math.sin(clampedElapsed * 1.1) * 0.18),
    y: stageBox.y + stageBox.h * (0.35 + (highlightedNoteIdx / Math.max(1, kpPoints.length)) * 0.35),
  };

  drawSpeechBubble(
    ctx,
    bubbleBox.x,
    bubbleBox.y,
    bubbleBox.w,
    bubbleBox.h,
    scene.teacherSpeech || scene.caption,
    sceneProgress,
    accent,
    isPortrait ? 'left' : 'bottom',
    isLightTheme
  );

  drawCartoonTeacher(
    ctx,
    teacherBox,
    pointerTarget,
    clampedElapsed,
    scene.teacherPose || 'pointing',
    accent,
    isLightTheme,
    isNarrating,
    options?.teacherPhotoImg || null,
    options?.voiceGender || 'female',
    options?.teacherName || 'Guruji AI'
  );

  // Aarav IT Solutions (TET Master Apps) Circular Emblem + Studio Badge (Top Right, unobstructed)
  ctx.save();
  ctx.fillStyle = isLightTheme ? 'rgba(255, 255, 255, 0.92)' : 'rgba(15, 23, 42, 0.82)';
  drawRoundedRect(ctx, wmX, wmY, wmPillW, wmPillH, wmPillH / 2);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Circular Brand Emblem inside left side of pill
  const logoCx = wmX + wmPadX + wmLogoR;
  const logoCy = wmY + wmPillH / 2;
  const logoGrad = ctx.createLinearGradient(
    logoCx - wmLogoR,
    logoCy - wmLogoR,
    logoCx + wmLogoR,
    logoCy + wmLogoR
  );
  logoGrad.addColorStop(0, '#1D4ED8');
  logoGrad.addColorStop(0.6, '#2563EB');
  logoGrad.addColorStop(1, '#0F172A');
  ctx.fillStyle = logoGrad;
  ctx.beginPath();
  ctx.arc(logoCx, logoCy, wmLogoR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Mini Gold Cap & White 'A' inside Circle
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.moveTo(logoCx, logoCy - wmLogoR * 0.56);
  ctx.lineTo(logoCx + wmLogoR * 0.48, logoCy - wmLogoR * 0.3);
  ctx.lineTo(logoCx, logoCy - wmLogoR * 0.04);
  ctx.lineTo(logoCx - wmLogoR * 0.48, logoCy - wmLogoR * 0.3);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.5, wmLogoR * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(logoCx - wmLogoR * 0.36, logoCy + wmLogoR * 0.48);
  ctx.lineTo(logoCx, logoCy - wmLogoR * 0.08);
  ctx.lineTo(logoCx + wmLogoR * 0.36, logoCy + wmLogoR * 0.48);
  ctx.stroke();

  ctx.font = `800 ${wmFont}px "Poppins", sans-serif`;
  ctx.fillStyle = isLightTheme ? '#1D4ED8' : '#F8FAFC';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const textX = logoCx + wmLogoR + 8;
  ctx.fillText(wmText, textX, logoCy, Math.max(40, wmX + wmPillW - wmPadX - textX));
  ctx.restore();

  // 5. Bottom Progress Timeline Bar + Chapter Ticks
  const barY = height - Math.round(bottomBarH * 0.55);
  const barW = width - pad * 2;
  ctx.fillStyle = isLightTheme ? 'rgba(15, 23, 42, 0.15)' : 'rgba(255, 255, 255, 0.18)';
  drawRoundedRect(ctx, pad, barY, barW, 6, 3);
  ctx.fill();

  const totalPct = clamp01(clampedElapsed / totalSec);
  ctx.fillStyle = accent;
  drawRoundedRect(ctx, pad, barY, Math.max(8, barW * totalPct), 6, 3);
  ctx.fill();

  // Chapter tick markers
  let tickAcc = 0;
  ctx.fillStyle = isLightTheme ? '#FFFFFF' : '#0F172A';
  storyboard.scenes.forEach((sc, idx) => {
    if (idx === 0) {
      tickAcc += sc.durationSec;
      return;
    }
    const tx = pad + (tickAcc / totalSec) * barW;
    ctx.fillRect(tx - 1, barY - 2, 2, 10);
    tickAcc += sc.durationSec;
  });
}

export async function renderStoryboardToWebM(options: {
  storyboard: ConceptStoryboard;
  sourceImageDataUrl?: string | null;
  teacherPhotoDataUrl?: string | null;
  voiceGender?: 'male' | 'female';
  teacherName?: string;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<{ blobUrl: string; mimeType: string }> {
  const {
    storyboard,
    sourceImageDataUrl,
    teacherPhotoDataUrl,
    voiceGender,
    teacherName,
    onProgress,
    signal,
  } = options;
  const { width, height } = getCanvasDimensions(storyboard.aspectRatio, storyboard.resolution, true);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('HTML5 Canvas 2D context is unavailable in this browser.');
  }

  let uploadedImg: HTMLImageElement | null = null;
  if (sourceImageDataUrl) {
    uploadedImg = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = sourceImageDataUrl;
    });
  }

  let teacherPhotoImg: HTMLImageElement | null = null;
  if (teacherPhotoDataUrl) {
    teacherPhotoImg = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = teacherPhotoDataUrl;
    });
  }

  if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder / captureStream is not supported in this browser.');
  }

  const preferredMimes = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  let mimeType =
    preferredMimes.find((m) => {
      try {
        return MediaRecorder.isTypeSupported(m);
      } catch {
        return false;
      }
    }) || 'video/webm';

  const stream = canvas.captureStream(30);
  const bitrate = storyboard.resolution === '360p' ? 1_400_000 : 3_200_000;
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: bitrate,
    });
  } catch {
    recorder = new MediaRecorder(stream);
    mimeType = recorder.mimeType || 'video/webm';
  }

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  return await new Promise<{ blobUrl: string; mimeType: string }>((resolve, reject) => {
    const durationMs = Math.max(3000, (storyboard.durationSec || 20) * 1000);
    let rafId = 0;
    let fallbackTimerId: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    const cleanup = () => {
      stopped = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (fallbackTimerId) clearTimeout(fallbackTimerId);
      stream.getTracks().forEach((t) => t.stop());
    };

    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          cleanup();
          try {
            if (recorder.state !== 'inactive') recorder.stop();
          } catch {
            // ignore
          }
          reject(new Error('Cancelled'));
        },
        { once: true }
      );
    }

    recorder.onerror = () => {
      cleanup();
      reject(new Error('Failed to encode concept video stream.'));
    };

    recorder.onstop = () => {
      cleanup();
      if (signal?.aborted) return;
      const blob = new Blob(chunks, { type: mimeType });
      if (blob.size === 0) {
        reject(new Error('Rendered video blob was empty.'));
        return;
      }
      resolve({ blobUrl: URL.createObjectURL(blob), mimeType });
    };

    drawStoryboardFrame(ctx, width, height, storyboard, 0, uploadedImg, {
      isPlaying: true,
      teacherPhotoImg,
      voiceGender,
      teacherName,
    });
    recorder.start(250);
    const startTs = performance.now();

    const stepFrame = () => {
      if (stopped || signal?.aborted) return;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (fallbackTimerId) {
        clearTimeout(fallbackTimerId);
        fallbackTimerId = null;
      }

      const elapsedMs = performance.now() - startTs;
      const pct = Math.min(100, Math.round((elapsedMs / durationMs) * 100));
      onProgress?.(pct);

      drawStoryboardFrame(ctx, width, height, storyboard, elapsedMs / 1000, uploadedImg, {
        isPlaying: true,
        teacherPhotoImg,
        voiceGender,
        teacherName,
      });

      if (elapsedMs >= durationMs) {
        onProgress?.(100);
        try {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        } catch (err) {
          cleanup();
          reject(err);
        }
        return;
      }

      rafId = requestAnimationFrame(stepFrame);
      // Fallback timer guarantees frame progression & completion even when tab loses focus (e.g. during OAuth)
      fallbackTimerId = setTimeout(stepFrame, 60);
    };

    rafId = requestAnimationFrame(stepFrame);
    fallbackTimerId = setTimeout(stepFrame, 60);
  });
}
