import { Router } from 'express';
import { z } from 'zod';
import {
  DEFAULT_CONFIG_BALANCE,
  EventoTelemetriaSchema,
  validarSector
} from '@juego/shared';
import { crearSesion } from '@juego/session';
import type { SectorRepository } from '../db/repository.js';
import type { AIProvider } from '../ai/provider.js';

export function createApiRouter(repo: SectorRepository, aiProvider: AIProvider): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'codice-server', version: '0.5.0' });
  });

  // Listar sectores disponibles
  router.get('/sectores', (_req, res) => {
    res.json({ sectores: repo.listarSectores() });
  });

  // Obtener detalle completo de un sector (útil para autoría/revisión)
  router.get('/sectores/:id', (req, res) => {
    const sector = repo.obtenerSector(req.params.id);
    if (!sector) {
      res.status(404).json({ error: 'Sector no encontrado.' });
      return;
    }
    res.json({ sector, validacion: validarSector(sector) });
  });

  // Armar sesión determinista para jugar un sector PUBLICADO
  router.get('/sectores/:id/sesion', (req, res) => {
    const sector = repo.obtenerSector(req.params.id);
    if (!sector) {
      res.status(404).json({ error: 'Sector no encontrado.' });
      return;
    }

    const validacion = validarSector(sector, { exigirPublicado: true });
    if (!validacion.valido) {
      res.status(400).json({
        error: 'El sector no está PUBLICADO o no pasa la validación.',
        detalles: validacion.errores
      });
      return;
    }

    const jugador = String(req.query.jugador || 'alumno_local');
    const semillaQuery = typeof req.query.semilla === 'string' && req.query.semilla.trim()
      ? req.query.semilla.trim()
      : undefined;

    const reg = repo.obtenerOCrearSesionRegistro(jugador, sector.sector_id, semillaQuery);
    const sesion = crearSesion(sector, reg.semilla);

    res.json({
      sesion_id: reg.id,
      sesion,
      sector,
      balance: DEFAULT_CONFIG_BALANCE
    });
  });

  // Leer y guardar progreso del jugador
  router.get('/progreso/:jugador', (req, res) => {
    const sectorId = String(req.query.sector_id || 'sector_guerra_pacifico');
    const progreso = repo.obtenerProgreso(req.params.jugador, sectorId);
    res.json({ progreso });
  });

  router.put('/progreso/:jugador', (req, res) => {
    const sectorId = String(req.body?.sector_id || req.query.sector_id || 'sector_guerra_pacifico');
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Payload de progreso inválido.' });
      return;
    }
    repo.guardarProgreso(req.params.jugador, sectorId, req.body);
    res.json({ ok: true });
  });

  // Recibir telemetría en lote y exportar
  router.post('/telemetria', (req, res) => {
    const schema = z.object({ eventos: z.array(EventoTelemetriaSchema).min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Eventos inválidos', issues: parsed.error.issues });
      return;
    }
    const guardados = repo.registrarEventos(parsed.data.eventos);
    res.json({ ok: true, guardados });
  });

  router.get('/telemetria/export', (req, res) => {
    const sectorId = typeof req.query.sector_id === 'string' ? req.query.sector_id : undefined;
    const format = String(req.query.format || 'json').toLowerCase();
    const eventos = repo.listarEventos(sectorId);

    if (format === 'csv') {
      const headers = [
        'id',
        'jugador',
        'sesion_id',
        'sector_id',
        'semilla',
        'tipo',
        'reto_id',
        'tipo_reto',
        'resultado',
        'tiempo_ms',
        'errores_previos',
        'fase',
        'marca_tiempo'
      ];
      const csvRows = [
        headers.join(','),
        ...eventos.map((row) =>
          headers.map((h) => JSON.stringify(row[h] ?? '')).join(',')
        )
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="telemetria.csv"');
      res.send(csvRows.join('\n'));
      return;
    }

    res.json({ total: eventos.length, eventos });
  });

  // Pipeline de autoría: Generar con IA (BORRADOR) -> Revisar (REVISADO) -> Publicar (PUBLICADO)
  router.post('/contenido/generar', async (req, res) => {
    const schema = z.object({
      tema: z.string().min(2),
      textoDocente: z.string().min(10),
      apiKeyOverride: z.string().optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Datos insuficientes para generar.', issues: parsed.error.issues });
      return;
    }

    try {
      const { sector, proveedor } = await aiProvider.generarSector(parsed.data);
      const validacion = validarSector(sector, { exigirPublicado: false });
      repo.guardarSector(sector);
      res.status(201).json({
        ok: true,
        proveedor,
        sector,
        validacion
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Fallo al generar contenido con IA.'
      });
    }
  });

  router.post('/contenido/:id/revisar', (req, res) => {
    const revisor = String(req.body?.revisor || 'docente');
    const observaciones = String(req.body?.observaciones || '');
    const cambio = repo.cambiarEstadoContenido(req.params.id, 'REVISADO', revisor, observaciones);
    if (!cambio) {
      res.status(404).json({ error: 'Contenido no encontrado.' });
      return;
    }
    res.json({ ok: true, ...cambio, estado: 'REVISADO' });
  });

  router.post('/contenido/:id/publicar', (req, res) => {
    const sector = repo.obtenerSector(req.params.id);
    if (sector) {
      const val = validarSector(sector, { exigirPublicado: false });
      if (!val.valido) {
        res.status(400).json({
          error: 'No se puede publicar porque tiene errores de validación.',
          errores: val.errores
        });
        return;
      }
      if (sector.estado !== 'REVISADO' && sector.estado !== 'PUBLICADO') {
        res.status(400).json({
          error: 'El contenido debe pasar primero por revisión (REVISADO) antes de publicarse.'
        });
        return;
      }
    }

    const revisor = String(req.body?.revisor || 'docente');
    const cambio = repo.cambiarEstadoContenido(req.params.id, 'PUBLICADO', revisor, 'Publicado');
    if (!cambio) {
      res.status(404).json({ error: 'Contenido no encontrado.' });
      return;
    }
    res.json({ ok: true, ...cambio, estado: 'PUBLICADO' });
  });

  return router;
}
