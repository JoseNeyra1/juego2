import { registrarCodiceRecogido, type EstadoCodices } from './codices.js';

export type FaseSector = 'EXPLORACION' | 'JEFE_LIBERADO' | 'JEFE';

export function avanzarContador(
  tiempoRestanteSeg: number,
  faseActual: FaseSector,
  deltaSeg: number
): { tiempoRestanteSeg: number; faseSector: FaseSector; jefeRecienLiberado: boolean } {
  if (faseActual !== 'EXPLORACION') {
    return {
      tiempoRestanteSeg,
      faseSector: faseActual,
      jefeRecienLiberado: false
    };
  }

  const nuevoTiempo = Math.max(0, tiempoRestanteSeg - Math.max(0, deltaSeg));
  if (nuevoTiempo === 0) {
    return {
      tiempoRestanteSeg: 0,
      faseSector: 'JEFE_LIBERADO',
      jefeRecienLiberado: true
    };
  }

  return {
    tiempoRestanteSeg: nuevoTiempo,
    faseSector: 'EXPLORACION',
    jefeRecienLiberado: false
  };
}

export function solicitarEntrarJefe(
  estadoCodices: EstadoCodices,
  codiceJefeId: string
): { faseSector: FaseSector; estadoCodices: EstadoCodices; codiceJefeEntregadoAlCruzar: boolean } {
  const yaTenia = estadoCodices.recogidos.includes(codiceJefeId);
  const nuevoEstadoCodices = yaTenia
    ? estadoCodices
    : registrarCodiceRecogido(estadoCodices, codiceJefeId);

  return {
    faseSector: 'JEFE',
    estadoCodices: nuevoEstadoCodices,
    codiceJefeEntregadoAlCruzar: !yaTenia
  };
}
