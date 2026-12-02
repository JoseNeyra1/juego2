import type { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import type {
  Acertijo,
  Codice,
  Concepto,
  EstadoContenido,
  EventoTelemetria,
  Minijuego,
  ProgresoJugador,
  Sector
} from '@juego/shared';

export interface SectorResumen {
  sector_id: string;
  tema: string;
  version: number;
  estado: EstadoContenido;
  jefe_nombre: string;
  actualizado_en: string;
}

export class SectorRepository {
  constructor(private readonly db: DatabaseSync) {}

  listarSectores(): SectorResumen[] {
    const rows = this.db
      .prepare(
        'SELECT id as sector_id, tema, version, estado, jefe_nombre, actualizado_en FROM sectores ORDER BY actualizado_en DESC'
      )
      .all() as unknown as SectorResumen[];
    return rows;
  }

  obtenerSector(sectorId: string): Sector | null {
    const secRow = this.db
      .prepare('SELECT id, tema, version, estado, jefe_nombre, codice_jefe_id FROM sectores WHERE id = ?')
      .get(sectorId) as
      | {
          id: string;
          tema: string;
          version: number;
          estado: EstadoContenido;
          jefe_nombre: string;
          codice_jefe_id: string;
        }
      | undefined;

    if (!secRow) return null;

    const conceptos = this.db
      .prepare('SELECT id, nombre FROM conceptos WHERE sector_id = ?')
      .all(sectorId) as unknown as Concepto[];

    const codRows = this.db
      .prepare('SELECT id, tipo, titulo, texto, leyenda_json FROM codices WHERE sector_id = ?')
      .all(sectorId) as unknown as {
      id: string;
      tipo: 'SECTOR' | 'JEFE';
      titulo: string;
      texto: string;
      leyenda_json: string;
    }[];

    const codices: Codice[] = codRows.map((c) => ({
      id: c.id,
      tipo: c.tipo,
      titulo: c.titulo,
      texto: c.texto,
      leyenda: JSON.parse(c.leyenda_json) as string[]
    }));

    const retoRows = this.db
      .prepare('SELECT categoria, datos_json, estado FROM retos WHERE sector_id = ?')
      .all(sectorId) as unknown as {
      categoria: 'SALA' | 'JEFE';
      datos_json: string;
      estado: EstadoContenido;
    }[];

    const acertijos_sala: Acertijo[] = [];
    const minijuegos: Minijuego[] = [];

    for (const r of retoRows) {
      const parsed = JSON.parse(r.datos_json);
      parsed.estado = r.estado;
      if (r.categoria === 'SALA') {
        acertijos_sala.push(parsed as Acertijo);
      } else {
        minijuegos.push(parsed as Minijuego);
      }
    }

    return {
      sector_id: secRow.id,
      tema: secRow.tema,
      version: secRow.version,
      estado: secRow.estado,
      conceptos,
      codices,
      acertijos_sala,
      jefe: {
        nombre: secRow.jefe_nombre,
        codice_jefe_id: secRow.codice_jefe_id,
        minijuegos
      }
    };
  }

  guardarSector(sector: Sector): void {
    const now = new Date().toISOString();
    this.db.exec('BEGIN');
    try {
      this.db
        .prepare(
          `INSERT INTO sectores (id, tema, version, estado, jefe_nombre, codice_jefe_id, actualizado_en)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             tema = excluded.tema,
             version = excluded.version,
             estado = excluded.estado,
             jefe_nombre = excluded.jefe_nombre,
             codice_jefe_id = excluded.codice_jefe_id,
             actualizado_en = excluded.actualizado_en`
        )
        .run(
          sector.sector_id,
          sector.tema,
          sector.version,
          sector.estado,
          sector.jefe.nombre,
          sector.jefe.codice_jefe_id,
          now
        );

      this.db.prepare('DELETE FROM conceptos WHERE sector_id = ?').run(sector.sector_id);
      const insConcepto = this.db.prepare(
        'INSERT INTO conceptos (id, sector_id, nombre) VALUES (?, ?, ?)'
      );
      for (const c of sector.conceptos) {
        insConcepto.run(c.id, sector.sector_id, c.nombre);
      }

      this.db.prepare('DELETE FROM codices WHERE sector_id = ?').run(sector.sector_id);
      const insCodice = this.db.prepare(
        'INSERT INTO codices (id, sector_id, tipo, titulo, texto, leyenda_json) VALUES (?, ?, ?, ?, ?, ?)'
      );
      for (const cod of sector.codices) {
        insCodice.run(
          cod.id,
          sector.sector_id,
          cod.tipo,
          cod.titulo,
          cod.texto,
          JSON.stringify(cod.leyenda)
        );
      }

      this.db.prepare('DELETE FROM retos WHERE sector_id = ?').run(sector.sector_id);
      const insReto = this.db.prepare(
        `INSERT INTO retos (id, sector_id, categoria, tipo_o_mecanica, datos_json, codice_apoyo, estado, origen, version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const reto of sector.acertijos_sala) {
        insReto.run(
          reto.id,
          sector.sector_id,
          'SALA',
          reto.tipo,
          JSON.stringify(reto),
          reto.codice_apoyo,
          reto.estado,
          reto.origen ?? 'DOCENTE',
          sector.version
        );
      }

      for (const mj of sector.jefe.minijuegos) {
        insReto.run(
          mj.id,
          sector.sector_id,
          'JEFE',
          mj.mecanica,
          JSON.stringify(mj),
          mj.codice_apoyo,
          mj.estado,
          mj.origen ?? 'DOCENTE',
          sector.version
        );
      }

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  cambiarEstadoContenido(
    contenidoId: string,
    estadoNuevo: EstadoContenido,
    revisor: string,
    observaciones = ''
  ): { tipo: 'SECTOR' | 'RETO'; sectorId: string } | null {
    const now = new Date().toISOString();
    const sector = this.db.prepare('SELECT id FROM sectores WHERE id = ?').get(contenidoId) as
      | { id: string }
      | undefined;

    if (sector) {
      this.db.exec('BEGIN');
      try {
        this.db
          .prepare('UPDATE sectores SET estado = ?, actualizado_en = ? WHERE id = ?')
          .run(estadoNuevo, now, contenidoId);
        this.db
          .prepare('UPDATE retos SET estado = ? WHERE sector_id = ?')
          .run(estadoNuevo, contenidoId);
        this.db
          .prepare(
            'INSERT INTO revisiones (contenido_id, sector_id, revisor, fecha, estado_nuevo, observaciones) VALUES (?, ?, ?, ?, ?, ?)'
          )
          .run(contenidoId, contenidoId, revisor, now, estadoNuevo, observaciones);
        this.db.exec('COMMIT');
      } catch (err) {
        this.db.exec('ROLLBACK');
        throw err;
      }
      return { tipo: 'SECTOR', sectorId: contenidoId };
    }

    const reto = this.db
      .prepare('SELECT id, sector_id FROM retos WHERE id = ?')
      .get(contenidoId) as { id: string; sector_id: string } | undefined;

    if (reto) {
      this.db.exec('BEGIN');
      try {
        this.db
          .prepare('UPDATE retos SET estado = ? WHERE id = ? AND sector_id = ?')
          .run(estadoNuevo, reto.id, reto.sector_id);
        this.db
          .prepare(
            'INSERT INTO revisiones (contenido_id, sector_id, revisor, fecha, estado_nuevo, observaciones) VALUES (?, ?, ?, ?, ?, ?)'
          )
          .run(reto.id, reto.sector_id, revisor, now, estadoNuevo, observaciones);
        this.db.exec('COMMIT');
      } catch (err) {
        this.db.exec('ROLLBACK');
        throw err;
      }
      return { tipo: 'RETO', sectorId: reto.sector_id };
    }

    return null;
  }

  obtenerOCrearSesionRegistro(
    jugador: string,
    sectorId: string,
    semillaSolicitada?: string
  ): { id: string; semilla: string } {
    if (!semillaSolicitada) {
      const existente = this.db
        .prepare(
          'SELECT id, semilla FROM sesiones WHERE jugador = ? AND sector_id = ? ORDER BY fecha DESC LIMIT 1'
        )
        .get(jugador, sectorId) as { id: string; semilla: string } | undefined;
      if (existente) return existente;
    }

    const id = `ses_${crypto.randomUUID().slice(0, 8)}`;
    const semilla = semillaSolicitada || `sem_${crypto.randomUUID().slice(0, 6)}`;
    const fecha = new Date().toISOString();
    this.db
      .prepare('INSERT INTO sesiones (id, jugador, sector_id, semilla, fecha) VALUES (?, ?, ?, ?, ?)')
      .run(id, jugador, sectorId, semilla, fecha);
    return { id, semilla };
  }

  obtenerProgreso(jugador: string, sectorId: string): ProgresoJugador | null {
    const row = this.db
      .prepare('SELECT datos_json FROM progreso WHERE jugador = ? AND sector_id = ?')
      .get(jugador, sectorId) as { datos_json: string } | undefined;
    return row ? (JSON.parse(row.datos_json) as ProgresoJugador) : null;
  }

  guardarProgreso(jugador: string, sectorId: string, progreso: ProgresoJugador): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO progreso (jugador, sector_id, datos_json, actualizado_en)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(jugador, sector_id) DO UPDATE SET
           datos_json = excluded.datos_json,
           actualizado_en = excluded.actualizado_en`
      )
      .run(jugador, sectorId, JSON.stringify(progreso), now);
  }

  registrarEventos(eventos: EventoTelemetria[]): number {
    const ins = this.db.prepare(
      `INSERT INTO eventos (
        jugador, sesion_id, sector_id, semilla, tipo, reto_id, tipo_reto,
        resultado, tiempo_ms, errores_previos, fase, datos_json, marca_tiempo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    this.db.exec('BEGIN');
    try {
      for (const ev of eventos) {
        ins.run(
          ev.jugador_id,
          ev.sesion_id,
          ev.sector_id,
          ev.semilla,
          ev.tipo,
          ev.reto_id ?? null,
          ev.tipo_reto ?? null,
          ev.resultado ?? null,
          ev.tiempo_respuesta_ms ?? null,
          ev.errores_previos ?? null,
          ev.fase ?? null,
          ev.detalle ? JSON.stringify(ev.detalle) : null,
          ev.marca_tiempo
        );
      }
      this.db.exec('COMMIT');
      return eventos.length;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  listarEventos(sectorId?: string): Record<string, unknown>[] {
    if (sectorId) {
      return this.db
        .prepare('SELECT * FROM eventos WHERE sector_id = ? ORDER BY id DESC LIMIT 1000')
        .all(sectorId) as unknown as Record<string, unknown>[];
    }
    return this.db
      .prepare('SELECT * FROM eventos ORDER BY id DESC LIMIT 1000')
      .all() as unknown as Record<string, unknown>[];
  }
}
