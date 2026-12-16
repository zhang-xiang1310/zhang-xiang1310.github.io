/* ==========================================================================
   AU.UniverseScene —— WebGL 渲染器 / 场景 / 摄影机 / 灯光 / Bloom 后期
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});

  class UniverseScene {
    constructor(canvas) {
      this.canvas = canvas;
      this.lastFrameTime = performance.now();
      this.elapsed = 0;

      const renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        powerPreference: 'high-performance',
        stencil: false
      });
      const dprCap = window.innerWidth > 1600 ? 1.5 : 1.75;
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, dprCap);
      renderer.setPixelRatio(this.pixelRatio);
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.setClearColor(0x02040b, 1);
      this.renderer = renderer;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x02040b);
      this.scene.fog = new THREE.FogExp2(0x030714, 0.0034);

      const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 1400);
      camera.position.set(0, 40, 50);
      this.camera = camera;

      this.setupLights();
      this.setupComposer();
      this.cameraController = new AU.CameraController(camera, renderer.domElement);

      this.onResize = this.onResize.bind(this);
      window.addEventListener('resize', this.onResize);
    }

    setupLights() {
      const scene = this.scene;

      const hemi = new THREE.HemisphereLight(0x9fc9ff, 0x050a16, 0.62);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xcfeaff, 2.1);
      key.position.set(20, 30, 18);
      scene.add(key);

      const rim = new THREE.DirectionalLight(0x2f6bff, 1.15);
      rim.position.set(-26, -6, -22);
      scene.add(rim);

      const fill = new THREE.DirectionalLight(0x7a4dff, 0.45);
      fill.position.set(-10, 12, 26);
      scene.add(fill);

      // 能量核心的青色点光，给附近星球打轮廓
      const coreLight = new THREE.PointLight(0x3fe2ff, 180, 62, 2);
      coreLight.position.set(0, 1.6, 0);
      scene.add(coreLight);
      this.coreLight = coreLight;

      const warmLight = new THREE.PointLight(0xff9a3c, 26, 40, 2);
      warmLight.position.set(24, 6, -18);
      scene.add(warmLight);
      this.warmLight = warmLight;
    }

    setupComposer() {
      const size = new THREE.Vector2(window.innerWidth, window.innerHeight);
      const composer = new THREE_ADDONS.EffectComposer(this.renderer);
      composer.setPixelRatio(this.pixelRatio);
      composer.setSize(size.x, size.y);

      const renderPass = new THREE_ADDONS.RenderPass(this.scene, this.camera);
      composer.addPass(renderPass);

      const bloom = new THREE_ADDONS.UnrealBloomPass(
        new THREE.Vector2(size.x, size.y),
        0.64,   // strength
        0.52,   // radius
        0.8     // threshold
      );
      composer.addPass(bloom);

      const output = new THREE_ADDONS.OutputPass();
      composer.addPass(output);

      this.composer = composer;
      this.bloom = bloom;
    }

    onResize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
      this.composer.setSize(w, h);
      const dprCap = w > 1600 ? 1.5 : 1.75;
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      if (dpr !== this.pixelRatio) {
        this.pixelRatio = dpr;
        this.renderer.setPixelRatio(dpr);
        this.composer.setPixelRatio(dpr);
        this.composer.setSize(w, h);
      }
    }

    resize() {
      this.onResize();
    }

    render() {
      this.composer.render();
    }

    getDelta() {
      const now = performance.now();
      const dt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      // 标签页切回 / 长时间挂起时收敛步长，避免物体瞬移
      return Math.min(Math.max(dt, 0.0001), 0.05);
    }
  }

  AU.UniverseScene = UniverseScene;
})();
