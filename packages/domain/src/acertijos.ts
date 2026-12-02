import type { AcertijoInstanciado } from '@juego/shared';

export type RespuestaAcertijo =
  | { tipo: 'SELECCION_BOOLEANA'; selectedConceptIds: string[] }
  | { tipo: 'SECUENCIA'; orderedConceptIds: string[] }
  | { tipo: 'UNION_PARES'; pairs: { origen: string; destino: string }[] };

export interface ResultadoEvaluacionAcertijo {
  correcto: boolean;
  codiceApoyoId: string;
  explicacion?: string;
}

export function evaluarAcertijo(
  reto: AcertijoInstanciado,
  respuesta: RespuestaAcertijo
): ResultadoEvaluacionAcertijo {
  if (reto.tipo !== respuesta.tipo) {
    return {
      correcto: false,
      codiceApoyoId: reto.codice_apoyo,
      explicacion: reto.explicacion
    };
  }

  if (reto.tipo === 'SELECCION_BOOLEANA' && respuesta.tipo === 'SELECCION_BOOLEANA') {
    const esperadas = new Set(reto.opciones.filter((o) => o.correcta).map((o) => o.concepto));
    const enviadas = new Set(respuesta.selectedConceptIds);
    const correcto =
      esperadas.size === enviadas.size && [...esperadas].every((id) => enviadas.has(id));
    return { correcto, codiceApoyoId: reto.codice_apoyo, explicacion: reto.explicacion };
  }

  if (reto.tipo === 'SECUENCIA' && respuesta.tipo === 'SECUENCIA') {
    const ordenEsperado = [...reto.opciones]
      .sort((a, b) => a.orden - b.orden)
      .map((o) => o.concepto);
    const correcto =
      ordenEsperado.length === respuesta.orderedConceptIds.length &&
      ordenEsperado.every((id, idx) => respuesta.orderedConceptIds[idx] === id);
    return { correcto, codiceApoyoId: reto.codice_apoyo, explicacion: reto.explicacion };
  }

  if (reto.tipo === 'UNION_PARES' && respuesta.tipo === 'UNION_PARES') {
    const esperados = new Set(reto.pares.map((p) => `${p.origen}=>${p.destino}`));
    const enviados = new Set(respuesta.pairs.map((p) => `${p.origen}=>${p.destino}`));
    const correcto =
      esperados.size === enviados.size && [...esperados].every((k) => enviados.has(k));
    return { correcto, codiceApoyoId: reto.codice_apoyo, explicacion: reto.explicacion };
  }

  return { correcto: false, codiceApoyoId: reto.codice_apoyo, explicacion: reto.explicacion };
}
