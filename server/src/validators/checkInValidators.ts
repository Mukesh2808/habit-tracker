import { z } from 'zod';

/**
 * Strict YYYY-MM-DD date validator.
 * Rejects ambiguous formats like "8/9/26" or "08-09-2026".
 * Uses Luxon indirectly through regex + basic range checks.
 */
const localDateSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}$/,
    'Date must be in YYYY-MM-DD format (e.g. 2026-08-24).'
  )
  .refine((date) => {
    // Validate it's an actual calendar date
    const d = new Date(date + 'T00:00:00Z');
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
  }, 'Invalid calendar date.');

export const createCheckInSchema = z.object({
  date: localDateSchema,
});

export type CreateCheckInInput = z.infer<typeof createCheckInSchema>;
