/* ==========================================================================
   AU.GalaxyBackground —— 深空底色 + 星云光雾
   --------------------------------------------------------------------------
   不使用任何位图背景：底色是着色器球壳，星云是加色混合的柔光面片。
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  class GalaxyBackground {
    constructor(scene) {
      this.group = new THREE.Group();
      this.group.name = 'GalaxyBackground';

      const vert = `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `;
      const frag = `
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = smoothstep(-0.75, 0.95, d.y);
          vec3 top = vec3(0.004, 0.008, 0.022);
          vec3 bottom = vec3(0.010, 0.016, 0.040);
          vec3 col = mix(bottom, top, h);
          // 贴着星图平面的一道银河冷光
          float band = pow(max(0.0, 1.0 - abs(d.y)), 7.0);
          col += vec3(0.020, 0.070, 0.150) * band;
          // 右上方的微弱紫雾
          float violet = pow(max(0.0, dot(d, normalize(vec3(0.55, 0.42, -0.72)))), 5.0);
          col += vec3(0.045, 0.016, 0.085) * violet;
          gl_FragColor = vec4(col, 1.0);
        }
      `;

      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(620, 32, 24),
        new THREE.ShaderMaterial({
          vertexShader: vert,
          fragmentShader: frag,
          side: THREE.BackSide,
          depthWrite: false,
          fog: false
        })
      );
      sky.renderOrder = -30;
      this.group.add(sky);

      const soft = U.softDotTexture();
      const nebulae = [
        { color: 0x1a3d9e, pos: [-180, 40, -260], scale: [300, 210, 1], opacity: 0.15 },
        { color: 0x3a1470, pos: [240, 90, -230], scale: [260, 190, 1], opacity: 0.12 },
        { color: 0x0b4a6e, pos: [120, -60, 260], scale: [300, 160, 1], opacity: 0.10 },
        { color: 0x2a184f, pos: [-250, -40, 170], scale: [220, 150, 1], opacity: 0.09 }
      ];
      this.nebulae = [];
      nebulae.forEach((n) => {
        const mat = new THREE.SpriteMaterial({
          map: soft,
          color: n.color,
          transparent: true,
          opacity: n.opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
          fog: false
        });
        const sprite = new THREE.Sprite(mat);
        sprite.position.set(n.pos[0], n.pos[1], n.pos[2]);
        sprite.scale.set(n.scale[0], n.scale[1], 1);
        sprite.renderOrder = -20;
        this.group.add(sprite);
        this.nebulae.push(sprite);
      });

      // 远景微尘：一圈很淡的星图外缘辉光
      const ringMat = new THREE.SpriteMaterial({
        map: soft,
        color: 0x0f3d78,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        fog: false
      });
      const halo = new THREE.Sprite(ringMat);
      halo.position.set(0, -6, -90);
      halo.scale.set(260, 260, 1);
      halo.renderOrder = -19;
      this.group.add(halo);

      scene.add(this.group);
      this.time = 0;
    }

    update(dt) {
      this.time += dt;
      // 极慢的星云呼吸，避免静态背景
      this.nebulae.forEach((s, i) => {
        s.material.opacity = 0.08 + 0.045 * (0.5 + 0.5 * Math.sin(this.time * 0.12 + i * 1.7));
      });
    }
  }

  AU.GalaxyBackground = GalaxyBackground;
})();
