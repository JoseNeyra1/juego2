import Phaser from 'phaser';
import type { MinijuegoInstanciado } from '@juego/shared';
import type { BossMinigameModule, MinigameContext } from './types';
import { playPixelFx } from '../pixelfxBridge';

interface SafePlat {
  rect: Phaser.GameObjects.Rectangle;
  glyph: Phaser.GameObjects.Image;
  correcta: boolean;
  x: number;
  y: number;
  w: number;
}

/**
 * PLATAFORMAS_SEGURAS: aparecen 4 plataformas con glifos neutros.
 * Al agotarse el tiempo (7s), cae una descarga sobre las 3 incorrectas.
 * Si el Caballero está parado sobre la plataforma correcta, gana el minijuego.
 */
export class SafePlatformsMinigame implements BossMinigameModule {
  private ctx!: MinigameContext;
  private plats: SafePlat[] = [];
  private platGroup?: Phaser.Physics.Arcade.StaticGroup;
  private collider?: Phaser.Physics.Arcade.Collider;
  private timer = 0;
  private resolved = false;
  private floorWarning?: Phaser.GameObjects.Text;

  iniciar(reto: MinijuegoInstanciado, ctx: MinigameContext): void {
    this.ctx = ctx;
    this.timer = reto.tiempo_seg;
    this.resolved = false;
    this.plats = [];
    this.platGroup = ctx.scene.physics.add.staticGroup();

    const positions = [150, 380, 620, 850];
    const y = 390;
    const w = 130;

    reto.opciones.forEach((op, idx) => {
      const x = positions[idx % positions.length];
      const rect = ctx.scene.add.rectangle(x, y, w, 20, 0x334155).setStrokeStyle(2, 0x94a3b8);
      ctx.scene.physics.add.existing(rect, true);
      const pBody = rect.body as Phaser.Physics.Arcade.StaticBody;
      pBody.checkCollision.down = false;
      pBody.checkCollision.left = false;
      pBody.checkCollision.right = false;
      this.platGroup?.add(rect);

      const glyphId = ctx.asignacionGlifos[op.concepto] || 'glifo_rombo_partido';
      const glyph = ctx.scene.add.image(x, y - 34, `glyph_${glyphId}`).setScale(1.15);

      this.plats.push({ rect, glyph, correcta: op.correcta, x, y, w });
    });

    this.collider = ctx.scene.physics.add.collider(ctx.player, this.platGroup);

    this.floorWarning = ctx.scene.add
      .text(500, 480, '¡Sube a la plataforma del glifo correcto antes del rayo!', {
        fontSize: '15px',
        color: '#fde68a',
        backgroundColor: '#110d10cc',
        padding: { x: 10, y: 4 }
      })
      .setOrigin(0.5);
  }

  update(dtSeg: number): void {
    if (this.resolved) return;
    this.timer -= dtSeg;

    if (this.timer <= 0.15) {
      this.resolved = true;
      const px = this.ctx.player.x;
      const py = this.ctx.player.y;

      let enCorrecta = false;
      for (const p of this.plats) {
        if (!p.correcta) {
          p.rect.setFillStyle(0x991b1b);
          playPixelFx(this.ctx.scene, 'vfx_lightning_strike', p.x, p.y, {
            scale: 0.95,
            depth: 25
          });
        } else {
          p.rect.setFillStyle(0x16a34a);
          if (Math.abs(px - p.x) <= p.w / 2 + 18 && py <= p.y + 10) {
            enCorrecta = true;
          }
        }
      }

      this.ctx.scene.time.delayedCall(250, () => {
        this.ctx.onFinish(enCorrecta);
      });
    }
  }

  destruir(): void {
    this.collider?.destroy();
    this.collider = undefined;
    this.platGroup?.clear(true, true);
    this.platGroup = undefined;
    for (const p of this.plats) {
      p.rect.destroy();
      p.glyph.destroy();
    }
    this.plats = [];
    this.floorWarning?.destroy();
  }
}
