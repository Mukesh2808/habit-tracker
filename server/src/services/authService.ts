import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';
import { RegisterInput, LoginInput } from '../validators/authValidators';
import {
  userAlreadyExists,
  invalidCredentials,
  validationError,
} from '../errors/AppError';
import { isValidIanaTimezone } from '../lib/localDay';

const SALT_ROUNDS = 12;

/**
 * Registers a new user.
 * - Validates timezone is a real IANA timezone
 * - Checks email uniqueness
 * - Hashes password with bcrypt
 * - Returns JWT token
 */
export async function registerUser(input: RegisterInput) {
  const { email, password, timezone } = input;

  // Extra validation: ensure timezone is a real IANA zone
  // (Zod schema also checks this, but we guard here for defense-in-depth)
  if (!isValidIanaTimezone(timezone)) {
    throw validationError(
      'Invalid IANA timezone. Example: "Asia/Kolkata", "America/New_York".'
    );
  }

  // Check for duplicate email
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw userAlreadyExists();
  }

  // Hash password — never store plaintext
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: { email, passwordHash, timezone },
  });

  const token = signToken(user.id, user.timezone);

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      timezone: user.timezone,
      createdAt: user.createdAt,
    },
  };
}

/**
 * Authenticates an existing user.
 * Returns a JWT on success.
 * Deliberately returns the same error for wrong email or wrong password
 * to prevent user enumeration.
 */
export async function loginUser(input: LoginInput) {
  const { email, password } = input;

  const user = await prisma.user.findUnique({ where: { email } });

  // Compare even if user not found to prevent timing attacks
  const passwordHash = user?.passwordHash ?? '$2b$12$invalidhashinvalidhash';
  const valid = await bcrypt.compare(password, passwordHash);

  if (!user || !valid) {
    throw invalidCredentials();
  }

  const token = signToken(user.id, user.timezone);

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      timezone: user.timezone,
      createdAt: user.createdAt,
    },
  };
}

function signToken(userId: string, timezone: string): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET environment variable is not set.');

  return jwt.sign(
    { userId, timezone },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN ?? '7d' } as jwt.SignOptions
  );
}
