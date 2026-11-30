import { z } from 'zod';
import { DURABLE_RUN_ATTACHMENT_MAX_BYTES } from './durable-run.js';

export const CRON_IMAGE_MAX_BYTES = DURABLE_RUN_ATTACHMENT_MAX_BYTES;
export const CRON_IMAGE_MAX_COUNT = 3;
export const CRON_IMAGE_DELIVERY_WINDOW_MS = 24 * 60 * 60 * 1_000;
export const cronImageNameSchema = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}\.(?:png|jpe?g)$/i);
export const cronImageReferenceSchema = z.strictObject({
  name: cronImageNameSchema,
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});
export type CronImageReference = z.infer<typeof cronImageReferenceSchema>;
export interface CronImage {
  reference: CronImageReference;
  content: Buffer;
}

export function hasCronImageSignature(name: string, content: Buffer): boolean {
  if (content.length === 0 || content.length > CRON_IMAGE_MAX_BYTES) return false;
  return /\.png$/i.test(name)
    ? content.length >= 33 && content.subarray(0, 16).equals(Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'))
    : /\.jpe?g$/i.test(name) && content.length >= 8 && content.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))
      && content.subarray(-2).equals(Buffer.from('ffd9', 'hex'));
}
