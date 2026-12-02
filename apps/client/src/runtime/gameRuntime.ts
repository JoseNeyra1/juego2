import {
  DEFAULT_CONFIG_BALANCE,
  SECTOR_GUERRA_PACIFICO,
  type ConfigBalance,
  type EventoTelemetria,
  type Sector,
  type Sesion
} from '@juego/shared';
import { crearSesion } from '@juego/session';
import {
  calcularProgresoCodices,
  crearEstadoInicial,
  gameReducer,
  type EfectoPartida,
  type EstadoPartida,
  type EventoPartida
} from '@juego/domain';
import { fetchSession, saveProgressRemote, sendTelemetryBatch } from '../services/api';
import { sfx } from '../game/audio';

export type ActiveModal = 'none' | 'forge' | 'authoring';

export interface RuntimeSnapshot {
  status: 'menu' | 'playing';
  jugadorId: string;
  sesionId: string;
  isOffline: boolean;
  sector: Sector;
  sesion: Sesion | null;
  balance: ConfigBalance;
  estado: EstadoPartida | null;
  modal: ActiveModal;
  toast: { id: number; text: string; tone: 'amber' | 'green' | 'red' | 'cyan' } | null;
  muted: boolean;
  musicMuted: boolean;
  roomPrompt: string | null;
}

type StateListener = (snap: RuntimeSnapshot) => void;
type EffectListener = (efecto: EfectoPartida) => void;

class GameRuntime {
  private snap: RuntimeSnapshot = {
    status: 'menu',
    jugadorId: 'caballero_01',
    sesionId: 'local',
    isOffline: false,
    sector: SECTOR_GUERRA_PACIFICO,
    sesion: null,
    balance: DEFAULT_CONFIG_BALANCE,
    estado: null,
    modal: 'none',
    toast: null,
    muted: false,
    musicMuted: false,
    roomPrompt: null
  };

  private stateListeners = new Set<StateListener>();
  private effectListeners = new Set<EffectListener>();
  private telemetryQueue: EventoTelemetria[] = [];
  private toastCounter = 0;
  private toastTimer: number | null = null;
  private roomStartMs = Date.now();

  getSnapshot(): RuntimeSnapshot {
    return this.snap;
  }

  subscribe(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.snap);
    return () => this.stateListeners.delete(listener);
  }

  onEffect(listener: EffectListener): () => void {
    this.effectListeners.add(listener);
    return () => this.effectListeners.delete(listener);
  }

  private notify(): void {
    for (const l of this.stateListeners) l(this.snap);
  }

  showToast(text: string, tone: 'amber' | 'green' | 'red' | 'cyan' = 'amber'): void {
    this.toastCounter++;
    this.snap = { ...this.snap, toast: { id: this.toastCounter, text, tone } };
    this.notify();
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.snap = { ...this.snap, toast: null };
      this.notify();
    }, 3600);
  }

  setRoomPrompt(prompt: string | null): void {
    if (this.snap.roomPrompt === prompt) return;
    this.snap = { ...this.snap, roomPrompt: prompt };
    this.notify();
  }

  toggleMute(): void {
    const muted = sfx.toggleMute();
    this.snap = { ...this.snap, muted };
    this.notify();
  }

  toggleMusic(): void {
    const musicMuted = sfx.toggleMusic();
    this.snap = { ...this.snap, musicMuted };
    this.notify();
  }

  openModal(modal: ActiveModal): void {
    this.snap = { ...this.snap, modal };
    this.notify();
  }

  toggleDiary(): void {
    if (!this.snap.estado) return;
    if (this.snap.estado.faseSector === 'JEFE' && !this.snap.estado.diarioAbierto) {
      this.showToast('El Diario está bloqueado durante el combate contra el Jefe.', 'red');
      return;
    }
    this.dispatch({ type: 'ABRIR_DIARIO', abierto: !this.snap.estado.diarioAbierto });
  }

  async startSession(params: {
    sectorId: string;
    jugadorId: string;
    semilla?: string;
  }): Promise<void> {
    const jugador = params.jugadorId.trim() || 'caballero_01';
    const semillaSolicitada = params.semilla?.trim() || undefined;

    let sector: Sector;
    let sesion: Sesion;
    let balance: ConfigBalance;
    let sesionId: string;
    let isOffline = false;

    try {
      const res = await fetchSession(params.sectorId, jugador, semillaSolicitada);
      sector = res.sector;
      sesion = res.sesion;
      balance = res.balance;
      sesionId = res.sesion_id;
    } catch {
      // Modo sin conexión / fallback seguro al sector semilla en caché
      isOffline = true;
      sector = SECTOR_GUERRA_PACIFICO;
      const sem = semillaSolicitada || `offline_${Math.random().toString(36).slice(2, 7)}`;
      sesion = crearSesion(sector, sem);
      balance = DEFAULT_CONFIG_BALANCE;
      sesionId = `ses_off_${sem}`;
    }

    const estado = crearEstadoInicial(sesion, sector, balance);
    this.roomStartMs = Date.now();
    this.snap = {
      ...this.snap,
      status: 'playing',
      jugadorId: jugador,
      sesionId,
      isOffline,
      sector,
      sesion,
      balance,
      estado,
      modal: 'none',
      roomPrompt: null
    };
    this.notify();
    sfx.setMusicMode('EXPLORACION');
    this.enqueueTelemetry({
      tipo: 'INICIO_SESION',
      resultado: 'INFO',
      fase: 'EXPLORACION'
    });
    if (isOffline) {
      this.showToast('Servidor no detectado: jugando en modo local con sector semilla.', 'cyan');
    } else {
      this.showToast(`Sesión iniciada (${sesion.semilla}). ¡Recoge los códices!`, 'amber');
    }
  }

  returnToMenu(): void {
    sfx.setMusicMode('OFF');
    this.flushTelemetry();
    this.snap = {
      ...this.snap,
      status: 'menu',
      estado: null,
      sesion: null,
      modal: 'none',
      roomPrompt: null
    };
    this.notify();
  }

  dispatch(evento: EventoPartida): void {
    if (!this.snap.estado || !this.snap.sesion) return;

    if (evento.type === 'CAMBIAR_SALA') {
      this.roomStartMs = Date.now();
    }

    const res = gameReducer(
      this.snap.estado,
      evento,
      this.snap.sesion,
      this.snap.sector,
      this.snap.balance
    );

    this.snap = {
      ...this.snap,
      estado: res.estado
    };
    this.notify();

    for (const ef of res.efectos) {
      this.handleEffectSideEffects(ef);
      for (const listener of this.effectListeners) {
        listener(ef);
      }
    }

    if (res.estado.faseSector === 'JEFE' && !res.estado.terminado) {
      sfx.setMusicMode('JEFE');
    } else if (res.estado.terminado) {
      sfx.setMusicMode('OFF');
    }

    if (evento.type !== 'TICK' && evento.type !== 'TICK_LECTURA_CODICE') {
      this.persistProgress();
    }
    if (res.estado.terminado) {
      this.enqueueTelemetry({
        tipo: res.estado.terminado === 'VICTORIA' ? 'VICTORIA_SECTOR' : 'DERROTA_SECTOR',
        resultado: res.estado.terminado === 'VICTORIA' ? 'EXITO' : 'FALLO',
        fase: 'JEFE'
      });
      this.flushTelemetry();
    }
  }

  private handleEffectSideEffects(ef: EfectoPartida): void {
    if (ef.type === 'COFRE_ABIERTO') {
      sfx.quizCorrect();
      this.showToast(`¡Barrera abierta! +${ef.oro} oro y +1 Fragmento ${ef.rareza}.`, 'green');
    } else if (ef.type === 'DESCARGA_BARRERA') {
      sfx.barrierShock();
      this.showToast('Respuesta incorrecta: la barrera lanzó una descarga.', 'red');
    } else if (ef.type === 'COFRE_RESTAURADO') {
      sfx.forgeItem();
      this.showToast('Cofre restaurado a INTACTO con nueva variante de acertijo.', 'cyan');
    } else if (ef.type === 'OBJETO_FORJADO') {
      sfx.forgeItem();
      this.showToast(`Forjado: ${ef.objeto.nombre_mostrar} (${ef.objeto.rareza})`, 'amber');
    } else if (ef.type === 'HABILIDAD_MEJORADA') {
      sfx.forgeItem();
      this.showToast(`¡Habilidad mejorada a ${ef.nuevaHabilidad.nombre}!`, 'cyan');
    } else if (ef.type === 'JEFE_LIBERADO') {
      this.showToast('¡El Contador de Preparación llegó a 0! El Jefe aguarda.', 'red');
    } else if (ef.type === 'CODICE_JEFE_ENTREGADO_AL_CRUZAR') {
      sfx.codexPickup();
      this.showToast('Recibiste el Códice Único del Jefe al cruzar la puerta.', 'cyan');
    } else if (ef.type === 'TELEMETRIA_INTENTO') {
      this.enqueueTelemetry({
        tipo: 'INTENTO_ACERTIJO',
        reto_id: ef.retoId,
        tipo_reto: ef.tipoReto,
        resultado: ef.exito ? 'EXITO' : 'FALLO',
        tiempo_respuesta_ms: Math.max(0, Date.now() - this.roomStartMs),
        errores_previos: ef.erroresPrevios,
        fase: 'SALA'
      });
    } else if (ef.type === 'EFECTO_JEFE') {
      if (ef.efecto.type === 'ENTRAR_VULNERABLE') {
        sfx.bossShieldBreak();
      } else if (ef.efecto.type === 'JEFE_DERROTADO') {
        sfx.forgeItem();
      }
    }
  }

  enqueueTelemetry(
    partial: Omit<
      EventoTelemetria,
      'jugador_id' | 'sesion_id' | 'semilla' | 'sector_id' | 'marca_tiempo'
    >
  ): void {
    if (!this.snap.sesion || !this.snap.estado) return;
    const prog = calcularProgresoCodices(this.snap.sector.codices, this.snap.estado.codices);
    this.telemetryQueue.push({
      jugador_id: this.snap.jugadorId,
      sesion_id: this.snap.sesionId,
      semilla: this.snap.sesion.semilla,
      sector_id: this.snap.sector.sector_id,
      codice_pct: prog.pctLeido,
      tiempo_contador_restante_seg: this.snap.estado.tiempoRestanteSeg,
      marca_tiempo: new Date().toISOString(),
      ...partial
    });

    if (this.telemetryQueue.length >= 4) {
      this.flushTelemetry();
    }
  }

  flushTelemetry(): void {
    if (this.telemetryQueue.length === 0 || this.snap.isOffline) return;
    const batch = [...this.telemetryQueue];
    this.telemetryQueue = [];
    sendTelemetryBatch(batch).catch(() => {
      // Nunca interrumpir la partida si falla la red
    });
  }

  private persistProgress(): void {
    if (!this.snap.estado || !this.snap.sesion) return;
    const e = this.snap.estado;
    const payload = {
      jugador_id: this.snap.jugadorId,
      sector_id: e.sectorId,
      semilla: e.semilla,
      codices_recogidos: e.codices.recogidos,
      codices_leidos: e.codices.leidos,
      tiempo_restante_seg: e.tiempoRestanteSeg,
      oro: e.oro,
      fragmentos: e.fragmentos,
      equipo_equipado: e.equipoEquipado,
      inventario: e.inventario,
      cofres: Object.fromEntries(
        Object.entries(e.cofres).map(([k, v]) => [
          k,
          {
            estado: v.estado,
            abierto: v.abierto,
            errores: v.errores,
            variante_index: v.varianteIndex
          }
        ])
      ),
      actualizado_en: new Date().toISOString()
    };
    try {
      localStorage.setItem(`codice_prog_${this.snap.jugadorId}_${e.sectorId}`, JSON.stringify(payload));
    } catch {
      // ignorar si storage lleno
    }
    if (!this.snap.isOffline) {
      saveProgressRemote(this.snap.jugadorId, payload).catch(() => {});
    }
  }
}

export const gameRuntime = new GameRuntime();
