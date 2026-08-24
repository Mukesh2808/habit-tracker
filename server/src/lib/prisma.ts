import { PrismaClient } from '@prisma/client';

/**
 * Singleton Prisma client instance.
 * Shared across the entire server to prevent connection pool exhaustion.
 */
const prisma = new PrismaClient({
  log:
    process.env.NODE_ENV === 'development'
      ? ['warn', 'error']
      : ['error'],
});

export default prisma;
