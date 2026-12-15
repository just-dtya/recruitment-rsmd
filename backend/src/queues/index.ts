import { Queue } from 'bullmq';
import { createQueueConnection } from './connection.js';

export const QUEUE_NAMES = {
  ocr: 'ocr',
  export: 'export',
} as const;

const connection = createQueueConnection();

function createQueue(name: string) {
  return new Queue(name, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5_000 },
      removeOnComplete: { age: 24 * 60 * 60, count: 1_000 },
      removeOnFail: { age: 7 * 24 * 60 * 60, count: 5_000 },
    },
  });
}

export const ocrQueue = createQueue(QUEUE_NAMES.ocr);
export const exportQueue = createQueue(QUEUE_NAMES.export);
