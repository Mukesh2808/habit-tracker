import { z } from 'zod';
import { DateTime } from 'luxon';

/**
 * Valid IANA timezones — validated by Luxon.
 * This prevents storing an invalid timezone that would break all future queries.
 */
const timezoneSchema = z.string().refine(
  (tz) => {
    if (!tz) return false;
    const dt = DateTime.now().setZone(tz);
    return dt.isValid && dt.zoneName !== null;
  },
  { message: 'Invalid IANA timezone. Example: "Asia/Kolkata", "America/New_York".' }
);

export const registerSchema = z.object({
  email: z.string().email('Invalid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password must not exceed 72 characters.'),
  timezone: timezoneSchema,
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
