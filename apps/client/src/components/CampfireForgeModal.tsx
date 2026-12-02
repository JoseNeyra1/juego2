import type { Rareza, SlotEquipo } from '@juego/shared';
import { gameRuntime, type RuntimeSnapshot } from '../runtime/gameRuntime';
import { sfx } from '../game/audio';

const RAREZAS: Rareza[] = ['EPICO', 'RARO', 'COMUN'];
const SLOTS: { slot: SlotEquipo; label: string; icon: string }[] = [
  { slot: 'ESPADA', label: 'Espada', icon: '⚔️' },
  { slot: 'ESCUDO', label: 'Escudo', icon: '🛡️' },
  { slot: 'ARMADURA', label: 'Armadura', icon: '🥋' }
];

export function CampfireForgeModal({ snap }: { snap: RuntimeSnapshot }) {
  const estado = snap.estado;
  if (!estado || snap.modal !== 'forge') return null;

  const salasKeys: ('sala_a' | 'sala_b' | 'sala_c')[] = ['sala_a', 'sala_b', 'sala_c'];
  const costoRestaurar = snap.balance.restauracion.costo_oro;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="parchment-panel w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#8c6a43]/50 bg-black/25">
          <div>
            <h2 className="font-serif-title text-xl text-orange-200">
              🔥 Hoguera — Forja Híbrida y Restauración
            </h2>
            <p className="text-xs text-[#b8aa99]">
              Oro: <span className="text-amber-300 font-bold">{estado.oro}</span> • Fragmentos: Épico{' '}
              {estado.fragmentos.EPICO} / Raro {estado.fragmentos.RARO} / Común{' '}
              {estado.fragmentos.COMUN}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={estado.hp >= estado.maxHp}
              onClick={() => {
                sfx.codexPickup();
                gameRuntime.dispatch({ type: 'CURAR_JUGADOR', cantidad: estado.maxHp });
                gameRuntime.showToast('¡Descansaste en la Hoguera! Vida restaurada al máximo.', 'green');
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-800/80 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed border border-emerald-400/50 text-xs font-bold text-emerald-100"
            >
              ❤️ Descansar en la Hoguera ({estado.hp >= estado.maxHp ? 'Vida llena' : 'Curar 100%'})
            </button>
            <button
              onClick={() => gameRuntime.openModal('none')}
              className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-[#8c6a43]/60 text-xs font-bold"
            >
              Cerrar
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col gap-5">
          {/* Sección 1: Forjar con Fragmentos */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2.5">
              1. Forjar Equipamiento (gasta 1 fragmento de la rareza elegida)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {RAREZAS.map((rareza) => {
                const count = estado.fragmentos[rareza];
                const badgeColor =
                  rareza === 'EPICO'
                    ? 'border-purple-400/50 bg-purple-950/30 text-purple-200'
                    : rareza === 'RARO'
                      ? 'border-sky-400/50 bg-sky-950/30 text-sky-200'
                      : 'border-stone-500/50 bg-stone-900/50 text-stone-200';
                return (
                  <div key={rareza} className={`rounded-xl border p-3 flex flex-col gap-2 ${badgeColor}`}>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>Fragmento {rareza}</span>
                      <span>Disponibles: {count}</span>
                    </div>
                    <p className="text-[11px] opacity-80">
                      {rareza === 'EPICO'
                        ? 'Estadísticas máximas + Habilidad Pasiva nata.'
                        : rareza === 'RARO'
                          ? 'Aumento directo de estadísticas.'
                          : 'Equipamiento base.'}
                    </p>
                    <div className="flex flex-col gap-1.5 mt-1">
                      {SLOTS.map(({ slot, label, icon }) => (
                        <button
                          key={slot}
                          disabled={count < 1}
                          onClick={() =>
                            gameRuntime.dispatch({ type: 'FORJAR_OBJETO', rareza, slot })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-black/40 hover:bg-black/60 disabled:opacity-35 disabled:cursor-not-allowed border border-white/15 text-xs font-bold flex items-center justify-between"
                        >
                          <span>
                            {icon} Forjar {label}
                          </span>
                          <span className="text-[10px]">1 frag.</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sección 2: Inventario */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
              2. Inventario y Equipo Equipado
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {estado.inventario.map((item) => {
                const equipado = estado.equipoEquipado[item.slot].id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                      equipado
                        ? 'border-amber-400 bg-amber-950/25'
                        : 'border-[#8c6a43]/40 bg-black/25'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-[#fff6e5]">
                        {item.nombre_mostrar}{' '}
                        <span className="text-[10px] text-amber-300">({item.rareza})</span>
                      </div>
                      <div className="text-[11px] text-[#b8aa99]">{item.descripcion}</div>
                    </div>
                    <button
                      disabled={equipado}
                      onClick={() =>
                        gameRuntime.dispatch({ type: 'EQUIPAR_OBJETO', objetoId: item.id })
                      }
                      className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 disabled:bg-emerald-900/50 disabled:text-emerald-300 text-[11px] font-bold shrink-0"
                    >
                      {equipado ? 'Equipado' : 'Equipar'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sección 3: Restaurar cofres sellados */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
              3. Restaurar Cofres Sellados (cambia a otra variante de acertijo • Costo: {costoRestaurar} oro)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {salasKeys.map((sId) => {
                const cofre = estado.cofres[sId];
                const puedeRestaurar = cofre.estado === 'SELLADO' && estado.oro >= costoRestaurar;
                return (
                  <div
                    key={sId}
                    className="p-3 rounded-xl border border-[#8c6a43]/40 bg-black/25 flex flex-col gap-2"
                  >
                    <div className="flex justify-between text-xs font-bold">
                      <span>{sId.replace('_', ' ').toUpperCase()}</span>
                      <span
                        className={
                          cofre.estado === 'INTACTO'
                            ? 'text-amber-300'
                            : cofre.estado === 'AGRIETADO'
                              ? 'text-slate-300'
                              : 'text-red-300'
                        }
                      >
                        {cofre.estado}
                      </span>
                    </div>
                    <button
                      disabled={!puedeRestaurar}
                      onClick={() => gameRuntime.dispatch({ type: 'RESTAURAR_COFRE', salaId: sId })}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-800/70 hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold"
                    >
                      {cofre.estado !== 'SELLADO'
                        ? 'Solo cofres SELLADOS'
                        : estado.oro < costoRestaurar
                          ? `Falta oro (${costoRestaurar})`
                          : `Restaurar (${costoRestaurar} oro)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
