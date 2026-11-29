import sampleScreenshotUrl from '../assets/images/sample_ticket_screenshot_1795744249859.jpg';
import sampleReceiptUrl from '../assets/images/sample_payment_receipt_1795744250209.jpg';
import { TicketAttachment, TicketAttachmentKind } from '../types';

export const MAX_TICKET_ATTACHMENTS = 4;
const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024; // 10 MB upload ceiling before compression
const TARGET_ENCODED_MAX_CHARS = 350000; // Fits safely under server 360k limit & Firestore doc cap
const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

export const SAMPLE_SCREENSHOT_ASSET_URL = sampleScreenshotUrl;
export const SAMPLE_PAYMENT_RECEIPT_ASSET_URL = sampleReceiptUrl;

/**
 * Strictly validates that an attachment image source is a safe raster data URL,
 * bundled image asset path, or https/http URL (blocking SVG scripts & javascript:).
 */
export function isSafeTicketImageSrc(src: unknown): src is string {
  if (typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  if (/^\/(src\/)?assets\/[a-zA-Z0-9_.\-/]+\.(png|jpe?g|webp)$/i.test(trimmed)) {
    return true;
  }
  if (/^https?:\/\/[^\s"'<>]+$/i.test(trimmed)) {
    return true;
  }
  return false;
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1);
  return Math.round((b64.length * 3) / 4);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image preview.'));
    img.src = src;
  });
}

async function compressImageElementToJpegDataUrl(img: HTMLImageElement): Promise<string> {
  const attempts: Array<{ maxDim: number; quality: number }> = [
    { maxDim: 1280, quality: 0.78 },
    { maxDim: 960, quality: 0.6 },
    { maxDim: 760, quality: 0.5 },
  ];

  let lastDataUrl = '';
  for (const attempt of attempts) {
    const scale = Math.min(
      1,
      attempt.maxDim / Math.max(1, Math.max(img.naturalWidth || 1, img.naturalHeight || 1))
    );
    const width = Math.max(1, Math.round((img.naturalWidth || 800) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 600) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas unavailable for screenshot compression.');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    lastDataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
    if (lastDataUrl.length <= TARGET_ENCODED_MAX_CHARS) {
      return lastDataUrl;
    }
  }

  if (lastDataUrl.length > 358000) {
    throw new Error('Image remains too large after compression. Please upload a smaller screenshot.');
  }
  return lastDataUrl;
}

export async function compressTicketImageFile(
  file: File,
  kind: TicketAttachmentKind
): Promise<TicketAttachment> {
  if (!ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) {
    throw new Error('Only PNG, JPEG, or WebP screenshot and receipt images are supported.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('File exceeds the 10 MB upload limit. Please select a smaller screenshot.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const compressedDataUrl = await compressImageElementToJpegDataUrl(img);
    const cleanName = file.name
      .replace(/[\r\n<>]+/g, ' ')
      .replace(/\.[^.]+$/, '')
      .trim()
      .slice(0, 90);

    return {
      id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${cleanName || (kind === 'payment_confirmation' ? 'payment-receipt' : 'screenshot')}.jpg`,
      kind,
      mimeType: 'image/jpeg',
      dataUrl: compressedDataUrl,
      sizeBytes: estimateBase64Bytes(compressedDataUrl),
      createdAt: new Date().toISOString(),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function createSamplePlaceholderAttachment(
  kind: 'screenshot' | 'payment_confirmation'
): Promise<TicketAttachment> {
  const sourceUrl =
    kind === 'payment_confirmation' ? sampleReceiptUrl : sampleScreenshotUrl;
  const filename =
    kind === 'payment_confirmation'
      ? 'sample-upi-payment-receipt.jpg'
      : 'sample-issue-screenshot.jpg';

  let dataUrl = sourceUrl;
  try {
    const resp = await fetch(sourceUrl);
    if (resp.ok) {
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      try {
        const img = await loadImageElement(objUrl);
        dataUrl = await compressImageElementToJpegDataUrl(img);
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    }
  } catch {
    // Fallback cleanly to bundled asset URL if blob fetch/canvas fails
    dataUrl = sourceUrl;
  }

  return {
    id: `att_${kind === 'payment_confirmation' ? 'pay' : 'scr'}_${Date.now().toString(36)}`,
    name: filename,
    kind,
    mimeType: 'image/jpeg',
    dataUrl,
    sizeBytes: dataUrl.startsWith('data:') ? estimateBase64Bytes(dataUrl) : 48000,
    createdAt: new Date().toISOString(),
  };
}
