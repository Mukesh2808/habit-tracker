import { z } from 'zod';

export const createHabitSchema = z.object({
  name: z
    .string()
    .min(1, 'Habit name is required.')
    .max(100, 'Habit name must not exceed 100 characters.')
    .trim(),
  description: z
    .string()
    .max(500, 'Description must not exceed 500 characters.')
    .optional(),
});

export const updateHabitSchema = z.object({
  name: z
    .string()
    .min(1, 'Habit name is required.')
    .max(100, 'Habit name must not exceed 100 characters.')
    .trim()
    .optional(),
  description: z
    .string()
    .max(500, 'Description must not exceed 500 characters.')
    .nullable()
    .optional(),
});

export type CreateHabitInput = z.infer<typeof createHabitSchema>;
export type UpdateHabitInput = z.infer<typeof updateHabitSchema>;
