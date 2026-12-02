import { useEffect, useState } from 'react';
import { fetchSectores, type SectorSummary } from '../services/api';
import { gameRuntime, type RuntimeSnapshot } from '../runtime/gameRuntime';

export function MenuScreen({ snap }: { snap: RuntimeSnapshot }) {
  const [sectores, setSectores] = useState<SectorSummary[]>([]);
  const [sectorId, setSectorId] = useState('sector_guerra_pacifico');
  const [jugadorId, setJugadorId] = useState('caballero_01');
  const [semilla, setSemilla] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchSectores()
      .then((list) => setSectores(list.filter((s) => s.estado === 'PUBLICADO')))
      .catch(() => {});
  }, []);

  if (snap.status !== 'menu') return null;

  const handleStart = async () => {
    setLoading(true);
    try {
      await gameRuntime.startSession({ sectorId, jugadorId, semilla });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full h-full flex items-center justify-center p-4 overflow-y-auto">
      <div className="parchment-panel max-w-2xl w-full p-7 flex flex-col gap-5 text-center">
        <div>
          <span className="inline-block text-[11px] font-bold tracking-widest uppercase px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 mb-2">
            GDD v0.5 • Action RPG / Metroidvania Educativo
          </span>
          <h1 className="font-serif-title text-4xl text-[#fff6e5] drop-shadow mb-2">
            Códices del Bastión
          </h1>
          <p className="text-sm text-[#d6c9b8]">
            Explora el sector, recoge los códices que traducen los glifos antiguos, resuelve
            acertijos físicos en salas, forja tu equipamiento y derrota al Guardián.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
          <label className="text-xs flex flex-col gap-1">
            <span className="text-[#b8aa99] font-semibold">Sector Publicado</span>
            <select
              value={sectorId}
              onChange={(e) => setSectorId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-black/40 border border-[#8c6a43]/60 text-sm text-white"
            >
              {sectores.length > 0 ? (
                sectores.map((s) => (
                  <option key={s.sector_id} value={s.sector_id}>
                    {s.tema}
                  </option>
                ))
              ) : (
                <option value="sector_guerra_pacifico">Guerra del Pacífico</option>
              )}
            </select>
          </label>

          <label className="text-xs flex flex-col gap-1">
            <span className="text-[#b8aa99] font-semibold">Alumno / Jugador</span>
            <input
              value={jugadorId}
              onChange={(e) => setJugadorId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-black/40 border border-[#8c6a43]/60 text-sm text-white"
            />
          </label>

          <label className="text-xs flex flex-col gap-1">
            <span className="text-[#b8aa99] font-semibold">Semilla (opcional)</span>
            <input
              placeholder="Ej. aula-3b"
              value={semilla}
              onChange={(e) => setSemilla(e.target.value)}
              className="px-3 py-2 rounded-lg bg-black/40 border border-[#8c6a43]/60 text-sm text-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2 text-[11px] text-[#d6c9b8] bg-black/25 rounded-xl p-3 border border-[#8c6a43]/30">
          <div>
            <div className="font-bold text-amber-300">⚔️ Caballero (Tanque)</div>
            <div>Espada, Escudo [K] y Giro [L] (Tier III atrae enemigos)</div>
          </div>
          <div>
            <div className="font-bold text-cyan-300">📖 Glifos + Diario [TAB]</div>
            <div>Los glifos cambian en cada semilla; lee el códice para deducir</div>
          </div>
          <div>
            <div className="font-bold text-orange-300">🔥 Forja + Restauración</div>
            <div>Cofres dan fragmentos C/R/E y oro; la hoguera forja y restaura</div>
          </div>
        </div>

        <button
          disabled={loading}
          onClick={handleStart}
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-stone-950 font-extrabold text-base shadow-lg transition"
        >
          {loading ? 'Armando sesión...' : 'Iniciar Expedición ⚔️'}
        </button>
      </div>
    </div>
  );
}

export function EndScreen({ snap }: { snap: RuntimeSnapshot }) {
  const estado = snap.estado;
  if (!estado || !estado.terminado) return null;

  const victoria = estado.terminado === 'VICTORIA';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="parchment-panel max-w-md w-full p-6 text-center flex flex-col gap-4">
        <div
          className={`text-xs font-extrabold uppercase tracking-widest ${
            victoria ? 'text-emerald-400' : 'text-red-400'
          }`}
        >
          {victoria ? '¡SECTOR COMPLETADO!' : 'EXPEDICIÓN CAÍDA'}
        </div>
        <h2 className="font-serif-title text-3xl text-[#fff6e5]">
          {victoria ? '¡Victoria sobre el Guardián!' : 'Has sido derrotado'}
        </h2>
        <p className="text-sm text-[#d6c9b8]">
          {victoria
            ? `Superaste los umbrales y la ronda final en ${snap.sector.tema}.`
            : 'Vuelve a intentarlo: recuerda recoger los códices y bloquear los ataques con [K].'}
        </p>

        <div className="grid grid-cols-2 gap-2 text-xs bg-black/30 p-3 rounded-xl border border-[#8c6a43]/40">
          <div>
            Códices leídos: <b>{estado.codices.leidos.length}/{snap.sector.codices.length}</b>
          </div>
          <div>
            Oro acumulado: <b>{estado.oro}</b>
          </div>
          <div>
            Tier Giro: <b>Tier {estado.habilidadGiro.tier}</b>
          </div>
          <div>
            Semilla: <b>{snap.sesion?.semilla}</b>
          </div>
        </div>

        <div className="flex gap-3 justify-center">
          <button
            onClick={() =>
              gameRuntime.startSession({
                sectorId: snap.sector.sector_id,
                jugadorId: snap.jugadorId,
                semilla: snap.sesion?.semilla
              })
            }
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs"
          >
            Reintentar misma semilla
          </button>
          <button
            onClick={() => gameRuntime.returnToMenu()}
            className="px-4 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 border border-[#8c6a43]/50 text-xs font-bold"
          >
            Menú Principal
          </button>
        </div>
      </div>
    </div>
  );
}
