/* ==========================================================================
   AU.StarField —— 三层星空（近景 / 深空 / 星图尘埃）
   --------------------------------------------------------------------------
   · 每层一个 Points，单次 draw call
   · 自定义 ShaderMaterial 让每颗星有独立大小、颜色与闪烁相位
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  const VERT = `
    attribute float aSize;
    attribute float aPhase;
    attribute vec3 aColor;
    uniform float uTime;
    uniform float uPixelRatio;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      float twinkle = 0.72 + 0.28 * sin(uTime * 0.85 + aPhase * 6.2831);
      vColor = aColor * twinkle;
      vAlpha = 0.55 + 0.45 * twinkle;
      gl_PointSize = aSize * uPixelRatio * (260.0 / max(1.0, -mv.z));
    }
  `;

  const FRAG = `
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float d = length(uv);
      float core = smoothstep(0.5, 0.0, d);
      float glow = pow(core, 2.4);
      gl_FragColor = vec4(vColor * (0.6 + glow * 1.4), glow * vAlpha);
    }
  `;

  class StarField {
    constructor(scene) {
      this.group = new THREE.Group();
      this.group.name = 'StarField';
      this.layers = [];
      this.material = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });

      this.buildLayer(1900, 110, 260, 0.55, 2.1, 0.0016, [0.75, 0.88, 1.0], 0.16);
      this.buildLayer(2600, 280, 540, 0.9, 2.8, 0.0006, [0.62, 0.76, 1.0], 0.1);
      this.buildLayer(900, 34, 105, 0.5, 1.6, 0.0026, [0.35, 0.85, 1.0], 0.06, true);
      this.buildSpiral();

      scene.add(this.group);
      this.time = 0;
    }

    buildLayer(count, rMin, rMax, sizeMin, sizeMax, spin, tint, cyanChance, flat) {
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const sizes = new Float32Array(count);
      const phases = new Float32Array(count);
      const base = new THREE.Color();
      const warm = new THREE.Color(0xffd2a0);
      const cyan = new THREE.Color(0x63ecff);
      const white = new THREE.Color(0xeaf6ff);

      for (let i = 0; i < count; i++) {
        let x, y, z;
        if (flat) {
          const r = U.rand(rMin, rMax);
          const a = U.rand(0, U.TAU);
          x = Math.cos(a) * r;
          z = Math.sin(a) * r;
          y = U.rand(-9, 9) * (0.35 + Math.random() * 0.65);
        } else {
          const theta = Math.acos(U.rand(-1, 1));
          const phi = U.rand(0, U.TAU);
          const r = rMin + Math.pow(Math.random(), 0.65) * (rMax - rMin);
          x = r * Math.sin(theta) * Math.cos(phi);
          y = r * Math.cos(theta);
          z = r * Math.sin(theta) * Math.sin(phi);
        }
        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;

        const roll = Math.random();
        base.copy(white);
        if (roll < cyanChance) base.lerp(cyan, 0.85);
        else if (roll > 0.96) base.copy(warm);
        base.multiplyScalar(U.rand(0.55, 1.0));
        base.lerp(new THREE.Color(tint[0], tint[1], tint[2]), 0.16);
        colors[i * 3] = base.r;
        colors[i * 3 + 1] = base.g;
        colors[i * 3 + 2] = base.b;

        sizes[i] = U.rand(sizeMin, sizeMax);
        phases[i] = Math.random();
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

      const points = new THREE.Points(geo, this.material);
      points.frustumCulled = false;
      this.group.add(points);
      this.layers.push({ points: points, spin: spin, baseY: 0 });
    }

    /** 星图平面内的螺旋星尘：让星系不是空心的圆环，而是有纹理的星盘 */
    buildSpiral() {
      const count = 2000;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const sizes = new Float32Array(count);
      const phases = new Float32Array(count);
      const cool = new THREE.Color(0x2c6fbf);
      const cyan = new THREE.Color(0x5fe8ff);
      const c = new THREE.Color();

      for (let i = 0; i < count; i++) {
        const arm = i % 3;
        const t = Math.pow(Math.random(), 0.72);
        const r = 4.2 + t * 22.5;
        const spread = 0.25 + t * 1.65;
        const angle = arm * (U.TAU / 3) + t * 3.05 + U.rand(-0.24, 0.24);
        positions[i * 3] = Math.cos(angle) * r + U.rand(-spread, spread);
        positions[i * 3 + 1] = U.rand(-0.9, 0.9) * (0.3 + t);
        positions[i * 3 + 2] = Math.sin(angle) * r + U.rand(-spread, spread);

        c.copy(cool).lerp(cyan, Math.random() * 0.55);
        const b = U.rand(0.18, 0.42);
        colors[i * 3] = c.r * b;
        colors[i * 3 + 1] = c.g * b;
        colors[i * 3 + 2] = c.b * b;
        sizes[i] = U.rand(0.35, 1.05);
        phases[i] = Math.random();
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
      const points = new THREE.Points(geo, this.material);
      points.frustumCulled = false;
      this.group.add(points);
      this.layers.push({ points: points, spin: 0.004, baseY: 0 });
    }

    update(dt, elapsed) {
      this.time = elapsed;
      this.material.uniforms.uTime.value = elapsed;
      for (let i = 0; i < this.layers.length; i++) {
        const layer = this.layers[i];
        layer.points.rotation.y += layer.spin * dt;
      }
    }
  }

  AU.StarField = StarField;
})();
