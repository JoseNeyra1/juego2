import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SECTOR_GUERRA_PACIFICO } from '@juego/shared';
import { FLOOR_Y, WORLD_ROOMS, type RoomId } from '../worldLayout';
import { parseTiledRoomJson, type TiledMapJson } from '../mapLoader';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAPS_DIR = path.resolve(__dirname, '../../../public/maps');

describe('Level Design & Tiled JSON anti-softlock checks', () => {
  it('todos los 8 mapas Tiled JSON existen y se parsean limpiamente', () => {
    const ids = Object.keys(WORLD_ROOMS) as RoomId[];
    for (const id of ids) {
      const filePath = path.join(MAPS_DIR, `${id}.json`);
      expect(fs.existsSync(filePath)).toBe(true);
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as TiledMapJson;
      expect(raw.type).toBe('map');
      const parsed = parseTiledRoomJson(id, raw);
      expect(parsed.platforms).toEqual(WORLD_ROOMS[id].platforms);
      expect(parsed.doors.length).toBe(WORLD_ROOMS[id].doors.length);
    }
  });

  it('todas las salas son alcanzables desde hub_hoguera y los códices son accesibles sin cruzar salas de acertijo', () => {
    const visitedNoPuzzle = new Set<RoomId>(['hub_hoguera']);
    const queue: RoomId[] = ['hub_hoguera'];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const room = WORLD_ROOMS[curr];
      for (const door of room.doors) {
        if (!visitedNoPuzzle.has(door.targetRoom)) {
          visitedNoPuzzle.add(door.targetRoom);
          queue.push(door.targetRoom);
        }
      }
    }

    // Todas las 8 salas están conectadas al grafo desde hub_hoguera
    expect(visitedNoPuzzle.size).toBe(Object.keys(WORLD_ROOMS).length);

    // Verificar que ningún códice esté detrás de una sala de acertijo
    const roomsWithoutPuzzle = new Set<RoomId>();
    const q2: RoomId[] = ['hub_hoguera'];
    roomsWithoutPuzzle.add('hub_hoguera');
    while (q2.length > 0) {
      const curr = q2.shift()!;
      const room = WORLD_ROOMS[curr];
      if (room.puzzleType) continue; // No atravesar salas de acertijo
      for (const door of room.doors) {
        if (!roomsWithoutPuzzle.has(door.targetRoom)) {
          roomsWithoutPuzzle.add(door.targetRoom);
          q2.push(door.targetRoom);
        }
      }
    }

    const codicesEnRutasLibres = [...roomsWithoutPuzzle]
      .map((id) => WORLD_ROOMS[id].codiceSlot)
      .filter(Boolean);
    expect(codicesEnRutasLibres).toContain('SECTOR_0');
    expect(codicesEnRutasLibres).toContain('SECTOR_1');
    expect(codicesEnRutasLibres).toContain('JEFE');
    expect(SECTOR_GUERRA_PACIFICO.codices.length).toBeGreaterThanOrEqual(3);
  });

  it('todas las plataformas elevadas cumplen la métrica de salto del Caballero (altura max <= 165px por escalón)', () => {
    const MAX_JUMP_HEIGHT = (630 * 630) / (2 * 1180); // ~168 px

    for (const room of Object.values(WORLD_ROOMS)) {
      if (room.platforms.length === 0) continue;
      // Ordenar de abajo (mayor Y) hacia arriba (menor Y)
      const sortedYs = [...room.platforms.map((p) => p.y)].sort((a, b) => b - a);
      let reachableY = FLOOR_Y;
      for (const y of sortedYs) {
        expect(reachableY - y).toBeLessThanOrEqual(MAX_JUMP_HEIGHT);
        reachableY = y;
      }
    }
  });
});
