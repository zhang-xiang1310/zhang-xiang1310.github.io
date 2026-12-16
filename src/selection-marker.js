/* ==========================================================================
   AU.SelectionMarker —— 选中节点的 3D 瞄准标记（世界空间，不随节点自转）
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  class SelectionMarker {
    constructor(scene) {
      this.scene = scene;
      this.node = null;
      this.radius = 2;
      this.opacity = 0;
      this.targetOpacity = 0;
      this._pos = new THREE.Vector3();
      this.elapsed = 0;

      const group = new THREE.Group();
      group.name = 'SelectionMarker';
      group.visible = false;
      this.group = group;

      this.ringMat = new THREE.MeshBasicMaterial({
        color: 0x74efff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.014, 6, 96), this.ringMat);
      this.ring.rotation.x = Math.PI / 2;
      group.add(this.ring);

      this.outerMat = new THREE.MeshBasicMaterial({
        color: 0x2f9dff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.outer = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.008, 4, 96), this.outerMat);
      this.outer.rotation.x = Math.PI / 2;
      group.add(this.outer);

      // 四段瞄准弧
      const reticle = new THREE.Group();
      const arcSeg = 26;
      for (let a = 0; a < 4; a++) {
        const pts = [];
        const start = a * Math.PI * 0.5 + 0.12;
        for (let i = 0; i <= arcSeg; i++) {
          const ang = start + (i / arcSeg) * (Math.PI * 0.5 - 0.24);
          pts.push(new THREE.Vector3(Math.cos(ang) * 1.42, 0, Math.sin(ang) * 1.42));
        }
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({
          color: 0x9ff7ff,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const line = new THREE.Line(geo, mat);
        reticle.add(line);
        if (!this.arcMats) this.arcMats = [];
        this.arcMats.push(mat);
      }
      group.add(reticle);
      this.reticle = reticle;

      this.beamMat = new THREE.MeshBasicMaterial({
        color: 0x45e6ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const beamGeo = new THREE.CylinderGeometry(0.015, 0.045, 5.2, 6, 1, true);
      this.beam = new THREE.Mesh(beamGeo, this.beamMat);
      this.beam.position.y = 2.6;
      group.add(this.beam);

      this.tipMat = new THREE.SpriteMaterial({
        map: U.softDotTexture(),
        color: 0xbffaff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.tip = new THREE.Sprite(this.tipMat);
      this.tip.position.y = 5.2;
      this.tip.scale.set(0.55, 0.55, 1);
      group.add(this.tip);

      scene.add(group);
    }

    setTarget(node) {
      this.node = node;
      this.radius = (node.radius || 2) * 1.35;
      this.group.visible = true;
      this.targetOpacity = 1;
    }

    clear() {
      this.node = null;
      this.targetOpacity = 0;
    }

    update(dt, elapsed) {
      this.elapsed = elapsed;
      this.opacity = U.damp(this.opacity, this.targetOpacity, 7, dt);
      const show = this.opacity > 0.01 && this.node;
      this.group.visible = !!show;
      if (!show) return;

      this.node.group.getWorldPosition(this._pos);
      this.group.position.copy(this._pos);

      const pulse = 0.75 + 0.25 * Math.sin(elapsed * 3.1);
      const s = this.radius * (1 + 0.02 * Math.sin(elapsed * 2.2));
      this.ring.scale.setScalar(s);
      this.outer.scale.setScalar(s);
      this.reticle.scale.setScalar(s);
      this.ring.rotation.z = elapsed * 0.45;
      this.outer.rotation.z = -elapsed * 0.3;
      this.reticle.rotation.y = elapsed * 0.22;

      this.ringMat.opacity = this.opacity * 0.75 * pulse;
      this.outerMat.opacity = this.opacity * 0.45 * pulse;
      this.arcMats.forEach((m) => { m.opacity = this.opacity * 0.7 * pulse; });
      this.beamMat.opacity = this.opacity * 0.16;
      this.tipMat.opacity = this.opacity * 0.8 * pulse;
      this.tip.scale.setScalar(0.45 + 0.12 * pulse);

      // 光柱从节点中心向上，随尺度变化
      this.beam.scale.y = 1;
      this.beam.position.y = 2.6;
      this.tip.position.y = 5.2;
    }
  }

  AU.SelectionMarker = SelectionMarker;
})();
