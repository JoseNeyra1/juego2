import { calcularProgresoCodices } from '@juego/domain';
import type { RuntimeSnapshot } from '../runtime/gameRuntime';
import { gameRuntime } from '../runtime/gameRuntime';
import { WORLD_ROOMS, type RoomId } from '../game/worldLayout';
import { HeartBar } from './HeartBar';

function formatTimer(seg: number): string {
  const s = Math.max(0, Math.floor(seg));
  const min = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(min).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function Hud({ snap }: { snap: RuntimeSnapshot }) {
  const estado = snap.estado;
  if (!estado) return null;

  const prog = calcularProgresoCodices(snap.sector.codices, estado.codices);
  const roomsList = Object.values(WORLD_ROOMS);
  const currentRoom = WORLD_ROOMS[estado.salaActual as RoomId];

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 z-20">
      {/* Barra superior */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        {/* Izquierda: Vida, Oro, Fragmentos, Equipo */}
        <div className="pointer-events-auto parchment-panel px-3 py-2 flex flex-col gap-1.5 min-w-[300px]">
          <div className="flex items-center justify-between gap-3">
            <HeartBar hp={estado.hp} maxHp={estado.maxHp} />
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="text-amber-300">🪙 {estado.oro}</span>
              <span className="px-1.5 py-0.5 rounded bg-purple-900/50 border border-purple-400/40 text-purple-200">
                E:{estado.fragmentos.EPICO}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-sky-900/50 border border-sky-400/40 text-sky-200">
                R:{estado.fragmentos.RARO}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-stone-800 border border-stone-500/40 text-stone-200">
                C:{estado.fragmentos.COMUN}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#d6c9b8]">
            <span className="px-1.5 py-0.5 rounded bg-black/30 border border-[#8c6a43]/40">
              ⚔️ {estado.equipoEquipado.ESPADA.nombre_mostrar}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-black/30 border border-[#8c6a43]/40">
              🛡️ {estado.equipoEquipado.ESCUDO.nombre_mostrar}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-black/30 border border-[#8c6a43]/40">
              🥋 {estado.equipoEquipado.ARMADURA.nombre_mostrar}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="text-cyan-300 font-semibold">
              🌀 {estado.habilidadGiro.nombre}
            </span>
            <span className="text-[#b8aa99]">
              Códices leídos: {prog.leidos}/{prog.total}
            </span>
          </div>
        </div>

        {/* Centro: Contador de Preparación */}
        <div className="pointer-events-auto parchment-panel px-3 py-2 flex items-center gap-3">
          <div className="text-center">
            <div className="text-[10px] uppercase tracking-wider text-[#b8aa99]">
              {estado.faseSector === 'JEFE'
                ? 'Combate Final'
                : estado.faseSector === 'JEFE_LIBERADO'
                  ? 'Jefe Liberado'
                  : 'Preparación'}
            </div>
            <div className="text-lg font-mono font-bold text-amber-300">
              {estado.faseSector === 'JEFE' ? 'JEFE' : formatTimer(estado.tiempoRestanteSeg)}
            </div>
          </div>
          {estado.faseSector !== 'JEFE' && (
            <button
              onClick={() => gameRuntime.dispatch({ type: 'ENTRAR_ZONA_JEFE' })}
              className="px-2.5 py-1.5 rounded-lg bg-red-900/70 hover:bg-red-800 border border-red-400/50 text-xs font-bold text-red-100 transition"
              title="Avanzar directamente al combate contra el Jefe"
            >
              Ir al Jefe ⚔️
            </button>
          )}
        </div>

        {/* Derecha: Botones + Minimapa */}
        <div className="pointer-events-auto flex items-start gap-2">
          <div className="parchment-panel p-2 flex flex-col gap-1.5">
            <div className="flex gap-1.5">
              <button
                onClick={() => gameRuntime.toggleDiary()}
                className="px-2.5 py-1 rounded bg-amber-900/60 hover:bg-amber-800/80 border border-amber-400/50 text-xs font-bold text-amber-100"
              >
                📖 Diario [TAB]
              </button>
              {estado.salaActual === 'hub_hoguera' && (
                <button
                  onClick={() => gameRuntime.openModal('forge')}
                  className="px-2.5 py-1 rounded bg-orange-900/60 hover:bg-orange-800/80 border border-orange-400/50 text-xs font-bold text-orange-100"
                >
                  🔥 Forja
                </button>
              )}
              <button
                onClick={() => gameRuntime.openModal('authoring')}
                className="px-2.5 py-1 rounded bg-sky-900/60 hover:bg-sky-800/80 border border-sky-400/50 text-xs font-bold text-sky-100"
              >
                🧠 Docente/IA [G]
              </button>
              <button
                onClick={() => gameRuntime.toggleMusic()}
                className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 border border-stone-500/40 text-xs"
                title="Música ambiental"
              >
                {snap.musicMuted ? '🎵✕' : '🎵'}
              </button>
              <button
                onClick={() => gameRuntime.toggleMute()}
                className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 border border-stone-500/40 text-xs"
                title="Silenciar audio"
              >
                {snap.muted ? '🔇' : '🔊'}
              </button>
            </div>
            <div className="text-[10px] text-[#b8aa99] flex justify-between px-0.5">
              <span>Sector: {snap.sector.tema}</span>
              <span>Semilla: {snap.sesion?.semilla}</span>
            </div>
          </div>

          {/* Minimapa de 8 salas */}
          <div className="parchment-panel p-1.5 grid grid-cols-4 grid-rows-3 gap-1 w-[132px] h-[74px]">
            {roomsList.map((room) => {
              const isCurrent = estado.salaActual === room.id;
              const cofreSala =
                room.puzzleType ? estado.cofres[room.puzzleType] : undefined;
              return (
                <div
                  key={room.id}
                  style={{
                    gridColumn: room.minimapPos.col + 1,
                    gridRow: room.minimapPos.row + 1
                  }}
                  title={room.titulo}
                  className={`rounded-sm border text-[8px] flex items-center justify-center font-bold ${
                    isCurrent
                      ? 'bg-amber-400 text-black border-white'
                      : room.isBossArena
                        ? 'bg-red-950/80 text-red-300 border-red-500/50'
                        : cofreSala?.abierto
                          ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/50'
                          : 'bg-stone-900/90 text-stone-300 border-[#8c6a43]/40'
                  }`}
                >
                  {room.puzzleType
                    ? room.puzzleType.slice(-1).toUpperCase()
                    : room.isBossArena
                      ? '☠'
                      : room.hasCampfire
                        ? '🔥'
                        : room.codiceSlot
                          ? '📜'
                          : '•'}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Banner de sala debajo del HUD superior (no solapa cartas ni BossBanner) */}
      <div className="flex flex-col items-center gap-1.5 mt-1">
        {estado.faseSector !== 'JEFE' && currentRoom && (
          <div className="parchment-panel px-4 py-1 text-center shadow-lg">
            <div className="text-xs font-bold text-amber-200 tracking-wide">
              {currentRoom.titulo}
            </div>
            <div className="text-[11px] text-[#d6c9b8]">{currentRoom.subtitulo}</div>
          </div>
        )}

        {/* Toast flotante */}
        {snap.toast && (
          <div>
            <div
              className={`px-4 py-2 rounded-xl border text-xs font-bold shadow-lg ${
                snap.toast.tone === 'red'
                  ? 'bg-red-950/90 border-red-400 text-red-100'
                  : snap.toast.tone === 'green'
                    ? 'bg-emerald-950/90 border-emerald-400 text-emerald-100'
                    : snap.toast.tone === 'cyan'
                      ? 'bg-sky-950/90 border-sky-400 text-sky-100'
                      : 'bg-[#261e1d]/95 border-amber-400 text-amber-100'
              }`}
            >
              {snap.toast.text}
            </div>
          </div>
        )}
      </div>

      {/* Barra inferior: Prompt de interacción + controles */}
      <div className="flex items-end justify-between gap-2">
        <div className="parchment-panel px-3 py-1.5 text-[11px] text-[#d6c9b8]">
          <span className="text-amber-300 font-bold">Controles:</span> A/D Mover • W/Espacio Saltar •
          S+Espacio Bajar • J/ClicIzq Espada • K/ClicDer Escudo • L/Shift Giro (Tier{' '}
          {estado.habilidadGiro.tier}) • E Interactuar
        </div>

        {snap.roomPrompt && (
          <div className="px-4 py-2 rounded-xl bg-amber-500/20 border-2 border-amber-400 text-amber-100 text-xs font-bold shadow-xl backdrop-blur-sm">
            {snap.roomPrompt}
          </div>
        )}
      </div>
    </div>
  );
}
