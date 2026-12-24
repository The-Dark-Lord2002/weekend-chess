// Repository factory: chooses the Prisma (PostgreSQL/Supabase) repository
// when DATABASE_URL is set, otherwise the in-memory repository.
// Both implement the identical async interface used by controllers/sockets.

import { config } from '../config.js';

export async function createRepository() {
  if (!config.usePrisma) {
    const { MemoryRepository } = await import('./memoryRepository.js');
    return new MemoryRepository();
  }
  const { PrismaRepository } = await import('./prismaRepository.js');
  const repo = new PrismaRepository();
  await repo.connect();
  return repo;
}
