/* ==========================================================================
   AU.OrbitalRing —— 轨道环（可倾斜），同时提供轨道位置计算
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;
  const DEG = Math.PI / 180;

  /** 按轨道参数求位置：倾斜角让轨道在 Y 方向有起伏，避免全部压在同一平面 */
  function orbitPosition(orbit, angle, out) {
    const tilt = (orbit.tilt || 0) * DEG;
    const r = orbit.radius;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r * Math.cos(tilt);
    const y = (orbit.y || 0) + Math.sin(angle) * r * Math.sin(tilt);
    out.set(x, y, z);
    return out;
  }

  class OrbitalRing {
    constructor(scene, orbit, color, options) {
      const opts = options || {};
      this.orbit = orbit;
      this.color = new THREE.Color(color);
      this.baseOpacity = opts.opacity == null ? 0.18 : opts.opacity;
      this.selectedOpacity = 0.55;
      this.dimOpacity = this.baseOpacity * 0.25;
      this.currentOpacity = this.baseOpacity;
      this.selected = false;
      this.dimmed = false;

      const seg = 240;
      const positions = [];
      const tmp = new THREE.Vector3();
      for (let i = 0; i <= seg; i++) {
        orbitPosition(orbit, (i / seg) * U.TAU, tmp);
        positions.push(tmp.x, tmp.y, tmp.z);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

      const mat = new THREE.LineBasicMaterial({
        color: this.color,
        transparent: true,
        opacity: this.baseOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.line = new THREE.LineLoop(geo, mat);
      this.line.renderOrder = 2;
      scene.add(this.line);

      // 轨道上的方向刻痕，让圆环看起来在"运行"
      const tickPositions = [];
      const count = opts.ticks == null ? 72 : opts.ticks;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * U.TAU;
        const p1 = orbitPosition(orbit, a, new THREE.Vector3());
        const a2 = a + (0.35 / orbit.radius) * (i % 6 === 0 ? 2.4 : 1);
        const p2 = orbitPosition(orbit, a2, new THREE.Vector3());
        // 让刻痕略微指向圆心外侧，形成短切线
        tickPositions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
      }
      const tickGeo = new THREE.BufferGeometry();
      tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPositions, 3));
      this.tickMat = new THREE.LineBasicMaterial({
        color: this.color,
        transparent: true,
        opacity: this.baseOpacity * 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.ticks = new THREE.LineSegments(tickGeo, this.tickMat);
      scene.add(this.ticks);
    }

    setSelected(on) {
      this.selected = !!on;
    }

    setDimmed(on) {
      this.dimmed = !!on;
    }

    update(dt) {
      const target = this.selected ? this.selectedOpacity : this.dimmed ? this.dimOpacity : this.baseOpacity;
      this.currentOpacity = U.damp(this.currentOpacity, target, 5, dt);
      this.line.material.opacity = this.currentOpacity;
      this.tickMat.opacity = this.currentOpacity * 0.9;
      const pulse = this.selected ? 0.75 + 0.25 * Math.sin(performance.now() * 0.004) : 1;
      this.line.material.color.copy(this.color).multiplyScalar(pulse);
    }
  }

  AU.OrbitalRing = OrbitalRing;
  AU.orbitPosition = orbitPosition;
})();
