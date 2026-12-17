/* ==========================================================================
   AU.TextureFactory —— 程序化星球纹理（不依赖任何图片资源）
   --------------------------------------------------------------------------
   · 以球面方向向量采样 3D value-noise，避免等距柱状投影的接缝
   · 按星球类型生成：ocean / gas / terra / ice / rock
   · 额外生成城市灯光自发光贴图与云层 alpha 贴图
   · 同一 id 只生成一次，材质与几何体全部复用
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  /* ---------- 3D value noise ---------- */
  function hash3(x, y, z, seed) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) + Math.imul(seed, 2654435761);
    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function fade(t) { return t * t * (3 - 2 * t); }
  function noise3(x, y, z, seed) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
    const c000 = hash3(xi, yi, zi, seed), c100 = hash3(xi + 1, yi, zi, seed);
    const c010 = hash3(xi, yi + 1, zi, seed), c110 = hash3(xi + 1, yi + 1, zi, seed);
    const c001 = hash3(xi, yi, zi + 1, seed), c101 = hash3(xi + 1, yi, zi + 1, seed);
    const c011 = hash3(xi, yi + 1, zi + 1, seed), c111 = hash3(xi + 1, yi + 1, zi + 1, seed);
    const x00 = c000 + (c100 - c000) * xf, x10 = c010 + (c110 - c010) * xf;
    const x01 = c001 + (c101 - c001) * xf, x11 = c011 + (c111 - c011) * xf;
    const y0 = x00 + (x10 - x00) * yf, y1 = x01 + (x11 - x01) * yf;
    return y0 + (y1 - y0) * zf;
  }
  function fbm3(x, y, z, seed, octaves) {
    let amp = 0.5, freq = 1, sum = 0, norm = 0;
    const oct = octaves || 3;
    for (let i = 0; i < oct; i++) {
      sum += amp * noise3(x * freq, y * freq, z * freq, seed + i * 1013);
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return sum / norm;
  }
  function ridged(n) { return 1 - Math.abs(n * 2 - 1); }

  function hexRgb(hex) {
    const h = hex.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function mix(a, b, t) {
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t
    ];
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function makeCanvas(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    return canvas;
  }

  const CHUNK_ROWS = 32;
  const yieldToMain = () => new Promise((resolve) => setTimeout(resolve, 0));

  /* ---------- 主纹理绘制 ---------- */
  async function paintSurface(def) {
    const w = def.texture.size || 1024;
    const h = w / 2;
    const type = def.texture.type;
    const seed = def.texture.seed;
    const p = def.texture.palette.map(hexRgb);
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(w, h);
    const data = image.data;

    const hasLights = !!def.texture.cityLights;
    let cityCanvas;
    let cityCtx;
    let cityImage = null;
    let cityData = null;
    if (hasLights) {
      cityCanvas = makeCanvas(w, h);
      cityCtx = cityCanvas.getContext('2d');
      cityImage = cityCtx.createImageData(w, h);
      cityData = cityImage.data;
    } else {
      // 无城市灯光时用 1×1 黑色贴图占位，省掉整张全尺寸画布的计算
      cityCanvas = makeCanvas(1, 1);
      cityCtx = cityCanvas.getContext('2d');
      cityCtx.fillStyle = '#000';
      cityCtx.fillRect(0, 0, 1, 1);
    }

    const seedOff = seed * 0.173;

    for (let y = 0; y < h; y++) {
      const lat = (0.5 - (y + 0.5) / h) * Math.PI;
      const cosLat = Math.cos(lat);
      const sinLat = Math.sin(lat);
      for (let x = 0; x < w; x++) {
        const lon = ((x + 0.5) / w) * Math.PI * 2;
        const dx = cosLat * Math.cos(lon);
        const dy = sinLat;
        const dz = cosLat * Math.sin(lon);

        const n = fbm3(dx * 2.4 + seedOff, dy * 2.4 - seedOff, dz * 2.4 + seedOff, seed, 3);
        const n2 = fbm3(dx * 7.5 - seedOff, dy * 7.5 + seedOff, dz * 7.5, seed + 71, 2);
        const n3 = fbm3(dx * 15 + 3.1, dy * 15, dz * 15 - 2.0, seed + 211, 1);

        let col;
        let land = false;

        if (type === 'ocean') {
          const ice = Math.abs(sinLat);
          const coast = 0.505 + (n2 - 0.5) * 0.05;
          if (n > coast + 0.035) {
            land = true;
            const t = clamp01((n - coast - 0.035) / 0.32);
            col = mix(p[3], p[4], t);
            col = mix(col, p[4], clamp01((n3 - 0.55) * 1.6) * 0.5);
          } else if (n > coast) {
            col = p[1];
          } else {
            const depth = clamp01((coast - n) / 0.28);
            col = mix(p[0], p[2], 1 - depth);
          }
          if (ice > 0.86 + n2 * 0.05) {
            const t = clamp01((ice - 0.86) / 0.14);
            col = mix(col, p[5], t);
          }
        } else if (type === 'gas') {
          const warp = (n - 0.5) * 2.2 + (n2 - 0.5) * 0.9;
          const band = Math.sin(sinLat * 11 + warp * 2.0) * 0.5 + 0.5;
          const band2 = Math.sin(sinLat * 25 + warp * 3.0) * 0.5 + 0.5;
          col = mix(p[1], p[3], clamp01(band * 0.8 + band2 * 0.35));
          col = mix(p[0], col, clamp01(0.35 + n * 0.9));
          if (n2 > 0.72) col = mix(col, p[4], (n2 - 0.72) * 2.4);
          if (Math.abs(sinLat) > 0.93) col = mix(col, p[1], 0.5);
        } else if (type === 'terra') {
          const sea = 0.49;
          if (n > sea) {
            land = true;
            const t = clamp01((n - sea) / 0.35);
            col = mix(p[2], p[4], t);
            col = mix(col, p[3], clamp01((n2 - 0.45) * 1.3) * 0.45);
          } else {
            col = mix(p[0], p[1], clamp01(n / sea));
          }
          if (Math.abs(sinLat) > 0.9 + n2 * 0.04) col = mix(col, p[5], 0.8);
        } else if (type === 'ice') {
          const r = ridged(n2);
          const t = clamp01(n * 0.9 + 0.15);
          col = mix(p[0], p[3], t);
          col = mix(col, p[4], Math.pow(clamp01((n2 - 0.5) * 2), 2) * 0.65);
          if (r > 0.82) col = mix(col, p[2], 0.55);
          if (Math.abs(sinLat) > 0.82 + n * 0.08) col = mix(col, p[5], 0.85);
        } else {
          // rock
          const crater = n3 > 0.62 ? (n3 - 0.62) * 2.2 : 0;
          col = mix(p[1], p[3], clamp01(n * 1.2));
          col = mix(col, p[2], clamp01((n2 - 0.48) * 2) * 0.6);
          col = mix(col, p[0], clamp01(crater) * 0.7);
          col = mix(col, p[4], clamp01((n2 - 0.68) * 2.2) * 0.5);
        }

        // 细微颗粒 / 表面风化
        const grain = (hash3(x, y, 0, seed + 909) - 0.5) * 9;
        const i = (y * w + x) * 4;
        data[i] = clamp01((col[0] + grain) / 255) * 255;
        data[i + 1] = clamp01((col[1] + grain) / 255) * 255;
        data[i + 2] = clamp01((col[2] + grain) / 255) * 255;
        data[i + 3] = 255;

        // 城市灯光：仅大陆 + 极稀疏
        if (cityData) {
          let light = 0;
          if (land) {
            const cluster = fbm3(dx * 12 + 9.3, dy * 12, dz * 12 - 4.2, seed + 501, 2);
            if (cluster > 0.62 && hash3(x, y, 7, seed + 123) > 0.962) {
              light = (hash3(x, y, 11, seed) * 0.75 + 0.25) * clamp01((cluster - 0.62) * 3);
            }
          }
          cityData[i] = 150 * light + 20 * light;
          cityData[i + 1] = 235 * light;
          cityData[i + 2] = 255 * light;
          cityData[i + 3] = 255;
        }
      }
      if ((y + 1) % CHUNK_ROWS === 0) await yieldToMain();
    }

    ctx.putImageData(image, 0, 0);
    if (cityData) cityCtx.putImageData(cityImage, 0, 0);
    return { canvas, cityCanvas };
  }

  async function paintClouds(def) {
    const w = 384, h = 192;
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(w, h);
    const data = image.data;
    const seed = def.texture.seed + 317;
    const offset = seed * 0.21;
    for (let y = 0; y < h; y++) {
      const lat = (0.5 - (y + 0.5) / h) * Math.PI;
      const cosLat = Math.cos(lat), sinLat = Math.sin(lat);
      for (let x = 0; x < w; x++) {
        const lon = ((x + 0.5) / w) * Math.PI * 2;
        const dx = cosLat * Math.cos(lon), dy = sinLat, dz = cosLat * Math.sin(lon);
        const n = fbm3(dx * 3.4 + offset, dy * 6.5, dz * 3.4 - offset, seed, 3);
        const band = 0.55 + 0.45 * Math.sin(sinLat * 7.1);
        const a = clamp01((n - 0.53) * 3.2) * clamp01((band - 0.35) * 1.6);
        const i = (y * w + x) * 4;
        data[i] = 225;
        data[i + 1] = 245;
        data[i + 2] = 255;
        data[i + 3] = a * 210;
      }
      if ((y + 1) % CHUNK_ROWS === 0) await yieldToMain();
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  const cache = new Map();

  async function buildTexture(def) {
    // 贴图尺寸减半（512/384），配合分帧生成缩短启动耗时
    const big = def.texture.size || (def.size >= 2 ? 512 : 384);
    def.texture.size = big;
    const surf = await paintSurface(def);
    const map = U.canvasTexture(surf.canvas);
    map.wrapS = THREE.RepeatWrapping;
    const emissiveMap = U.canvasTexture(surf.cityCanvas);
    return {
      map,
      emissiveMap,
      clouds: def.texture.clouds ? U.canvasTexture(await paintClouds(def)) : null
    };
  }

  const factory = (AU.TextureFactory = {
    get(def) {
      if (!cache.has(def.id)) {
        const task = buildTexture(def).catch((error) => {
          cache.delete(def.id);
          throw error;
        });
        cache.set(def.id, task);
      }
      return cache.get(def.id);
    }
  });

  /** 额外预设：空间站太阳能板 // 环带 */
  factory.ringGradient = function (colorA, colorB) {
    const canvas = makeCanvas(256, 4);
    const ctx = canvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, colorA);
    g.addColorStop(0.35, colorB);
    g.addColorStop(0.62, colorA);
    g.addColorStop(0.8, colorB);
    g.addColorStop(1, colorA);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 4);
    return U.canvasTexture(canvas);
  };
})();
