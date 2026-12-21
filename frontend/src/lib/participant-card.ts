import QRCode from 'qrcode'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { formatDateID } from '@/lib/format'
import { sanitizePdfText } from '@/lib/pdf-applicant'
import type { AdminApplicationDetail } from '@/types/recruitment'

export interface ParticipantCardInput {
  detail: AdminApplicationDetail
  applicantName?: string
  applicantEmail?: string
  logoPngBytes?: ArrayBuffer | null
  photoBytes?: ArrayBuffer | null
  photoMimeType?: string
}

const CARD_W = 595.28
const CARD_H = 297.64
const TEAL = rgb(0.05, 0.42, 0.42)
const INK = rgb(0.07, 0.07, 0.07)
const GRAY = rgb(0.42, 0.42, 0.42)

const CARD_READY_STATUSES = new Set([
  'HR_REVIEW',
  'INTERVIEW',
  'ANNOUNCEMENT',
  'ACCEPTED',
  'REJECTED',
  'RESERVE',
])

export function isParticipantCardReady(status: string | null | undefined): boolean {
  return Boolean(status && CARD_READY_STATUSES.has(status))
}

import type { PDFFont } from 'pdf-lib';

function wrap(font: PDFFont, text: string, size: number, maxWidth: number): string[] {
  const clean = sanitizePdfText(text);
  const words = clean.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !line) line = candidate;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

export async function fetchParticipantCardAssets(
  logoUrl: string,
  photoUrl: string | null,
  photoMimeType?: string,
): Promise<{
  logoPngBytes: ArrayBuffer | null
  photoBytes: ArrayBuffer | null
  photoMimeType?: string
}> {
  let logoPngBytes: ArrayBuffer | null = null;
  try {
    const res = await fetch(logoUrl, { credentials: 'same-origin' });
    if (res.ok) logoPngBytes = await res.arrayBuffer();
  } catch {
    logoPngBytes = null;
  }
  let photoBytes: ArrayBuffer | null = null;
  if (photoUrl) {
    try {
      const res = await fetch(photoUrl, { credentials: 'include' });
      if (res.ok) photoBytes = await res.arrayBuffer();
    } catch {
      photoBytes = null;
    }
  }
  return { logoPngBytes, photoBytes, photoMimeType };
}

export async function buildParticipantCardPdf(input: ParticipantCardInput): Promise<Blob> {
  const { detail } = input;
  const doc = await PDFDocument.create();
  doc.setTitle(`Kartu Tanda Peserta - ${detail.participantNo ?? detail.code}`);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([CARD_W, CARD_H]);

  page.drawRectangle({ x: 0, y: CARD_H - 58, width: CARD_W, height: 58, color: TEAL });
  page.drawText(sanitizePdfText('KARTU TANDA PESERTA'), { x: 20, y: CARD_H - 34, size: 17, font: bold, color: rgb(1, 1, 1) });
  page.drawText(sanitizePdfText(detail.vacancy.title), { x: 20, y: CARD_H - 50, size: 10, font: regular, color: rgb(0.9, 0.97, 0.97) });

  if (input.logoPngBytes) {
    try {
      const logo = await doc.embedPng(new Uint8Array(input.logoPngBytes));
      const h = 34;
      const w = (logo.width / logo.height) * h;
      page.drawImage(logo, { x: CARD_W - w - 16, y: CARD_H - 46, width: w, height: h });
    } catch { /* logo opsional */ }
  }

  // Foto 3x4 (cm -> point: 85x113pt)
  const photoX = 20;
  const photoY = CARD_H - 58 - 121;
  const photoW = 85;
  const photoH = 113;
  page.drawRectangle({ x: photoX, y: photoY, width: photoW, height: photoH, borderColor: rgb(0.8, 0.8, 0.8), borderWidth: 1 });
  if (input.photoBytes) {
    try {
      const bytes = new Uint8Array(input.photoBytes);
      const img = input.photoMimeType && input.photoMimeType.includes('png') ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      page.drawImage(img, { x: photoX + 2, y: photoY + 2, width: photoW - 4, height: photoH - 4 });
    } catch { /* abaikan */ }
  } else {
    page.drawText('FOTO 3 x 4', { x: photoX + 18, y: photoY + 56, size: 10, font: bold, color: GRAY });
  }

  const textX = photoX + photoW + 20;
  const maxW = CARD_W - textX - 108;
  let y = CARD_H - 82;
  const drawLine = (label: string, value: string) => {
    page.drawText(sanitizePdfText(label), { x: textX, y, size: 9, font: bold, color: GRAY });
    const lines = wrap(regular, value || '-', 11, maxW - 92);
    lines.forEach((line, i) => page.drawText(line, { x: textX + 92, y: y - i * 13, size: 11, font: regular, color: INK }));
    y -= Math.max(16, lines.length * 13 + 6);
  };

  drawLine('Nama', input.applicantName ?? detail.applicant?.name ?? '-');
  drawLine('No. Peserta', detail.participantNo ?? '-');
  drawLine('Kode Formasi', detail.vacancy.formationCode ?? '-');
  drawLine('Jabatan', detail.vacancy.position ?? '-');
  drawLine('Unit Kerja', detail.vacancy.workUnit ?? '-');
  drawLine('Pendidikan', detail.vacancy.educationLevel ? `${detail.vacancy.educationLevel.code} - ${detail.vacancy.educationLevel.name}` : '-');
  drawLine('Dikirim', detail.submittedAt ? formatDateID(detail.submittedAt) : '-');

  const trackingEmail = input.applicantEmail ?? detail.applicant?.email ?? '';
  const trackingUrl = `${window.location.origin}/lacak?code=${encodeURIComponent(detail.code)}${trackingEmail ? `&email=${encodeURIComponent(trackingEmail)}` : ''}`;
  try {
    const qrDataUrl = await QRCode.toDataURL(trackingUrl, { width: 180, margin: 1 });
    const base64 = qrDataUrl.split(',')[1] ?? '';
    const qrBytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const qr = await doc.embedPng(qrBytes);
    page.drawImage(qr, { x: CARD_W - 96, y: 64, width: 76, height: 76 });
  } catch { /* QR opsional */ }

  const noteX = Math.min(textX, CARD_W - 260);
  wrap(regular, `Kode lamaran: ${detail.code} - Simpan kartu ini. Verifikasi kehadiran memakai nomor peserta dan kode lamaran.`, 8, 170).forEach((line, i) => {
    page.drawText(line, { x: noteX, y: 56 - i * 11, size: 8, font: regular, color: GRAY });
  });

  page.drawRectangle({ x: 10, y: 10, width: CARD_W - 20, height: CARD_H - 20, borderColor: TEAL, borderWidth: 1.2 });

  const saved = await doc.save();
  return new Blob([new Uint8Array(saved)], { type: 'application/pdf' });
}
