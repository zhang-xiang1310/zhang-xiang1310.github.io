/* ==========================================================================
   AU.HologramFloor —— 全息星图基座（同心环 / 刻度 / 雷达扫描 / 涟漪）
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  const DEG = Math.PI / 180;

  class HologramFloor {
    constructor(scene, radius) {
      this.radius = radius || 28;
      this.group = new THREE.Group();
      this.group.name = 'HologramFloor';
      this.group.position.y = 0;

      this.pivots = [];
      this.ripples = [];
      this.time = 0;

      this.buildDisc();
      this.buildRings();
      this.buildTicks();
      this.buildArcs();
      this.buildSweep();
      this.buildRipples();

      scene.add(this.group);
    }

    buildDisc() {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 } },
        vertexShader: `
          varying vec2 vP;
          void main() {
            vP = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec2 vP;
          uniform float uTime;
          void main() {
            float r = length(vP) / 28.0;
            float glow = smoothstep(1.0, 0.05, r) * 0.055;
            float scan = 0.5 + 0.5 * sin(r * 46.0 - uTime * 1.6);
            vec3 col = mix(vec3(0.03, 0.16, 0.38), vec3(0.10, 0.42, 0.76), 1.0 - r);
            gl_FragColor = vec4(col, glow * (0.72 + 0.28 * scan));
          }
        `
      });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(this.radius * 1.02, 96), mat);
      disc.rotation.x = -Math.PI / 2;
      disc.renderOrder = -2;
      this.group.add(disc);
      this.disc = disc;
    }

    buildRings() {
      const unit = new THREE.BufferGeometry();
      const pts = [];
      const seg = 220;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * U.TAU;
        pts.push(Math.cos(a), Math.sin(a), 0);
      }
      unit.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));

      const radii = [2.9, 5.6, 8.4, 10.9, 13.9, 16.9, 20.1, 23.2, 26.4, 27.9];
      radii.forEach((r, i) => {
        const mat = new THREE.LineBasicMaterial({
          color: i % 3 === 2 ? 0x2f7bf6 : 0x35d8ff,
          transparent: true,
          opacity: i === radii.length - 1 ? 0.32 : 0.10 + (i % 3) * 0.025,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const ring = new THREE.LineLoop(unit, mat);
        ring.scale.setScalar(r);
        ring.rotation.x = -Math.PI / 2;
        this.group.add(ring);
      });
    }

    buildTicks() {
      const positions = [];
      const colors = [];
      const c = new THREE.Color();
      for (let i = 0; i < 144; i++) {
        const a = (i / 144) * U.TAU;
        const major = i % 12 === 0;
        const inner = this.radius - (major ? 0.85 : 0.36);
        const outer = this.radius - 0.06;
        positions.push(Math.cos(a) * inner, 0, Math.sin(a) * inner);
        positions.push(Math.cos(a) * outer, 0, Math.sin(a) * outer);
        c.set(major ? 0x8ef4ff : 0x2f86c8);
        colors.push(c.r, c.g, c.b, c.r, c.g, c.b);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.ticks = new THREE.LineSegments(geo, mat);
      this.group.add(this.ticks);

      // 30° 主辐射线
      const spokes = [];
      for (let i = 0; i < 12; i++) {
        const a = i * 30 * DEG;
        spokes.push(Math.cos(a) * 3.0, 0, Math.sin(a) * 3.0);
        spokes.push(Math.cos(a) * 27.2, 0, Math.sin(a) * 27.2);
      }
      const spokeGeo = new THREE.BufferGeometry();
      spokeGeo.setAttribute('position', new THREE.Float32BufferAttribute(spokes, 3));
      const spokeMat = new THREE.LineBasicMaterial({
        color: 0x2b7fc4,
        transparent: true,
        opacity: 0.07,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.group.add(new THREE.LineSegments(spokeGeo, spokeMat));
    }

    buildArcs() {
      const specs = [
        { start: 8, len: 20, color: 0x54eaff, opacity: 0.55 },
        { start: 78, len: 14, color: 0x3d8bff, opacity: 0.45 },
        { start: 152, len: 26, color: 0x54eaff, opacity: 0.4 },
        { start: 232, len: 12, color: 0xff9a3c, opacity: 0.4 },
        { start: 292, len: 22, color: 0x3d8bff, opacity: 0.45 }
      ];
      const radius = this.radius - 0.24;
      this.arcs = [];
      specs.forEach((spec) => {
        const pts = [];
        const seg = 48;
        for (let i = 0; i <= seg; i++) {
          const a = (spec.start + (spec.len * i) / seg) * DEG;
          pts.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        const mat = new THREE.LineBasicMaterial({
          color: spec.color,
          transparent: true,
          opacity: spec.opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const line = new THREE.Line(geo, mat);
        this.group.add(line);
        this.arcs.push({ line: line, base: spec.opacity, phase: Math.random() * 6.28 });
      });
    }

    buildSweep() {
      const pivot = new THREE.Group();
      pivot.rotation.x = -Math.PI / 2;
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uOpacity: { value: 1 } },
        vertexShader: `
          varying vec2 vP;
          void main() {
            vP = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec2 vP;
          uniform float uOpacity;
          void main() {
            float ang = abs(atan(vP.y, vP.x));
            float wedge = pow(clamp(1.0 - ang / 0.95, 0.0, 1.0), 2.2);
            float r = length(vP);
            float radial = smoothstep(1.0, 5.0, r) * (1.0 - smoothstep(24.0, 27.6, r));
            float bands = 0.55 + 0.45 * sin(r * 1.35);
            gl_FragColor = vec4(vec3(0.18, 0.75, 1.0), wedge * radial * bands * 0.16 * uOpacity);
          }
        `
      });
      const sweep = new THREE.Mesh(new THREE.RingGeometry(1.0, this.radius - 0.3, 128, 1), mat);
      pivot.add(sweep);
      this.group.add(pivot);
      this.sweepPivot = pivot;
      this.sweepMesh = sweep;
    }

    buildRipples() {
      const geo = new THREE.BufferGeometry();
      const pts = [];
      const seg = 160;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * U.TAU;
        pts.push(Math.cos(a), Math.sin(a), 0);
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));

      for (let i = 0; i < 2; i++) {
        const mat = new THREE.LineBasicMaterial({
          color: 0x4fe4ff,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const ring = new THREE.LineLoop(geo, mat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.02 + i * 0.01;
        this.group.add(ring);
        this.ripples.push({ mesh: ring, phase: i * 0.5, speed: 0.075 });
      }
    }

    update(dt, elapsed) {
      this.time = elapsed;
      this.disc.material.uniforms.uTime.value = elapsed;
      if (this.sweepMesh) this.sweepMesh.rotation.z = elapsed * 0.22;
      if (this.ticks) this.ticks.rotation.y = elapsed * 0.006;

      this.ripples.forEach((r) => {
        const life = (elapsed * r.speed + r.phase) % 1;
        const scale = 7 + life * 20.5;
        r.mesh.scale.setScalar(scale);
        r.mesh.material.opacity = Math.pow(1 - life, 2) * 0.22;
      });

      this.arcs.forEach((a) => {
        a.line.material.opacity = a.base * (0.62 + 0.38 * (0.5 + 0.5 * Math.sin(elapsed * 0.9 + a.phase)));
      });
    }
  }

  AU.HologramFloor = HologramFloor;
})();
