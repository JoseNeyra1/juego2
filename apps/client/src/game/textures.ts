import Phaser from 'phaser';
import { GLYPH_LIBRARY } from '@juego/shared';
import { ROOM_H, ROOM_W } from './worldLayout';

function drawCanvasTex(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  draw(ctx);
  tex.refresh();
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  scale = 2
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
}

function drawKnightFrame(ctx: CanvasRenderingContext2D, frameIdx: number, ox: number): void {
  const s = 2;
  const drawAt = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(ox + x * s, y * s, w * s, h * s);
  };

  const bob = frameIdx === 1 || frameIdx === 3 ? 1 : frameIdx === 4 ? -1 : 0;
  const capeWave = frameIdx === 2 ? -2 : frameIdx === 4 ? 1 : frameIdx === 1 ? -1 : 0;
  const legL = frameIdx === 2 ? -2 : frameIdx === 3 ? 2 : frameIdx === 4 ? -1 : 0;
  const legR = frameIdx === 2 ? 2 : frameIdx === 3 ? -2 : frameIdx === 4 ? 1 : 0;
  const attack = frameIdx === 5;

  // Capa carmesí animada
  drawAt(3 + capeWave, 10 + bob, 5, 11, '#581216');
  drawAt(4 + capeWave, 11 + bob, 4, 10, '#881b22');
  drawAt(5 + capeWave, 12 + bob, 2, 7, '#b91c1c');

  // Piernas y botas con contorno
  drawAt(8 + legL, 20, 3, 6, '#1e293b');
  drawAt(9 + legL, 21, 2, 4, '#475569');
  drawAt(8 + legL, 24, 3, 2, '#334155');

  drawAt(13 + legR, 20, 3, 6, '#1e293b');
  drawAt(14 + legR, 21, 2, 4, '#64748b');
  drawAt(13 + legR, 24, 3, 2, '#334155');

  // Peto de acero sombreado
  drawAt(7, 10 + bob, 10, 11, '#1e293b');
  drawAt(8, 11 + bob, 8, 9, '#64748b');
  drawAt(9, 11 + bob, 5, 7, '#94a3b8');
  drawAt(10, 12 + bob, 2, 4, '#cbd5e1');
  // Cinturón dorado
  drawAt(8, 18 + bob, 8, 2, '#78350f');
  drawAt(11, 18 + bob, 2, 2, '#fbbf24');

  // Yelmo con penacho dorado
  drawAt(9, 1 + bob, 5, 2, '#d97706');
  drawAt(10, 0 + bob, 4, 2, '#fbbf24');
  drawAt(7, 3 + bob, 10, 8, '#1e293b');
  drawAt(8, 4 + bob, 8, 6, '#94a3b8');
  drawAt(9, 4 + bob, 5, 3, '#e2e8f0');
  // Visor oscuro + brillo
  drawAt(11, 6 + bob, 5, 2, '#0f172a');
  drawAt(13, 6 + bob, 2, 1, '#38bdf8');

  // Escudo en el brazo frontal
  drawAt(14, 12 + bob, 5, 8, '#451a03');
  drawAt(15, 13 + bob, 3, 6, '#b45309');
  drawAt(15, 14 + bob, 2, 4, '#fbbf24');
  drawAt(16, 15 + bob, 1, 2, '#fef08a');

  // Espada
  if (attack) {
    drawAt(16, 12 + bob, 7, 2, '#e2e8f0');
    drawAt(18, 12 + bob, 5, 1, '#ffffff');
    drawAt(15, 11 + bob, 1, 4, '#fbbf24');
  } else {
    drawAt(6, 12 + bob, 2, 5, '#cbd5e1');
    drawAt(16, 8 + bob, 2, 7, '#e2e8f0');
    drawAt(16, 8 + bob, 1, 5, '#ffffff');
    drawAt(15, 14 + bob, 4, 1, '#fbbf24');
  }
}

function drawEnemyFrame(ctx: CanvasRenderingContext2D, frameIdx: number, ox: number): void {
  const s = 2;
  const drawAt = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(ox + x * s, y * s, w * s, h * s);
  };
  const bob = frameIdx % 2 === 1 ? 1 : 0;
  const step = frameIdx === 1 ? -1 : frameIdx === 3 ? 1 : 0;

  // Piernas
  drawAt(7 + step, 18, 3, 5, '#1c1917');
  drawAt(12 - step, 18, 3, 5, '#292524');

  // Armadura oscura carmesí
  drawAt(6, 8 + bob, 10, 10, '#2a0e10');
  drawAt(7, 9 + bob, 8, 8, '#7f1d1d');
  drawAt(8, 10 + bob, 4, 5, '#991b1b');
  // Hombreras
  drawAt(5, 8 + bob, 3, 4, '#44403c');
  drawAt(14, 8 + bob, 3, 4, '#44403c');

  // Yelmo con cuernos y ojos ámbar
  drawAt(6, 2 + bob, 2, 3, '#78716c');
  drawAt(14, 2 + bob, 2, 3, '#78716c');
  drawAt(7, 3 + bob, 8, 6, '#1c1917');
  drawAt(8, 4 + bob, 6, 4, '#57534e');
  drawAt(9, 5 + bob, 2, 2, '#fbbf24');
  drawAt(12, 5 + bob, 2, 2, '#fbbf24');

  // Alabarda
  drawAt(17, 4 + bob, 1, 18, '#78350f');
  drawAt(16, 2 + bob, 3, 4, '#cbd5e1');
}

function drawBossFrame(ctx: CanvasRenderingContext2D, frameIdx: number, ox: number): void {
  const s = 2;
  const drawAt = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(ox + x * s, y * s, w * s, h * s);
  };

  const hover = frameIdx === 1 ? -1 : frameIdx === 3 ? 1 : 0;
  const tailShift = frameIdx % 2 === 0 ? 0 : 1;

  // Capa espectral naval ondulante
  drawAt(10, 18 + hover, 28, 22, '#0f172a');
  drawAt(12, 20 + hover, 24, 19, '#1e293b');
  for (let i = 0; i < 6; i++) {
    drawAt(12 + i * 4 + (i % 2 === 0 ? tailShift : -tailShift), 39 + hover, 3, 7, '#0f172a');
    drawAt(13 + i * 4, 39 + hover, 1, 5, '#38bdf8');
  }

  // Torso acorazado naval con ribetes dorados
  drawAt(13, 14 + hover, 22, 22, '#020617');
  drawAt(14, 15 + hover, 20, 20, '#334155');
  drawAt(16, 16 + hover, 16, 14, '#475569');
  // Ribetes dorados
  drawAt(14, 15 + hover, 20, 2, '#d97706');
  drawAt(14, 29 + hover, 20, 2, '#b45309');
  drawAt(23, 15 + hover, 2, 16, '#fbbf24');

  // Hombreras navales ornamentales
  drawAt(6, 14 + hover, 8, 9, '#78350f');
  drawAt(7, 15 + hover, 6, 6, '#b45309');
  drawAt(8, 15 + hover, 4, 2, '#fbbf24');
  drawAt(34, 14 + hover, 8, 9, '#78350f');
  drawAt(35, 15 + hover, 6, 6, '#b45309');
  drawAt(36, 15 + hover, 4, 2, '#fbbf24');

  // Núcleo rúnico cian en el pecho
  drawAt(21, 20 + hover, 6, 6, '#0369a1');
  drawAt(22, 21 + hover, 4, 4, '#38bdf8');
  drawAt(23, 22 + hover, 2, 2, '#e0f2fe');

  // Bicornio / Yelmo de Almirante
  drawAt(12, 4 + hover, 24, 5, '#0f172a');
  drawAt(16, 2 + hover, 16, 4, '#1e293b');
  drawAt(22, 3 + hover, 4, 3, '#fbbf24');
  // Rostro sombrío + ojos carmesí
  drawAt(17, 9 + hover, 14, 7, '#020617');
  drawAt(19, 11 + hover, 3, 2, '#ef4444');
  drawAt(26, 11 + hover, 3, 2, '#ef4444');
  drawAt(20, 11 + hover, 1, 1, '#fecaca');
  drawAt(27, 11 + hover, 1, 1, '#fecaca');
}

function drawStoneTile(
  ctx: CanvasRenderingContext2D,
  isLeftEdge: boolean,
  isRightEdge: boolean
): void {
  // Base 24x24 pixel art
  ctx.fillStyle = '#181312';
  ctx.fillRect(0, 0, 24, 24);

  // Bisel superior iluminado
  ctx.fillStyle = '#6b5545';
  ctx.fillRect(isLeftEdge ? 2 : 0, 1, isLeftEdge || isRightEdge ? 22 : 24, 3);
  ctx.fillStyle = '#8b715c';
  ctx.fillRect(isLeftEdge ? 3 : 0, 1, isLeftEdge || isRightEdge ? 20 : 24, 1);

  // Bloques de piedra asimétricos
  ctx.fillStyle = '#3f312b';
  ctx.fillRect(1, 5, 10, 7);
  ctx.fillRect(12, 5, 11, 7);
  ctx.fillRect(1, 13, 14, 8);
  ctx.fillRect(16, 13, 7, 8);

  // Luces en ladrillos
  ctx.fillStyle = '#534139';
  ctx.fillRect(2, 6, 8, 2);
  ctx.fillRect(13, 6, 9, 2);
  ctx.fillRect(2, 14, 12, 2);

  // Musgo pixelado
  ctx.fillStyle = '#2d5a36';
  ctx.fillRect(3, 2, 5, 3);
  ctx.fillRect(15, 2, 4, 2);
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(4, 2, 2, 1);
  ctx.fillRect(16, 2, 2, 1);

  // Sombra inferior
  ctx.fillStyle = '#110d0c';
  ctx.fillRect(0, 21, 24, 3);

  if (isLeftEdge) {
    ctx.fillStyle = '#110d0c';
    ctx.fillRect(0, 0, 2, 24);
  }
  if (isRightEdge) {
    ctx.fillStyle = '#110d0c';
    ctx.fillRect(22, 0, 2, 24);
  }
}

export function generateGameTextures(scene: Phaser.Scene): void {
  // 1. Caballero (6 frames de 48x56)
  if (!scene.textures.exists('knight_sheet')) {
    const tex = scene.textures.createCanvas('knight_sheet', 48 * 6, 56);
    if (tex) {
      const ctx = tex.getContext();
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 48 * 6, 56);
      for (let i = 0; i < 6; i++) {
        drawKnightFrame(ctx, i, i * 48);
        tex.add(i, 0, i * 48, 0, 48, 56);
      }
      tex.refresh();
    }
  }
  if (!scene.anims.exists('knight_idle')) {
    scene.anims.create({
      key: 'knight_idle',
      frames: [
        { key: 'knight_sheet', frame: 0 },
        { key: 'knight_sheet', frame: 1 }
      ],
      frameRate: 3,
      repeat: -1
    });
    scene.anims.create({
      key: 'knight_run',
      frames: [
        { key: 'knight_sheet', frame: 1 },
        { key: 'knight_sheet', frame: 2 },
        { key: 'knight_sheet', frame: 3 },
        { key: 'knight_sheet', frame: 2 }
      ],
      frameRate: 10,
      repeat: -1
    });
    scene.anims.create({
      key: 'knight_jump',
      frames: [{ key: 'knight_sheet', frame: 4 }],
      frameRate: 4,
      repeat: -1
    });
    scene.anims.create({
      key: 'knight_attack',
      frames: [{ key: 'knight_sheet', frame: 5 }],
      frameRate: 12,
      repeat: 0
    });
    scene.anims.create({
      key: 'knight_block',
      frames: [{ key: 'knight_sheet', frame: 0 }],
      frameRate: 4,
      repeat: -1
    });
  }

  // 2. Enemigo centinela (4 frames de 44x48)
  if (!scene.textures.exists('enemy_sheet')) {
    const tex = scene.textures.createCanvas('enemy_sheet', 44 * 4, 48);
    if (tex) {
      const ctx = tex.getContext();
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 44 * 4, 48);
      for (let i = 0; i < 4; i++) {
        drawEnemyFrame(ctx, i, i * 44);
        tex.add(i, 0, i * 44, 0, 44, 48);
      }
      tex.refresh();
    }
  }
  if (!scene.anims.exists('enemy_walk')) {
    scene.anims.create({
      key: 'enemy_walk',
      frames: [0, 1, 2, 3].map((f) => ({ key: 'enemy_sheet', frame: f })),
      frameRate: 7,
      repeat: -1
    });
  }

  // 3. Jefe Guardián del Huáscar (4 frames de 96x104)
  if (!scene.textures.exists('boss_sheet')) {
    const tex = scene.textures.createCanvas('boss_sheet', 96 * 4, 104);
    if (tex) {
      const ctx = tex.getContext();
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 96 * 4, 104);
      for (let i = 0; i < 4; i++) {
        drawBossFrame(ctx, i, i * 96);
        tex.add(i, 0, i * 96, 0, 96, 104);
      }
      tex.refresh();
    }
  }
  if (!scene.anims.exists('boss_hover')) {
    scene.anims.create({
      key: 'boss_hover',
      frames: [0, 1, 2, 3].map((f) => ({ key: 'boss_sheet', frame: f })),
      frameRate: 6,
      repeat: -1
    });
  }

  // 4. Tileset 3 piezas (24x24) + suelo principal (64x40)
  drawCanvasTex(scene, 'plat_left', 24, 24, (ctx) => drawStoneTile(ctx, true, false));
  drawCanvasTex(scene, 'plat_mid', 24, 24, (ctx) => drawStoneTile(ctx, false, false));
  drawCanvasTex(scene, 'plat_right', 24, 24, (ctx) => drawStoneTile(ctx, false, true));

  drawCanvasTex(scene, 'floor_tile', 64, 40, (ctx) => {
    ctx.fillStyle = '#181211';
    ctx.fillRect(0, 0, 64, 40);
    ctx.fillStyle = '#6b5545';
    ctx.fillRect(0, 0, 64, 5);
    ctx.fillStyle = '#8b715c';
    ctx.fillRect(0, 0, 64, 2);
    // Ladrillos variados
    const blocks = [
      [1, 7, 19, 10],
      [22, 7, 20, 10],
      [44, 7, 19, 10],
      [0, 19, 12, 10],
      [14, 19, 22, 10],
      [38, 19, 25, 10],
      [2, 31, 26, 8],
      [30, 31, 32, 8]
    ];
    for (const [x, y, w, h] of blocks) {
      ctx.fillStyle = '#382b26';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#4c3b34';
      ctx.fillRect(x + 1, y + 1, w - 2, 2);
    }
    ctx.fillStyle = '#2d5a36';
    ctx.fillRect(8, 2, 7, 3);
    ctx.fillRect(42, 2, 9, 3);
  });

  // 5. Puertas de arco de piedra (normal y jefe)
  drawCanvasTex(scene, 'door', 48, 74, (ctx) => {
    px(ctx, 2, 2, 20, 35, '#1c1512');
    px(ctx, 3, 3, 18, 33, '#574235');
    px(ctx, 5, 5, 14, 31, '#2b1d16');
    px(ctx, 6, 7, 12, 29, '#3d281c');
    // Planchas y remaches
    px(ctx, 6, 14, 12, 2, '#1f2937');
    px(ctx, 6, 26, 12, 2, '#1f2937');
    px(ctx, 11, 3, 2, 3, '#fbbf24');
    px(ctx, 15, 20, 2, 2, '#fbbf24');
  });

  drawCanvasTex(scene, 'door_boss', 52, 78, (ctx) => {
    px(ctx, 2, 2, 22, 37, '#1c0f12');
    px(ctx, 3, 3, 20, 35, '#7f1d1d');
    px(ctx, 6, 6, 14, 32, '#290c10');
    px(ctx, 7, 8, 12, 30, '#450a0a');
    px(ctx, 11, 4, 4, 3, '#fbbf24');
    px(ctx, 10, 17, 6, 6, '#38bdf8');
    px(ctx, 12, 19, 2, 2, '#e0f2fe');
  });

  // 6. Pedestal de códice
  drawCanvasTex(scene, 'codex_pedestal', 38, 48, (ctx) => {
    px(ctx, 4, 11, 11, 13, '#334155');
    px(ctx, 5, 12, 9, 11, '#475569');
    px(ctx, 2, 9, 15, 3, '#64748b');
    // Pergamino abierto brillante
    px(ctx, 4, 2, 11, 7, '#d97706');
    px(ctx, 5, 3, 9, 5, '#fef3c7');
    px(ctx, 9, 3, 1, 5, '#b45309');
    px(ctx, 6, 4, 2, 1, '#38bdf8');
    px(ctx, 11, 5, 2, 1, '#38bdf8');
  });

  // 7. Antorchas OFF / ON
  drawCanvasTex(scene, 'torch_off', 36, 56, (ctx) => {
    px(ctx, 7, 10, 4, 18, '#27272a');
    px(ctx, 8, 10, 2, 18, '#52525b');
    px(ctx, 4, 7, 10, 4, '#18181b');
    px(ctx, 5, 8, 8, 2, '#3f3f46');
  });

  drawCanvasTex(scene, 'torch_on', 36, 56, (ctx) => {
    px(ctx, 7, 10, 4, 18, '#27272a');
    px(ctx, 8, 10, 2, 18, '#71717a');
    px(ctx, 4, 7, 10, 4, '#78350f');
    px(ctx, 5, 8, 8, 2, '#b45309');
    px(ctx, 6, 5, 6, 3, '#f97316');
    px(ctx, 7, 6, 4, 2, '#fde047');
  });

  // 8. Estatuas andinas OFF / ON
  drawCanvasTex(scene, 'statue_off', 46, 64, (ctx) => {
    px(ctx, 3, 3, 17, 28, '#1c1917');
    px(ctx, 4, 4, 15, 26, '#44403c');
    px(ctx, 6, 6, 11, 8, '#57534e');
    px(ctx, 8, 16, 7, 10, '#292524');
  });

  drawCanvasTex(scene, 'statue_on', 46, 64, (ctx) => {
    px(ctx, 3, 3, 17, 28, '#0c4a6e');
    px(ctx, 4, 4, 15, 26, '#475569');
    px(ctx, 6, 6, 11, 8, '#64748b');
    px(ctx, 8, 16, 7, 10, '#0284c7');
    px(ctx, 10, 18, 3, 6, '#38bdf8');
  });

  // 9. Palanca
  drawCanvasTex(scene, 'lever', 36, 40, (ctx) => {
    px(ctx, 3, 14, 12, 6, '#292524');
    px(ctx, 4, 15, 10, 4, '#57534e');
    px(ctx, 8, 7, 2, 8, '#d97706');
    px(ctx, 10, 4, 3, 4, '#fbbf24');
    px(ctx, 11, 2, 4, 4, '#ef4444');
  });

  // 10. Cofres pixel-art
  const chestConfigs = [
    { key: 'chest_INTACTO', body: '#92400e', hi: '#b45309', trim: '#fbbf24' },
    { key: 'chest_AGRIETADO', body: '#475569', hi: '#64748b', trim: '#e2e8f0' },
    { key: 'chest_SELLADO', body: '#27272a', hi: '#3f3f46', trim: '#71717a' },
    { key: 'chest_ABIERTO', body: '#78350f', hi: '#92400e', trim: '#fde047' }
  ];
  for (const cfg of chestConfigs) {
    drawCanvasTex(scene, cfg.key, 48, 40, (ctx) => {
      px(ctx, 2, 5, 20, 14, '#110d0c');
      px(ctx, 3, 6, 18, 12, cfg.body);
      px(ctx, 3, 6, 18, 4, cfg.hi);
      px(ctx, 3, 10, 18, 2, cfg.trim);
      px(ctx, 10, 9, 4, 5, cfg.trim);
      px(ctx, 11, 11, 2, 2, '#110d0c');
    });
  }

  // 11. Piedra Reliquia ⊖, Proyectil y Orbe
  drawCanvasTex(scene, 'relic_stone', 32, 32, (ctx) => {
    px(ctx, 3, 3, 10, 10, '#0284c7');
    px(ctx, 4, 4, 8, 8, '#38bdf8');
    px(ctx, 5, 5, 6, 6, '#bae6fd');
    px(ctx, 4, 7, 8, 2, '#ffffff');
  });

  drawCanvasTex(scene, 'proj_enemy', 18, 18, (ctx) => {
    px(ctx, 2, 2, 5, 5, '#991b1b');
    px(ctx, 3, 3, 3, 3, '#ef4444');
    px(ctx, 4, 4, 1, 1, '#fef08a');
  });

  drawCanvasTex(scene, 'minigame_orb', 48, 48, (ctx) => {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.arc(24, 24, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  // 11b. NPC Cronista (38x50) y Vasija destructible (30x36)
  drawCanvasTex(scene, 'npc_cronista', 38, 50, (ctx) => {
    // Túnica de cronista andino-colonial
    px(ctx, 4, 9, 11, 16, '#1e1b4b');
    px(ctx, 5, 10, 9, 14, '#312e81');
    // Capucha y rostro
    px(ctx, 5, 2, 9, 8, '#1e1b4b');
    px(ctx, 6, 3, 7, 6, '#4338ca');
    px(ctx, 7, 5, 4, 3, '#fde68a');
    // Estola dorada y farol
    px(ctx, 8, 10, 2, 13, '#d97706');
    px(ctx, 14, 12, 3, 5, '#fbbf24');
    px(ctx, 15, 13, 1, 3, '#fef08a');
  });

  drawCanvasTex(scene, 'vase_intact', 30, 36, (ctx) => {
    px(ctx, 4, 2, 7, 3, '#78350f');
    px(ctx, 5, 2, 5, 2, '#d97706');
    px(ctx, 3, 5, 9, 11, '#7c2d12');
    px(ctx, 4, 6, 7, 9, '#b45309');
    px(ctx, 5, 7, 3, 4, '#ea580c');
    px(ctx, 4, 9, 7, 2, '#fbbf24');
    px(ctx, 4, 16, 7, 2, '#451a03');
  });

  drawCanvasTex(scene, 'heart_pickup', 22, 22, (ctx) => {
    px(ctx, 2, 2, 3, 2, '#7f1d1d');
    px(ctx, 6, 2, 3, 2, '#7f1d1d');
    px(ctx, 1, 3, 9, 3, '#dc2626');
    px(ctx, 2, 6, 7, 2, '#ef4444');
    px(ctx, 3, 8, 5, 1, '#b91c1c');
    px(ctx, 4, 9, 3, 1, '#991b1b');
    px(ctx, 5, 10, 1, 1, '#7f1d1d');
    px(ctx, 3, 3, 2, 2, '#fecaca');
  });

  // Registrar animaciones de los spritesheets PNG si fueron cargados en preload()
  if (scene.textures.exists('knight_png') && !scene.anims.exists('knight_png_idle')) {
    scene.anims.create({
      key: 'knight_png_idle',
      frames: [
        { key: 'knight_png', frame: 0 },
        { key: 'knight_png', frame: 1 }
      ],
      frameRate: 3,
      repeat: -1
    });
    scene.anims.create({
      key: 'knight_png_run',
      frames: [
        { key: 'knight_png', frame: 1 },
        { key: 'knight_png', frame: 2 },
        { key: 'knight_png', frame: 3 },
        { key: 'knight_png', frame: 2 }
      ],
      frameRate: 10,
      repeat: -1
    });
    scene.anims.create({
      key: 'knight_png_jump',
      frames: [{ key: 'knight_png', frame: 4 }],
      frameRate: 4,
      repeat: -1
    });
    scene.anims.create({
      key: 'knight_png_attack',
      frames: [{ key: 'knight_png', frame: 5 }],
      frameRate: 12,
      repeat: 0
    });
    scene.anims.create({
      key: 'knight_png_block',
      frames: [{ key: 'knight_png', frame: 0 }],
      frameRate: 4,
      repeat: -1
    });
  }

  if (scene.textures.exists('melee_png') && !scene.anims.exists('melee_png_walk')) {
    scene.anims.create({
      key: 'melee_png_walk',
      frames: [0, 1, 2, 3].map((f) => ({ key: 'melee_png', frame: f })),
      frameRate: 7,
      repeat: -1
    });
  }

  if (scene.textures.exists('ranged_png') && !scene.anims.exists('ranged_png_walk')) {
    scene.anims.create({
      key: 'ranged_png_walk',
      frames: [0, 1, 2, 3].map((f) => ({ key: 'ranged_png', frame: f })),
      frameRate: 7,
      repeat: -1
    });
  }

  if (scene.textures.exists('boss_png') && !scene.anims.exists('boss_png_hover')) {
    scene.anims.create({
      key: 'boss_png_hover',
      frames: [0, 1, 2, 3].map((f) => ({ key: 'boss_png', frame: f })),
      frameRate: 6,
      repeat: -1
    });
  }

  // 12. Texturas de iluminación, sombra, polvo y viñeta
  drawCanvasTex(scene, 'light_glow', 128, 128, (ctx) => {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 220, 140, 0.75)');
    grad.addColorStop(0.45, 'rgba(251, 146, 60, 0.28)');
    grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  });

  drawCanvasTex(scene, 'shadow_ellipse', 40, 12, (ctx) => {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(20, 6, 17, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  drawCanvasTex(scene, 'dust_puff', 12, 12, (ctx) => {
    ctx.fillStyle = 'rgba(226, 213, 195, 0.75)';
    ctx.fillRect(2, 4, 8, 6);
    ctx.fillRect(4, 2, 4, 8);
  });

  drawCanvasTex(scene, 'room_vignette', ROOM_W, ROOM_H, (ctx) => {
    const grad = ctx.createRadialGradient(
      ROOM_W / 2,
      ROOM_H / 2,
      ROOM_H * 0.36,
      ROOM_W / 2,
      ROOM_H / 2,
      ROOM_W * 0.65
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(8,6,8,0.62)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  });

  // 13. Glifos abstractos (38x38)
  for (const glyph of GLYPH_LIBRARY) {
    const texKey = `glyph_${glyph.id}`;
    drawCanvasTex(scene, texKey, 38, 38, (ctx) => {
      ctx.fillStyle = 'rgba(17, 13, 16, 0.92)';
      ctx.beginPath();
      ctx.roundRect(1, 1, 36, 36, 6);
      ctx.fill();
      ctx.strokeStyle = '#8c6a43';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.translate(3, 3);
      ctx.strokeStyle = glyph.color;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const path = new Path2D(glyph.svgPath);
      ctx.stroke(path);
      ctx.restore();
    });
  }
}
