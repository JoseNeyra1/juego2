import Phaser from 'phaser';
import type { MinijuegoInstanciado } from '@juego/shared';
import type { BossMinigameModule, MinigameContext } from './types';

interface FloatingOrb {
  bg: Phaser.GameObjects.Image;
  glyph: Phaser.GameObjects.Image;
  correcta: boolean;
  baseX: number;
  baseY: number;
  phase: number;
}

/**
 * ORBES_OPCION_UNICA: 4 orbes con glifos neutros orbitan/flotan en la arena.
 * Tocar o presionar [E] / atacar el orbe correcto rompe el escudo.
 * Elegir uno incorrecto cura al jefe (CURA_JEFE).
 */
export class SingleChoiceOrbsMinigame implements BossMinigameModule {
  private ctx!: MinigameContext;
  private orbs: FloatingOrb[] = [];
  private elapsed = 0;
  private resolved = false;
  private hint?: Phaser.GameObjects.Text;
  private keyE?: Phaser.Input.Keyboard.Key;
  private keyJ?: Phaser.Input.Keyboard.Key;

  iniciar(reto: MinijuegoInstanciado, ctx: MinigameContext): void {
    this.ctx = ctx;
    this.elapsed = 0;
    this.resolved = false;
    this.orbs = [];
    this.keyE = ctx.scene.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.keyJ = ctx.scene.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.J);

    const positions = [
      { x: 200, y: 310 },
      { x: 390, y: 240 },
      { x: 610, y: 240 },
      { x: 800, y: 310 }
    ];

    reto.opciones.forEach((op, idx) => {
      const pos = positions[idx % positions.length];
      const bg = ctx.scene.add.image(pos.x, pos.y, 'minigame_orb').setScale(1.25);
      const glyphId = ctx.asignacionGlifos[op.concepto] || 'glifo_rombo_partido';
      const glyph = ctx.scene.add.image(pos.x, pos.y, `glyph_${glyphId}`).setScale(0.95);
      this.orbs.push({
        bg,
        glyph,
        correcta: op.correcta,
        baseX: pos.x,
        baseY: pos.y,
        phase: idx * 1.4
      });
    });

    this.hint = ctx.scene.add
      .text(500, 480, '¡Salta y golpea [J] o interactúa [E] con el orbe correcto!', {
        fontSize: '15px',
        color: '#bae6fd',
        backgroundColor: '#110d10cc',
        padding: { x: 10, y: 4 }
      })
      .setOrigin(0.5);
  }

  update(dtSeg: number): void {
    if (this.resolved) return;
    this.elapsed += dtSeg;

    const triggerHit =
      (this.keyE && Phaser.Input.Keyboard.JustDown(this.keyE)) ||
      (this.keyJ && Phaser.Input.Keyboard.JustDown(this.keyJ));

    for (const orb of this.orbs) {
      const y = orb.baseY + Math.sin(this.elapsed * 2.5 + orb.phase) * 14;
      orb.bg.setPosition(orb.baseX, y);
      orb.glyph.setPosition(orb.baseX, y);

      const dist = Phaser.Math.Distance.Between(
        this.ctx.player.x,
        this.ctx.player.y,
        orb.baseX,
        y
      );

      if (dist < 42 || (triggerHit && dist < 74)) {
        this.resolved = true;
        orb.bg.setTint(orb.correcta ? 0x4ade80 : 0xef4444);
        this.ctx.scene.time.delayedCall(120, () => {
          this.ctx.onFinish(orb.correcta);
        });
        return;
      }
    }
  }

  destruir(): void {
    for (const orb of this.orbs) {
      orb.bg.destroy();
      orb.glyph.destroy();
    }
    this.orbs = [];
    this.hint?.destroy();
  }
}
