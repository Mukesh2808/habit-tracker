import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createHabitSchema, updateHabitSchema } from '../validators/habitValidators';
import { createCheckInSchema } from '../validators/checkInValidators';
import {
  listHabits,
  getHabit,
  createHabitHandler,
  updateHabitHandler,
  deleteHabitHandler,
} from '../controllers/habitController';
import {
  createCheckInHandler,
  getCheckInHistoryHandler,
  deleteCheckInHandler,
} from '../controllers/checkInController';

const router = Router();

// All habit routes require authentication
router.use(authenticate);

// Habit CRUD
router.get('/', listHabits);
router.post('/', validate(createHabitSchema), createHabitHandler);
router.get('/:habitId', getHabit);
router.patch('/:habitId', validate(updateHabitSchema), updateHabitHandler);
router.delete('/:habitId', deleteHabitHandler);

// Check-in sub-routes
router.post('/:habitId/check-ins', validate(createCheckInSchema), createCheckInHandler);
router.get('/:habitId/check-ins', getCheckInHistoryHandler);
router.delete('/:habitId/check-ins/:date', deleteCheckInHandler);

export default router;
