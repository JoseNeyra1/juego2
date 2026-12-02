import type { EnemyKind } from './enemyAI';

export interface PlatformDef {
  x: number;
  y: number;
  w: number;
}

export interface DoorDef {
  id: string;
  x: number;
  y: number;
  targetRoom: RoomId;
  spawnX: number;
  spawnY: number;
  label: string;
  isBossGate?: boolean;
}

export interface EnemySpawnDef {
  id: string;
  kind: EnemyKind;
  x: number;
  y: number;
  patrolMinX: number;
  patrolMaxX: number;
  hp: number;
  gold: number;
}

export interface DestructibleDef {
  id: string;
  x: number;
  y: number;
  drop: 'GOLD' | 'HEAL';
}

export type RoomId =
  | 'hub_hoguera'
  | 'ruta_norte'
  | 'sala_a'
  | 'ruta_este'
  | 'sala_b'
  | 'sala_c'
  | 'zona_final'
  | 'arena_jefe';

export interface RoomDef {
  id: RoomId;
  titulo: string;
  subtitulo: string;
  bgTint: number;
  platforms: PlatformDef[];
  doors: DoorDef[];
  enemies: EnemySpawnDef[];
  destructibles: DestructibleDef[];
  /** Índice del códice en sector.codices que aparece aquí (si aplica) */
  codiceSlot?: 'SECTOR_0' | 'SECTOR_1' | 'JEFE';
  hasCampfire?: boolean;
  hasChronicler?: boolean;
  puzzleType?: 'sala_a' | 'sala_b' | 'sala_c';
  isBossArena?: boolean;
  minimapPos: { col: number; row: number };
}

export const ROOM_W = 1000;
export const ROOM_H = 560;
export const FLOOR_Y = 520;

export const WORLD_ROOMS: Record<RoomId, RoomDef> = {
  hub_hoguera: {
    id: 'hub_hoguera',
    titulo: 'Campamento de la Hoguera',
    subtitulo: 'Forja equipamiento [E], consulta al Cronista o explora los caminos',
    bgTint: 0x1a1416,
    hasCampfire: true,
    hasChronicler: true,
    minimapPos: { col: 1, row: 1 },
    platforms: [
      { x: 240, y: 410, w: 180 },
      { x: 760, y: 410, w: 180 },
      { x: 500, y: 310, w: 200 }
    ],
    doors: [
      {
        id: 'to_ruta_norte',
        x: 930,
        y: 465,
        targetRoom: 'ruta_norte',
        spawnX: 90,
        spawnY: 465,
        label: 'Ruta Norte →'
      },
      {
        id: 'to_ruta_este',
        x: 70,
        y: 465,
        targetRoom: 'ruta_este',
        spawnX: 910,
        spawnY: 465,
        label: '← Ruta Oeste'
      },
      {
        id: 'to_zona_final',
        x: 500,
        y: 255,
        targetRoom: 'zona_final',
        spawnX: 110,
        spawnY: 465,
        label: 'Atajo Zona Final ↑'
      }
    ],
    enemies: [],
    destructibles: []
  },

  ruta_norte: {
    id: 'ruta_norte',
    titulo: 'Sendero del Morro (Ruta Norte)',
    subtitulo: 'Combate de acción pura y primer Códice del Sector',
    bgTint: 0x181c22,
    codiceSlot: 'SECTOR_0',
    minimapPos: { col: 2, row: 1 },
    platforms: [
      { x: 300, y: 415, w: 200 },
      { x: 580, y: 335, w: 220 },
      { x: 830, y: 260, w: 180 }
    ],
    doors: [
      {
        id: 'back_hub_n',
        x: 65,
        y: 465,
        targetRoom: 'hub_hoguera',
        spawnX: 870,
        spawnY: 465,
        label: '← Hoguera'
      },
      {
        id: 'to_sala_a',
        x: 930,
        y: 465,
        targetRoom: 'sala_a',
        spawnX: 95,
        spawnY: 465,
        label: 'Sala A (Antorchas) →'
      }
    ],
    enemies: [
      { id: 'rn_1', kind: 'MELEE', x: 360, y: 470, patrolMinX: 210, patrolMaxX: 560, hp: 70, gold: 35 },
      { id: 'rn_2', kind: 'RANGED', x: 590, y: 290, patrolMinX: 495, patrolMaxX: 665, hp: 65, gold: 45 }
    ],
    destructibles: [
      { id: 'rn_vase_1', x: 250, y: 498, drop: 'GOLD' },
      { id: 'rn_vase_2', x: 640, y: 498, drop: 'HEAL' }
    ]
  },

  sala_a: {
    id: 'sala_a',
    titulo: 'Sala A — Cámara de las Antorchas',
    subtitulo: 'Enciende (ON) solo los glifos que indica el pedestal y tira la palanca',
    bgTint: 0x221814,
    puzzleType: 'sala_a',
    minimapPos: { col: 3, row: 1 },
    platforms: [
      { x: 240, y: 390, w: 180 },
      { x: 760, y: 390, w: 180 },
      { x: 500, y: 300, w: 170 }
    ],
    doors: [
      {
        id: 'back_rn',
        x: 65,
        y: 465,
        targetRoom: 'ruta_norte',
        spawnX: 870,
        spawnY: 465,
        label: '← Ruta Norte'
      }
    ],
    enemies: [],
    destructibles: []
  },

  ruta_este: {
    id: 'ruta_este',
    titulo: 'Desfiladero de la Breña (Ruta Oeste)',
    subtitulo: 'Recoge el segundo Códice antes de entrar a las Salas B y C',
    bgTint: 0x161d1a,
    codiceSlot: 'SECTOR_1',
    minimapPos: { col: 0, row: 1 },
    platforms: [
      { x: 680, y: 415, w: 200 },
      { x: 410, y: 335, w: 220 },
      { x: 180, y: 265, w: 200 }
    ],
    doors: [
      {
        id: 'back_hub_e',
        x: 935,
        y: 465,
        targetRoom: 'hub_hoguera',
        spawnX: 130,
        spawnY: 465,
        label: 'Hoguera →'
      },
      {
        id: 'to_sala_b',
        x: 160,
        y: 210,
        targetRoom: 'sala_b',
        spawnX: 90,
        spawnY: 465,
        label: 'Sala B (Secuencia) ↑'
      },
      {
        id: 'to_sala_c',
        x: 65,
        y: 465,
        targetRoom: 'sala_c',
        spawnX: 905,
        spawnY: 465,
        label: '← Sala C (Pares)'
      },
      {
        id: 'to_zf_desde_oeste',
        x: 410,
        y: 280,
        targetRoom: 'zona_final',
        spawnX: 110,
        spawnY: 465,
        label: 'Zona Final ↑'
      }
    ],
    enemies: [
      { id: 're_1', kind: 'MELEE', x: 520, y: 470, patrolMinX: 280, patrolMaxX: 740, hp: 85, gold: 45 },
      { id: 're_2', kind: 'RANGED', x: 410, y: 290, patrolMinX: 320, patrolMaxX: 500, hp: 70, gold: 50 }
    ],
    destructibles: [
      { id: 're_vase_1', x: 760, y: 498, drop: 'GOLD' },
      { id: 're_vase_2', x: 240, y: 498, drop: 'HEAL' }
    ]
  },

  sala_b: {
    id: 'sala_b',
    titulo: 'Sala B — Galería Cronológica',
    subtitulo: 'Activa las estatuas en estricto orden [E] y valida con la palanca',
    bgTint: 0x161a24,
    puzzleType: 'sala_b',
    minimapPos: { col: 0, row: 0 },
    platforms: [
      { x: 200, y: 415, w: 150 },
      { x: 400, y: 350, w: 150 },
      { x: 600, y: 350, w: 150 },
      { x: 800, y: 415, w: 150 }
    ],
    doors: [
      {
        id: 'back_re_b',
        x: 65,
        y: 465,
        targetRoom: 'ruta_este',
        spawnX: 180,
        spawnY: 225,
        label: '← Ruta Oeste'
      }
    ],
    enemies: [],
    destructibles: []
  },

  sala_c: {
    id: 'sala_c',
    titulo: 'Sala C — Santuario de Vínculos',
    subtitulo: 'Toma un glifo origen [E] y llévalo a su destino [E]; luego tira la palanca',
    bgTint: 0x1d1624,
    puzzleType: 'sala_c',
    minimapPos: { col: 0, row: 2 },
    platforms: [
      { x: 220, y: 415, w: 180 },
      { x: 780, y: 415, w: 180 },
      { x: 220, y: 310, w: 180 },
      { x: 780, y: 310, w: 180 }
    ],
    doors: [
      {
        id: 'back_re_c',
        x: 935,
        y: 465,
        targetRoom: 'ruta_este',
        spawnX: 130,
        spawnY: 465,
        label: 'Ruta Oeste →'
      }
    ],
    enemies: [],
    destructibles: []
  },

  zona_final: {
    id: 'zona_final',
    titulo: 'Antecámara del Jefe (Zona Final)',
    subtitulo: 'Recoge el Códice Único del Jefe antes de cruzar el umbral',
    bgTint: 0x241418,
    codiceSlot: 'JEFE',
    minimapPos: { col: 1, row: 0 },
    platforms: [
      { x: 350, y: 420, w: 200 },
      { x: 650, y: 345, w: 200 }
    ],
    doors: [
      {
        id: 'back_hub_zf',
        x: 65,
        y: 465,
        targetRoom: 'hub_hoguera',
        spawnX: 500,
        spawnY: 265,
        label: '← Hoguera'
      },
      {
        id: 'enter_boss',
        x: 925,
        y: 465,
        targetRoom: 'arena_jefe',
        spawnX: 140,
        spawnY: 465,
        label: 'Combate Jefe →',
        isBossGate: true
      }
    ],
    enemies: [],
    destructibles: []
  },

  arena_jefe: {
    id: 'arena_jefe',
    titulo: 'Arena del Guardián',
    subtitulo: 'Bloquea proyectiles [K], rompe umbrales en minijuegos y remata en Vulnerable',
    bgTint: 0x160f14,
    isBossArena: true,
    minimapPos: { col: 2, row: 0 },
    platforms: [
      { x: 220, y: 400, w: 190 },
      { x: 500, y: 315, w: 200 },
      { x: 780, y: 400, w: 190 }
    ],
    doors: [],
    enemies: [],
    destructibles: []
  }
};
