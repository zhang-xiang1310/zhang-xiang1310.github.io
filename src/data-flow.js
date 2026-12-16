/* ==========================================================================
   AU.DataFlow / AU.FlowParticles —— 数据链路与能量粒子
   --------------------------------------------------------------------------
   · CubicBezierCurve3 动态曲线，端点每帧跟随星球 / 空间站 / 卫星
   · 单条 Line + 一个共享 Points（所有链路粒子一次 draw call）
   · 颜色：蓝色常态 / 青色高活跃 / 橙色异常
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  const COLORS = {
    idle: new THREE.Color(0x2f7bf6),
    active: new THREE.Color(0x38e8ff),
    anomaly: new THREE.Color(0xff9a3c)
  };
  const SEGMENTS = 44;

  class DataFlow {
    constructor(scene, from, to, options) {
      this.from = from;
      this.to = to;
      this.kind = (options && options.kind) || 'link';
      this.lift = (options && options.lift) || 2.4;
      this.halfWidth = (options && options.halfWidth) || 0.6;
      this.baseOpacity = (options && options.opacity) || 0.27;

      this.curve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3()
      );
      this.samples = [];
      for (let i = 0; i < SEGMENTS; i++) this.samples.push(new THREE.Vector3());

      const positions = new Float32Array(SEGMENTS * 3);
      const geo = new THREE.BufferGeometry();
      const attr = new THREE.BufferAttribute(positions, 3);
      attr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', attr);
      this.positionAttr = attr;

      this.color = COLORS.idle.clone();
      this.targetColor = COLORS.idle.clone();
      this.material = new THREE.LineBasicMaterial({
        color: this.color,
        transparent: true,
        opacity: this.baseOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.line = new THREE.Line(geo, this.material);
      this.line.frustumCulled = false;
      this.line.renderOrder = 1;
      scene.add(this.line);

      this.energy = 0.5;
      this.dimmed = false;
      this.dimFactor = 1;
      this.anomaly = false;
      this.timeOffset = Math.random() * 10;

      this._start = new THREE.Vector3();
      this._end = new THREE.Vector3();
      this._dir = new THREE.Vector3();
      this._up = new THREE.Vector3(0, 1, 0);
      this._tmp = new THREE.Vector3();
    }

    setDimmed(on) {
      this.dimmed = !!on;
    }

    setAnomaly(on) {
      this.anomaly = !!on;
    }

    update(dt, elapsed) {
      const from = this.from;
      const to = this.to;

      this._start.copy(from.group.position);
      this._end.copy(to.group.position);

      // 从节点表面出发，避免线穿过球心
      this._dir.copy(this._end).sub(this._start);
      const dist = this._dir.length();
      if (dist < 0.001) return;
      this._dir.normalize();
      this._start.addScaledVector(this._dir, from.radius ? from.radius * 0.6 : 0.6);
      this._end.addScaledVector(this._dir, to.radius ? -to.radius * 0.5 : -0.5);

      const lift = Math.min(this.lift + dist * 0.16, 9.5);
      const c1 = this.curve.v1;
      const c2 = this.curve.v2;
      c1.copy(this._start).addScaledVector(this._dir, dist * 0.28);
      c1.y += lift;
      c2.copy(this._end).addScaledVector(this._dir, -dist * 0.28);
      c2.y += lift * 0.82;

      this.curve.v0.copy(this._start);
      this.curve.v3.copy(this._end);

      const positions = this.positionAttr.array;
      for (let i = 0; i < SEGMENTS; i++) {
        const t = i / (SEGMENTS - 1);
        this.curve.getPoint(t, this._tmp);
        this.samples[i].copy(this._tmp);
        positions[i * 3] = this._tmp.x;
        positions[i * 3 + 1] = this._tmp.y;
        positions[i * 3 + 2] = this._tmp.z;
      }
      this.positionAttr.needsUpdate = true;

      const target = this.anomaly
        ? COLORS.anomaly
        : this.energy > 0.7
          ? COLORS.active
          : COLORS.idle;
      this.targetColor.copy(target);
      this.color.lerp(this.targetColor, Math.min(1, dt * 3.2));
      this.material.color.copy(this.color);

      this.dimFactor = U.damp(this.dimFactor, this.dimmed ? 0.22 : 1, 4, dt);
      const pulse = 0.82 + 0.18 * Math.sin(elapsed * 2.2 + this.timeOffset);
      this.material.opacity = (this.baseOpacity + this.energy * 0.3) * pulse * this.dimFactor;
    }
  }

  const PARTICLE_VERT = `
    attribute float aSize;
    attribute vec3 aColor;
    uniform float uPixelRatio;
    varying vec3 vColor;
    void main() {
      vColor = aColor;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = aSize * uPixelRatio * (190.0 / max(1.0, -mv.z));
    }
  `;
  const PARTICLE_FRAG = `
    varying vec3 vColor;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float d = length(uv);
      float a = smoothstep(0.5, 0.0, d);
      gl_FragColor = vec4(vColor * (0.55 + a), a * 0.9);
    }
  `;

  class FlowParticles {
    constructor(scene, flows, perFlow) {
      this.flows = flows;
      this.perFlow = perFlow || 7;
      this.count = flows.length * this.perFlow;
      this.positions = new Float32Array(this.count * 3);
      this.colors = new Float32Array(this.count * 3);
      this.sizes = new Float32Array(this.count);
      this.meta = [];
      let k = 0;
      for (let f = 0; f < flows.length; f++) {
        for (let p = 0; p < this.perFlow; p++) {
          this.meta.push({
            flow: f,
            offset: Math.random(),
            speed: U.rand(0.055, 0.13),
            size: U.rand(0.7, 1.5)
          });
          this.sizes[k] = this.meta[k].size;
          k++;
        }
      }

      const geo = new THREE.BufferGeometry();
      this.posAttr = new THREE.BufferAttribute(this.positions, 3);
      this.posAttr.setUsage(THREE.DynamicDrawUsage);
      this.colAttr = new THREE.BufferAttribute(this.colors, 3);
      this.colAttr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', this.posAttr);
      geo.setAttribute('aColor', this.colAttr);
      geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));

      this.material = new THREE.ShaderMaterial({
        vertexShader: PARTICLE_VERT,
        fragmentShader: PARTICLE_FRAG,
        uniforms: {
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });

      this.points = new THREE.Points(geo, this.material);
      this.points.frustumCulled = false;
      this.points.renderOrder = 2;
      scene.add(this.points);

      this._a = new THREE.Vector3();
      this._b = new THREE.Vector3();
    }

    update(dt, elapsed) {
      const count = this.count;
      for (let i = 0; i < count; i++) {
        const m = this.meta[i];
        const flow = this.flows[m.flow];
        const n = flow.samples.length;
        let t = (m.offset + elapsed * m.speed * (0.55 + flow.energy * 1.2)) % 1;
        const pos = t * (n - 1);
        const i0 = Math.floor(pos);
        const i1 = Math.min(n - 1, i0 + 1);
        const f = pos - i0;
        this._a.copy(flow.samples[i0]);
        this._b.copy(flow.samples[i1]);
        this._a.lerp(this._b, f);

        this.positions[i * 3] = this._a.x;
        this.positions[i * 3 + 1] = this._a.y;
        this.positions[i * 3 + 2] = this._a.z;

        const c = flow.color;
        const boost = flow.dimmed ? 0.3 : 0.6 + flow.energy * 0.7;
        this.colors[i * 3] = c.r * boost;
        this.colors[i * 3 + 1] = c.g * boost;
        this.colors[i * 3 + 2] = c.b * boost;
      }
      this.posAttr.needsUpdate = true;
      this.colAttr.needsUpdate = true;
    }
  }

  AU.DataFlow = DataFlow;
  AU.FlowParticles = FlowParticles;
  AU.FLOW_COLORS = COLORS;
})();
