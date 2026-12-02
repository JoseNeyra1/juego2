import { useEffect, useState } from 'react';
import { calcularProgresoCodices } from '@juego/domain';
import { gameRuntime, type RuntimeSnapshot } from '../runtime/gameRuntime';
import { GlyphIcon } from './GlyphIcon';

export function CodexDiaryModal({ snap }: { snap: RuntimeSnapshot }) {
  const estado = snap.estado;
  const sesion = snap.sesion;
  const [selectedId, setSelectedId] = useState<string>('');

  const codicesDisponibles = snap.sector.codices.filter((c) =>
    estado?.codices.recogidos.includes(c.id)
  );

  useEffect(() => {
    if (!estado?.diarioAbierto) return;
    if (!selectedId || !codicesDisponibles.some((c) => c.id === selectedId)) {
      if (codicesDisponibles[0]) setSelectedId(codicesDisponibles[0].id);
    }
  }, [estado?.diarioAbierto, codicesDisponibles, selectedId]);

  // Enviar tiempo de lectura cada 250ms mientras el Diario esté abierto en un códice
  useEffect(() => {
    if (!estado?.diarioAbierto || !selectedId) return;
    if (!estado.codices.recogidos.includes(selectedId)) return;

    const timer = window.setInterval(() => {
      gameRuntime.dispatch({
        type: 'TICK_LECTURA_CODICE',
        codiceId: selectedId,
        deltaSeg: 0.25
      });
    }, 250);

    return () => window.clearInterval(timer);
  }, [estado?.diarioAbierto, selectedId, estado?.codices.recogidos]);

  if (!estado?.diarioAbierto || !sesion) return null;

  const activeCodice =
    codicesDisponibles.find((c) => c.id === selectedId) ?? codicesDisponibles[0] ?? null;
  const conceptoMap = new Map(snap.sector.conceptos.map((c) => [c.id, c]));
  const prog = calcularProgresoCodices(snap.sector.codices, estado.codices);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
      <div className="parchment-panel w-full max-w-4xl max-h-[86vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#8c6a43]/50 bg-black/25">
          <div>
            <h2 className="font-serif-title text-xl text-amber-200">
              📖 Diario de Códices — {snap.sector.tema}
            </h2>
            <p className="text-xs text-[#b8aa99]">
              Progreso de lectura: {prog.leidos}/{prog.total} leídos • Habilidad actual:{' '}
              <span className="text-cyan-300 font-semibold">{estado.habilidadGiro.nombre}</span>
            </p>
          </div>
          <button
            onClick={() => gameRuntime.toggleDiary()}
            className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-[#8c6a43]/60 text-xs font-bold"
          >
            [X] Cerrar (TAB)
          </button>
        </div>

        {/* Pestañas de códices recogidos */}
        <div className="flex flex-wrap gap-2 px-5 py-2.5 border-b border-[#8c6a43]/30 bg-black/15">
          {snap.sector.codices.map((cod) => {
            const recogido = estado.codices.recogidos.includes(cod.id);
            const leido = estado.codices.leidos.includes(cod.id);
            const activo = activeCodice?.id === cod.id;
            return (
              <button
                key={cod.id}
                disabled={!recogido}
                onClick={() => setSelectedId(cod.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                  !recogido
                    ? 'opacity-40 cursor-not-allowed bg-stone-900 border-stone-700 text-stone-400'
                    : activo
                      ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                      : 'bg-stone-900/70 hover:bg-stone-800 border-[#8c6a43]/50 text-stone-200'
                }`}
              >
                {recogido ? (leido ? '✓ ' : '📜 ') : '🔒 '}
                {recogido ? cod.titulo : `${cod.tipo === 'JEFE' ? 'Códice del Jefe' : 'Códice oculto'}`}
              </button>
            );
          })}
        </div>

        {/* Contenido 2 columnas (Piedra Rosetta) */}
        {!activeCodice ? (
          <div className="p-8 text-center text-sm text-[#b8aa99]">
            Aún no has recogido ningún códice en este sector. Explora la Ruta Norte o la Ruta Oeste y
            pulsa <kbd className="px-1.5 py-0.5 bg-stone-800 rounded">[E]</kbd> frente a un pedestal.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5 overflow-y-auto">
            {/* Columna Izquierda: Tabla de Glifos */}
            <div className="rounded-xl border border-[#8c6a43]/40 bg-black/25 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 mb-3">
                Tabla de Glifos (Diccionario de Sesión)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeCodice.leyenda.map((conceptoId) => {
                  const concepto = conceptoMap.get(conceptoId);
                  const glyphId = sesion.asignacion_glifos[conceptoId] || 'glifo_rombo_partido';
                  return (
                    <div
                      key={conceptoId}
                      className="flex items-center gap-2.5 p-2 rounded-lg bg-[#1c1619]/90 border border-[#8c6a43]/30"
                    >
                      <GlyphIcon glyphId={glyphId} size={34} />
                      <span className="text-xs font-semibold text-[#f5ede0] leading-tight">
                        {concepto?.nombre ?? conceptoId}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Columna Derecha: Crónica Histórica */}
            <div className="rounded-xl border border-[#8c6a43]/40 bg-black/25 p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded bg-amber-900/40 border border-amber-500/40 text-amber-200 font-bold">
                    {activeCodice.tipo === 'JEFE' ? 'Códice Único del Jefe' : 'Códice de Sector'}
                  </span>
                  {estado.codices.leidos.includes(activeCodice.id) ? (
                    <span className="text-xs font-bold text-emerald-400">✓ Leído (potencia habilidad)</span>
                  ) : (
                    <span className="text-xs text-amber-300">
                      Leyendo...{' '}
                      {Math.min(
                        100,
                        Math.round(
                          ((estado.codices.tiempoLecturaSeg[activeCodice.id] ?? 0) /
                            snap.balance.habilidades.lectura_min_seg) *
                            100
                        )
                      )}
                      %
                    </span>
                  )}
                </div>
                <div className="mb-3 rounded-lg overflow-hidden border-2 border-[#8c6a43]/70 bg-black/50 shadow-inner">
                  <img
                    src="/assets/codex_huascar.jpg"
                    alt="Ilustración del Códice"
                    className="w-full h-36 object-cover [image-rendering:pixelated]"
                  />
                </div>
                <h3 className="font-serif-title text-lg text-[#fff6e5] mb-2">
                  {activeCodice.titulo}
                </h3>
                <p className="text-sm leading-relaxed text-[#e7dccb] whitespace-pre-line">
                  {activeCodice.texto}
                </p>
              </div>

              <div className="text-[11px] text-[#b8aa99] border-t border-[#8c6a43]/30 pt-2">
                Lee cada códice al menos {snap.balance.habilidades.lectura_min_seg}s para contar como
                leído y desbloquear los Tiers II y III de tu Giro de Espada.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
