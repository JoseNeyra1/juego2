import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SECTOR_GUERRA_PACIFICO } from '@juego/shared';
import { SectorRepository } from './repository.js';

export function initDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(path.resolve(dbPath));
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS sectores (
      id TEXT PRIMARY KEY,
      tema TEXT NOT NULL,
      version INTEGER NOT NULL,
      estado TEXT NOT NULL,
      jefe_nombre TEXT NOT NULL,
      codice_jefe_id TEXT NOT NULL,
      actualizado_en TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conceptos (
      id TEXT NOT NULL,
      sector_id TEXT NOT NULL,
      nombre TEXT NOT NULL,
      PRIMARY KEY (sector_id, id)
    );

    CREATE TABLE IF NOT EXISTS codices (
      id TEXT NOT NULL,
      sector_id TEXT NOT NULL,
      tipo TEXT NOT NULL,
      titulo TEXT NOT NULL,
      texto TEXT NOT NULL,
      leyenda_json TEXT NOT NULL,
      PRIMARY KEY (sector_id, id)
    );

    CREATE TABLE IF NOT EXISTS retos (
      id TEXT NOT NULL,
      sector_id TEXT NOT NULL,
      categoria TEXT NOT NULL,
      tipo_o_mecanica TEXT NOT NULL,
      datos_json TEXT NOT NULL,
      codice_apoyo TEXT NOT NULL,
      estado TEXT NOT NULL,
      origen TEXT,
      version INTEGER NOT NULL,
      PRIMARY KEY (sector_id, id)
    );

    CREATE TABLE IF NOT EXISTS sesiones (
      id TEXT PRIMARY KEY,
      jugador TEXT NOT NULL,
      sector_id TEXT NOT NULL,
      semilla TEXT NOT NULL,
      fecha TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS progreso (
      jugador TEXT NOT NULL,
      sector_id TEXT NOT NULL,
      datos_json TEXT NOT NULL,
      actualizado_en TEXT NOT NULL,
      PRIMARY KEY (jugador, sector_id)
    );

    CREATE TABLE IF NOT EXISTS eventos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jugador TEXT NOT NULL,
      sesion_id TEXT NOT NULL,
      sector_id TEXT NOT NULL,
      semilla TEXT NOT NULL,
      tipo TEXT NOT NULL,
      reto_id TEXT,
      tipo_reto TEXT,
      resultado TEXT,
      tiempo_ms REAL,
      errores_previos INTEGER,
      fase TEXT,
      datos_json TEXT,
      marca_tiempo TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS revisiones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contenido_id TEXT NOT NULL,
      sector_id TEXT NOT NULL,
      revisor TEXT NOT NULL,
      fecha TEXT NOT NULL,
      estado_nuevo TEXT NOT NULL,
      observaciones TEXT
    );
  `);

  const repo = new SectorRepository(db);
  if (!repo.obtenerSector(SECTOR_GUERRA_PACIFICO.sector_id)) {
    repo.guardarSector(SECTOR_GUERRA_PACIFICO);
  }

  return db;
}
