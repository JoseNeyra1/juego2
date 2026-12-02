import type Phaser from 'phaser';
import type { MinijuegoInstanciado } from '@juego/shared';

export interface MinigameContext {
  scene: Phaser.Scene;
  player: Phaser.Physics.Arcade.Sprite;
  asignacionGlifos: Record<string, string>;
  onFinish: (exito: boolean) => void;
}

export interface BossMinigameModule {
  iniciar(reto: MinijuegoInstanciado, ctx: MinigameContext): void;
  update(dtSeg: number): void;
  destruir(): void;
}
