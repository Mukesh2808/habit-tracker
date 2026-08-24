import { Request, Response, NextFunction } from 'express';
import {
  createCheckIn,
  getCheckInHistory,
  deleteCheckIn,
} from '../services/checkInService';

function getParam(req: Request, param: string): string {
  const val = req.params[param];
  return Array.isArray(val) ? val[0] : val;
}

export async function createCheckInHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId, timezone } = req.user!;
    const result = await createCheckIn(
      getParam(req, 'habitId'),
      userId,
      timezone,
      req.body.date as string
    );
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getCheckInHistoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId } = req.user!;
    const history = await getCheckInHistory(getParam(req, 'habitId'), userId);
    res.json(history);
  } catch (err) {
    next(err);
  }
}

export async function deleteCheckInHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId } = req.user!;
    await deleteCheckIn(
      getParam(req, 'habitId'),
      userId,
      getParam(req, 'date')
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
