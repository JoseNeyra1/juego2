import type { EquipoObjeto, PasivaEpica, Rareza, SlotEquipo } from '@juego/shared';

interface PlantillaEquipo {
  nombre_base: string;
  nombres: Record<Rareza, string>;
  ataque: Record<Rareza, number>;
  defensa: Record<Rareza, number>;
  vida: Record<Rareza, number>;
  pasivaEpica: PasivaEpica;
  descripcionEpica: string;
}

const CATALOGO_FORJA: Record<SlotEquipo, PlantillaEquipo> = {
  ESPADA: {
    nombre_base: 'Espada',
    nombres: {
      COMUN: 'Espada de Hierro',
      RARO: 'Espada Templada',
      EPICO: 'Hoja de Angamos'
    },
    ataque: { COMUN: 25, RARO: 40, EPICO: 55 },
    defensa: { COMUN: 0, RARO: 0, EPICO: 0 },
    vida: { COMUN: 0, RARO: 0, EPICO: 0 },
    pasivaEpica: 'QUEMADURA_ESCALABLE',
    descripcionEpica: 'Aplica quemadura y escala +10% de daño por golpe consecutivo.'
  },
  ESCUDO: {
    nombre_base: 'Escudo',
    nombres: {
      COMUN: 'Escudo de Madera',
      RARO: 'Escudo Reforzado',
      EPICO: 'Baluarte del Morro'
    },
    ataque: { COMUN: 0, RARO: 0, EPICO: 0 },
    defensa: { COMUN: 0.5, RARO: 0.75, EPICO: 0.9 },
    vida: { COMUN: 0, RARO: 1, EPICO: 2 },
    pasivaEpica: 'CONTRAATAQUE_BLOQUEO',
    descripcionEpica: 'Bloquear proyectiles emite una onda de contraataque.'
  },
  ARMADURA: {
    nombre_base: 'Armadura',
    nombres: {
      COMUN: 'Cota de Cuero',
      RARO: 'Cota de Acero',
      EPICO: 'Coraza de la Breña'
    },
    ataque: { COMUN: 0, RARO: 0, EPICO: 5 },
    defensa: { COMUN: 0, RARO: 0.15, EPICO: 0.25 },
    vida: { COMUN: 6, RARO: 8, EPICO: 10 },
    pasivaEpica: 'EGIDA_UMBRAL',
    descripcionEpica: 'Reduce daño recibido y recupera 1 corazón al superar cada umbral del jefe.'
  }
};

const ORDEN_RAREZA: Record<Rareza, number> = {
  COMUN: 1,
  RARO: 2,
  EPICO: 3
};

export function construirObjetoEquipo(slot: SlotEquipo, rareza: Rareza): EquipoObjeto {
  const tpl = CATALOGO_FORJA[slot];
  const esEpico = rareza === 'EPICO';
  return {
    id: `eq_${slot.toLowerCase()}_${rareza.toLowerCase()}`,
    slot,
    nombre_base: tpl.nombre_base,
    nombre_mostrar: tpl.nombres[rareza],
    rareza,
    ataque_bonus: tpl.ataque[rareza],
    defensa_bonus: tpl.defensa[rareza],
    vida_bonus: tpl.vida[rareza],
    pasiva: esEpico ? tpl.pasivaEpica : null,
    descripcion: esEpico
      ? tpl.descripcionEpica
      : rareza === 'RARO'
        ? 'Aumento directo de estadísticas.'
        : 'Equipamiento básico de campaña.'
  };
}

export function crearEquipoInicial(): Record<SlotEquipo, EquipoObjeto> {
  return {
    ESPADA: construirObjetoEquipo('ESPADA', 'COMUN'),
    ESCUDO: construirObjetoEquipo('ESCUDO', 'COMUN'),
    ARMADURA: construirObjetoEquipo('ARMADURA', 'COMUN')
  };
}

export interface ResultadoForja {
  ok: boolean;
  motivo?: string;
  objeto?: EquipoObjeto;
  fragmentos: Record<Rareza, number>;
  inventario: EquipoObjeto[];
  equipoEquipado: Record<SlotEquipo, EquipoObjeto>;
}

export function forjarObjeto(
  fragmentos: Record<Rareza, number>,
  rareza: Rareza,
  slot: SlotEquipo,
  inventarioActual: EquipoObjeto[],
  equipoActual: Record<SlotEquipo, EquipoObjeto>
): ResultadoForja {
  if (fragmentos[rareza] < 1) {
    return {
      ok: false,
      motivo: `No tienes fragmentos de rareza ${rareza}.`,
      fragmentos,
      inventario: inventarioActual,
      equipoEquipado: equipoActual
    };
  }

  const nuevoObjeto = construirObjetoEquipo(slot, rareza);
  const nuevosFragmentos = {
    ...fragmentos,
    [rareza]: fragmentos[rareza] - 1
  };
  const yaEnInventario = inventarioActual.some((o) => o.id === nuevoObjeto.id);
  const nuevoInventario = yaEnInventario ? inventarioActual : [...inventarioActual, nuevoObjeto];

  const actualEnSlot = equipoActual[slot];
  const autoEquipar = ORDEN_RAREZA[rareza] >= ORDEN_RAREZA[actualEnSlot.rareza];
  const nuevoEquipo = autoEquipar
    ? { ...equipoActual, [slot]: nuevoObjeto }
    : equipoActual;

  return {
    ok: true,
    objeto: nuevoObjeto,
    fragmentos: nuevosFragmentos,
    inventario: nuevoInventario,
    equipoEquipado: nuevoEquipo
  };
}

export interface StatsCaballero {
  maxHp: number;
  ataque: number;
  mitigacionEscudo: number;
  reduccionDano: number;
  pasivas: PasivaEpica[];
}

export function calcularStatsCaballero(equipo: Record<SlotEquipo, EquipoObjeto>): StatsCaballero {
  const pasivas: PasivaEpica[] = [];
  for (const item of Object.values(equipo)) {
    if (item.pasiva) pasivas.push(item.pasiva);
  }
  return {
    maxHp: equipo.ARMADURA.vida_bonus + equipo.ESCUDO.vida_bonus,
    ataque: equipo.ESPADA.ataque_bonus + equipo.ARMADURA.ataque_bonus,
    mitigacionEscudo: equipo.ESCUDO.defensa_bonus,
    reduccionDano: equipo.ARMADURA.defensa_bonus,
    pasivas
  };
}
