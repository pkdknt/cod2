/**
 * Fast, anti-aliased ID photo processor:
 * - Auto-detects blue vs white background from image borders.
 * - Flood-fills connected background pixels so face, hair, eyes, neck & clothes stay 100% intact.
 * - Applies smooth alpha feathering + blue-spill decontamination (zero jagged edges).
 * - Renders crisp vector outfits (Nam/Nữ sơ mi, Vest, Áo dài) at high DPI.
 */

export type BgMode = 'auto' | 'keep' | 'force_white';
export type OutfitType = 'none' | 'male_shirt' | 'male_shirt_tie' | 'male_suit' | 'female_shirt' | 'female_suit' | 'ao_dai';

export interface OutfitConfig {
  type: OutfitType;
  color: string;
  tieColor: string;
  scale: number;   // 0.6 .. 1.6
  offsetX: number; // -0.3 .. 0.3 of canvas width
  offsetY: number; // -0.3 .. 0.3 of canvas height
}

export interface PhotoAdjustments {
  zoom: number;    // 0.8 .. 2.2
  panX: number;    // -0.5 .. 0.5
  panY: number;    // -0.5 .. 0.5
  brightness: number; // 85 .. 125
  contrast: number;   // 85 .. 125
}

export interface BgAnalysis {
  detected: 'white' | 'blue' | 'other';
  shouldRemove: boolean;
  keyR: number;
  keyG: number;
  keyB: number;
}

/** Sample top/side border pixels to classify background color. */
export function analyzeBackground(imgData: ImageData): BgAnalysis {
  const { width, height, data } = imgData;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;

  const samplePoint = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    sumR += data[idx];
    sumG += data[idx + 1];
    sumB += data[idx + 2];
    count++;
  };

  // Sample top edge & upper left/right corners
  const stepX = Math.max(1, Math.floor(width / 24));
  for (let x = 0; x < width; x += stepX) {
    samplePoint(x, 2);
    samplePoint(x, Math.min(height - 1, 6));
  }
  const stepY = Math.max(1, Math.floor((height * 0.4) / 12));
  for (let y = 0; y < Math.floor(height * 0.4); y += stepY) {
    samplePoint(2, y);
    samplePoint(width - 3, y);
  }

  const r = sumR / count;
  const g = sumG / count;
  const b = sumB / count;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const sat = maxC - minC;

  // Already white/near-white studio background -> do not alter
  if (minC >= 210 && sat <= 28) {
    return { detected: 'white', shouldRemove: false, keyR: r, keyG: g, keyB: b };
  }

  // Blue / cyan / green studio backdrop
  if ((b > r + 15 || g > r + 15) && sat >= 18) {
    return { detected: 'blue', shouldRemove: true, keyR: r, keyG: g, keyB: b };
  }

  return { detected: 'other', shouldRemove: false, keyR: r, keyG: g, keyB: b };
}

/**
 * Connected flood-fill + soft alpha matte + blue-spill removal.
 * Preserves face, hair, eyes, and neck completely without jagged edges.
 */
export function removeBackgroundToWhite(
  sourceCanvas: HTMLCanvasElement,
  analysis: BgAnalysis,
  tolerance = 48
): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(sourceCanvas, 0, 0);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const n = w * h;

  const { keyR, keyG, keyB } = analysis;
  const hardDist = tolerance;
  const softDist = tolerance + 34;

  // Color distance weighted for studio backdrops
  const colorDist = (i: number) => {
    const idx = i * 4;
    const dr = d[idx] - keyR;
    const dg = d[idx + 1] - keyG;
    const db = d[idx + 2] - keyB;
    return Math.sqrt(dr * dr * 0.35 + dg * dg * 0.35 + db * db * 0.55);
  };

  // BFS flood-fill from top, left, right borders so interior pixels (eyes, shirt) are never touched
  const visited = new Uint8Array(n);
  const bgMask = new Uint8Array(n); // 1 = connected background region
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;

  const enqueue = (idx: number) => {
    if (visited[idx]) return;
    visited[idx] = 1;
    if (colorDist(idx) <= softDist) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueue(x);
  }
  for (let y = 0; y < Math.floor(h * 0.85); y++) {
    enqueue(y * w);
    enqueue(y * w + (w - 1));
  }

  while (head < tail) {
    const cur = queue[head++];
    const x = cur % w;
    const y = (cur - x) / w;
    if (x > 0) enqueue(cur - 1);
    if (x < w - 1) enqueue(cur + 1);
    if (y > 0) enqueue(cur - w);
    if (y < h - 1) enqueue(cur + w);
  }

  // Compute smooth alpha (0 = pure white bg, 255 = pure foreground)
  const alpha = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (!bgMask[i]) {
      alpha[i] = 1;
    } else {
      const dist = colorDist(i);
      if (dist <= hardDist) {
        alpha[i] = 0;
      } else {
        const t = (dist - hardDist) / (softDist - hardDist);
        // Smoothstep for anti-aliased edge
        alpha[i] = t * t * (3 - 2 * t);
      }
    }
  }

  // 3x3 gentle feather on transition pixels (eliminates jaggedness / răng cưa)
  const smoothed = new Float32Array(alpha);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const a = alpha[i];
      if (a > 0 && a < 1) {
        const avg =
          (alpha[i - w - 1] +
            alpha[i - w] * 2 +
            alpha[i - w + 1] +
            alpha[i - 1] * 2 +
            a * 4 +
            alpha[i + 1] * 2 +
            alpha[i + w - 1] +
            alpha[i + w] * 2 +
            alpha[i + w + 1]) /
          16;
        smoothed[i] = avg;
      }
    }
  }

  // Composite onto pure white (#FFFFFF) + despill blue halo on edge pixels
  for (let i = 0; i < n; i++) {
    const a = smoothed[i];
    if (a >= 0.995) continue;
    const idx = i * 4;
    let r = d[idx];
    let g = d[idx + 1];
    let b = d[idx + 2];

    // Blue-spill suppression along hair/shoulder edges
    if (a > 0.05 && b > Math.max(r, g)) {
      const excess = b - Math.max(r, g);
      b = Math.max(0, b - excess * (1 - a) * 0.85);
    }

    d[idx] = Math.round(r * a + 255 * (1 - a));
    d[idx + 1] = Math.round(g * a + 255 * (1 - a));
    d[idx + 2] = Math.round(b * a + 255 * (1 - a));
    d[idx + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

function shadeHex(hex: string, percent: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const amt = Math.round(2.55 * percent);
  const R = Math.min(255, Math.max(0, (num >> 16) + amt));
  const G = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amt));
  const B = Math.min(255, Math.max(0, (num & 0x0000ff) + amt));
  return `#${((1 << 24) + (R << 16) + (G << 8) + B).toString(16).slice(1)}`;
}

/** Draw crisp vector outfit centered around neck/shoulder coordinates. */
export function drawOutfitOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  outfit: OutfitConfig
) {
  if (outfit.type === 'none') return;

  const baseColor = outfit.color || '#ffffff';
  const darkShade = shadeHex(baseColor, -14);
  const borderShade = shadeHex(baseColor, -28);
  const tieColor = outfit.tieColor || '#1e3a8a';

  ctx.save();
  // Anchor outfit at chest/neck center (x=50%, y=72% of photo height)
  const cx = w * (0.5 + outfit.offsetX);
  const cy = h * (0.72 + outfit.offsetY);
  const s = (w / 300) * outfit.scale;

  ctx.translate(cx, cy);
  ctx.scale(s, s);

  if (outfit.type === 'male_shirt' || outfit.type === 'male_shirt_tie') {
    // Shoulders & torso
    ctx.beginPath();
    ctx.moveTo(-190, 140);
    ctx.lineTo(-165, -20);
    ctx.quadraticCurveTo(-110, -45, -48, -56);
    ctx.lineTo(0, -14);
    ctx.lineTo(48, -56);
    ctx.quadraticCurveTo(110, -45, 165, -20);
    ctx.lineTo(190, 140);
    ctx.closePath();
    ctx.fillStyle = baseColor;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = borderShade;
    ctx.stroke();

    // Button placket
    ctx.fillStyle = darkShade;
    ctx.fillRect(-5, -14, 10, 154);

    // Optional Tie
    if (outfit.type === 'male_shirt_tie') {
      ctx.beginPath();
      ctx.moveTo(-14, -18);
      ctx.lineTo(14, -18);
      ctx.lineTo(9, 4);
      ctx.lineTo(-9, 4);
      ctx.closePath();
      ctx.fillStyle = tieColor;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-9, 4);
      ctx.lineTo(9, 4);
      ctx.lineTo(17, 130);
      ctx.lineTo(0, 145);
      ctx.lineTo(-17, 130);
      ctx.closePath();
      ctx.fillStyle = tieColor;
      ctx.fill();
      ctx.strokeStyle = shadeHex(tieColor, -18);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Crisp left & right shirt collar flaps
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 48, -58);
      ctx.lineTo(dir * 58, -14);
      ctx.lineTo(dir * 10, -4);
      ctx.lineTo(0, -22);
      ctx.closePath();
      ctx.fillStyle = shadeHex(baseColor, 4);
      ctx.fill();
      ctx.strokeStyle = borderShade;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  } else if (outfit.type === 'male_suit') {
    const suitColor = baseColor === '#ffffff' ? '#1e293b' : baseColor;
    const suitDark = shadeHex(suitColor, -12);

    // Inner white shirt
    ctx.beginPath();
    ctx.moveTo(-55, -55);
    ctx.lineTo(55, -55);
    ctx.lineTo(40, 140);
    ctx.lineTo(-40, 140);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Tie
    ctx.beginPath();
    ctx.moveTo(-11, -20);
    ctx.lineTo(11, -20);
    ctx.lineTo(15, 130);
    ctx.lineTo(-15, 130);
    ctx.closePath();
    ctx.fillStyle = tieColor;
    ctx.fill();

    // Suit jacket body
    ctx.beginPath();
    ctx.moveTo(-195, 145);
    ctx.lineTo(-170, -22);
    ctx.quadraticCurveTo(-115, -48, -48, -58);
    ctx.lineTo(-16, 125);
    ctx.lineTo(0, 145);
    ctx.lineTo(16, 125);
    ctx.lineTo(48, -58);
    ctx.quadraticCurveTo(115, -48, 170, -22);
    ctx.lineTo(195, 145);
    ctx.closePath();
    ctx.fillStyle = suitColor;
    ctx.fill();

    // Jacket lapels
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 48, -58);
      ctx.lineTo(dir * 66, -6);
      ctx.lineTo(dir * 44, 10);
      ctx.lineTo(dir * 52, 22);
      ctx.lineTo(dir * 16, 125);
      ctx.closePath();
      ctx.fillStyle = suitDark;
      ctx.fill();
      ctx.strokeStyle = shadeHex(suitColor, -22);
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Shirt collar
      ctx.beginPath();
      ctx.moveTo(dir * 42, -58);
      ctx.lineTo(dir * 46, -18);
      ctx.lineTo(0, -22);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.stroke();
    }
  } else if (outfit.type === 'female_shirt') {
    // Slimmer feminine shoulders + neat open V-collar
    ctx.beginPath();
    ctx.moveTo(-175, 140);
    ctx.lineTo(-150, -18);
    ctx.quadraticCurveTo(-98, -44, -42, -54);
    ctx.lineTo(0, 6);
    ctx.lineTo(42, -54);
    ctx.quadraticCurveTo(98, -44, 150, -18);
    ctx.lineTo(175, 140);
    ctx.closePath();
    ctx.fillStyle = baseColor;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = borderShade;
    ctx.stroke();

    // Soft collar lapels
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 42, -55);
      ctx.lineTo(dir * 56, -8);
      ctx.lineTo(dir * 6, 10);
      ctx.lineTo(0, 2);
      ctx.closePath();
      ctx.fillStyle = shadeHex(baseColor, 5);
      ctx.fill();
      ctx.strokeStyle = borderShade;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Placket line
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 140);
    ctx.strokeStyle = borderShade;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (outfit.type === 'female_suit') {
    const suitColor = baseColor === '#ffffff' ? '#1e293b' : baseColor;
    const suitDark = shadeHex(suitColor, -12);

    // Inner white blouse
    ctx.beginPath();
    ctx.moveTo(-46, -54);
    ctx.lineTo(46, -54);
    ctx.lineTo(36, 140);
    ctx.lineTo(-36, 140);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Blazer
    ctx.beginPath();
    ctx.moveTo(-180, 145);
    ctx.lineTo(-154, -20);
    ctx.quadraticCurveTo(-102, -46, -42, -55);
    ctx.lineTo(-10, 140);
    ctx.lineTo(10, 140);
    ctx.lineTo(42, -55);
    ctx.quadraticCurveTo(102, -46, 154, -20);
    ctx.lineTo(180, 145);
    ctx.closePath();
    ctx.fillStyle = suitColor;
    ctx.fill();

    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 42, -55);
      ctx.lineTo(dir * 58, 0);
      ctx.lineTo(dir * 10, 130);
      ctx.closePath();
      ctx.fillStyle = suitDark;
      ctx.fill();
      ctx.strokeStyle = shadeHex(suitColor, -20);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  } else if (outfit.type === 'ao_dai') {
    // Traditional Áo dài: stand-up mandarin collar (cổ trụ) + raglan seams
    ctx.beginPath();
    ctx.moveTo(-175, 145);
    ctx.lineTo(-150, -20);
    ctx.quadraticCurveTo(-96, -46, -40, -56);
    ctx.lineTo(40, -56);
    ctx.quadraticCurveTo(96, -46, 150, -20);
    ctx.lineTo(175, 145);
    ctx.closePath();
    ctx.fillStyle = baseColor;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = borderShade;
    ctx.stroke();

    // Raglan seams from collar to armpit
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 40, -52);
      ctx.quadraticCurveTo(dir * 75, 10, dir * 102, 85);
      ctx.strokeStyle = borderShade;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Mandarin stand-up collar (cổ trụ 2.5cm)
    ctx.beginPath();
    ctx.moveTo(-40, -56);
    ctx.quadraticCurveTo(0, -44, 40, -56);
    ctx.lineTo(38, -74);
    ctx.quadraticCurveTo(0, -64, -38, -74);
    ctx.closePath();
    ctx.fillStyle = shadeHex(baseColor, 4);
    ctx.fill();
    ctx.strokeStyle = borderShade;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  ctx.restore();
}
