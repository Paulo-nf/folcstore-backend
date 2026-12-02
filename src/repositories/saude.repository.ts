import { prisma } from '../config/prisma';

export const saudeRepository = {
  consultarBanco: () => prisma.$queryRaw`SELECT 1`,
};
