import type { ConfigBalance, MinijuegoInstanciado } from '@juego/shared';

export type FaseJefe =
  | 'INACTIVO'
  | 'PLATAFORMAS'
  | 'UMBRAL_BLOQUEADO'
  | 'MINIJUEGO'
  | 'VULNERABLE'
  | 'RONDA_FINAL_SUPERVIVENCIA'
  | 'RONDA_FINAL_LANZAMIENTO'
  | 'DERROTADO';

export interface EstadoJefe {
  fase: FaseJefe;
  hp: number;
  maxHp: number;
  umbralIndex: number;
  minijuegoCursor: number;
  minijuegoActual: MinijuegoInstanciado | null;
  tiempoFaseSeg: number;
  esVulnerableFinal: boolean;
  finalShieldBroken: boolean;
  banner: string;
}

export type EventoJefe =
  | { type: 'INICIAR_JEFE' }
  | { type: 'DANO_AL_JEFE'; cantidad: number }
  | { type: 'MINIJUEGO_RESULTADO'; exito: boolean }
  | { type: 'TICK'; deltaSeg: number }
  | { type: 'OBJETO_LANZADO_IMPACTO' };

export type EfectoJefe =
  | { type: 'UMBRAL_BLOQUEADO'; umbralPct: number }
  | { type: 'INICIAR_MINIJUEGO'; minijuego: MinijuegoInstanciado }
  | { type: 'ENTRAR_VULNERABLE'; duracionSeg: number; esFinal: boolean }
  | { type: 'ATAQUE_CASTIGO'; dano: number }
  | { type: 'JEFE_CURADO'; cantidad: number; nuevoHp: number }
  | { type: 'RONDA_FINAL'; duracionSupervivenciaSeg: number }
  | { type: 'APARECER_RELIQUIA_FINAL' }
  | { type: 'JEFE_DERROTADO' };

export function crearEstadoJefeInicial(config: ConfigBalance): EstadoJefe {
  return {
    fase: 'INACTIVO',
    hp: config.jefe.max_hp,
    maxHp: config.jefe.max_hp,
    umbralIndex: 0,
    minijuegoCursor: 0,
    minijuegoActual: null,
    tiempoFaseSeg: 0,
    esVulnerableFinal: false,
    finalShieldBroken: false,
    banner: ''
  };
}

function obtenerTopeCuracion(umbralIndex: number, config: ConfigBalance): number {
  if (umbralIndex <= 0) return config.jefe.max_hp;
  const pctAnterior = config.jefe.umbrales[umbralIndex - 1];
  return Math.round(config.jefe.max_hp * pctAnterior);
}

export function jefeReducer(
  estado: EstadoJefe,
  evento: EventoJefe,
  minijuegos: readonly MinijuegoInstanciado[],
  config: ConfigBalance
): { estado: EstadoJefe; efectos: EfectoJefe[] } {
  const efectos: EfectoJefe[] = [];

  if (evento.type === 'INICIAR_JEFE') {
    if (estado.fase !== 'INACTIVO') return { estado, efectos };
    return {
      estado: {
        ...estado,
        fase: 'PLATAFORMAS',
        banner: '¡ESQUIVA Y ATACA AL GUARDIÁN!'
      },
      efectos
    };
  }

  if (estado.fase === 'INACTIVO' || estado.fase === 'DERROTADO') {
    return { estado, efectos };
  }

  if (evento.type === 'DANO_AL_JEFE') {
    const cantidad = Math.max(0, evento.cantidad);
    if (estado.fase !== 'PLATAFORMAS' && estado.fase !== 'VULNERABLE') {
      return { estado, efectos };
    }

    const mult = estado.fase === 'VULNERABLE' ? config.jefe.multiplicador_vulnerable : 1;
    const danoReal = Math.round(cantidad * mult);
    const hpTentativo = Math.max(0, estado.hp - danoReal);

    // Si ya rompió el escudo final, puede llegar a 0 y ser derrotado
    if (estado.finalShieldBroken) {
      if (hpTentativo <= 0) {
        efectos.push({ type: 'JEFE_DERROTADO' });
        return {
          estado: {
            ...estado,
            fase: 'DERROTADO',
            hp: 0,
            banner: '¡GUARDIÁN DERROTADO!'
          },
          efectos
        };
      }
      return { estado: { ...estado, hp: hpTentativo }, efectos };
    }

    // Verificar cruce de umbral
    const umbrales = config.jefe.umbrales;
    if (estado.umbralIndex < umbrales.length) {
      const umbralPct = umbrales[estado.umbralIndex];
      const umbralHp = Math.round(estado.maxHp * umbralPct);

      if (hpTentativo <= umbralHp) {
        const esUltimoUmbral = estado.umbralIndex === umbrales.length - 1;
        efectos.push({ type: 'UMBRAL_BLOQUEADO', umbralPct });

        if (esUltimoUmbral && config.jefe.ultimo_umbral_es_ronda_final) {
          const dur = config.jefe.duracion_supervivencia_final_seg;
          efectos.push({ type: 'RONDA_FINAL', duracionSupervivenciaSeg: dur });
          return {
            estado: {
              ...estado,
              fase: 'RONDA_FINAL_SUPERVIVENCIA',
              hp: umbralHp,
              minijuegoActual: null,
              tiempoFaseSeg: dur,
              esVulnerableFinal: false,
              banner: '¡SIN RESPUESTAS! ¡SOBREVIVE!'
            },
            efectos
          };
        }

        const mj = minijuegos[estado.minijuegoCursor % minijuegos.length];
        efectos.push({ type: 'INICIAR_MINIJUEGO', minijuego: mj });
        return {
          estado: {
            ...estado,
            fase: 'MINIJUEGO',
            hp: umbralHp,
            minijuegoCursor: estado.minijuegoCursor + 1,
            minijuegoActual: mj,
            tiempoFaseSeg: mj.tiempo_seg,
            esVulnerableFinal: false,
            banner: mj.consigna
          },
          efectos
        };
      }
    }

    return { estado: { ...estado, hp: hpTentativo }, efectos };
  }

  if (evento.type === 'MINIJUEGO_RESULTADO') {
    if (estado.fase !== 'MINIJUEGO' || !estado.minijuegoActual) {
      return { estado, efectos };
    }

    if (evento.exito) {
      const dur = config.jefe.duracion_vulnerable_seg;
      efectos.push({ type: 'ENTRAR_VULNERABLE', duracionSeg: dur, esFinal: false });
      return {
        estado: {
          ...estado,
          fase: 'VULNERABLE',
          umbralIndex: estado.umbralIndex + 1,
          minijuegoActual: null,
          tiempoFaseSeg: dur,
          esVulnerableFinal: false,
          banner: '¡VULNERABLE! ¡GOLPEA CON TODO!'
        },
        efectos
      };
    }

    // Fallo del minijuego
    const tipoFallo = config.fallo_por_mecanica[estado.minijuegoActual.mecanica];
    if (tipoFallo === 'CURA_JEFE') {
      const tope = obtenerTopeCuracion(estado.umbralIndex, config);
      const curaMax = Math.round(estado.maxHp * config.jefe.curacion_fallo_pct);
      const nuevoHp = Math.min(tope, estado.hp + curaMax);
      const curado = Math.max(0, nuevoHp - estado.hp);
      efectos.push({ type: 'JEFE_CURADO', cantidad: curado, nuevoHp });
      return {
        estado: {
          ...estado,
          fase: 'PLATAFORMAS',
          hp: nuevoHp,
          minijuegoActual: null,
          tiempoFaseSeg: 0,
          banner: '¡FALLO! EL GUARDIÁN SE CURA'
        },
        efectos
      };
    }

    // ATAQUE_CASTIGO
    efectos.push({ type: 'ATAQUE_CASTIGO', dano: config.jefe.dano_castigo });
    return {
      estado: {
        ...estado,
        fase: 'PLATAFORMAS',
        minijuegoActual: null,
        tiempoFaseSeg: 0,
        banner: '¡CASTIGO! ESQUIVA SU ATAQUE'
      },
      efectos
    };
  }

  if (evento.type === 'OBJETO_LANZADO_IMPACTO') {
    if (estado.fase !== 'RONDA_FINAL_LANZAMIENTO') {
      return { estado, efectos };
    }
    const dur = config.jefe.duracion_vulnerable_seg;
    efectos.push({ type: 'ENTRAR_VULNERABLE', duracionSeg: dur, esFinal: true });
    return {
      estado: {
        ...estado,
        fase: 'VULNERABLE',
        umbralIndex: config.jefe.umbrales.length,
        tiempoFaseSeg: dur,
        esVulnerableFinal: true,
        finalShieldBroken: true,
        banner: '¡ESCUDO ROTO! ¡REMATA AL JEFE!'
      },
      efectos
    };
  }

  if (evento.type === 'TICK') {
    const dt = Math.max(0, evento.deltaSeg);
    if (estado.fase === 'MINIJUEGO') {
      const restante = estado.tiempoFaseSeg - dt;
      if (restante <= 0) {
        return jefeReducer(estado, { type: 'MINIJUEGO_RESULTADO', exito: false }, minijuegos, config);
      }
      return { estado: { ...estado, tiempoFaseSeg: restante }, efectos };
    }

    if (estado.fase === 'VULNERABLE') {
      const restante = estado.tiempoFaseSeg - dt;
      if (restante <= 0) {
        return {
          estado: {
            ...estado,
            fase: 'PLATAFORMAS',
            tiempoFaseSeg: 0,
            esVulnerableFinal: false,
            banner: estado.finalShieldBroken ? '¡REMATA AL GUARDIÁN!' : '¡ESCUDO RESTAURADO!'
          },
          efectos
        };
      }
      return { estado: { ...estado, tiempoFaseSeg: restante }, efectos };
    }

    if (estado.fase === 'RONDA_FINAL_SUPERVIVENCIA') {
      const restante = estado.tiempoFaseSeg - dt;
      if (restante <= 0) {
        efectos.push({ type: 'APARECER_RELIQUIA_FINAL' });
        return {
          estado: {
            ...estado,
            fase: 'RONDA_FINAL_LANZAMIENTO',
            tiempoFaseSeg: 0,
            banner: '¡AGARRA LA PIEDRA [E] Y LÁNZALA!'
          },
          efectos
        };
      }
      return { estado: { ...estado, tiempoFaseSeg: restante }, efectos };
    }
  }

  return { estado, efectos };
}
