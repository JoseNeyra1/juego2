import type { ConfigBalance, EstadoCofre, Rareza } from '@juego/shared';

export interface EstadoCofreSala {
  salaId: 'sala_a' | 'sala_b' | 'sala_c';
  estado: EstadoCofre;
  errores: number;
  abierto: boolean;
  varianteIndex: number;
}

export interface RecompensaCofre {
  rareza: Rareza;
  oro: number;
  fragmento: Rareza;
}

export function degradarCofre(estadoActual: EstadoCofre): EstadoCofre {
  if (estadoActual === 'INTACTO') return 'AGRIETADO';
  return 'SELLADO';
}

export function abrirCofre(estadoActual: EstadoCofre, config: ConfigBalance): RecompensaCofre {
  const tabla = config.cofres[estadoActual];
  return {
    rareza: tabla.rareza_objeto,
    oro: tabla.oro,
    fragmento: tabla.rareza_objeto
  };
}

export interface ResultadoRestauracion {
  ok: boolean;
  nuevoOro: number;
  nuevoEstado: EstadoCofre;
  motivo?: string;
}

export function restaurarCofre(
  oroJugador: number,
  cofre: EstadoCofreSala,
  config: ConfigBalance
): ResultadoRestauracion {
  if (cofre.estado !== 'SELLADO') {
    return {
      ok: false,
      nuevoOro: oroJugador,
      nuevoEstado: cofre.estado,
      motivo: 'Solo se pueden restaurar cofres en estado SELLADO.'
    };
  }
  if (oroJugador < config.restauracion.costo_oro) {
    return {
      ok: false,
      nuevoOro: oroJugador,
      nuevoEstado: cofre.estado,
      motivo: `Oro insuficiente (requiere ${config.restauracion.costo_oro}).`
    };
  }
  return {
    ok: true,
    nuevoOro: oroJugador - config.restauracion.costo_oro,
    nuevoEstado: 'INTACTO'
  };
}
