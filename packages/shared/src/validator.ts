import {
  MAX_CONCEPTO_NOMBRE_LEN,
  MAX_PISTA_CONSIGNA_LEN,
  SectorSchema,
  type Codice,
  type Concepto,
  type Sector
} from './schemas.js';

export interface ValidationOptions {
  exigirPublicado?: boolean;
}

export interface ValidationResult {
  valido: boolean;
  errores: string[];
  advertencias: string[];
}

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function verificarDeducibilidadHeuristica(
  codice: Codice,
  conceptosCorrectos: string[],
  conceptoMap: Map<string, Concepto>
): boolean {
  const textoNorm = normalizar(codice.texto);
  return conceptosCorrectos.some((cId) => {
    const concepto = conceptoMap.get(cId);
    if (!concepto) return false;
    const palabras = normalizar(concepto.nombre)
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    if (palabras.length === 0) return textoNorm.includes(normalizar(concepto.nombre));
    return palabras.some((p) => textoNorm.includes(p));
  });
}

/**
 * Implementa las 7 validaciones automáticas del contrato de datos (GDD v0.5 / ARQUITECTURA.md).
 */
export function validarSector(input: unknown, opciones: ValidationOptions = {}): ValidationResult {
  const errores: string[] = [];
  const advertencias: string[] = [];

  const parsed = SectorSchema.safeParse(input);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errores.push(`Esquema inválido en [${issue.path.join('.')}]: ${issue.message}`);
    }
    return { valido: false, errores, advertencias };
  }

  const sector: Sector = parsed.data;
  const conceptoMap = new Map<string, Concepto>();
  for (const c of sector.conceptos) {
    if (conceptoMap.has(c.id)) {
      errores.push(`Concepto duplicado: ${c.id}`);
    }
    if (c.nombre.length > MAX_CONCEPTO_NOMBRE_LEN) {
      errores.push(`Concepto '${c.id}' supera ${MAX_CONCEPTO_NOMBRE_LEN} caracteres.`);
    }
    conceptoMap.set(c.id, c);
  }

  const codiceMap = new Map<string, Codice>();
  for (const cod of sector.codices) {
    if (codiceMap.has(cod.id)) {
      errores.push(`Códice duplicado: ${cod.id}`);
    }
    for (const cId of cod.leyenda) {
      if (!conceptoMap.has(cId)) {
        errores.push(`Códice '${cod.id}' referencia concepto inexistente '${cId}' en su leyenda.`);
      }
    }
    codiceMap.set(cod.id, cod);
  }

  // Regla 7: estado PUBLICADO si se exige
  if (opciones.exigirPublicado && sector.estado !== 'PUBLICADO') {
    errores.push(`El sector '${sector.sector_id}' debe estar en estado PUBLICADO (actual: ${sector.estado}).`);
  }

  // Validar acertijos de sala
  let acertijosPublicados = 0;
  for (const reto of sector.acertijos_sala) {
    if (reto.estado === 'PUBLICADO') acertijosPublicados++;

    // Regla 1: codice_apoyo existe
    const codice = codiceMap.get(reto.codice_apoyo);
    if (!codice) {
      errores.push(`Reto '${reto.id}' apunta a códice inexistente '${reto.codice_apoyo}'.`);
      continue;
    }

    const leyendaSet = new Set(codice.leyenda);

    if (reto.tipo === 'SELECCION_BOOLEANA') {
      if (reto.pista.length > MAX_PISTA_CONSIGNA_LEN) {
        errores.push(`Reto '${reto.id}' pista supera ${MAX_PISTA_CONSIGNA_LEN} caracteres.`);
      }
      const correctas = reto.opciones.filter((o) => o.correcta);
      if (correctas.length < 1) {
        errores.push(`Reto '${reto.id}' debe tener al menos una opción correcta.`);
      }
      for (const op of reto.opciones) {
        if (!conceptoMap.has(op.concepto)) {
          errores.push(`Reto '${reto.id}' usa concepto inexistente '${op.concepto}'.`);
        } else if (!leyendaSet.has(op.concepto)) {
          errores.push(
            `Reto '${reto.id}' usa concepto '${op.concepto}' que no figura en la leyenda de '${codice.id}'.`
          );
        }
      }
      if (!verificarDeducibilidadHeuristica(codice, correctas.map((c) => c.concepto), conceptoMap)) {
        advertencias.push(
          `Reto '${reto.id}': no se detectaron coincidencias literales en '${codice.id}'; requiere revisión docente.`
        );
      }
    } else if (reto.tipo === 'SECUENCIA') {
      if (reto.pista.length > MAX_PISTA_CONSIGNA_LEN) {
        errores.push(`Reto '${reto.id}' pista supera ${MAX_PISTA_CONSIGNA_LEN} caracteres.`);
      }
      const ordenes = reto.opciones.map((o) => o.orden).sort((a, b) => a - b);
      for (let i = 0; i < ordenes.length; i++) {
        if (ordenes[i] !== i + 1) {
          errores.push(`Reto '${reto.id}' tiene secuencia no contigua (se esperaba 1..${ordenes.length}).`);
          break;
        }
      }
      for (const op of reto.opciones) {
        if (!conceptoMap.has(op.concepto)) {
          errores.push(`Reto '${reto.id}' usa concepto inexistente '${op.concepto}'.`);
        } else if (!leyendaSet.has(op.concepto)) {
          errores.push(
            `Reto '${reto.id}' usa concepto '${op.concepto}' fuera de la leyenda de '${codice.id}'.`
          );
        }
      }
      if (
        !verificarDeducibilidadHeuristica(
          codice,
          reto.opciones.map((o) => o.concepto),
          conceptoMap
        )
      ) {
        advertencias.push(
          `Reto '${reto.id}': secuencia sin coincidencia textual clara en '${codice.id}'; revisar manualmente.`
        );
      }
    } else if (reto.tipo === 'UNION_PARES') {
      if (reto.pista.length > MAX_PISTA_CONSIGNA_LEN) {
        errores.push(`Reto '${reto.id}' pista supera ${MAX_PISTA_CONSIGNA_LEN} caracteres.`);
      }
      for (const par of reto.pares) {
        for (const cId of [par.origen, par.destino]) {
          if (!conceptoMap.has(cId)) {
            errores.push(`Reto '${reto.id}' usa concepto inexistente '${cId}'.`);
          } else if (!leyendaSet.has(cId)) {
            errores.push(
              `Reto '${reto.id}' usa concepto '${cId}' fuera de la leyenda de '${codice.id}'.`
            );
          }
        }
      }
      if (
        !verificarDeducibilidadHeuristica(
          codice,
          reto.pares.map((p) => p.origen),
          conceptoMap
        )
      ) {
        advertencias.push(`Reto '${reto.id}': revisar deducibilidad de pares en '${codice.id}'.`);
      }
    } else if (reto.tipo === 'LABERINTO') {
      for (const sala of reto.salas) {
        if (sala.pista.length > MAX_PISTA_CONSIGNA_LEN) {
          errores.push(`Laberinto '${reto.id}' tiene una pista > ${MAX_PISTA_CONSIGNA_LEN} caracteres.`);
        }
        if (!sala.puertas.some((p) => p.correcta)) {
          errores.push(`Laberinto '${reto.id}' tiene una sala sin puerta correcta.`);
        }
        for (const puerta of sala.puertas) {
          if (!leyendaSet.has(puerta.concepto)) {
            errores.push(
              `Laberinto '${reto.id}' usa concepto '${puerta.concepto}' fuera de la leyenda de '${codice.id}'.`
            );
          }
        }
      }
    }
  }

  if (opciones.exigirPublicado && acertijosPublicados === 0) {
    errores.push(`El sector '${sector.sector_id}' no tiene acertijos_sala en estado PUBLICADO.`);
  }

  // Regla 4: Minijuegos del jefe usan solo el códice del jefe
  const codiceJefe = codiceMap.get(sector.jefe.codice_jefe_id);
  if (!codiceJefe) {
    errores.push(`El códice del jefe '${sector.jefe.codice_jefe_id}' no existe.`);
  } else {
    if (codiceJefe.tipo !== 'JEFE') {
      errores.push(`El códice del jefe '${codiceJefe.id}' debe tener tipo 'JEFE'.`);
    }
    const leyendaJefe = new Set(codiceJefe.leyenda);
    let minijuegosPublicados = 0;

    for (const mj of sector.jefe.minijuegos) {
      if (mj.estado === 'PUBLICADO') minijuegosPublicados++;
      if (mj.codice_apoyo !== sector.jefe.codice_jefe_id) {
        errores.push(
          `Minijuego '${mj.id}' debe usar codice_apoyo='${sector.jefe.codice_jefe_id}' (actual: '${mj.codice_apoyo}').`
        );
      }
      if (mj.consigna.length > MAX_PISTA_CONSIGNA_LEN) {
        errores.push(`Minijuego '${mj.id}' consigna supera ${MAX_PISTA_CONSIGNA_LEN} caracteres.`);
      }
      const correctas = mj.opciones.filter((o) => o.correcta);
      if (correctas.length < 1) {
        errores.push(`Minijuego '${mj.id}' debe tener al menos una opción correcta.`);
      }
      for (const op of mj.opciones) {
        if (!conceptoMap.has(op.concepto)) {
          errores.push(`Minijuego '${mj.id}' usa concepto inexistente '${op.concepto}'.`);
        } else if (!leyendaJefe.has(op.concepto)) {
          errores.push(
            `Minijuego '${mj.id}' usa concepto '${op.concepto}' fuera de la leyenda del códice del jefe.`
          );
        }
      }
    }

    if (opciones.exigirPublicado && minijuegosPublicados === 0) {
      errores.push(`El jefe '${sector.jefe.nombre}' no tiene minijuegos en estado PUBLICADO.`);
    }
  }

  return {
    valido: errores.length === 0,
    errores,
    advertencias
  };
}
