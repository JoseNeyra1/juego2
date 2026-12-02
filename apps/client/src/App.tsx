import { useEffect, useState } from 'react';
import { gameRuntime, type RuntimeSnapshot } from './runtime/gameRuntime';
import { PhaserCanvas } from './game/PhaserCanvas';
import { Hud } from './components/Hud';
import { BossBanner } from './components/BossBanner';
import { CodexDiaryModal } from './components/CodexDiaryModal';
import { CampfireForgeModal } from './components/CampfireForgeModal';
import { AuthoringModal } from './components/AuthoringModal';
import { EndScreen, MenuScreen } from './components/MenuAndEndScreens';

export function App() {
  const [snap, setSnap] = useState<RuntimeSnapshot>(() => gameRuntime.getSnapshot());

  useEffect(() => {
    return gameRuntime.subscribe(setSnap);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (snap.status !== 'playing') return;

      const target = e.target as HTMLElement | null;
      const typing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (typing) return;

      if (e.code === 'Tab') {
        e.preventDefault();
        gameRuntime.toggleDiary();
      } else if (e.code === 'KeyG') {
        e.preventDefault();
        gameRuntime.openModal(snap.modal === 'authoring' ? 'none' : 'authoring');
      } else if (e.code === 'Escape') {
        if (snap.estado?.diarioAbierto) {
          gameRuntime.toggleDiary();
        } else if (snap.modal !== 'none') {
          gameRuntime.openModal('none');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [snap.status, snap.modal, snap.estado?.diarioAbierto]);

  if (snap.status === 'menu') {
    return <MenuScreen snap={snap} />;
  }

  return (
    <div className="relative w-full h-full bg-[#110d10] overflow-hidden">
      <PhaserCanvas sessionKey={`${snap.sesionId}_${snap.sesion?.semilla ?? ''}`} />
      <Hud snap={snap} />
      <BossBanner snap={snap} />
      <CodexDiaryModal snap={snap} />
      <CampfireForgeModal snap={snap} />
      <AuthoringModal snap={snap} />
      <EndScreen snap={snap} />
    </div>
  );
}
