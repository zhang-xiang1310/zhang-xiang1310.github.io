/* ==========================================================================
   AU.ToolSatellite —— 工具卫星 / 小型设施
   --------------------------------------------------------------------------
   · 金属骨架舱体 + 发光晶体核心 + 金箔面板 + 传感器镜头 + 推进器
   · 双翼太阳能板（带电池片纹理、边框、铰链与支撑臂）
   · 抛物面天线 + 馈源 + 鞭状天线 + 信号探头
   · 被调用时触发启动脉冲（扩散环 + 核心闪亮）
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;
  const DEG = Math.PI / 180;

  let panelTexture = null;

  function getPanelTexture() {
    if (panelTexture) return panelTexture;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, 128, 128);
    bg.addColorStop(0, '#0b2a55');
    bg.addColorStop(0.5, '#061630');
    bg.addColorStop(1, '#0a2348');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 128, 128);

    const cols = 4;
    const rows = 4;
    const cw = 128 / cols;
    const ch = 128 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = r * ch;
        const cell = ctx.createLinearGradient(x, y, x + cw, y + ch);
        cell.addColorStop(0, '#1e56a6');
        cell.addColorStop(1, '#071a3a');
        ctx.fillStyle = cell;
        ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);

        ctx.strokeStyle = 'rgba(150, 210, 255, 0.32)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(x + (cw * i) / 3, y + 3);
          ctx.lineTo(x + (cw * i) / 3, y + ch - 3);
          ctx.stroke();
        }
      }
    }

    ctx.strokeStyle = 'rgba(130, 190, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 126, 126);

    panelTexture = new THREE.CanvasTexture(canvas);
    panelTexture.wrapS = panelTexture.wrapT = THREE.ClampToEdgeWrapping;
    panelTexture.colorSpace = THREE.SRGBColorSpace;
    panelTexture.anisotropy = 4;
    return panelTexture;
  }

  function strutBetween(a, b, radius, material, segments) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, len, segments || 6),
      material
    );
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  }

  class ToolSatellite {
    constructor(scene, def) {
      this.def = def;
      this.id = def.id;
      this.color = new THREE.Color(def.color);
      this.orbit = Object.assign({ tilt: 0, y: 0 }, def.orbit);
      this.angle = def.orbit.angle * DEG;
      this.activity = 0.5;
      this.displayActivity = 0.5;
      this.selected = false;
      this.dimmed = false;
      this.anomaly = false;
      this.anomalyT = 0;
      this.dimFactor = 1;
      this.selectionOpacity = 0;
      this.pulseT = 1;
      this.pulseTimer = U.rand(2, 7);

      this.group = new THREE.Group();
      this.group.name = 'tool-' + def.id;
      this.group.scale.setScalar(1.12);

      /* ---------- 材质 ---------- */
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x9fb6cf,
        metalness: 0.85,
        roughness: 0.3,
        emissive: this.color.clone(),
        emissiveIntensity: 0.08
      });
      const darkMetalMat = new THREE.MeshStandardMaterial({
        color: 0x33475e,
        metalness: 0.8,
        roughness: 0.38
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xd9a441,
        metalness: 0.9,
        roughness: 0.32,
        emissive: 0x3a2405,
        emissiveIntensity: 0.25
      });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x0b1b30,
        metalness: 0.55,
        roughness: 0.18,
        emissive: this.color.clone(),
        emissiveIntensity: 0.2
      });

      this.coreMat = new THREE.MeshStandardMaterial({
        color: this.color.clone().multiplyScalar(0.35),
        metalness: 0.7,
        roughness: 0.25,
        emissive: this.color.clone(),
        emissiveIntensity: 0.65
      });

      /* ---------- 核心晶体 + 骨架舱体 ---------- */
      this.core = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), this.coreMat);
      this.group.add(this.core);

      const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.46), bodyMat);
      topPlate.position.y = 0.25;
      this.group.add(topPlate);
      const bottomPlate = topPlate.clone();
      bottomPlate.position.y = -0.25;
      this.group.add(bottomPlate);

      const foilTop = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.34), goldMat);
      foilTop.position.y = 0.285;
      this.group.add(foilTop);
      const foilBottom = foilTop.clone();
      foilBottom.position.y = -0.285;
      this.group.add(foilBottom);

      const cornerPositions = [
        [-0.19, -0.19], [0.19, -0.19], [0.19, 0.19], [-0.19, 0.19]
      ];
      for (const [cx, cz] of cornerPositions) {
        const strut = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.022, 0.5, 6),
          bodyMat
        );
        strut.position.set(cx, 0, cz);
        this.group.add(strut);
      }

      /* 推进器喷口 */
      for (const side of [-1, 1]) {
        const nozzle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.065, 0.13, 10, 1, true),
          darkMetalMat
        );
        nozzle.position.set(0, side * 0.34, 0);
        nozzle.rotation.x = side > 0 ? 0 : Math.PI;
        this.group.add(nozzle);

        const nozzleGlow = new THREE.Mesh(
          new THREE.CircleGeometry(0.05, 12),
          new THREE.MeshBasicMaterial({
            color: this.color,
            transparent: true,
            opacity: 0.75,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
          })
        );
        nozzleGlow.position.set(0, side * 0.405, 0);
        nozzleGlow.rotation.x = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.group.add(nozzleGlow);
      }

      /* 前向传感器镜头 */
      const sensorBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.09, 0.2, 14),
        darkMetalMat
      );
      sensorBody.rotation.x = Math.PI / 2;
      sensorBody.position.set(0, 0.04, 0.34);
      this.group.add(sensorBody);

      const sensorLens = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), glassMat);
      sensorLens.position.set(0, 0.04, 0.445);
      this.group.add(sensorLens);

      const sensorRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.086, 0.012, 6, 20),
        bodyMat
      );
      sensorRing.position.set(0, 0.04, 0.44);
      this.group.add(sensorRing);

      /* ---------- 双翼太阳能板 ---------- */
      const panelMat = new THREE.MeshStandardMaterial({
        map: getPanelTexture(),
        emissiveMap: getPanelTexture(),
        emissive: this.color.clone(),
        emissiveIntensity: 0.3,
        metalness: 0.55,
        roughness: 0.32
      });
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x7e94ab,
        metalness: 0.85,
        roughness: 0.3
      });
      this.panelMat = panelMat;

      const panelGeometry = new THREE.BoxGeometry(0.31, 0.02, 0.33);
      const frameGeometry = new THREE.BoxGeometry(0.35, 0.014, 0.37);
      const hingeGeometry = new THREE.CylinderGeometry(0.018, 0.018, 0.37, 8);

      for (const side of [-1, 1]) {
        const arm = strutBetween(
          new THREE.Vector3(side * 0.23, 0, 0),
          new THREE.Vector3(side * 0.39, 0, 0),
          0.022,
          darkMetalMat
        );
        this.group.add(arm);

        const hinge = new THREE.Mesh(hingeGeometry, bodyMat);
        hinge.rotation.x = Math.PI / 2;
        hinge.position.set(side * 0.39, 0, 0);
        this.group.add(hinge);

        const centers = [0.58, 0.92];
        for (const cx of centers) {
          const frame = new THREE.Mesh(frameGeometry, frameMat);
          frame.position.set(side * cx, 0, 0);
          this.group.add(frame);

          const panel = new THREE.Mesh(panelGeometry, panelMat);
          panel.position.set(side * cx, 0, 0);
          this.group.add(panel);
        }

        const joint = new THREE.Mesh(hingeGeometry, bodyMat);
        joint.rotation.x = Math.PI / 2;
        joint.position.set(side * 0.75, 0, 0);
        this.group.add(joint);
      }

      /* ---------- 天线 ---------- */
      const mastMat = new THREE.MeshStandardMaterial({
        color: 0x5d7896,
        metalness: 0.85,
        roughness: 0.28
      });
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.38, 8), mastMat);
      mast.position.y = 0.48;
      this.group.add(mast);

      const dishPoints = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        dishPoints.push(new THREE.Vector2(0.04 + t * 0.24, t * t * 0.12));
      }
      const dishMat = new THREE.MeshStandardMaterial({
        color: 0xc6d6e8,
        metalness: 0.8,
        roughness: 0.28,
        side: THREE.DoubleSide,
        emissive: this.color.clone(),
        emissiveIntensity: 0.06
      });
      const dish = new THREE.Mesh(new THREE.LatheGeometry(dishPoints, 28), dishMat);
      dish.position.y = 0.66;
      dish.rotation.x = -0.28;
      this.group.add(dish);

      const feed = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), bodyMat);
      feed.position.set(0, 0.85, 0.13);
      this.group.add(feed);

      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.4;
        const rim = new THREE.Vector3(
          Math.cos(a) * 0.28,
          0.66 + 0.115 + Math.sin(a) * 0.077,
          -0.033 + Math.sin(a) * 0.269
        );
        const feedPos = new THREE.Vector3(0, 0.85, 0.13);
        this.group.add(strutBetween(rim, feedPos, 0.008, darkMetalMat, 5));
      }

      for (const side of [-1, 1]) {
        const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.004, 0.34, 5), mastMat);
        whip.position.set(side * 0.16, 0.62, 0);
        whip.rotation.z = side * 0.38;
        this.group.add(whip);
      }

      /* 顶部信标 */
      this.beaconMat = new THREE.MeshBasicMaterial({
        color: this.color,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.beacon = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), this.beaconMat);
      this.beacon.position.set(0, 0.89, 0.13);
      this.group.add(this.beacon);

      /* ---------- 光环 ---------- */
      this.ringMat = new THREE.MeshBasicMaterial({
        color: this.color,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.018, 6, 64), this.ringMat);
      this.ring.rotation.x = Math.PI / 2 + 0.5;
      this.group.add(this.ring);

      this.ring2Mat = new THREE.MeshBasicMaterial({
        color: this.color,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.008, 5, 72), this.ring2Mat);
      this.ring2.rotation.x = Math.PI / 2 - 0.4;
      this.group.add(this.ring2);

      this.burstMat = new THREE.MeshBasicMaterial({
        color: this.color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.burst = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.014, 4, 72), this.burstMat);
      this.burst.rotation.x = Math.PI / 2;
      this.burst.visible = false;
      this.group.add(this.burst);

      this.glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: U.softDotTexture(),
        color: this.color,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      this.glow.scale.set(3.6, 3.6, 1);
      this.group.add(this.glow);

      this.selectionMat = new THREE.MeshBasicMaterial({
        color: this.color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.selectionRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.016, 6, 72), this.selectionMat);
      this.selectionRing.rotation.x = Math.PI / 2;
      this.selectionRing.visible = false;
      this.group.add(this.selectionRing);

      this.anchor = new THREE.Object3D();
      this.anchor.position.set(0, 1.25, 0);
      this.group.add(this.anchor);

      this.hit = new THREE.Mesh(
        new THREE.SphereGeometry(1.45, 14, 10),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
      );
      this.hit.userData.nodeId = this.id;
      this.group.add(this.hit);

      AU.orbitPosition(this.orbit, this.angle, this.group.position);
      scene.add(this.group);
    }

    pulse() {
      this.pulseT = 0;
      this.burst.visible = true;
    }

    setActivity(v) { this.activity = U.clamp(v, 0, 1); }
    setSelected(on) { this.selected = !!on; }
    setDimmed(on) { this.dimmed = !!on; }

    setAnomaly(on) {
      this.anomaly = !!on;
      this.anomalyT = 0;
    }

    update(dt, elapsed) {
      this.displayActivity = U.damp(this.displayActivity, this.activity, 3, dt);
      const act = this.displayActivity;
      this.dimFactor = U.damp(this.dimFactor, this.dimmed ? 0.28 : 1, 4, dt);

      this.angle += dt * this.orbit.speed * (0.7 + act * 0.6);
      AU.orbitPosition(this.orbit, this.angle, this.group.position);
      this.group.position.y += Math.sin(elapsed * 0.9 + this.def.orbit.angle) * 0.14;

      this.core.rotation.y += dt * (0.5 + act);
      this.core.rotation.x += dt * 0.2;
      this.ring.rotation.z += dt * (0.4 + act * 0.6);
      this.ring2.rotation.z -= dt * (0.28 + act * 0.4);

      // 自动启动脉冲：调用越活跃，脉冲越频繁
      this.pulseTimer -= dt * (0.5 + act * 1.2);
      if (this.pulseTimer <= 0) {
        this.pulse();
        this.pulseTimer = U.rand(3.2, 7.5);
      }

      const boost = this.selected ? 1 : 0;
      this.coreMat.emissiveIntensity = (0.45 + act * 0.55 + boost * 0.5) * this.dimFactor;
      this.panelMat.emissiveIntensity = (0.18 + act * 0.22 + boost * 0.1) * this.dimFactor;
      this.ringMat.opacity = (0.35 + act * 0.35 + boost * 0.2) * this.dimFactor;
      this.ring2Mat.opacity = (0.18 + act * 0.18 + boost * 0.12) * this.dimFactor;
      this.beaconMat.opacity = (0.45 + 0.45 * Math.sin(elapsed * 4.2 + this.def.orbit.angle)) * this.dimFactor;
      this.glow.material.opacity = (0.12 + act * 0.14 + boost * 0.16) * this.dimFactor;
      this.glow.scale.setScalar(3.2 + act * 0.9 + (this.selected ? 0.6 : 0));

      if (this.pulseT < 1) {
        this.pulseT = Math.min(1, this.pulseT + dt * 1.35);
        const p = this.pulseT;
        this.burst.visible = p < 0.98;
        this.burst.scale.setScalar(1 + p * 2.4);
        this.burstMat.opacity = (1 - p) * (this.anomaly ? 0.7 : 0.5);
        this.core.scale.setScalar(1 + Math.sin(p * Math.PI) * 0.35);
        this.burstMat.color.copy(this.anomaly ? ORANGE : this.color);
      } else {
        this.burst.visible = false;
        this.core.scale.setScalar(1);
      }

      const selTarget = this.selected ? 1 : 0;
      this.selectionOpacity = U.damp(this.selectionOpacity, selTarget, 6, dt);
      const pulse = 0.7 + 0.3 * Math.sin(elapsed * 3.4);
      this.selectionMat.opacity = this.selectionOpacity * 0.8 * pulse;
      this.selectionRing.rotation.z = elapsed * 0.7;
      this.selectionRing.visible = this.selectionOpacity > 0.01;

      if (this.anomaly) {
        this.anomalyT += dt;
      }
    }
  }

  const ORANGE = new THREE.Color(0xff9a3c);
  AU.ToolSatellite = ToolSatellite;
})();
