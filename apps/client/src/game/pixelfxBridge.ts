import Phaser from 'phaser';
import {
  clearFrame,
  composite,
  createFrame,
  createFx,
  type PixelFxModule
} from 'pixelfx';

import * as swordSlashMod from 'pixelfx/fx/melee/sword-slash';
import * as spinSlashMod from 'pixelfx/fx/melee/spin-slash';
import * as blackHoleMod from 'pixelfx/fx/shadow/black-hole';
import * as shieldBlockMod from 'pixelfx/fx/impacts/shield-block';
import * as parryMod from 'pixelfx/fx/impacts/parry';
import * as hitSparkMod from 'pixelfx/fx/impacts/hit-spark';
import * as critHitMod from 'pixelfx/fx/impacts/crit-hit';
import * as burningMod from 'pixelfx/fx/status/burning';
import * as shatterDeathMod from 'pixelfx/fx/spawn/shatter-death';
import * as campfireMod from 'pixelfx/fx/fire/campfire';
import * as torchMod from 'pixelfx/fx/fire/torch';
import * as zapHitMod from 'pixelfx/fx/lightning/zap-hit';
import * as sunburstMod from 'pixelfx/fx/holy/sunburst';
import * as divineShieldMod from 'pixelfx/fx/holy/divine-shield';
import * as stunnedMod from 'pixelfx/fx/status/stunned';
import * as lightningStrikeMod from 'pixelfx/fx/lightning/lightning-strike';
import * as plasmaExplosionMod from 'pixelfx/fx/explosions/plasma-explosion';
import * as firefliesMod from 'pixelfx/fx/weather/fireflies';
import * as godRaysMod from 'pixelfx/fx/weather/god-rays';
import * as fogMod from 'pixelfx/fx/weather/fog';

export type PixelFxKey =
  | 'vfx_sword_slash'
  | 'vfx_spin_tier1'
  | 'vfx_spin_vortex'
  | 'vfx_shield_block'
  | 'vfx_shield_parry'
  | 'vfx_hit_spark'
  | 'vfx_crit_hit'
  | 'vfx_burning'
  | 'vfx_enemy_death'
  | 'vfx_campfire'
  | 'vfx_torch_fire'
  | 'vfx_barrier_shock'
  | 'vfx_chest_open'
  | 'vfx_boss_shield'
  | 'vfx_boss_stunned'
  | 'vfx_lightning_strike'
  | 'vfx_relic_explode'
  | 'vfx_fireflies'
  | 'vfx_god_rays'
  | 'vfx_fog';

interface BakedVfxSpec {
  key: PixelFxKey;
  mod: PixelFxModule;
  loop: boolean;
  fps: number;
  frameCount: number;
  options?: Record<string, unknown>;
}

const GOLD_SLASH_PALETTE = [
  '#78350f',
  '#b45309',
  '#d97706',
  '#f59e0b',
  '#fbbf24',
  '#fef08a',
  '#ffffff'
];

const CYAN_VORTEX_PALETTE = [
  '#082f49',
  '#0369a1',
  '#0ea5e9',
  '#38bdf8',
  '#7dd3fc',
  '#e0f2fe',
  '#ffffff'
];

const VFX_SPECS: readonly BakedVfxSpec[] = [
  {
    key: 'vfx_sword_slash',
    mod: swordSlashMod,
    loop: false,
    fps: 24,
    frameCount: 12,
    options: { palette: GOLD_SLASH_PALETTE }
  },
  {
    key: 'vfx_spin_tier1',
    mod: spinSlashMod,
    loop: false,
    fps: 22,
    frameCount: 14,
    options: { palette: GOLD_SLASH_PALETTE }
  },
  {
    key: 'vfx_spin_vortex',
    mod: blackHoleMod,
    loop: false,
    fps: 18,
    frameCount: 14,
    options: { palette: CYAN_VORTEX_PALETTE }
  },
  {
    key: 'vfx_shield_block',
    mod: shieldBlockMod,
    loop: false,
    fps: 20,
    frameCount: 12
  },
  {
    key: 'vfx_shield_parry',
    mod: parryMod,
    loop: false,
    fps: 22,
    frameCount: 12
  },
  {
    key: 'vfx_hit_spark',
    mod: hitSparkMod,
    loop: false,
    fps: 24,
    frameCount: 10
  },
  {
    key: 'vfx_crit_hit',
    mod: critHitMod,
    loop: false,
    fps: 22,
    frameCount: 12
  },
  {
    key: 'vfx_burning',
    mod: burningMod,
    loop: false,
    fps: 16,
    frameCount: 12
  },
  {
    key: 'vfx_enemy_death',
    mod: shatterDeathMod,
    loop: false,
    fps: 18,
    frameCount: 14
  },
  {
    key: 'vfx_campfire',
    mod: campfireMod,
    loop: true,
    fps: 14,
    frameCount: 16
  },
  {
    key: 'vfx_torch_fire',
    mod: torchMod,
    loop: true,
    fps: 14,
    frameCount: 14
  },
  {
    key: 'vfx_barrier_shock',
    mod: zapHitMod,
    loop: false,
    fps: 20,
    frameCount: 12
  },
  {
    key: 'vfx_chest_open',
    mod: sunburstMod,
    loop: false,
    fps: 18,
    frameCount: 12
  },
  {
    key: 'vfx_boss_shield',
    mod: divineShieldMod,
    loop: true,
    fps: 14,
    frameCount: 14
  },
  {
    key: 'vfx_boss_stunned',
    mod: stunnedMod,
    loop: true,
    fps: 14,
    frameCount: 12
  },
  {
    key: 'vfx_lightning_strike',
    mod: lightningStrikeMod,
    loop: false,
    fps: 20,
    frameCount: 14
  },
  {
    key: 'vfx_relic_explode',
    mod: plasmaExplosionMod,
    loop: false,
    fps: 20,
    frameCount: 14
  },
  {
    key: 'vfx_fireflies',
    mod: firefliesMod,
    loop: true,
    fps: 8,
    frameCount: 10
  },
  {
    key: 'vfx_god_rays',
    mod: godRaysMod,
    loop: true,
    fps: 8,
    frameCount: 10
  },
  {
    key: 'vfx_fog',
    mod: fogMod,
    loop: true,
    fps: 8,
    frameCount: 10
  }
];

const VFX_ORIGINS = new Map<PixelFxKey, { ox: number; oy: number }>();

/**
 * Pre-renderiza los efectos de patch-gg/pixelfx en spritesheets CanvasTexture
 * y los registra como animaciones de Phaser 3 (costo cero por píxel en gameplay).
 */
export function bakePixelFxAnimations(scene: Phaser.Scene): void {
  for (const spec of VFX_SPECS) {
    const [w, h] = spec.mod.meta.size;
    const [rawOx, rawOy] = spec.mod.meta.origin;
    VFX_ORIGINS.set(spec.key, { ox: rawOx / w, oy: rawOy / h });

    if (scene.textures.exists(spec.key) && scene.anims.exists(spec.key)) {
      continue;
    }

    if (!scene.textures.exists(spec.key)) {
      const totalW = w * spec.frameCount;
      const canvasTex = scene.textures.createCanvas(spec.key, totalW, h);
      if (!canvasTex) continue;
      const ctx = canvasTex.getContext();
      ctx.clearRect(0, 0, totalW, h);

      const frame = createFrame(w, h, -rawOx, -rawOy);
      const fx = createFx(spec.mod, spec.options ?? {});
      const duration = Math.max(0.2, spec.mod.meta.duration || 1);
      const stepDt = duration / spec.frameCount;

      const imgData = ctx.createImageData(w, h);

      for (let i = 0; i < spec.frameCount; i++) {
        if (i > 0) fx.update(stepDt);
        else fx.update(Math.min(0.03, stepDt * 0.4));

        clearFrame(frame);
        fx.draw(frame);
        composite(frame, imgData.data, null, 1);
        ctx.putImageData(imgData, i * w, 0);
        canvasTex.add(i, 0, i * w, 0, w, h);
      }

      canvasTex.refresh();
    }

    if (!scene.anims.exists(spec.key)) {
      const frames = Array.from({ length: spec.frameCount }, (_, idx) => ({
        key: spec.key,
        frame: idx
      }));
      scene.anims.create({
        key: spec.key,
        frames,
        frameRate: spec.fps,
        repeat: spec.loop ? -1 : 0
      });
    }
  }
}

export interface PlayVfxOptions {
  flipX?: boolean;
  scale?: number;
  depth?: number;
  alpha?: number;
}

export function playPixelFx(
  scene: Phaser.Scene,
  key: PixelFxKey,
  x: number,
  y: number,
  opts: PlayVfxOptions = {}
): Phaser.GameObjects.Sprite | null {
  if (!scene.anims.exists(key)) return null;
  const orig = VFX_ORIGINS.get(key) ?? { ox: 0.5, oy: 0.5 };
  const sprite = scene.add
    .sprite(x, y, key, 0)
    .setOrigin(opts.flipX ? 1 - orig.ox : orig.ox, orig.oy)
    .setFlipX(Boolean(opts.flipX))
    .setScale(opts.scale ?? 1)
    .setDepth(opts.depth ?? 25)
    .setAlpha(opts.alpha ?? 1);

  sprite.play(key);
  sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
    if (sprite.active) sprite.destroy();
  });
  return sprite;
}

export function spawnLoopPixelFx(
  scene: Phaser.Scene,
  key: PixelFxKey,
  x: number,
  y: number,
  opts: PlayVfxOptions = {}
): Phaser.GameObjects.Sprite | null {
  if (!scene.anims.exists(key)) return null;
  const orig = VFX_ORIGINS.get(key) ?? { ox: 0.5, oy: 0.5 };
  const sprite = scene.add
    .sprite(x, y, key, 0)
    .setOrigin(opts.flipX ? 1 - orig.ox : orig.ox, orig.oy)
    .setFlipX(Boolean(opts.flipX))
    .setScale(opts.scale ?? 1)
    .setDepth(opts.depth ?? 14)
    .setAlpha(opts.alpha ?? 1);

  sprite.play(key);
  return sprite;
}
