import { useEffect, useState } from 'react';
import {
  fetchSectores,
  generateSectorIA,
  publishSector,
  reviewSector,
  type SectorSummary
} from '../services/api';
import { gameRuntime, type RuntimeSnapshot } from '../runtime/gameRuntime';

export function AuthoringModal({ snap }: { snap: RuntimeSnapshot }) {
  const [sectores, setSectores] = useState<SectorSummary[]>([]);
  const [tema, setTema] = useState('Horizonte Temprano (Chavín y Paracas)');
  const [textoDocente, setTextoDocente] = useState(
    'La cultura Chavín se desarrolló en Áncash durante el Horizonte Temprano y destacó por el Lanzón Monolítico y las cabezas clavas. La cultura Paracas destacó en Ica por su textilería polícroma y los fardos funerarios.'
  );
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [validationInfo, setValidationInfo] = useState<{
    valido: boolean;
    errores: string[];
    advertencias: string[];
  } | null>(null);

  const loadList = async () => {
    try {
      const list = await fetchSectores();
      setSectores(list);
    } catch {
      setStatusMsg('Servidor no conectado: modo offline activo.');
    }
  };

  useEffect(() => {
    if (snap.modal === 'authoring') {
      loadList();
    }
  }, [snap.modal]);

  if (snap.modal !== 'authoring') return null;

  const handleGenerate = async () => {
    setBusy(true);
    setStatusMsg(null);
    setValidationInfo(null);
    try {
      const res = await generateSectorIA({
        tema,
        textoDocente,
        apiKeyOverride: apiKey || undefined
      });
      setValidationInfo(res.validacion);
      setStatusMsg(
        `Sector "${res.sector.tema}" generado (${res.proveedor}) en estado BORRADOR.`
      );
      await loadList();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Error generando con IA');
    } finally {
      setBusy(false);
    }
  };

  const handleReview = async (sectorId: string) => {
    setBusy(true);
    try {
      await reviewSector(sectorId);
      setStatusMsg(`Sector ${sectorId} marcado como REVISADO.`);
      await loadList();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Error al revisar');
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async (sectorId: string) => {
    setBusy(true);
    try {
      await publishSector(sectorId);
      setStatusMsg(`Sector ${sectorId} PUBLICADO. Ya puedes jugarlo.`);
      await loadList();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Error al publicar');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="parchment-panel w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#8c6a43]/50 bg-black/25">
          <div>
            <h2 className="font-serif-title text-xl text-sky-200">
              🧠 Autoría Docente, Gemini IA y Telemetría
            </h2>
            <p className="text-xs text-[#b8aa99]">
              Pipeline: Texto del docente → Gemini (BORRADOR) → Revisión (REVISADO) → PUBLICADO
            </p>
          </div>
          <button
            onClick={() => gameRuntime.openModal('none')}
            className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-[#8c6a43]/60 text-xs font-bold"
          >
            Cerrar [G]
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Columna izquierda: Generador IA */}
          <div className="flex flex-col gap-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Generar Nuevo Sector con Gemini (gemini-2.5-flash-lite)
            </h3>
            <label className="text-xs flex flex-col gap-1">
              <span className="text-[#d6c9b8]">Tema del Sector</span>
              <input
                value={tema}
                onChange={(e) => setTema(e.target.value)}
                className="px-3 py-2 rounded-lg bg-black/40 border border-[#8c6a43]/50 text-sm text-white"
              />
            </label>
            <label className="text-xs flex flex-col gap-1">
              <span className="text-[#d6c9b8]">Texto / Material base del Docente</span>
              <textarea
                rows={4}
                value={textoDocente}
                onChange={(e) => setTextoDocente(e.target.value)}
                className="px-3 py-2 rounded-lg bg-black/40 border border-[#8c6a43]/50 text-xs text-white"
              />
            </label>
            <label className="text-xs flex flex-col gap-1">
              <span className="text-[#d6c9b8]">
                Gemini API Key (opcional si ya está en .env del servidor)
              </span>
              <input
                type="password"
                placeholder="AIza..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="px-3 py-2 rounded-lg bg-black/40 border border-[#8c6a43]/50 text-xs text-white"
              />
            </label>
            <button
              disabled={busy}
              onClick={handleGenerate}
              className="px-4 py-2 rounded-lg bg-sky-700 hover:bg-sky-600 disabled:opacity-50 text-xs font-bold text-white"
            >
              {busy ? 'Generando...' : '✨ Generar Sector en BORRADOR'}
            </button>

            {statusMsg && (
              <div className="p-2.5 rounded-lg bg-black/40 border border-amber-400/40 text-xs text-amber-100">
                {statusMsg}
              </div>
            )}

            {validationInfo && (
              <div className="p-2.5 rounded-lg bg-black/40 border border-stone-600 text-[11px]">
                <div className={validationInfo.valido ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
                  Validador: {validationInfo.valido ? 'APROBADO' : 'CON ERRORES'}
                </div>
                {validationInfo.errores.map((e, i) => (
                  <div key={i} className="text-red-300">
                    • {e}
                  </div>
                ))}
                {validationInfo.advertencias.map((w, i) => (
                  <div key={i} className="text-amber-300">
                    ⚠ {w}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Columna derecha: Cola de Revisión + Telemetría */}
          <div className="flex flex-col gap-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
                Sectores en SQLite (Cola de Revisión)
              </h3>
              <div className="flex flex-col gap-2 max-h-64 overflow-y-auto pr-1">
                {sectores.length === 0 ? (
                  <div className="text-xs text-[#b8aa99]">
                    No se pudieron listar sectores remotos (usa el servidor Express en puerto 3001).
                  </div>
                ) : (
                  sectores.map((s) => (
                    <div
                      key={s.sector_id}
                      className="p-2.5 rounded-lg bg-black/30 border border-[#8c6a43]/40 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#fff6e5]">{s.tema}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            s.estado === 'PUBLICADO'
                              ? 'bg-emerald-900/60 text-emerald-300'
                              : s.estado === 'REVISADO'
                                ? 'bg-sky-900/60 text-sky-300'
                                : 'bg-amber-900/60 text-amber-300'
                          }`}
                        >
                          {s.estado}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {s.estado === 'BORRADOR' && (
                          <button
                            disabled={busy}
                            onClick={() => handleReview(s.sector_id)}
                            className="px-2 py-1 rounded bg-sky-800 hover:bg-sky-700 text-[11px] font-bold"
                          >
                            Aprobar (REVISADO)
                          </button>
                        )}
                        {s.estado === 'REVISADO' && (
                          <button
                            disabled={busy}
                            onClick={() => handlePublish(s.sector_id)}
                            className="px-2 py-1 rounded bg-emerald-800 hover:bg-emerald-700 text-[11px] font-bold"
                          >
                            Publicar
                          </button>
                        )}
                        {s.estado === 'PUBLICADO' && (
                          <button
                            onClick={() =>
                              gameRuntime.startSession({
                                sectorId: s.sector_id,
                                jugadorId: snap.jugadorId
                              })
                            }
                            className="px-2 py-1 rounded bg-amber-700 hover:bg-amber-600 text-[11px] font-bold"
                          >
                            Jugar este Sector
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="border-t border-[#8c6a43]/40 pt-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
                Exportar Telemetría (Pretest / Postest)
              </h3>
              <div className="flex gap-2">
                <a
                  href="/api/telemetria/export?format=json"
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-[#8c6a43]/50 text-xs font-bold"
                >
                  Descargar JSON
                </a>
                <a
                  href="/api/telemetria/export?format=csv"
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-[#8c6a43]/50 text-xs font-bold"
                >
                  Descargar CSV
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
