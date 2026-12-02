import type { RuntimeSnapshot } from '../runtime/gameRuntime';

export function BossBanner({ snap }: { snap: RuntimeSnapshot }) {
  const estado = snap.estado;
  if (!estado || estado.faseSector !== 'JEFE') return null;

  const jefe = estado.jefe;
  const pct = Math.max(0, Math.min(100, (jefe.hp / jefe.maxHp) * 100));

  const badgeLabel =
    jefe.fase === 'VULNERABLE'
      ? `⚡ VULNERABLE x${snap.balance.jefe.multiplicador_vulnerable} (${jefe.tiempoFaseSeg.toFixed(1)}s)`
      : jefe.fase === 'MINIJUEGO'
        ? `🛡️ MINIJUEGO (${jefe.tiempoFaseSeg.toFixed(1)}s)`
        : jefe.fase === 'RONDA_FINAL_SUPERVIVENCIA'
          ? `🔥 RONDA FINAL — SOBREVIVE (${jefe.tiempoFaseSeg.toFixed(1)}s)`
          : jefe.fase === 'RONDA_FINAL_LANZAMIENTO'
            ? '🪨 AGARRA LA PIEDRA [E] Y LÁNZALA'
            : jefe.fase === 'DERROTADO'
              ? '🏆 DERROTADO'
              : '⚔️ FASE DE PLATAFORMAS';

  return (
    <div className="pointer-events-none absolute top-[96px] left-1/2 -translate-x-1/2 z-20 w-[min(640px,92vw)]">
      <div className="parchment-panel px-4 py-2.5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-red-200 tracking-wide uppercase">
            ☠️ {snap.sesion?.jefe.nombre ?? 'Guardián del Sector'}
          </span>
          <span className="text-amber-300">{badgeLabel}</span>
          <span className="font-mono text-stone-200">
            {jefe.hp} / {jefe.maxHp}
          </span>
        </div>

        {/* Barra de vida con marcas de umbral 75%, 50%, 25% */}
        <div className="relative w-full h-3.5 rounded-full bg-stone-950 border border-stone-700 overflow-hidden">
          <div
            className={`h-full transition-all duration-150 ${
              jefe.fase === 'VULNERABLE'
                ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                : 'bg-gradient-to-r from-red-700 to-rose-500'
            }`}
            style={{ width: `${pct}%` }}
          />
          {snap.balance.jefe.umbrales.map((u) => (
            <div
              key={u}
              className="absolute top-0 bottom-0 w-0.5 bg-white/70"
              style={{ left: `${u * 100}%` }}
            />
          ))}
        </div>

        {jefe.banner && (
          <div className="text-center text-sm font-bold text-amber-200 tracking-wide">
            {jefe.banner}
          </div>
        )}
      </div>
    </div>
  );
}
