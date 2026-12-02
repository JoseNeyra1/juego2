import fs from 'node:fs';
import path from 'node:path';
import { Jimp, ResizeStrategy, intToRGBA, rgbaToInt } from 'jimp';

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k.startsWith('--')) {
      args[k.slice(2)] = argv[i + 1];
      i++;
    }
  }
  return args;
}

function colorDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function isChromaGreen(r, g, b) {
  return g > 110 && g > r * 1.28 && g > b * 1.28;
}

/**
 * Flood-fill desde los bordes + limpieza de verde chroma para quitar el fondo
 * sin dañar detalles internos oscuros de la armadura.
 */
function keyOutBackground(img) {
  const w = img.width;
  const h = img.height;
  const data = img.bitmap.data;

  // Color promedio de las 4 esquinas
  const corners = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3]
  ];
  let br = 0, bg = 0, bb = 0;
  for (const [cx, cy] of corners) {
    const idx = (cy * w + cx) * 4;
    br += data[idx];
    bg += data[idx + 1];
    bb += data[idx + 2];
  }
  br /= 4;
  bg /= 4;
  bb /= 4;

  const isBgPixel = (idx) => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const d = colorDist(r, g, b, br, bg, bb);
    return d < 78 || isChromaGreen(r, g, b);
  };

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const pushIfBg = (x, y) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    if (isBgPixel(p * 4)) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    data[p * 4 + 3] = 0;

    pushIfBg(x + 1, y);
    pushIfBg(x - 1, y);
    pushIfBg(x, y + 1);
    pushIfBg(x, y - 1);
  }

  // También limpiar bolsas internas cerradas de verde chroma puro (entre piernas/brazos)
  for (let p = 0; p < w * h; p++) {
    const idx = p * 4;
    if (data[idx + 3] === 0) continue;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    if (g > 145 && g > r * 1.45 && g > b * 1.45) {
      data[idx + 3] = 0;
    } else if (g > r + 24 && g > b + 24) {
      // Spill suppression en bordes
      data[idx + 1] = Math.round((r + b) / 2);
    }
  }
}

function getOpaqueBounds(img) {
  const w = img.width;
  const h = img.height;
  const data = img.bitmap.data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a > 128) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) return { x: 0, y: 0, w, h };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/**
 * Downscale por voto mayoritario por bloque hacia una cuadrícula 1x (con margen de 1px para el contorno).
 */
function majorityDownscale(img, bounds, gridW, gridH) {
  const data = img.bitmap.data;
  const imgW = img.width;

  const innerW = gridW - 2;
  const innerH = gridH - 2;
  const scale = Math.min(innerW / bounds.w, innerH / bounds.h);
  const targetW = Math.max(4, Math.round(bounds.w * scale));
  const targetH = Math.max(4, Math.round(bounds.h * scale));
  const offsetX = Math.floor((gridW - targetW) / 2);
  const offsetY = gridH - 1 - targetH; // Alineado al suelo

  const grid = Array.from({ length: gridH }, () => Array(gridW).fill(null));

  for (let gy = 0; gy < targetH; gy++) {
    const sy0 = bounds.y + Math.floor((gy / targetH) * bounds.h);
    const sy1 = Math.max(sy0 + 1, bounds.y + Math.floor(((gy + 1) / targetH) * bounds.h));

    for (let gx = 0; gx < targetW; gx++) {
      const sx0 = bounds.x + Math.floor((gx / targetW) * bounds.w);
      const sx1 = Math.max(sx0 + 1, bounds.x + Math.floor(((gx + 1) / targetW) * bounds.w));

      const bins = new Map();
      let opaqueCount = 0;
      let totalCount = 0;

      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          totalCount++;
          const idx = (sy * imgW + sx) * 4;
          if (data[idx + 3] < 128) continue;
          opaqueCount++;
          // Agrupar en cubos de 16 para voto mayoritario estable
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const key = `${r >> 4}_${g >> 4}_${b >> 4}`;
          const entry = bins.get(key) || { count: 0, sr: 0, sg: 0, sb: 0 };
          entry.count++;
          entry.sr += r;
          entry.sg += g;
          entry.sb += b;
          bins.set(key, entry);
        }
      }

      if (opaqueCount === 0 || opaqueCount / Math.max(1, totalCount) < 0.35) continue;

      let best = null;
      for (const entry of bins.values()) {
        if (!best || entry.count > best.count) best = entry;
      }
      if (best) {
        grid[offsetY + gy][offsetX + gx] = [
          Math.round(best.sr / best.count),
          Math.round(best.sg / best.count),
          Math.round(best.sb / best.count)
        ];
      }
    }
  }

  return grid;
}

/**
 * Cuantización por popularidad + distancia mínima (paleta cerrada estilo hibit)
 * + contorno automático de 1px derivado del tono más oscuro del sprite.
 */
function quantizeAndOutline(grid, maxColors) {
  const h = grid.length;
  const w = grid[0].length;
  const freq = new Map();

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = grid[y][x];
      if (!c) continue;
      const k = `${c[0] >> 3}_${c[1] >> 3}_${c[2] >> 3}`;
      const item = freq.get(k) || { count: 0, r: c[0], g: c[1], b: c[2] };
      item.count++;
      freq.set(k, item);
    }
  }

  const sorted = [...freq.values()].sort((a, b) => b.count - a.count);
  const palette = [];
  for (const cand of sorted) {
    if (palette.length >= maxColors) break;
    const tooClose = palette.some((p) => colorDist(p[0], p[1], p[2], cand.r, cand.g, cand.b) < 18);
    if (!tooClose || palette.length < 6) {
      palette.push([cand.r, cand.g, cand.b]);
    }
  }

  if (palette.length === 0) return grid;

  // Mapear cada celda al color más cercano de la paleta cerrada
  const out = Array.from({ length: h }, () => Array(w).fill(null));
  let darkest = palette[0];
  let darkestLum = 9999;

  for (const p of palette) {
    const lum = p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114;
    if (lum < darkestLum) {
      darkestLum = lum;
      darkest = p;
    }
  }

  const outlineColor = [
    Math.max(10, Math.round(darkest[0] * 0.45)),
    Math.max(8, Math.round(darkest[1] * 0.42)),
    Math.max(12, Math.round(darkest[2] * 0.48))
  ];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = grid[y][x];
      if (!c) continue;
      let best = palette[0];
      let bestD = Infinity;
      for (const p of palette) {
        const d = colorDist(c[0], c[1], c[2], p[0], p[1], p[2]);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      out[y][x] = best;
    }
  }

  // Contorno 1px en vecinos cardinales vacíos
  const withOutline = out.map((row) => [...row]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (out[y][x]) continue;
      const hasNeighbor =
        (y > 0 && out[y - 1][x]) ||
        (y < h - 1 && out[y + 1][x]) ||
        (x > 0 && out[y][x - 1]) ||
        (x < w - 1 && out[y][x + 1]);
      if (hasNeighbor) {
        withOutline[y][x] = outlineColor;
      }
    }
  }

  return withOutline;
}

function shiftRows(grid, dx, dy, minY = 0, maxY = grid.length - 1) {
  const h = grid.length;
  const w = grid[0].length;
  const res = Array.from({ length: h }, () => Array(w).fill(null));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = grid[y][x];
      if (!c) continue;
      const nx = x + (y >= minY && y <= maxY ? dx : 0);
      const ny = y + (y >= minY && y <= maxY ? dy : 0);
      if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
        res[ny][nx] = c;
      }
    }
  }
  return res;
}

function buildAnimatedFrames(baseGrid, frameCount, mode) {
  const h = baseGrid.length;
  const frames = [];

  for (let f = 0; f < frameCount; f++) {
    let g = baseGrid.map((row) => [...row]);

    if (mode === 'knight') {
      if (f === 1) {
        // Idle respiración: baja todo el torso manteniendo piernas firmes (sin huecos)
        const upper = shiftRows(baseGrid, 0, 1, 0, Math.floor(h * 0.72));
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < g[0].length; x++) {
            if (upper[y][x]) g[y][x] = upper[y][x];
          }
        }
      } else if (f === 2) {
        // Run stride A: inclina cuerpo hacia adelante y desplaza pies sin abrir brecha
        g = shiftRows(baseGrid, 1, 0, 0, Math.floor(h * 0.76));
        const legs = shiftRows(baseGrid, -1, 0, Math.floor(h * 0.76), h - 1);
        for (let y = Math.floor(h * 0.76); y < h; y++) g[y] = legs[y];
      } else if (f === 3) {
        // Run stride B
        g = shiftRows(baseGrid, 0, 0, 0, Math.floor(h * 0.76));
        const legs = shiftRows(baseGrid, 1, 0, Math.floor(h * 0.76), h - 1);
        for (let y = Math.floor(h * 0.76); y < h; y++) g[y] = legs[y];
      } else if (f === 4) {
        // Jump
        g = shiftRows(baseGrid, 0, -2, 0, h - 1);
      } else if (f === 5) {
        // Attack lunge: torso hacia adelante manteniendo base conectada
        const upper = shiftRows(baseGrid, 2, 0, 0, Math.floor(h * 0.74));
        for (let y = 0; y <= Math.floor(h * 0.74); y++) g[y] = upper[y];
      }
    } else if (mode === 'boss') {
      const dy = f === 1 ? -1 : f === 2 ? -2 : f === 3 ? -1 : 0;
      g = shiftRows(baseGrid, 0, dy, 0, h - 1);
    } else {
      // Melee / Ranged 4 frames walk sin cortes horizontales
      if (f === 1) {
        const legs = shiftRows(baseGrid, -1, 0, Math.floor(h * 0.78), h - 1);
        for (let y = Math.floor(h * 0.78); y < h; y++) g[y] = legs[y];
      } else if (f === 2) {
        const upper = shiftRows(baseGrid, 0, 1, 0, Math.floor(h * 0.70));
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < g[0].length; x++) {
            if (upper[y][x]) g[y][x] = upper[y][x];
          }
        }
      } else if (f === 3) {
        const legs = shiftRows(baseGrid, 1, 0, Math.floor(h * 0.78), h - 1);
        for (let y = Math.floor(h * 0.78); y < h; y++) g[y] = legs[y];
      }
    }

    frames.push(g);
  }
  return frames;
}

async function run() {
  const args = parseArgs(process.argv);
  const inPath = args.in;
  const outPath = args.out;
  const gridW = Number(args.w || 32);
  const gridH = Number(args.h || 32);
  const colors = Number(args.colors || 24);
  const frameCount = Number(args.frames || 4);
  const mode = args.mode || 'melee';
  const scaleOut = Number(args.scale || 2);

  if (!inPath || !outPath) {
    throw new Error('Uso: node tools/sprite-forge.mjs --in <imgPath> --out <pngPath> [--w 32 --h 32 --colors 24 --frames 6 --mode knight]');
  }

  const img = await Jimp.read(inPath);
  keyOutBackground(img);
  const bounds = getOpaqueBounds(img);
  const rawGrid = majorityDownscale(img, bounds, gridW, gridH);
  const cleanGrid = quantizeAndOutline(rawGrid, colors);
  const frames = buildAnimatedFrames(cleanGrid, frameCount, mode);

  const strip1x = new Jimp({ width: gridW * frameCount, height: gridH, color: 0x00000000 });
  const data = strip1x.bitmap.data;
  const totalW = strip1x.width;

  for (let f = 0; f < frameCount; f++) {
    const fg = frames[f];
    const ox = f * gridW;
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const c = fg[y][x];
        if (!c) continue;
        const idx = (y * totalW + (ox + x)) * 4;
        data[idx] = c[0];
        data[idx + 1] = c[1];
        data[idx + 2] = c[2];
        data[idx + 3] = 255;
      }
    }
  }

  if (scaleOut > 1) {
    strip1x.resize({
      w: strip1x.width * scaleOut,
      h: strip1x.height * scaleOut,
      mode: ResizeStrategy.NEAREST_NEIGHBOR
    });
  }

  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  await strip1x.write(outPath);

  console.log(
    `[sprite-forge] OK -> ${outPath} (${strip1x.width}x${strip1x.height}, ${frameCount} frames de ${gridW * scaleOut}x${gridH * scaleOut})`
  );
}

run().catch((err) => {
  console.error('[sprite-forge] ERROR:', err);
  process.exit(1);
});
