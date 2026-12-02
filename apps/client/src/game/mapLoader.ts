import { WORLD_ROOMS, type RoomDef, type RoomId } from './worldLayout';

interface TiledProperty {
  name: string;
  type: string;
  value: string | number | boolean;
}

interface TiledObject {
  id: number;
  name: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  properties?: TiledProperty[];
}

export interface TiledMapJson {
  type: 'map';
  version: string;
  tiledversion: string;
  orientation: 'orthogonal';
  renderorder: 'right-down';
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  properties?: TiledProperty[];
  layers: {
    id: number;
    name: string;
    type: 'objectgroup';
    visible: boolean;
    opacity: number;
    objects: TiledObject[];
  }[];
}

function getProp(props: TiledProperty[] | undefined, name: string): string | number | boolean | undefined {
  return props?.find((p) => p.name === name)?.value;
}

export function parseTiledRoomJson(roomId: RoomId, json: TiledMapJson): RoomDef {
  const base = WORLD_ROOMS[roomId];
  const worldLayer = json.layers.find((l) => l.name === 'world');
  if (!worldLayer) return base;

  const platforms: RoomDef['platforms'] = [];
  const doors: RoomDef['doors'] = [];
  const enemies: RoomDef['enemies'] = [];
  const destructibles: RoomDef['destructibles'] = [];

  for (const obj of worldLayer.objects) {
    if (obj.type === 'platform') {
      platforms.push({
        x: Math.round(obj.x + obj.width / 2),
        y: Math.round(obj.y + obj.height / 2),
        w: Math.round(obj.width)
      });
    } else if (obj.type === 'door') {
      doors.push({
        id: obj.name,
        x: Math.round(obj.x),
        y: Math.round(obj.y),
        targetRoom: String(getProp(obj.properties, 'targetRoom')) as RoomId,
        spawnX: Number(getProp(obj.properties, 'spawnX') ?? 150),
        spawnY: Number(getProp(obj.properties, 'spawnY') ?? 465),
        label: String(getProp(obj.properties, 'label') ?? obj.name),
        isBossGate: Boolean(getProp(obj.properties, 'isBossGate'))
      });
    } else if (obj.type === 'enemy') {
      enemies.push({
        id: obj.name,
        kind: (String(getProp(obj.properties, 'kind') ?? 'MELEE') === 'RANGED'
          ? 'RANGED'
          : 'MELEE'),
        x: Math.round(obj.x),
        y: Math.round(obj.y),
        patrolMinX: Number(getProp(obj.properties, 'patrolMinX') ?? obj.x - 100),
        patrolMaxX: Number(getProp(obj.properties, 'patrolMaxX') ?? obj.x + 100),
        hp: Number(getProp(obj.properties, 'hp') ?? 70),
        gold: Number(getProp(obj.properties, 'gold') ?? 35)
      });
    } else if (obj.type === 'destructible') {
      destructibles.push({
        id: obj.name,
        x: Math.round(obj.x),
        y: Math.round(obj.y),
        drop: String(getProp(obj.properties, 'drop')) === 'HEAL' ? 'HEAL' : 'GOLD'
      });
    }
  }

  return {
    ...base,
    platforms: platforms.length > 0 ? platforms : base.platforms,
    doors: doors.length > 0 ? doors : base.doors,
    enemies,
    destructibles
  };
}

const roomCache = new Map<RoomId, RoomDef>();

export async function loadRoomDefinition(roomId: RoomId): Promise<RoomDef> {
  const cached = roomCache.get(roomId);
  if (cached) return cached;

  try {
    const res = await fetch(`/maps/${roomId}.json`);
    if (res.ok) {
      const json = (await res.json()) as TiledMapJson;
      const parsed = parseTiledRoomJson(roomId, json);
      roomCache.set(roomId, parsed);
      return parsed;
    }
  } catch {
    // Fallback al mapa embebido si falla fetch
  }
  return WORLD_ROOMS[roomId];
}
