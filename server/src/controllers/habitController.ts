import { Request, Response, NextFunction } from 'express';
import {
  getHabits,
  getHabitById,
  createHabit,
  updateHabit,
  deleteHabit,
} from '../services/habitService';
import {
  CreateHabitInput,
  UpdateHabitInput,
} from '../validators/habitValidators';

function getParam(req: Request, param: string): string {
  const val = req.params[param];
  return Array.isArray(val) ? val[0] : val;
}

export async function listHabits(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId, timezone } = req.user!;
    const habits = await getHabits(userId, timezone);
    res.json(habits);
  } catch (err) {
    next(err);
  }
}

export async function getHabit(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId, timezone } = req.user!;
    const habit = await getHabitById(getParam(req, 'habitId'), userId, timezone);
    res.json(habit);
  } catch (err) {
    next(err);
  }
}

export async function createHabitHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId } = req.user!;
    const habit = await createHabit(userId, req.body as CreateHabitInput);
    res.status(201).json(habit);
  } catch (err) {
    next(err);
  }
}

export async function updateHabitHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId, timezone } = req.user!;
    const habit = await updateHabit(
      getParam(req, 'habitId'),
      userId,
      timezone,
      req.body as UpdateHabitInput
    );
    res.json(habit);
  } catch (err) {
    next(err);
  }
}

export async function deleteHabitHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId } = req.user!;
    await deleteHabit(getParam(req, 'habitId'), userId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
