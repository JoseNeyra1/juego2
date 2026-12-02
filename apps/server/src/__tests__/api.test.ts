import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { SECTOR_GUERRA_PACIFICO, type Sector } from '@juego/shared';
import { createApp } from '../app.js';
import type { AIProvider } from '../ai/provider.js';

const mockAiProvider: AIProvider = {
  async generarSector({ tema }) {
    const copia: Sector = structuredClone(SECTOR_GUERRA_PACIFICO);
    copia.sector_id = 'sector_ia_test';
    copia.tema = tema;
    copia.estado = 'BORRADOR';
    copia.acertijos_sala.forEach((r) => (r.estado = 'BORRADOR'));
    copia.jefe.minijuegos.forEach((m) => (m.estado = 'BORRADOR'));
    return { sector: copia, proveedor: 'mock-ai' };
  }
};

describe('API del servidor (SQLite en memoria)', () => {
  it('entrega una sesión determinista del sector semilla', async () => {
    const { app } = createApp({ dbPath: ':memory:', aiProvider: mockAiProvider });

    const r1 = await request(app)
      .get('/api/sectores/sector_guerra_pacifico/sesion')
      .query({ jugador: 'ana', semilla: 'sem_123' });
    expect(r1.status).toBe(200);
    expect(r1.body.sesion.semilla).toBe('sem_123');
    expect(r1.body.sesion.salas).toHaveLength(3);

    const r2 = await request(app)
      .get('/api/sectores/sector_guerra_pacifico/sesion')
      .query({ jugador: 'ana', semilla: 'sem_123' });
    expect(r2.body.sesion).toEqual(r1.body.sesion);
  });

  it('guarda y recupera progreso del jugador y recibe/exporta telemetría', async () => {
    const { app } = createApp({ dbPath: ':memory:', aiProvider: mockAiProvider });

    const putRes = await request(app)
      .put('/api/progreso/carlos')
      .send({ sector_id: 'sector_guerra_pacifico', oro: 140, codices_leidos: ['cod_gp_01'] });
    expect(putRes.status).toBe(200);

    const getRes = await request(app)
      .get('/api/progreso/carlos')
      .query({ sector_id: 'sector_guerra_pacifico' });
    expect(getRes.status).toBe(200);
    expect(getRes.body.progreso.oro).toBe(140);

    const telRes = await request(app)
      .post('/api/telemetria')
      .send({
        eventos: [
          {
            jugador_id: 'carlos',
            sesion_id: 'ses_1',
            semilla: 'sem_1',
            sector_id: 'sector_guerra_pacifico',
            tipo: 'INTENTO_ACERTIJO',
            reto_id: 'sala_a_01',
            tipo_reto: 'SELECCION_BOOLEANA',
            resultado: 'EXITO',
            tiempo_respuesta_ms: 4200,
            errores_previos: 0,
            fase: 'SALA',
            marca_tiempo: new Date().toISOString()
          }
        ]
      });
    expect(telRes.status).toBe(200);
    expect(telRes.body.guardados).toBe(1);

    const expRes = await request(app).get('/api/telemetria/export').query({ format: 'csv' });
    expect(expRes.status).toBe(200);
    expect(expRes.text).toContain('INTENTO_ACERTIJO');
  });

  it('cumple el ciclo editorial BORRADOR -> REVISADO -> PUBLICADO con bloqueo sin revisión', async () => {
    const { app } = createApp({ dbPath: ':memory:', aiProvider: mockAiProvider });

    const gen = await request(app)
      .post('/api/contenido/generar')
      .send({ tema: 'Horizonte Temprano', textoDocente: 'Chavín fue el primer horizonte cultural.' });
    expect(gen.status).toBe(201);
    expect(gen.body.sector.estado).toBe('BORRADOR');

    // No se puede publicar directo desde BORRADOR
    const pubFail = await request(app).post('/api/contenido/sector_ia_test/publicar').send({});
    expect(pubFail.status).toBe(400);

    // Revisar -> Publicar -> Ya entrega sesión
    const rev = await request(app)
      .post('/api/contenido/sector_ia_test/revisar')
      .send({ revisor: 'prof_pacheco' });
    expect(rev.status).toBe(200);

    const pubOk = await request(app).post('/api/contenido/sector_ia_test/publicar').send({});
    expect(pubOk.status).toBe(200);

    const sesRes = await request(app).get('/api/sectores/sector_ia_test/sesion');
    expect(sesRes.status).toBe(200);
  });
});
