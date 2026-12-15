import { Worker, type Job } from 'bullmq';
import { logger } from '../lib/logger.js';
import { listPendingOcrDocuments, processOcrDocument } from './ocr.js';
import { QUEUE_NAMES, ocrQueue } from '../queues/index.js';
import { createQueueConnection } from '../queues/connection.js';

const connection = createQueueConnection();

function stubProcessor(queue: string) {
  return async (job: Job) => {
    logger.info({ queue, jobId: job.id, name: job.name }, 'Job diterima (stub)');
    return { ok: true, queue, jobId: job.id };
  };
}

function ocrProcessor() {
  return async (job: Job) => {
    const data = job.data as { applicationId?: number; documentId: number };
    await processOcrDocument(data.documentId);
    return { ok: true, documentId: data.documentId };
  };
}

const workers = [
  new Worker(QUEUE_NAMES.ocr, ocrProcessor(), { connection, concurrency: 2 }),
  new Worker(QUEUE_NAMES.export, stubProcessor(QUEUE_NAMES.export), { connection, concurrency: 1 }),
];

for (const worker of workers) {
  worker.on('failed', (job, error) => {
    logger.error({ jobId: job?.id, name: job?.name, err: error }, 'Job gagal');
  });
}

logger.info({ queues: Object.values(QUEUE_NAMES) }, 'Worker berjalan');

async function requeuePendingOcr() {
  try {
    const pending = await listPendingOcrDocuments();
    for (const doc of pending) {
      await ocrQueue.add(
        'ocr-document',
        { applicationId: doc.applicationId, documentId: doc.id },
        { jobId: `ocr-${doc.id}-${Date.now()}` },
      );
    }
    if (pending.length > 0) {
      logger.info({ count: pending.length }, 'Antrean OCR lama dimasukkan kembali');
    }
  } catch (error) {
    logger.warn({ err: String(error).slice(0, 300) }, 'Requeue OCR gagal');
  }
}

void requeuePendingOcr();

async function shutdown(signal: string) {
  logger.info({ signal }, 'Menghentikan worker');
  await Promise.all(workers.map((worker) => worker.close()));
  await connection.quit();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
