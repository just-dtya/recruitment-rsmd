import { execFile } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { prisma } from '../lib/prisma.js';

const execFileAsync = promisify(execFile);

const MIN_TEXT_LENGTH = 50;

async function runText(command: string, args: string[], timeoutMs: number): Promise<string> {
  const { stdout } = await execFileAsync(command, args, {
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
  });
  return stdout;
}

async function pdfTextLayer(inputPath: string): Promise<string> {
  return runText('pdftotext', ['-layout', '--', inputPath, '-'], 120_000);
}

// Text-layer hasil scan sering berisi serpihan karakter acak. Bila proporsi
// token sangat pendek tinggi, teks dianggap rusak dan OCR paksa dipakai.
function looksGarbled(text: string): boolean {
  const tokens = text.split(/\s+/).filter(Boolean);
  if (tokens.length < 20) return false;
  const short = tokens.filter(
    (token) => token.replace(/[^A-Za-z]/g, '').length <= 2,
  ).length;
  return short / tokens.length > 0.35;
}

async function pdfPageCount(inputPath: string): Promise<number | null> {
  try {
    const output = await runText('pdfinfo', [inputPath], 30_000);
    const match = output.match(/^Pages:\s+(\d+)/m);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}

async function ocrPdf(inputPath: string, workDir: string): Promise<string> {
  const outputPath = join(workDir, 'ocr-output.pdf');
  await runText(
    'ocrmypdf',
    [
      '--jobs',
      '2',
      '--deskew',
      '--rotate-pages',
      '--clean',
      '--optimize',
      '1',
      '--force-ocr',
      '--output-type',
      'pdf',
      '--',
      inputPath,
      outputPath,
    ],
    600_000,
  );
  return runText('pdftotext', ['-layout', '--', outputPath, '-'], 120_000);
}

async function tesseractImage(inputPath: string): Promise<{ text: string; confidence: number }> {
  const text = await runText(
    'tesseract',
    [inputPath, 'stdout', '-l', 'ind+eng', '--psm', '1'],
    180_000,
  );
  let confidence = 70;
  try {
    const tsv = await runText(
      'tesseract',
      [inputPath, 'stdout', '-l', 'ind+eng', '--psm', '1', 'tsv'],
      180_000,
    );
    const values: number[] = [];
    for (const line of tsv.split('\n').slice(1)) {
      const columns = line.split('\t');
      const conf = Number(columns[10]);
      if (Number.isFinite(conf) && conf > 0) values.push(conf);
    }
    if (values.length > 0) {
      confidence = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
    }
  } catch {
    // Confidence heuristik tetap dipakai bila TSV gagal.
  }
  return { text, confidence };
}

export async function processOcrDocument(documentId: number): Promise<void> {
  const doc = await prisma.applicationDocument.findUnique({ where: { id: documentId } });
  if (!doc) return;
  if (!['PENDING', 'PROCESSING', 'FAILED'].includes(doc.ocrStatus)) return;

  await prisma.applicationDocument.update({
    where: { id: doc.id },
    data: { ocrStatus: 'PROCESSING' },
  });

  const inputPath = resolve(env.UPLOAD_DIR, doc.storagePath);
  const workDir = join(tmpdir(), `ocr-${doc.id}-${randomUUID()}`);

  try {
    await mkdir(workDir, { recursive: true });
    let text = '';
    let confidence: number;
    let pageCount: number | null = null;

    if (doc.mimeType === 'application/pdf') {
      pageCount = await pdfPageCount(inputPath);
      text = await pdfTextLayer(inputPath).catch(() => '');
      if (text.trim().length >= MIN_TEXT_LENGTH && !looksGarbled(text)) {
        confidence = 95;
      } else {
        text = await ocrPdf(inputPath, workDir);
        confidence = text.trim().length >= 500 ? 85 : 70;
      }
    } else if (doc.mimeType.startsWith('image/')) {
      const result = await tesseractImage(inputPath);
      text = result.text;
      confidence = result.confidence;
      pageCount = 1;
    } else {
      throw new Error(`Jenis berkas tidak didukung OCR: ${doc.mimeType}`);
    }

    const trimmed = text.trim();
    const extractedPath = `ocr/${randomUUID()}.txt`;
    await mkdir(resolve(env.UPLOAD_DIR, 'ocr'), { recursive: true });
    await writeFile(resolve(env.UPLOAD_DIR, extractedPath), trimmed, 'utf8');

    const done = trimmed.length >= MIN_TEXT_LENGTH;
    await prisma.applicationDocument.update({
      where: { id: doc.id },
      data: {
        ocrStatus: done ? 'DONE' : 'FAILED',
        ocrConfidence: confidence,
        pageCount,
        extractedTextPath: extractedPath,
      },
    });
    logger.info(
      { documentId: doc.id, ocrStatus: done ? 'DONE' : 'FAILED', chars: trimmed.length, confidence },
      'OCR selesai',
    );
  } catch (error) {
    await prisma.applicationDocument
      .update({ where: { id: doc.id }, data: { ocrStatus: 'FAILED' } })
      .catch(() => undefined);
    logger.warn({ documentId: doc.id, err: String(error).slice(0, 300) }, 'OCR gagal');
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

export async function listPendingOcrDocuments() {
  return prisma.applicationDocument.findMany({
    where: { ocrStatus: { in: ['PENDING', 'FAILED'] } },
    select: { id: true, applicationId: true },
  });
}

