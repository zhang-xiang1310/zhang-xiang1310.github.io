/* ==========================================================================
   AU.ModelPlanet —— 模型星球
   --------------------------------------------------------------------------
   · 程序化表面纹理 + 云层 + 菲涅尔大气辉光 + 外发光
   · 自转、公转、卫星、选中环、异常脉冲
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;
  const DEG = Math.PI / 180;

  class ModelPlanet {
    constructor(scene, def) {
      this.def = def;
      this.id = def.id;
      this.color = new THREE.Color(def.color);
      this.size = def.size;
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

      this.group = new THREE.Group();
      this.group.name = 'planet-' + def.id;

      const tex = AU.TextureFactory.get(def);
      this.textures = tex;

      const geo = new THREE.SphereGeometry(this.size, 56, 40);
      this.surfaceMat = new THREE.MeshStandardMaterial({
        map: tex.map,
        emissiveMap: tex.emissiveMap,
        emissive: this.color.clone(),
        emissiveIntensity: 0.34,
        roughness: 0.82,
        metalness: 0.12,
        bumpMap: tex.map,
        bumpScale: 0.025
      });
      this.sphere = new THREE.Mesh(geo, this.surfaceMat);
      this.sphere.rotation.z = 0.15;
      this.group.add(this.sphere);

      if (tex.clouds) {
        this.cloudMat = new THREE.MeshStandardMaterial({
          map: tex.clouds,
          transparent: true,
          opacity: 0.5,
          depthWrite: false,
          roughness: 1,
          metalness: 0,
          emissive: 0x0a1a2a,
          emissiveIntensity: 0.2
        });
        this.clouds = new THREE.Mesh(new THREE.SphereGeometry(this.size * 1.014, 48, 32), this.cloudMat);
        this.group.add(this.clouds);
      }

      this.atmoMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: this.color.clone() },
          uIntensity: { value: 0.8 },
          uPower: { value: 2.6 }
        },
        vertexShader: `
          varying vec3 vW;
          varying vec3 vN;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            vN = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uIntensity;
          uniform float uPower;
          varying vec3 vW;
          varying vec3 vN;
          void main() {
            vec3 V = normalize(cameraPosition - vW);
            float f = pow(1.0 - clamp(dot(normalize(vN), V), 0.0, 1.0), uPower);
            gl_FragColor = vec4(uColor * (0.8 + f), f * uIntensity);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      this.atmosphere = new THREE.Mesh(new THREE.SphereGeometry(this.size * 1.11, 40, 28), this.atmoMat);
      this.group.add(this.atmosphere);

      const glowMat = new THREE.SpriteMaterial({
        map: U.softDotTexture(),
        color: this.color.clone(),
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.glow = new THREE.Sprite(glowMat);
      this.glow.scale.set(this.size * 6.2, this.size * 6.2, 1);
      this.group.add(this.glow);

      this.buildSelectionRing();
      this.buildAnomalyRing();
      this.buildMoons();
      this.buildRings();

      this.anchor = new THREE.Object3D();
      this.anchor.position.set(0, this.size + 0.75, 0);
      this.group.add(this.anchor);

      this.hit = new THREE.Mesh(
        new THREE.SphereGeometry(this.size * 1.65, 16, 12),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
      );
      this.hit.userData.nodeId = this.id;
      this.group.add(this.hit);

      AU.orbitPosition(this.orbit, this.angle, this.group.position);
      scene.add(this.group);
    }

    buildSelectionRing() {
      const mat = new THREE.MeshBasicMaterial({
        color: this.def.accent,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      this.selectionMat = mat;
      this.selectionRing = new THREE.Mesh(new THREE.TorusGeometry(this.size * 1.42, 0.016, 6, 96), mat);
      this.selectionRing.rotation.x = Math.PI / 2;
      this.selectionRing.renderOrder = 3;
      this.group.add(this.selectionRing);

      this.selectionRing2 = new THREE.Mesh(
        new THREE.TorusGeometry(this.size * 1.72, 0.008, 6, 96),
        new THREE.MeshBasicMaterial({
          color: 0xbfefff,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      this.selectionRing2.rotation.x = Math.PI / 2 + 0.18;
      this.group.add(this.selectionRing2);
    }

    buildAnomalyRing() {
      this.anomalyMat = new THREE.MeshBasicMaterial({
        color: 0xff9a3c,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.anomalyRing = new THREE.Mesh(new THREE.TorusGeometry(this.size * 1.55, 0.035, 6, 80), this.anomalyMat);
      this.anomalyRing.rotation.x = Math.PI / 2;
      this.anomalyRing.visible = false;
      this.group.add(this.anomalyRing);
    }

    buildMoons() {
      this.moons = [];
      const count = this.size > 2 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const pivot = new THREE.Object3D();
        pivot.rotation.x = U.rand(-0.4, 0.4);
        pivot.rotation.z = U.rand(-0.3, 0.3);
        const radius = this.size * (1.9 + i * 0.55);
        const moon = new THREE.Mesh(
          new THREE.SphereGeometry(this.size * (0.11 - i * 0.025), 16, 12),
          new THREE.MeshStandardMaterial({
            color: 0x8aa6c8,
            roughness: 0.9,
            metalness: 0.15,
            emissive: this.color.clone(),
            emissiveIntensity: 0.18
          })
        );
        moon.position.set(radius, 0, 0);
        pivot.add(moon);
        this.group.add(pivot);
        this.moons.push({ pivot: pivot, speed: U.rand(0.35, 0.7) * (i ? -1 : 1), phase: U.rand(0, U.TAU) });
      }
    }

    buildRings() {
      this.planetRings = [];
      if (!this.def.rings) return;
      const ringAccent = new THREE.Color(this.def.accent);
      const ringBase = new THREE.Color(this.def.color);
      const specs = [
        { r: this.size * 1.55, tube: 0.016, color: ringAccent, opacity: 0.55 },
        { r: this.size * 1.78, tube: 0.01, color: ringBase, opacity: 0.42 },
        { r: this.size * 2.02, tube: 0.008, color: ringAccent.clone().lerp(new THREE.Color(0xffffff), 0.45), opacity: 0.3 }
      ];
      specs.forEach((s) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(s.r, s.tube, 6, 128),
          new THREE.MeshBasicMaterial({
            color: s.color,
            transparent: true,
            opacity: s.opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
          })
        );
        ring.rotation.x = Math.PI / 2 - 0.32;
        ring.rotation.z = 0.2;
        this.group.add(ring);
        this.planetRings.push(ring);
      });
    }

    setActivity(value) {
      this.activity = U.clamp(value, 0, 1);
    }

    setSelected(on) {
      this.selected = !!on;
    }

    setDimmed(on) {
      this.dimmed = !!on;
    }

    setAnomaly(on) {
      this.anomaly = !!on;
      this.anomalyT = 0;
      this.anomalyRing.visible = !!on;
      if (!on) this.anomalyRing.material.opacity = 0;
    }

    update(dt, elapsed) {
      this.displayActivity = U.damp(this.displayActivity, this.activity, 3, dt);
      const act = this.displayActivity;
      const dimTarget = this.dimmed ? 0.26 : 1;
      this.dimFactor = U.damp(this.dimFactor, dimTarget, 4, dt);

      // 公转
      this.angle += dt * this.orbit.speed * (0.55 + act * 0.85);
      AU.orbitPosition(this.orbit, this.angle, this.group.position);

      // 自转
      this.sphere.rotation.y += dt * (0.055 + act * 0.13);
      if (this.clouds) this.clouds.rotation.y += dt * (0.075 + act * 0.16);
      this.atmosphere.rotation.y += dt * 0.02;

      const selectedBoost = this.selected ? 1 : 0;
      this.surfaceMat.emissiveIntensity = (0.2 + act * 0.4 + selectedBoost * 0.16) * this.dimFactor;
      if (this.cloudMat) this.cloudMat.opacity = (0.36 + act * 0.2) * (this.dimmed ? 0.55 : 1);
      this.atmoMat.uniforms.uIntensity.value = (0.32 + act * 0.4 + selectedBoost * 0.12) * this.dimFactor;
      this.glow.material.opacity = (0.12 + act * 0.12 + selectedBoost * 0.07) * this.dimFactor;
      this.glow.scale.setScalar(this.size * (5.6 + act * 0.8 + (this.selected ? 0.3 : 0)));

      // 卫星
      this.moons.forEach((m) => {
        m.pivot.rotation.y = elapsed * m.speed + m.phase;
      });

      // 选中环
      const selTarget = this.selected ? 1 : 0;
      this.selectionOpacity = U.damp(this.selectionOpacity, selTarget, 6, dt);
      const ringPulse = 0.7 + 0.3 * Math.sin(elapsed * 3.4);
      this.selectionMat.opacity = this.selectionOpacity * 0.5 * ringPulse;
      this.selectionRing2.material.opacity = this.selectionOpacity * 0.16 * ringPulse;
      this.selectionRing.rotation.z = elapsed * 0.6;
      this.selectionRing2.rotation.z = -elapsed * 0.35;
      this.selectionRing.visible = this.selectionOpacity > 0.01;

      // 异常
      if (this.anomaly) {
        this.anomalyT += dt;
        const p = (this.anomalyT * 0.9) % 1;
        this.anomalyRing.material.opacity = (1 - p) * 0.7;
        this.anomalyRing.scale.setScalar(1 + p * 0.55);
        this.anomalyRing.rotation.z = elapsed * 1.1;
      } else if (this.anomalyRing.visible) {
        this.anomalyRing.material.opacity = Math.max(0, this.anomalyRing.material.opacity - dt * 1.5);
        if (this.anomalyRing.material.opacity <= 0.001) this.anomalyRing.visible = false;
      }
    }
  }

  AU.ModelPlanet = ModelPlanet;
})();
