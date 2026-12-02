import type { Codice, ConfigBalance, TierHabilidad } from '@juego/shared';

export interface EstadoCodices {
  recogidos: string[];
  leidos: string[];
  tiempoLecturaSeg: Record<string, number>;
}

export function crearEstadoCodicesInicial(): EstadoCodices {
  return {
    recogidos: [],
    leidos: [],
    tiempoLecturaSeg: {}
  };
}

export function registrarCodiceRecogido(estado: EstadoCodices, codiceId: string): EstadoCodices {
  if (estado.recogidos.includes(codiceId)) return estado;
  return {
    ...estado,
    recogidos: [...estado.recogidos, codiceId]
  };
}

export function registrarTiempoLectura(
  estado: EstadoCodices,
  codiceId: string,
  deltaSeg: number,
  config: ConfigBalance
): { estado: EstadoCodices; recienLeido: boolean } {
  const conRecogido = registrarCodiceRecogido(estado, codiceId);
  const previo = conRecogido.tiempoLecturaSeg[codiceId] ?? 0;
  const nuevoTiempo = previo + Math.max(0, deltaSeg);
  const yaLeido = conRecogido.leidos.includes(codiceId);
  const alcanzaMinimo = nuevoTiempo >= config.habilidades.lectura_min_seg;

  const recienLeido = !yaLeido && alcanzaMinimo;
  return {
    recienLeido,
    estado: {
      ...conRecogido,
      tiempoLecturaSeg: {
        ...conRecogido.tiempoLecturaSeg,
        [codiceId]: nuevoTiempo
      },
      leidos: recienLeido ? [...conRecogido.leidos, codiceId] : conRecogido.leidos
    }
  };
}

export interface ProgresoCodices {
  total: number;
  recogidos: number;
  leidos: number;
  pctLeido: number;
}

export function calcularProgresoCodices(
  codicesSector: readonly Codice[],
  estado: EstadoCodices
): ProgresoCodices {
  const total = Math.max(1, codicesSector.length);
  const idsValidos = new Set(codicesSector.map((c) => c.id));
  const recogidos = estado.recogidos.filter((id) => idsValidos.has(id)).length;
  const leidos = estado.leidos.filter((id) => idsValidos.has(id)).length;
  return {
    total,
    recogidos,
    leidos,
    pctLeido: Math.min(1, leidos / total)
  };
}

export interface ConfigHabilidadGiro {
  tier: TierHabilidad;
  nombre: string;
  radio: number;
  danoMult: number;
  cooldownSeg: number;
  atraeEnemigos: boolean;
  descripcion: string;
}

export function calcularTierHabilidad(
  pctLeido: number,
  config: ConfigBalance
): ConfigHabilidadGiro {
  if (pctLeido >= config.habilidades.tier_III_codice_pct) {
    return {
      tier: 3,
      nombre: 'Torbellino Vórtice (Tier III)',
      radio: 155,
      danoMult: 1.65,
      cooldownSeg: 3.5,
      atraeEnemigos: true,
      descripcion: 'Giro de espada que atrae a los enemigos cercanos hacia un punto.'
    };
  }
  if (pctLeido >= config.habilidades.tier_II_codice_pct) {
    return {
      tier: 2,
      nombre: 'Giro Templado (Tier II)',
      radio: 125,
      danoMult: 1.45,
      cooldownSeg: 4.0,
      atraeEnemigos: false,
      descripcion: 'Aumenta el alcance, el daño y reduce el enfriamiento del giro.'
    };
  }
  return {
    tier: 1,
    nombre: 'Giro de Espada (Tier I)',
    radio: 95,
    danoMult: 1.15,
    cooldownSeg: 5.0,
    atraeEnemigos: false,
    descripcion: 'Ataque circular básico alrededor del Caballero.'
  };
}
