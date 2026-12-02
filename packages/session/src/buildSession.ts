import {
  GLYPH_LIBRARY,
  type Acertijo,
  type AcertijoInstanciado,
  type SalaInstanciada,
  type Sector,
  type Sesion
} from '@juego/shared';
import { createRng, shuffleDeterministic } from './prng.js';

export interface CrearSesionOpciones {
  permitirNoPublicados?: boolean;
}

function instanciarAcertijo(reto: Acertijo, rng: () => number): AcertijoInstanciado {
  if (reto.tipo === 'SELECCION_BOOLEANA') {
    return {
      id: reto.id,
      tipo: 'SELECCION_BOOLEANA',
      codice_apoyo: reto.codice_apoyo,
      pista: reto.pista,
      explicacion: reto.explicacion,
      opciones: shuffleDeterministic(reto.opciones, rng)
    };
  }
  if (reto.tipo === 'SECUENCIA') {
    return {
      id: reto.id,
      tipo: 'SECUENCIA',
      codice_apoyo: reto.codice_apoyo,
      pista: reto.pista,
      explicacion: reto.explicacion,
      opciones: shuffleDeterministic(reto.opciones, rng)
    };
  }
  if (reto.tipo === 'UNION_PARES') {
    return {
      id: reto.id,
      tipo: 'UNION_PARES',
      codice_apoyo: reto.codice_apoyo,
      pista: reto.pista,
      explicacion: reto.explicacion,
      origenes: shuffleDeterministic(
        reto.pares.map((p) => p.origen),
        rng
      ),
      destinos: shuffleDeterministic(
        reto.pares.map((p) => p.destino),
        rng
      ),
      pares: [...reto.pares]
    };
  }
  throw new Error(`Tipo de acertijo no soportado en sesión de salas A/B/C: ${reto.tipo}`);
}

export function crearSesion(
  sector: Sector,
  semilla: string,
  opciones: CrearSesionOpciones = {}
): Sesion {
  const rng = createRng(`${sector.sector_id}:${semilla}`);

  if (!opciones.permitirNoPublicados && sector.estado !== 'PUBLICADO') {
    throw new Error(`No se puede armar sesión de un sector no publicado (${sector.estado}).`);
  }

  // 1. Asignación determinista de glifos 1-a-1 sin repetir dentro del sector
  if (sector.conceptos.length > GLYPH_LIBRARY.length) {
    throw new Error(
      `El sector tiene ${sector.conceptos.length} conceptos, superando la biblioteca de ${GLYPH_LIBRARY.length} glifos.`
    );
  }
  const glifosMezclados = shuffleDeterministic(GLYPH_LIBRARY, rng);
  const asignacion_glifos: Record<string, string> = {};
  sector.conceptos.forEach((concepto, idx) => {
    asignacion_glifos[concepto.id] = glifosMezclados[idx].id;
  });

  // 2. Filtrar retos servibles
  const retosValidos = sector.acertijos_sala.filter(
    (r) =>
      r.tipo !== 'LABERINTO' &&
      (opciones.permitirNoPublicados || r.estado === 'PUBLICADO')
  );

  const porTipo = {
    SELECCION_BOOLEANA: shuffleDeterministic(
      retosValidos.filter((r) => r.tipo === 'SELECCION_BOOLEANA'),
      rng
    ),
    SECUENCIA: shuffleDeterministic(
      retosValidos.filter((r) => r.tipo === 'SECUENCIA'),
      rng
    ),
    UNION_PARES: shuffleDeterministic(
      retosValidos.filter((r) => r.tipo === 'UNION_PARES'),
      rng
    )
  };

  const definicionesSala: {
    sala_id: SalaInstanciada['sala_id'];
    tipo: SalaInstanciada['tipo'];
  }[] = [
    { sala_id: 'sala_a', tipo: 'SELECCION_BOOLEANA' },
    { sala_id: 'sala_b', tipo: 'SECUENCIA' },
    { sala_id: 'sala_c', tipo: 'UNION_PARES' }
  ];

  const salas: SalaInstanciada[] = definicionesSala.map(({ sala_id, tipo }) => {
    const grupo = porTipo[tipo];
    if (grupo.length === 0) {
      throw new Error(`El sector '${sector.sector_id}' no tiene retos publicados para '${tipo}'.`);
    }
    return {
      sala_id,
      tipo,
      variante_actual_index: 0,
      variantes: grupo.map((r) => instanciarAcertijo(r, rng))
    };
  });

  // 3. Minijuegos del jefe
  const minijuegosValidos = sector.jefe.minijuegos.filter(
    (m) => opciones.permitirNoPublicados || m.estado === 'PUBLICADO'
  );
  if (minijuegosValidos.length === 0) {
    throw new Error(`El jefe '${sector.jefe.nombre}' no tiene minijuegos publicados.`);
  }

  const minijuegosInstanciados = shuffleDeterministic(minijuegosValidos, rng).map((m) => ({
    id: m.id,
    mecanica: m.mecanica,
    codice_apoyo: m.codice_apoyo,
    consigna: m.consigna,
    tiempo_seg: m.tiempo_seg,
    opciones: shuffleDeterministic(m.opciones, rng)
  }));

  return {
    sector_id: sector.sector_id,
    tema: sector.tema,
    semilla,
    asignacion_glifos,
    salas,
    jefe: {
      nombre: sector.jefe.nombre,
      codice_jefe_id: sector.jefe.codice_jefe_id,
      minijuegos: minijuegosInstanciados
    }
  };
}

/**
 * Rota a la siguiente variante de acertijo para una sala (al restaurar un cofre sellado).
 */
export function seleccionarSiguienteVarianteSala(sala: SalaInstanciada): SalaInstanciada {
  if (sala.variantes.length <= 1) {
    return sala;
  }
  const nextIndex = (sala.variante_actual_index + 1) % sala.variantes.length;
  return {
    ...sala,
    variante_actual_index: nextIndex
  };
}

export function obtenerVarianteActualSala(sala: SalaInstanciada): AcertijoInstanciado {
  return sala.variantes[sala.variante_actual_index % sala.variantes.length];
}
