import cors from 'cors';
import express from 'express';
import { initDatabase } from './db/database.js';
import { SectorRepository } from './db/repository.js';
import { GeminiProvider } from './ai/geminiProvider.js';
import type { AIProvider } from './ai/provider.js';
import { createApiRouter } from './routes/api.js';

export interface CreateAppOptions {
  dbPath?: string;
  geminiApiKey?: string;
  geminiModel?: string;
  aiProvider?: AIProvider;
}

export function createApp(options: CreateAppOptions = {}) {
  const dbPath = options.dbPath ?? process.env.DB_PATH ?? './data/juego.sqlite';
  const db = initDatabase(dbPath);
  const repo = new SectorRepository(db);
  const aiProvider =
    options.aiProvider ??
    new GeminiProvider(
      options.geminiApiKey ?? process.env.GEMINI_API_KEY ?? '',
      options.geminiModel ?? process.env.GEMINI_MODEL ?? 'gemini-2.5-flash-lite'
    );

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', createApiRouter(repo, aiProvider));

  return { app, db, repo };
}
