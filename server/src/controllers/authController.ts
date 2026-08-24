import { Request, Response, NextFunction } from 'express';
import { registerUser, loginUser } from '../services/authService';
import { RegisterInput, LoginInput } from '../validators/authValidators';

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await registerUser(req.body as RegisterInput);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await loginUser(req.body as LoginInput);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
