/* ==========================================================================
   AU.AgentStation —— 智能体空间站
   --------------------------------------------------------------------------
   · 立体结构：核心舱 / 环舱 / 桁架 / 太阳能板 / 天线 / 导航灯
   · 动态灯光、自转、公转、选中高亮与异常状态
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;
  const DEG = Math.PI / 180;

  class AgentStation {
    constructor(scene, def) {
      this.def = def;
      this.id = def.id;
      this.color = new THREE.Color(def.color);
      this.orbit = Object.assign({ tilt: 0, y: 0 }, def.orbit);
      this.angle = def.orbit.angle * DEG;
      this.activity = 0.6;
      this.displayActivity = 0.6;
      this.selected = false;
      this.dimmed = false;
      this.anomaly = false;
      this.anomalyT = 0;
      this.dimFactor = 1;
      this.selectionOpacity = 0;

      this.group = new THREE.Group();
      this.group.name = 'station-' + def.id;
      this.group.scale.setScalar(1.28);

      this.hullMat = new THREE.MeshStandardMaterial({
        color: 0x0d1c2e,
        metalness: 0.9,
        roughness: 0.3,
        emissive: this.color.clone(),
        emissiveIntensity: 0.1
      });
      this.accentMat = new THREE.MeshBasicMaterial({ color: this.color.clone() });
      this.panelMat = new THREE.MeshStandardMaterial({
        color: 0x07101e,
        metalness: 0.55,
        roughness: 0.42,
        emissive: 0x143a66,
        emissiveIntensity: 0.55,
        side: THREE.DoubleSide
      });

      this.buildStructure();
      this.buildSelection();

      this.anchor = new THREE.Object3D();
      this.anchor.position.set(0, 2.0, 0);
      this.group.add(this.anchor);

      this.hit = new THREE.Mesh(
        new THREE.SphereGeometry(2.05, 12, 10),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
      );
      this.hit.userData.nodeId = this.id;
      this.group.add(this.hit);

      AU.orbitPosition(this.orbit, this.angle, this.group.position);
      scene.add(this.group);
    }

    buildStructure() {
      const body = new THREE.Group();
      this.body = body;
      this.group.add(body);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 0.52, 20), this.hullMat);
      body.add(hub);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.055, 6, 56), this.hullMat);
      ring.rotation.x = Math.PI / 2;
      body.add(ring);
      this.ring = ring;

      const accentRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.02, 0.012, 4, 56),
        new THREE.MeshBasicMaterial({
          color: this.color,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      accentRing.rotation.x = Math.PI / 2;
      body.add(accentRing);

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 1.02), this.hullMat);
        spoke.position.set(Math.cos(a) * 0.51, 0, Math.sin(a) * 0.51);
        spoke.rotation.y = -a + Math.PI / 2;
        body.add(spoke);

        const module = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.18), this.accentMat);
        module.position.set(Math.cos(a) * 1.02, 0.02, Math.sin(a) * 1.02);
        module.rotation.y = -a;
        body.add(module);
      }

      for (let s = -1; s <= 1; s += 2) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.025, 0.025), this.hullMat);
        arm.position.set(s * 0.58, 0.05, 0);
        body.add(arm);

        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.018, 0.42), this.panelMat);
        panel.position.set(s * 1.12, 0.07, 0);
        panel.rotation.z = s * 0.06;
        body.add(panel);

        const panelEdge = new THREE.Mesh(
          new THREE.BoxGeometry(0.86, 0.004, 0.02),
          new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.6 })
        );
        panelEdge.position.set(s * 1.12, 0.085, 0.21);
        body.add(panelEdge);
      }

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.85, 8), this.hullMat);
      mast.position.y = 0.68;
      body.add(mast);

      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), this.accentMat);
      tip.position.y = 1.1;
      body.add(tip);
      this.beaconMat = new THREE.MeshBasicMaterial({
        color: 0xeaffff,
        transparent: true,
        opacity: 0.9
      });
      this.beacon = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), this.beaconMat);
      this.beacon.position.set(0, 0.32, 0);
      body.add(this.beacon);

      this.navLights = [];
      for (let i = 0; i < 3; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: i === 1 ? 0xffb347 : 0x8ff8ff, transparent: true, opacity: 0.9 });
        const light = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), mat);
        const a = (i / 3) * Math.PI * 2;
        light.position.set(Math.cos(a) * 1.6, 0.15, Math.sin(a) * 1.6);
        body.add(light);
        this.navLights.push({ mesh: light, phase: i * 2.1, mat: mat });
      }

      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: U.softDotTexture(),
        color: this.color,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      glow.scale.set(4.6, 4.6, 1);
      this.group.add(glow);
      this.glow = glow;

      this.groupLight = new THREE.PointLight(this.color, 8, 7, 2);
      this.groupLight.position.set(0, 0.2, 0);
      this.group.add(this.groupLight);

      // 轻微倾斜，让空间站有真实的轨道姿态
      body.rotation.set(0.34, 0, 0.16);
    }

    buildSelection() {
      this.selectionMat = new THREE.MeshBasicMaterial({
        color: this.color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      this.selectionRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.02, 6, 96), this.selectionMat);
      this.selectionRing.rotation.x = Math.PI / 2;
      this.group.add(this.selectionRing);

      this.anomalyRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.2, 0.03, 6, 80),
        new THREE.MeshBasicMaterial({
          color: 0xff9a3c,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      this.anomalyRing.rotation.x = Math.PI / 2;
      this.anomalyRing.visible = false;
      this.group.add(this.anomalyRing);
    }

    setActivity(v) { this.activity = U.clamp(v, 0, 1); }
    setSelected(on) { this.selected = !!on; }
    setDimmed(on) { this.dimmed = !!on; }

    setAnomaly(on) {
      this.anomaly = !!on;
      this.anomalyT = 0;
      this.anomalyRing.visible = !!on;
      if (!on) this.anomalyRing.material.opacity = 0;
    }

    update(dt, elapsed) {
      this.displayActivity = U.damp(this.displayActivity, this.activity, 3, dt);
      const act = this.displayActivity;
      this.dimFactor = U.damp(this.dimFactor, this.dimmed ? 0.24 : 1, 4, dt);

      this.angle += dt * this.orbit.speed * (0.65 + act * 0.55);
      AU.orbitPosition(this.orbit, this.angle, this.group.position);
      this.group.position.y += Math.sin(elapsed * 0.8 + this.def.orbit.angle) * 0.12;

      this.group.rotation.y += dt * 0.12;
      this.body.rotation.y += dt * 0.25;
      this.ring.rotation.z += dt * 0.5;

      const boost = this.selected ? 1 : 0;
      this.hullMat.emissiveIntensity = (0.08 + act * 0.18 + boost * 0.3) * this.dimFactor;
      this.beaconMat.opacity = (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(elapsed * 4.2))) * this.dimFactor;
      this.glow.material.opacity = (0.16 + act * 0.16 + boost * 0.16) * this.dimFactor;
      this.groupLight.intensity = (5 + act * 5 + boost * 5) * this.dimFactor;

      this.navLights.forEach((l) => {
        const on = 0.5 + 0.5 * Math.sin(elapsed * 2.4 + l.phase);
        l.mat.opacity = Math.pow(on, 3) * this.dimFactor;
      });

      const selTarget = this.selected ? 1 : 0;
      this.selectionOpacity = U.damp(this.selectionOpacity, selTarget, 6, dt);
      const pulse = 0.72 + 0.28 * Math.sin(elapsed * 3.2);
      this.selectionMat.color.copy(this.color);
      this.selectionMat.opacity = this.selectionOpacity * 0.8 * pulse;
      this.selectionRing.rotation.z = elapsed * 0.5;
      this.selectionRing.visible = this.selectionOpacity > 0.01;

      if (this.anomaly) {
        this.anomalyT += dt;
        const p = (this.anomalyT * 0.9) % 1;
        this.anomalyRing.material.opacity = (1 - p) * 0.7;
        this.anomalyRing.scale.setScalar(1 + p * 0.5);
      } else if (this.anomalyRing.visible) {
        this.anomalyRing.material.opacity = Math.max(0, this.anomalyRing.material.opacity - dt * 1.5);
        if (this.anomalyRing.material.opacity <= 0.001) this.anomalyRing.visible = false;
      }
    }
  }

  AU.AgentStation = AgentStation;
})();
