/* ==========================================================================
   AU.EnergyCore —— 中央能源核心
   --------------------------------------------------------------------------
   · 着色器能量球（fbm 噪声 + 菲涅尔边缘光）
   · 三层倾斜能量环 + 环绕光点
   · 垂直能量光束、地面光斑、镜头光晕
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  const CORE_VERT = `
    varying vec3 vW;
    varying vec3 vN;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vW = wp.xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const CORE_FRAG = `
    uniform float uTime;
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    varying vec3 vW;
    varying vec3 vN;

    float hash(vec3 p) {
      p = fract(p * 0.3183099 + 0.1);
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float noise(vec3 x) {
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
        mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
        f.z
      );
    }
    float fbm(vec3 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p *= 2.03;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec3 V = normalize(cameraPosition - vW);
      float fres = pow(1.0 - clamp(dot(normalize(vN), V), 0.0, 1.0), 2.1);

      float n1 = fbm(vW * 0.55 + vec3(0.0, uTime * 0.32, uTime * 0.09));
      float n2 = fbm(vW * 1.1 - vec3(uTime * 0.18, uTime * 0.05, 0.0));
      float n3 = fbm(vW * 2.2 + vec3(uTime * 0.4));

      vec3 col = mix(uColorA, uColorB, smoothstep(0.22, 0.78, n1));
      col += vec3(0.06, 0.30, 0.70) * pow(n2, 2.2);
      col += vec3(0.40, 0.85, 1.0) * pow(n3, 5.0) * 0.45;
      col += uColorB * fres * 1.05;

      float pulse = 0.72 + 0.08 * sin(uTime * 1.7) + 0.035 * sin(uTime * 4.3);
      gl_FragColor = vec4(col * pulse, 1.0);
    }
  `;

  const SHELL_VERT = `
    varying vec3 vW;
    varying vec3 vN;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vW = wp.xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const SHELL_FRAG = `
    uniform float uTime;
    uniform vec3 uColor;
    uniform float uIntensity;
    varying vec3 vW;
    varying vec3 vN;
    void main() {
      vec3 V = normalize(cameraPosition - vW);
      float f = pow(1.0 - clamp(dot(normalize(vN), V), 0.0, 1.0), 2.8);
      float pulse = 0.82 + 0.18 * sin(uTime * 1.3);
      gl_FragColor = vec4(uColor * f * uIntensity * pulse, f * 0.34 * uIntensity);
    }
  `;

  const BEAM_VERT = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const BEAM_FRAG = `
    uniform float uTime;
    uniform float uOpacity;
    varying vec2 vUv;
    void main() {
      float fade = pow(1.0 - vUv.y, 2.1);
      float bands = 0.72 + 0.28 * sin(vUv.y * 22.0 - uTime * 2.4);
      vec3 col = mix(vec3(0.06, 0.36, 0.9), vec3(0.42, 0.9, 1.0), fade);
      gl_FragColor = vec4(col, fade * bands * uOpacity);
    }
  `;

  class EnergyCore {
    constructor(scene) {
      this.group = new THREE.Group();
      this.group.name = 'EnergyCore';
      this.group.position.set(0, 2.6, 0);
      this.baseY = 2.6;
      this.time = 0;
      this.rings = [];
      this.orbs = [];
      this.intensity = 1;

      this.materials = {};

      this.buildSphere();
      this.buildShell();
      this.buildRings();
      this.buildCorona();
      this.buildOrbs();
      this.buildBeam();
      this.buildGlow();
      this.buildHitArea();

      this.light = new THREE.PointLight(0x55e8ff, 150, 60, 2);
      this.light.position.set(0, 0, 0);
      this.group.add(this.light);

      scene.add(this.group);

      this.node = {
        id: 'core',
        type: 'core',
        name: '平台核心',
        group: this.group,
        anchor: this.anchor,
        radius: 2.6
      };
    }

    buildSphere() {
      this.coreMat = new THREE.ShaderMaterial({
        vertexShader: CORE_VERT,
        fragmentShader: CORE_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uColorA: { value: new THREE.Color(0x06266e) },
          uColorB: { value: new THREE.Color(0x5fe4ff) }
        }
      });
      this.sphere = new THREE.Mesh(new THREE.SphereGeometry(1.92, 72, 52), this.coreMat);
      this.group.add(this.sphere);
      this.materials.core = this.coreMat;
    }

    buildShell() {
      this.shellMat = new THREE.ShaderMaterial({
        vertexShader: SHELL_VERT,
        fragmentShader: SHELL_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(0x59eaff) },
          uIntensity: { value: 1.0 }
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      this.shell = new THREE.Mesh(new THREE.SphereGeometry(2.48, 48, 32), this.shellMat);
      this.group.add(this.shell);

      this.wire = new THREE.Mesh(
        new THREE.IcosahedronGeometry(2.15, 2),
        new THREE.MeshBasicMaterial({
          color: 0x63e9ff,
          wireframe: true,
          transparent: true,
          opacity: 0.13,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      this.group.add(this.wire);
    }

    buildRings() {
      const specs = [
        { r: 3.3, tube: 0.018, color: 0x4fe8ff, tiltX: 0.2, tiltZ: 0.15, speed: 0.32, opacity: 0.62 },
        { r: 4.05, tube: 0.014, color: 0x2f9dff, tiltX: -0.34, tiltZ: -0.2, speed: -0.22, opacity: 0.46 },
        { r: 4.8, tube: 0.012, color: 0x6aa8ff, tiltX: 0.55, tiltZ: 0.3, speed: 0.16, opacity: 0.32 }
      ];
      specs.forEach((s) => {
        const pivot = new THREE.Group();
        pivot.rotation.set(Math.PI / 2 + s.tiltX, 0, s.tiltZ);
        const torus = new THREE.Mesh(
          new THREE.TorusGeometry(s.r, s.tube, 8, 180),
          new THREE.MeshBasicMaterial({
            color: s.color,
            transparent: true,
            opacity: s.opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        pivot.add(torus);
        for (let i = 0; i < 2; i++) {
          const bead = new THREE.Mesh(
            new THREE.SphereGeometry(0.055, 10, 10),
            new THREE.MeshBasicMaterial({ color: 0xcafcff })
          );
          bead.position.set(Math.cos(i * Math.PI) * s.r, Math.sin(i * Math.PI) * s.r, 0);
          pivot.add(bead);
        }
        this.group.add(pivot);
        this.rings.push({ pivot: pivot, speed: s.speed, torus: torus });
      });
    }

    buildCorona() {
      const count = 620;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const theta = Math.acos(U.rand(-1, 1));
        const phi = U.rand(0, U.TAU);
        const r = U.rand(2.15, 3.55);
        positions[i * 3] = r * Math.sin(theta) * Math.cos(phi);
        positions[i * 3 + 1] = r * Math.cos(theta) * 1.25;
        positions[i * 3 + 2] = r * Math.sin(theta) * Math.sin(phi);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.corona = new THREE.Points(
        geo,
        new THREE.PointsMaterial({
          color: 0x9ff7ff,
          size: 0.075,
          map: U.softDotTexture(),
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          sizeAttenuation: true
        })
      );
      this.group.add(this.corona);
    }

    buildOrbs() {
      for (let i = 0; i < 7; i++) {
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(U.rand(0.07, 0.14), 10, 10),
          new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xc8fbff : 0x4fd8ff })
        );
        this.group.add(orb);
        this.orbs.push({
          mesh: orb,
          radius: U.rand(3.2, 5.2),
          speed: U.rand(0.25, 0.6) * (Math.random() > 0.5 ? 1 : -1),
          phase: U.rand(0, U.TAU),
          tilt: U.rand(-0.8, 0.8)
        });
      }
    }

    buildBeam() {
      const geo = new THREE.CylinderGeometry(0.08, 0.55, 20, 24, 1, true);
      this.beamMat = new THREE.ShaderMaterial({
        vertexShader: BEAM_VERT,
        fragmentShader: BEAM_FRAG,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.16 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
      });
      this.beam = new THREE.Mesh(geo, this.beamMat);
      this.beam.position.y = 10.2;
      this.group.add(this.beam);

      const geoDown = new THREE.CylinderGeometry(0.9, 0.16, 4.0, 24, 1, true);
      this.beamDown = new THREE.Mesh(geoDown, this.beamMat);
      this.beamDown.position.y = -2.7;
      this.group.add(this.beamDown);
    }

    buildGlow() {
      const soft = U.softDotTexture();
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft,
        color: 0x4fdfff,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false
      }));
      glow.scale.set(9.5, 9.5, 1);
      glow.renderOrder = 4;
      this.group.add(glow);
      this.glowSprite = glow;

      const flare = new THREE.Sprite(new THREE.SpriteMaterial({
        map: U.flareTexture(),
        color: 0x8fefff,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false
      }));
      flare.scale.set(22, 5.5, 1);
      flare.renderOrder = 5;
      this.group.add(flare);
      this.flare = flare;

      const base = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 18),
        new THREE.MeshBasicMaterial({
          map: soft,
          color: 0x2ec8ff,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      base.rotation.x = -Math.PI / 2;
      base.position.y = -this.baseY + 0.06;
      this.group.add(base);
      this.baseGlow = base;

      this.anchor = new THREE.Object3D();
      this.anchor.position.set(0, 4.1, 0);
      this.group.add(this.anchor);
    }

    buildHitArea() {
      this.hit = new THREE.Mesh(
        new THREE.SphereGeometry(4.0, 16, 12),
        new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          depthWrite: false,
          colorWrite: false
        })
      );
      this.hit.userData.nodeId = 'core';
      this.group.add(this.hit);
    }

    setIntensity(v) {
      this.intensity = v;
    }

    /**
     * @param {number} dt
     * @param {number} elapsed
     * @param {number} activity 0..1 平台综合负载
     */
    update(dt, elapsed, activity) {
      this.time = elapsed;
      const load = activity == null ? 0.6 : activity;

      this.coreMat.uniforms.uTime.value = elapsed;
      this.shellMat.uniforms.uTime.value = elapsed;
      this.shellMat.uniforms.uIntensity.value = 0.55 + load * 0.35;
      this.beamMat.uniforms.uTime.value = elapsed;
      this.beamMat.uniforms.uOpacity.value = 0.1 + load * 0.1;

      this.sphere.rotation.y = elapsed * 0.09;
      this.wire.rotation.y = -elapsed * 0.06;
      this.wire.rotation.x = elapsed * 0.025;

      const pulse = 1 + Math.sin(elapsed * 1.6) * 0.035;
      this.shell.scale.setScalar(pulse);
      this.shellMat.uniforms.uColor.value.setRGB(0.35, 0.92, 1.0);

      this.rings.forEach((r, i) => {
        r.pivot.rotation.z += dt * r.speed;
        r.torus.material.opacity = (i === 0 ? 0.62 : i === 1 ? 0.46 : 0.32) * (0.7 + 0.3 * Math.sin(elapsed * 1.2 + i));
      });

      this.corona.rotation.y += dt * 0.09;
      this.corona.rotation.x = Math.sin(elapsed * 0.2) * 0.08;

      this.orbs.forEach((o, i) => {
        const a = elapsed * o.speed + o.phase;
        const r = o.radius;
        o.mesh.position.set(
          Math.cos(a) * r,
          Math.sin(a) * r * Math.sin(o.tilt) * 0.6 + Math.sin(elapsed * 0.8 + i) * 0.12,
          Math.sin(a) * r * Math.cos(o.tilt)
        );
        const s = 0.8 + 0.4 * Math.sin(elapsed * 3 + i * 1.3);
        o.mesh.scale.setScalar(s);
      });

      this.glowSprite.material.opacity = 0.2 + load * 0.1 + Math.sin(elapsed * 1.8) * 0.025;
      this.glowSprite.scale.setScalar(9.2 + load * 1.2 + Math.sin(elapsed * 1.8) * 0.4);
      this.flare.material.opacity = 0.13 + load * 0.08;
      this.flare.scale.set(20 + load * 3, 5.2, 1);
      this.baseGlow.material.opacity = 0.12 + load * 0.08;
      this.light.intensity = 85 + load * 55 + Math.sin(elapsed * 1.6) * 10;

      this.group.position.y = this.baseY + Math.sin(elapsed * 0.55) * 0.07;
      this.anchor.position.y = 4.1 + Math.sin(elapsed * 0.55) * 0.07;
    }
  }

  AU.EnergyCore = EnergyCore;
})();
