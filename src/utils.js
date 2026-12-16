/* ==========================================================================
   AU.utils —— 通用数学 / 纹理 / DOM 小工具
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = (AU.utils = {});

  U.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.damp = (a, b, lambda, dt) => U.lerp(a, b, 1 - Math.exp(-lambda * dt));
  U.rand = (min, max) => min + Math.random() * (max - min);
  U.randInt = (min, max) => Math.floor(U.rand(min, max + 1));
  U.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  U.easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  U.TAU = Math.PI * 2;

  /** 确定性随机数（纹理生成用，刷新页面星球表面保持一致） */
  U.mulberry32 = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  U.formatNumber = function (n) {
    if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K';
    return Math.round(n).toLocaleString('en-US');
  };

  U.formatInt = (n) => Math.round(n).toLocaleString('en-US');

  U.el = function (tag, className, html) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (html != null) node.innerHTML = html;
    return node;
  };

  /** 数字平滑滚动：同一元素连续调用会自动接管上一次动画 */
  U.animateNumber = function (el, target, formatter, duration) {
    if (!el) return;
    const fmt = formatter || U.formatInt;
    const from = Number(el.__auValue != null ? el.__auValue : target);
    const to = Number(target);
    if (!isFinite(to)) return;
    if (el.__auRaf) cancelAnimationFrame(el.__auRaf);
    el.__auValue = to;
    if (duration === 0 || from === to) {
      el.textContent = fmt(to);
      return;
    }
    const start = performance.now();
    const dur = duration || 720;
    const step = (now) => {
      const t = U.clamp((now - start) / dur, 0, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = fmt(from + (to - from) * eased);
      if (t < 1) el.__auRaf = requestAnimationFrame(step);
      else el.__auRaf = null;
    };
    el.__auRaf = requestAnimationFrame(step);
  };

  let softTex = null;
  /** 柔光圆点纹理（粒子 / 光晕共用，只创建一次） */
  U.softDotTexture = function (size) {
    if (softTex) return softTex;
    const s = size || 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = s;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.25)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    softTex = new THREE.CanvasTexture(canvas);
    softTex.colorSpace = THREE.SRGBColorSpace;
    return softTex;
  };

  let flareTex = null;
  /** 横向镜头光晕纹理（核心 / 恒星使用） */
  U.flareTexture = function () {
    if (flareTex) return flareTex;
    const w = 256, h = 64;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.18, 'rgba(160,235,255,0.55)');
    g.addColorStop(0.5, 'rgba(60,160,255,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    flareTex = new THREE.CanvasTexture(canvas);
    flareTex.colorSpace = THREE.SRGBColorSpace;
    return flareTex;
  };

  U.canvasTexture = function (canvas, repeat) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    if (repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    return tex;
  };

  /** 把世界坐标投影到屏幕像素坐标 */
  U.project = function (vec3, camera, width, height) {
    const v = AU.utils.__tmpVec || (AU.utils.__tmpVec = new THREE.Vector3());
    v.copy(vec3).project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * width,
      y: (-v.y * 0.5 + 0.5) * height,
      z: v.z,
      visible: v.z > -1 && v.z < 1
    };
  };

  /** 线材质：统一 additive 发光观感 */
  U.glowLine = function (color, opacity) {
    return new THREE.LineBasicMaterial({
      color: color,
      transparent: true,
      opacity: opacity == null ? 0.25 : opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
  };

  U.disposeGroup = function (group) {
    group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      }
    });
  };

  /** 判断是否偏好降低动效（无障碍） */
  U.reducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
})();
