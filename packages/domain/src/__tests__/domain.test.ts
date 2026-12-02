import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CONFIG_BALANCE,
  SECTOR_GUERRA_PACIFICO
} from '@juego/shared';
import { crearSesion } from '@juego/session';
import {
  crearEstadoInicial,
  evaluarAcertijo,
  gameReducer,
  jefeReducer,
  crearEstadoJefeInicial
} from '@juego/domain';

describe('Reglas de dominio puras', () => {
  it('evalúa acertijos A (booleana), B (secuencia) y C (pares)', () => {
    const sesion = crearSesion(SECTOR_GUERRA_PACIFICO, 'eval-test');
    const salaA = sesion.salas.find((s) => s.sala_id === 'sala_a')!.variantes[0];
    if (salaA.tipo === 'SELECCION_BOOLEANA') {
      const correctas = salaA.opciones.filter((o) => o.correcta).map((o) => o.concepto);
      expect(
        evaluarAcertijo(salaA, { tipo: 'SELECCION_BOOLEANA', selectedConceptIds: correctas }).correcto
      ).toBe(true);
      expect(
        evaluarAcertijo(salaA, { tipo: 'SELECCION_BOOLEANA', selectedConceptIds: [] }).correcto
      ).toBe(false);
    }

    const salaB = sesion.salas.find((s) => s.sala_id === 'sala_b')!.variantes[0];
    if (salaB.tipo === 'SECUENCIA') {
      const ordenadas = [...salaB.opciones]
        .sort((a, b) => a.orden - b.orden)
        .map((o) => o.concepto);
      expect(
        evaluarAcertijo(salaB, { tipo: 'SECUENCIA', orderedConceptIds: ordenadas }).correcto
      ).toBe(true);
      expect(
        evaluarAcertijo(salaB, { tipo: 'SECUENCIA', orderedConceptIds: [...ordenadas].reverse() })
          .correcto
      ).toBe(false);
    }

    const salaC = sesion.salas.find((s) => s.sala_id === 'sala_c')!.variantes[0];
    if (salaC.tipo === 'UNION_PARES') {
      expect(
        evaluarAcertijo(salaC, { tipo: 'UNION_PARES', pairs: [...salaC.pares].reverse() }).correcto
      ).toBe(true);
    }
  });

  it('degrada cofres (INTACTO -> AGRIETADO -> SELLADO), permite restaurar pagando oro y cambia la variante', () => {
    const sesion = crearSesion(SECTOR_GUERRA_PACIFICO, 'cofre-test');
    let estado = crearEstadoInicial(sesion, SECTOR_GUERRA_PACIFICO, DEFAULT_CONFIG_BALANCE);

    // 1er fallo -> AGRIETADO
    estado = gameReducer(
      estado,
      {
        type: 'ACCIONAR_PALANCA',
        salaId: 'sala_a',
        respuesta: { tipo: 'SELECCION_BOOLEANA', selectedConceptIds: [] }
      },
      sesion,
      SECTOR_GUERRA_PACIFICO,
      DEFAULT_CONFIG_BALANCE
    ).estado;
    expect(estado.cofres.sala_a.estado).toBe('AGRIETADO');

    // 2do fallo -> SELLADO
    estado = gameReducer(
      estado,
      {
        type: 'ACCIONAR_PALANCA',
        salaId: 'sala_a',
        respuesta: { tipo: 'SELECCION_BOOLEANA', selectedConceptIds: [] }
      },
      sesion,
      SECTOR_GUERRA_PACIFICO,
      DEFAULT_CONFIG_BALANCE
    ).estado;
    expect(estado.cofres.sala_a.estado).toBe('SELLADO');

    // Ganar oro y restaurar
    estado = gameReducer(
      estado,
      { type: 'GANAR_ORO', cantidad: 150 },
      sesion,
      SECTOR_GUERRA_PACIFICO,
      DEFAULT_CONFIG_BALANCE
    ).estado;
    const varAntes = estado.cofres.sala_a.varianteIndex;

    estado = gameReducer(
      estado,
      { type: 'RESTAURAR_COFRE', salaId: 'sala_a' },
      sesion,
      SECTOR_GUERRA_PACIFICO,
      DEFAULT_CONFIG_BALANCE
    ).estado;

    expect(estado.cofres.sala_a.estado).toBe('INTACTO');
    expect(estado.cofres.sala_a.varianteIndex).not.toBe(varAntes);
    expect(estado.oro).toBe(30);
  });

  it('forja equipo épico con pasiva y sube habilidad de Giro a Tier III al leer 100% de códices', () => {
    const sesion = crearSesion(SECTOR_GUERRA_PACIFICO, 'forja-tier-test');
    let estado = crearEstadoInicial(sesion, SECTOR_GUERRA_PACIFICO, DEFAULT_CONFIG_BALANCE);

    const salaA = estado.salasSesion.find((s) => s.sala_id === 'sala_a')!.variantes[0];
    if (salaA.tipo !== 'SELECCION_BOOLEANA') throw new Error('Esperaba booleana');
    const correctas = salaA.opciones.filter((o) => o.correcta).map((o) => o.concepto);

    // Acierto sin errores -> cofre INTACTO -> Fragmento EPICO
    estado = gameReducer(
      estado,
      {
        type: 'ACCIONAR_PALANCA',
        salaId: 'sala_a',
        respuesta: { tipo: 'SELECCION_BOOLEANA', selectedConceptIds: correctas }
      },
      sesion,
      SECTOR_GUERRA_PACIFICO,
      DEFAULT_CONFIG_BALANCE
    ).estado;
    expect(estado.fragmentos.EPICO).toBe(1);

    // Forjar Espada Épica
    estado = gameReducer(
      estado,
      { type: 'FORJAR_OBJETO', rareza: 'EPICO', slot: 'ESPADA' },
      sesion,
      SECTOR_GUERRA_PACIFICO,
      DEFAULT_CONFIG_BALANCE
    ).estado;
    expect(estado.equipoEquipado.ESPADA.rareza).toBe('EPICO');
    expect(estado.stats.pasivas).toContain('QUEMADURA_ESCALABLE');
    expect(estado.habilidadGiro.tier).toBe(1);

    // Leer todos los códices del sector -> Tier III (atraeEnemigos)
    for (const c of SECTOR_GUERRA_PACIFICO.codices) {
      estado = gameReducer(
        estado,
        { type: 'TICK_LECTURA_CODICE', codiceId: c.id, deltaSeg: 2.5 },
        sesion,
        SECTOR_GUERRA_PACIFICO,
        DEFAULT_CONFIG_BALANCE
      ).estado;
    }
    expect(estado.habilidadGiro.tier).toBe(3);
    expect(estado.habilidadGiro.atraeEnemigos).toBe(true);
  });

  it('ejecuta el ciclo completo del jefe: umbrales 75/50/25, curación con tope, ronda final y victoria', () => {
    const sesion = crearSesion(SECTOR_GUERRA_PACIFICO, 'jefe-test');
    const minijuegos = [
      {
        id: 'mj_plat',
        mecanica: 'PLATAFORMAS_SEGURAS' as const,
        codice_apoyo: 'cod_gp_jefe',
        consigna: 'Test plat',
        tiempo_seg: 7,
        opciones: [
          { concepto: 'c_grau', correcta: true },
          { concepto: 'c_bolognesi', correcta: false }
        ]
      },
      {
        id: 'mj_orbe',
        mecanica: 'ORBES_OPCION_UNICA' as const,
        codice_apoyo: 'cod_gp_jefe',
        consigna: 'Test orbe',
        tiempo_seg: 7,
        opciones: [
          { concepto: 'c_f_1879', correcta: true },
          { concepto: 'c_f_1880', correcta: false }
        ]
      }
    ];

    let jefe = crearEstadoJefeInicial(DEFAULT_CONFIG_BALANCE);
    jefe = jefeReducer(jefe, { type: 'INICIAR_JEFE' }, minijuegos, DEFAULT_CONFIG_BALANCE).estado;
    expect(jefe.fase).toBe('PLATAFORMAS');

    // Bajar al primer umbral (75% = 750 HP)
    let r = jefeReducer(jefe, { type: 'DANO_AL_JEFE', cantidad: 300 }, minijuegos, DEFAULT_CONFIG_BALANCE);
    jefe = r.estado;
    expect(jefe.hp).toBe(750);
    expect(jefe.fase).toBe('MINIJUEGO');
    expect(jefe.minijuegoActual?.mecanica).toBe('PLATAFORMAS_SEGURAS');

    // Fallar PLATAFORMAS_SEGURAS -> ATAQUE_CASTIGO y vuelve a PLATAFORMAS
    r = jefeReducer(jefe, { type: 'MINIJUEGO_RESULTADO', exito: false }, minijuegos, DEFAULT_CONFIG_BALANCE);
    jefe = r.estado;
    expect(r.efectos.some((e) => e.type === 'ATAQUE_CASTIGO')).toBe(true);
    expect(jefe.fase).toBe('PLATAFORMAS');

    // Volver a golpear en umbral 75% -> ahora toca ORBES_OPCION_UNICA
    jefe = jefeReducer(jefe, { type: 'DANO_AL_JEFE', cantidad: 50 }, minijuegos, DEFAULT_CONFIG_BALANCE).estado;
    expect(jefe.minijuegoActual?.mecanica).toBe('ORBES_OPCION_UNICA');

    // Ganar minijuego -> VULNERABLE
    r = jefeReducer(jefe, { type: 'MINIJUEGO_RESULTADO', exito: true }, minijuegos, DEFAULT_CONFIG_BALANCE);
    jefe = r.estado;
    expect(jefe.fase).toBe('VULNERABLE');
    expect(jefe.umbralIndex).toBe(1);

    // Golpe en vulnerable (x2.5) -> 100 * 2.5 = 250 -> llega justo a 500 (umbral 50%)
    jefe = jefeReducer(jefe, { type: 'DANO_AL_JEFE', cantidad: 100 }, minijuegos, DEFAULT_CONFIG_BALANCE).estado;
    expect(jefe.hp).toBe(500);
    expect(jefe.fase).toBe('MINIJUEGO');

    // Hacerlo llegar a ORBES_OPCION_UNICA y fallar para verificar CURA_JEFE topada al umbral anterior (750)
    if (jefe.minijuegoActual?.mecanica === 'PLATAFORMAS_SEGURAS') {
      jefe = jefeReducer(jefe, { type: 'MINIJUEGO_RESULTADO', exito: false }, minijuegos, DEFAULT_CONFIG_BALANCE).estado;
      jefe = jefeReducer(jefe, { type: 'DANO_AL_JEFE', cantidad: 50 }, minijuegos, DEFAULT_CONFIG_BALANCE).estado;
    }
    expect(jefe.minijuegoActual?.mecanica).toBe('ORBES_OPCION_UNICA');
    r = jefeReducer(jefe, { type: 'MINIJUEGO_RESULTADO', exito: false }, minijuegos, DEFAULT_CONFIG_BALANCE);
    jefe = r.estado;
    expect(r.efectos.some((e) => e.type === 'JEFE_CURADO')).toBe(true);
    expect(jefe.hp).toBe(620); // 500 + 12% de 1000 = 620 (topado a <= 750)

    // Superar umbral 50%
    jefe = jefeReducer(jefe, { type: 'DANO_AL_JEFE', cantidad: 200 }, minijuegos, DEFAULT_CONFIG_BALANCE).estado;
    jefe = jefeReducer(jefe, { type: 'MINIJUEGO_RESULTADO', exito: true }, minijuegos, DEFAULT_CONFIG_BALANCE).estado;
    expect(jefe.umbralIndex).toBe(2);

    // Bajar al último umbral (25% = 250 HP) -> RONDA_FINAL_SUPERVIVENCIA
    jefe = jefeReducer(jefe, { type: 'DANO_AL_JEFE', cantidad: 150 }, minijuegos, DEFAULT_CONFIG_BALANCE).estado;
    expect(jefe.hp).toBe(250);
    expect(jefe.fase).toBe('RONDA_FINAL_SUPERVIVENCIA');

    // Aguantar los 6s -> RONDA_FINAL_LANZAMIENTO
    r = jefeReducer(jefe, { type: 'TICK', deltaSeg: 6 }, minijuegos, DEFAULT_CONFIG_BALANCE);
    jefe = r.estado;
    expect(jefe.fase).toBe('RONDA_FINAL_LANZAMIENTO');
    expect(r.efectos.some((e) => e.type === 'APARECER_RELIQUIA_FINAL')).toBe(true);

    // Impactar piedra reliquia -> VULNERABLE final -> rematar -> DERROTADO
    jefe = jefeReducer(jefe, { type: 'OBJETO_LANZADO_IMPACTO' }, minijuegos, DEFAULT_CONFIG_BALANCE).estado;
    expect(jefe.fase).toBe('VULNERABLE');
    expect(jefe.esVulnerableFinal).toBe(true);

    r = jefeReducer(jefe, { type: 'DANO_AL_JEFE', cantidad: 150 }, minijuegos, DEFAULT_CONFIG_BALANCE);
    jefe = r.estado;
    expect(jefe.fase).toBe('DERROTADO');
    expect(jefe.hp).toBe(0);
    expect(r.efectos.some((e) => e.type === 'JEFE_DERROTADO')).toBe(true);
  });
});
