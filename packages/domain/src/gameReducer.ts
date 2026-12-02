import type {
  ConfigBalance,
  EquipoObjeto,
  Rareza,
  Sector,
  Sesion,
  SlotEquipo
} from '@juego/shared';
import { seleccionarSiguienteVarianteSala } from '@juego/session';
import { evaluarAcertijo, type RespuestaAcertijo } from './acertijos.js';
import {
  abrirCofre,
  degradarCofre,
  restaurarCofre,
  type EstadoCofreSala
} from './cofres.js';
import {
  calcularProgresoCodices,
  calcularTierHabilidad,
  crearEstadoCodicesInicial,
  registrarCodiceRecogido,
  registrarTiempoLectura,
  type ConfigHabilidadGiro,
  type EstadoCodices
} from './codices.js';
import { avanzarContador, solicitarEntrarJefe, type FaseSector } from './contador.js';
import {
  calcularStatsCaballero,
  crearEquipoInicial,
  forjarObjeto,
  type StatsCaballero
} from './equipo.js';
import {
  crearEstadoJefeInicial,
  jefeReducer,
  type EfectoJefe,
  type EstadoJefe,
  type EventoJefe
} from './jefe.js';

export interface EstadoPartida {
  sectorId: string;
  semilla: string;
  faseSector: FaseSector;
  tiempoRestanteSeg: number;
  salaActual: string;
  hp: number;
  maxHp: number;
  oro: number;
  fragmentos: Record<Rareza, number>;
  equipoEquipado: Record<SlotEquipo, EquipoObjeto>;
  inventario: EquipoObjeto[];
  stats: StatsCaballero;
  codices: EstadoCodices;
  habilidadGiro: ConfigHabilidadGiro;
  cofres: Record<'sala_a' | 'sala_b' | 'sala_c', EstadoCofreSala>;
  salasSesion: Sesion['salas'];
  jefe: EstadoJefe;
  diarioAbierto: boolean;
  ultimoFeedbackSala: { salaId: string; texto: string; esError: boolean; codiceSugerido?: string } | null;
  terminado: 'VICTORIA' | 'DERROTA' | null;
}

export type EventoPartida =
  | { type: 'TICK'; deltaSeg: number }
  | { type: 'CAMBIAR_SALA'; salaId: string }
  | { type: 'CODICE_RECOGIDO'; codiceId: string }
  | { type: 'ABRIR_DIARIO'; abierto: boolean }
  | { type: 'TICK_LECTURA_CODICE'; codiceId: string; deltaSeg: number }
  | { type: 'ACCIONAR_PALANCA'; salaId: 'sala_a' | 'sala_b' | 'sala_c'; respuesta: RespuestaAcertijo }
  | { type: 'RESTAURAR_COFRE'; salaId: 'sala_a' | 'sala_b' | 'sala_c' }
  | { type: 'FORJAR_OBJETO'; rareza: Rareza; slot: SlotEquipo }
  | { type: 'EQUIPAR_OBJETO'; objetoId: string }
  | { type: 'GANAR_ORO'; cantidad: number }
  | { type: 'RECIBIR_DANO_JUGADOR'; cantidad: number; bloqueadoConEscudo?: boolean }
  | { type: 'CURAR_JUGADOR'; cantidad: number }
  | { type: 'ENTRAR_ZONA_JEFE' }
  | { type: 'JEFE_EVENTO'; evento: EventoJefe };

export type EfectoPartida =
  | { type: 'DESCARGA_BARRERA'; salaId: string; codiceApoyoId: string }
  | { type: 'COFRE_DEGRADADO'; salaId: string; nuevoEstado: string }
  | { type: 'COFRE_ABIERTO'; salaId: string; rareza: Rareza; oro: number }
  | { type: 'COFRE_RESTAURADO'; salaId: string }
  | { type: 'OBJETO_FORJADO'; objeto: EquipoObjeto }
  | { type: 'HABILIDAD_MEJORADA'; nuevaHabilidad: ConfigHabilidadGiro }
  | { type: 'JEFE_LIBERADO' }
  | { type: 'CODICE_JEFE_ENTREGADO_AL_CRUZAR'; codiceId: string }
  | { type: 'EFECTO_JEFE'; efecto: EfectoJefe }
  | { type: 'TELEMETRIA_INTENTO'; salaId: string; retoId: string; tipoReto: string; exito: boolean; erroresPrevios: number };

export function crearEstadoInicial(
  sesion: Sesion,
  sector: Sector,
  config: ConfigBalance
): EstadoPartida {
  const equipoInicial = crearEquipoInicial();
  const stats = calcularStatsCaballero(equipoInicial);
  const codices = crearEstadoCodicesInicial();
  const progresoCodices = calcularProgresoCodices(sector.codices, codices);
  const habilidadGiro = calcularTierHabilidad(progresoCodices.pctLeido, config);

  return {
    sectorId: sesion.sector_id,
    semilla: sesion.semilla,
    faseSector: 'EXPLORACION',
    tiempoRestanteSeg: config.contador_preparacion_seg,
    salaActual: 'hub_hoguera',
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    oro: 0,
    fragmentos: { COMUN: 0, RARO: 0, EPICO: 0 },
    equipoEquipado: equipoInicial,
    inventario: [equipoInicial.ESPADA, equipoInicial.ESCUDO, equipoInicial.ARMADURA],
    stats,
    codices,
    habilidadGiro,
    cofres: {
      sala_a: { salaId: 'sala_a', estado: 'INTACTO', errores: 0, abierto: false, varianteIndex: 0 },
      sala_b: { salaId: 'sala_b', estado: 'INTACTO', errores: 0, abierto: false, varianteIndex: 0 },
      sala_c: { salaId: 'sala_c', estado: 'INTACTO', errores: 0, abierto: false, varianteIndex: 0 }
    },
    salasSesion: sesion.salas,
    jefe: crearEstadoJefeInicial(config),
    diarioAbierto: false,
    ultimoFeedbackSala: null,
    terminado: null
  };
}

export function gameReducer(
  estado: EstadoPartida,
  evento: EventoPartida,
  sesion: Sesion,
  sector: Sector,
  config: ConfigBalance
): { estado: EstadoPartida; efectos: EfectoPartida[] } {
  if (estado.terminado) {
    return { estado, efectos: [] };
  }

  const efectos: EfectoPartida[] = [];

  switch (evento.type) {
    case 'TICK': {
      const resContador = avanzarContador(
        estado.tiempoRestanteSeg,
        estado.faseSector,
        evento.deltaSeg
      );
      if (resContador.jefeRecienLiberado) {
        efectos.push({ type: 'JEFE_LIBERADO' });
      }
      let nextEstado: EstadoPartida = {
        ...estado,
        tiempoRestanteSeg: resContador.tiempoRestanteSeg,
        faseSector: resContador.faseSector
      };

      if (nextEstado.faseSector === 'JEFE') {
        const resJefe = jefeReducer(
          nextEstado.jefe,
          { type: 'TICK', deltaSeg: evento.deltaSeg },
          sesion.jefe.minijuegos,
          config
        );
        nextEstado = aplicarEfectosJefe(nextEstado, resJefe.estado, resJefe.efectos, efectos);
      }
      return { estado: nextEstado, efectos };
    }

    case 'CAMBIAR_SALA': {
      return {
        estado: { ...estado, salaActual: evento.salaId, ultimoFeedbackSala: null },
        efectos
      };
    }

    case 'CODICE_RECOGIDO': {
      return {
        estado: {
          ...estado,
          codices: registrarCodiceRecogido(estado.codices, evento.codiceId)
        },
        efectos
      };
    }

    case 'ABRIR_DIARIO': {
      // GDD v0.5: Diario bloqueado durante combate contra el jefe
      if (estado.faseSector === 'JEFE' && evento.abierto) {
        return { estado, efectos };
      }
      return {
        estado: { ...estado, diarioAbierto: evento.abierto },
        efectos
      };
    }

    case 'TICK_LECTURA_CODICE': {
      const res = registrarTiempoLectura(estado.codices, evento.codiceId, evento.deltaSeg, config);
      const progreso = calcularProgresoCodices(sector.codices, res.estado);
      const nuevaHabilidad = calcularTierHabilidad(progreso.pctLeido, config);
      if (nuevaHabilidad.tier > estado.habilidadGiro.tier) {
        efectos.push({ type: 'HABILIDAD_MEJORADA', nuevaHabilidad });
      }
      return {
        estado: {
          ...estado,
          codices: res.estado,
          habilidadGiro: nuevaHabilidad
        },
        efectos
      };
    }

    case 'ACCIONAR_PALANCA': {
      const cofre = estado.cofres[evento.salaId];
      if (!cofre || cofre.abierto) return { estado, efectos };

      const sala = estado.salasSesion.find((s) => s.sala_id === evento.salaId);
      if (!sala) return { estado, efectos };
      const reto = sala.variantes[cofre.varianteIndex % sala.variantes.length];

      const evalRes = evaluarAcertijo(reto, evento.respuesta);
      efectos.push({
        type: 'TELEMETRIA_INTENTO',
        salaId: evento.salaId,
        retoId: reto.id,
        tipoReto: reto.tipo,
        exito: evalRes.correcto,
        erroresPrevios: cofre.errores
      });

      if (evalRes.correcto) {
        const recompensa = abrirCofre(cofre.estado, config);
        efectos.push({
          type: 'COFRE_ABIERTO',
          salaId: evento.salaId,
          rareza: recompensa.rareza,
          oro: recompensa.oro
        });
        return {
          estado: {
            ...estado,
            hp: Math.min(estado.maxHp, estado.hp + 2),
            oro: estado.oro + recompensa.oro,
            fragmentos: {
              ...estado.fragmentos,
              [recompensa.fragmento]: estado.fragmentos[recompensa.fragmento] + 1
            },
            cofres: {
              ...estado.cofres,
              [evento.salaId]: { ...cofre, abierto: true }
            },
            ultimoFeedbackSala: {
              salaId: evento.salaId,
              texto: `¡Cofre ${cofre.estado} abierto! +1 ❤️, +${recompensa.oro} oro y +1 Fragmento ${recompensa.fragmento}.`,
              esError: false
            }
          },
          efectos
        };
      }

      // Fallo: descarga de barrera y degradación de cofre
      const nuevoEstadoCofre = degradarCofre(cofre.estado);
      efectos.push({
        type: 'DESCARGA_BARRERA',
        salaId: evento.salaId,
        codiceApoyoId: evalRes.codiceApoyoId
      });
      efectos.push({
        type: 'COFRE_DEGRADADO',
        salaId: evento.salaId,
        nuevoEstado: nuevoEstadoCofre
      });
      const codiceObj = sector.codices.find((c) => c.id === evalRes.codiceApoyoId);
      return {
        estado: {
          ...estado,
          cofres: {
            ...estado.cofres,
            [evento.salaId]: {
              ...cofre,
              estado: nuevoEstadoCofre,
              errores: cofre.errores + 1
            }
          },
          ultimoFeedbackSala: {
            salaId: evento.salaId,
            texto: `Barrera activa (${nuevoEstadoCofre}). Consulta: ${codiceObj?.titulo ?? evalRes.codiceApoyoId}.`,
            esError: true,
            codiceSugerido: evalRes.codiceApoyoId
          }
        },
        efectos
      };
    }

    case 'RESTAURAR_COFRE': {
      const cofre = estado.cofres[evento.salaId];
      if (!cofre) return { estado, efectos };
      const res = restaurarCofre(estado.oro, cofre, config);
      if (!res.ok) return { estado, efectos };

      const nuevasSalas = estado.salasSesion.map((s) =>
        s.sala_id === evento.salaId ? seleccionarSiguienteVarianteSala(s) : s
      );
      const salaAct = nuevasSalas.find((s) => s.sala_id === evento.salaId);
      const nuevoVarIndex = salaAct ? salaAct.variante_actual_index : cofre.varianteIndex + 1;

      efectos.push({ type: 'COFRE_RESTAURADO', salaId: evento.salaId });
      return {
        estado: {
          ...estado,
          oro: res.nuevoOro,
          salasSesion: nuevasSalas,
          cofres: {
            ...estado.cofres,
            [evento.salaId]: {
              ...cofre,
              estado: res.nuevoEstado,
              abierto: false,
              errores: 0,
              varianteIndex: nuevoVarIndex
            }
          }
        },
        efectos
      };
    }

    case 'FORJAR_OBJETO': {
      const res = forjarObjeto(
        estado.fragmentos,
        evento.rareza,
        evento.slot,
        estado.inventario,
        estado.equipoEquipado
      );
      if (!res.ok || !res.objeto) return { estado, efectos };
      const nuevosStats = calcularStatsCaballero(res.equipoEquipado);
      const deltaMaxHp = nuevosStats.maxHp - estado.maxHp;
      efectos.push({ type: 'OBJETO_FORJADO', objeto: res.objeto });
      return {
        estado: {
          ...estado,
          fragmentos: res.fragmentos,
          inventario: res.inventario,
          equipoEquipado: res.equipoEquipado,
          stats: nuevosStats,
          maxHp: nuevosStats.maxHp,
          hp: Math.min(nuevosStats.maxHp, estado.hp + Math.max(0, deltaMaxHp))
        },
        efectos
      };
    }

    case 'EQUIPAR_OBJETO': {
      const obj = estado.inventario.find((o) => o.id === evento.objetoId);
      if (!obj) return { estado, efectos };
      const nuevoEquipo = { ...estado.equipoEquipado, [obj.slot]: obj };
      const nuevosStats = calcularStatsCaballero(nuevoEquipo);
      return {
        estado: {
          ...estado,
          equipoEquipado: nuevoEquipo,
          stats: nuevosStats,
          maxHp: nuevosStats.maxHp,
          hp: Math.min(nuevosStats.maxHp, estado.hp)
        },
        efectos
      };
    }

    case 'GANAR_ORO': {
      return {
        estado: { ...estado, oro: estado.oro + Math.max(0, evento.cantidad) },
        efectos
      };
    }

    case 'RECIBIR_DANO_JUGADOR': {
      const multEscudo = evento.bloqueadoConEscudo ? 1 - estado.stats.mitigacionEscudo : 1;
      const multArmadura = 1 - estado.stats.reduccionDano;
      const danoFinal = Math.max(
        evento.bloqueadoConEscudo && estado.stats.mitigacionEscudo >= 0.85 ? 0 : 1,
        Math.round(evento.cantidad * multEscudo * multArmadura)
      );
      const nuevoHp = Math.max(0, estado.hp - danoFinal);
      return {
        estado: {
          ...estado,
          hp: nuevoHp,
          terminado: nuevoHp <= 0 ? 'DERROTA' : estado.terminado
        },
        efectos
      };
    }

    case 'CURAR_JUGADOR': {
      return {
        estado: {
          ...estado,
          hp: Math.min(estado.maxHp, estado.hp + Math.max(0, evento.cantidad))
        },
        efectos
      };
    }

    case 'ENTRAR_ZONA_JEFE': {
      const res = solicitarEntrarJefe(estado.codices, sesion.jefe.codice_jefe_id);
      if (res.codiceJefeEntregadoAlCruzar) {
        efectos.push({
          type: 'CODICE_JEFE_ENTREGADO_AL_CRUZAR',
          codiceId: sesion.jefe.codice_jefe_id
        });
      }
      const resJefe = jefeReducer(
        estado.jefe,
        { type: 'INICIAR_JEFE' },
        sesion.jefe.minijuegos,
        config
      );
      let next: EstadoPartida = {
        ...estado,
        faseSector: 'JEFE',
        salaActual: 'arena_jefe',
        diarioAbierto: false,
        codices: res.estadoCodices
      };
      next = aplicarEfectosJefe(next, resJefe.estado, resJefe.efectos, efectos);
      return { estado: next, efectos };
    }

    case 'JEFE_EVENTO': {
      const resJefe = jefeReducer(estado.jefe, evento.evento, sesion.jefe.minijuegos, config);
      const next = aplicarEfectosJefe(estado, resJefe.estado, resJefe.efectos, efectos);
      return { estado: next, efectos };
    }
  }
}

function aplicarEfectosJefe(
  estado: EstadoPartida,
  nuevoJefe: EstadoJefe,
  efectosJefe: EfectoJefe[],
  salidaEfectos: EfectoPartida[]
): EstadoPartida {
  let nextHp = estado.hp;
  let terminado = estado.terminado;

  for (const ef of efectosJefe) {
    salidaEfectos.push({ type: 'EFECTO_JEFE', efecto: ef });
    if (ef.type === 'ATAQUE_CASTIGO') {
      const multArmadura = 1 - estado.stats.reduccionDano;
      const dmg = Math.max(1, Math.round(ef.dano * multArmadura));
      nextHp = Math.max(0, nextHp - dmg);
      if (nextHp <= 0) terminado = 'DERROTA';
    } else if (ef.type === 'ENTRAR_VULNERABLE') {
      if (estado.stats.pasivas.includes('EGIDA_UMBRAL')) {
        nextHp = Math.min(estado.maxHp, nextHp + 2);
      }
    } else if (ef.type === 'JEFE_DERROTADO') {
      terminado = 'VICTORIA';
    }
  }

  return {
    ...estado,
    jefe: nuevoJefe,
    hp: nextHp,
    terminado
  };
}
