import type {
  ConfigBalance,
  EventoTelemetria,
  Sector,
  Sesion
} from '@juego/shared';

export interface SectorSummary {
  sector_id: string;
  tema: string;
  version: number;
  estado: 'BORRADOR' | 'REVISADO' | 'PUBLICADO';
  jefe_nombre: string;
}

export interface SessionResponse {
  sesion_id: string;
  sesion: Sesion;
  sector: Sector;
  balance: ConfigBalance;
}

export async function fetchSectores(): Promise<SectorSummary[]> {
  const res = await fetch('/api/sectores');
  if (!res.ok) throw new Error('Error listando sectores');
  const data = (await res.json()) as { sectores: SectorSummary[] };
  return data.sectores;
}

export async function fetchSectorDetail(sectorId: string) {
  const res = await fetch(`/api/sectores/${encodeURIComponent(sectorId)}`);
  if (!res.ok) throw new Error('No se encontró el sector');
  return (await res.json()) as {
    sector: Sector;
    validacion: { valido: boolean; errores: string[]; advertencias: string[] };
  };
}

export async function fetchSession(
  sectorId: string,
  jugador: string,
  semilla?: string
): Promise<SessionResponse> {
  const params = new URLSearchParams({ jugador });
  if (semilla?.trim()) params.set('semilla', semilla.trim());
  const res = await fetch(
    `/api/sectores/${encodeURIComponent(sectorId)}/sesion?${params.toString()}`
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'No se pudo cargar la sesión');
  }
  return (await res.json()) as SessionResponse;
}

export async function saveProgressRemote(jugador: string, payload: unknown): Promise<void> {
  await fetch(`/api/progreso/${encodeURIComponent(jugador)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

export async function sendTelemetryBatch(eventos: EventoTelemetria[]): Promise<void> {
  if (eventos.length === 0) return;
  await fetch('/api/telemetria', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventos })
  });
}

export async function generateSectorIA(input: {
  tema: string;
  textoDocente: string;
  apiKeyOverride?: string;
}) {
  const res = await fetch('/api/contenido/generar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error generando contenido con IA');
  return data as {
    ok: boolean;
    proveedor: string;
    sector: Sector;
    validacion: { valido: boolean; errores: string[]; advertencias: string[] };
  };
}

export async function reviewSector(sectorId: string, revisor = 'docente') {
  const res = await fetch(`/api/contenido/${encodeURIComponent(sectorId)}/revisar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ revisor })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error al revisar');
  return data;
}

export async function publishSector(sectorId: string, revisor = 'docente') {
  const res = await fetch(`/api/contenido/${encodeURIComponent(sectorId)}/publicar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ revisor })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error al publicar');
  return data;
}
