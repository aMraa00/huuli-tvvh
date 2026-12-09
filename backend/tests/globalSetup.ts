import fs from 'node:fs';
import type { TestProject } from 'vitest/node';
import { MongoMemoryServer } from 'mongodb-memory-server';

const WINDOWS_MONGOD = 'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe';

let server: MongoMemoryServer | undefined;

/** Санах ойн MongoDB-г нэг удаа асааж, бодит эх (data/) өгөгдлөөр seed хийнэ. */
export default async function setup(project: TestProject) {
  process.env.NODE_ENV = 'test';
  if (!process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(WINDOWS_MONGOD)) process.env.MONGOMS_SYSTEM_BINARY = WINDOWS_MONGOD;
  server = await MongoMemoryServer.create();
  const uri = server.getUri('state_academy_test');
  process.env.MONGODB_URI = uri;

  const { connectDB, disconnectDB } = await import('../src/config/db.js');
  const { seedContent } = await import('../scripts/seed.js');
  await connectDB(uri);
  const log = console.log;
  console.log = () => undefined;
  try {
    await seedContent();
  } finally {
    console.log = log;
  }
  await disconnectDB();
  project.provide('mongoUri', uri);

  return async () => {
    await server?.stop();
  };
}

declare module 'vitest' {
  export interface ProvidedContext {
    mongoUri: string;
  }
}
