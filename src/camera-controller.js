/* ==========================================================================
   AU.CameraController —— OrbitControls 封装 + GSAP 镜头运镜
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  class CameraController {
    constructor(camera, domElement) {
      const controls = new THREE_ADDONS.OrbitControls(camera, domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.055;
      controls.rotateSpeed = 0.62;
      controls.zoomSpeed = 0.72;
      controls.panSpeed = 0.6;
      controls.enablePan = false;
      controls.minDistance = 15;
      controls.maxDistance = 82;
      controls.minPolarAngle = 0.18;
      controls.maxPolarAngle = 1.46;
      controls.autoRotate = false;
      // 带阻尼时 autoRotate 的实际角速度会被显著衰减，这里取较大值保证可感知
      controls.autoRotateSpeed = 4.0;
      controls.target.set(0, 1.2, 0);

      this.camera = camera;
      this.controls = controls;
      this.locked = false;
      this.tween = null;
      this.autoRotate = false;
      this.overviewPosition = new THREE.Vector3(0, 40, 50);
      this.overviewTarget = new THREE.Vector3(0, 1.2, 0);

      camera.position.copy(this.overviewPosition);
      camera.lookAt(this.overviewTarget);
      controls.update();
    }

    update(dt) {
      if (!this.locked) this.controls.update(dt);
    }

    setAutoRotate(on) {
      this.autoRotate = !!on;
      this.controls.autoRotate = !!on;
    }

    _runMotion(position, target, duration, onDone) {
      if (this.tween) this.tween.kill();
      this.locked = true;
      this.controls.enabled = false;
      const cam = this.camera;
      const ctl = this.controls;
      const ease = 'power3.inOut';
      this.tween = gsap.timeline({
        onUpdate: () => cam.lookAt(ctl.target),
        onComplete: () => {
          this.tween = null;
          ctl.enabled = true;
          this.locked = false;
          ctl.update();
          if (onDone) onDone();
        }
      });
      this.tween.to(cam.position, {
        x: position.x, y: position.y, z: position.z,
        duration: duration, ease: ease
      }, 0);
      this.tween.to(ctl.target, {
        x: target.x, y: target.y, z: target.z,
        duration: duration, ease: ease
      }, 0);
      return this.tween;
    }

    /** 全景视角（默认俯视 38°），duration=0 时立即到位 */
    overview(duration, onDone) {
      const d = duration == null ? 1.6 : duration;
      if (!d) {
        if (this.tween) this.tween.kill();
        this.locked = false;
        this.controls.enabled = true;
        this.camera.position.copy(this.overviewPosition);
        this.controls.target.copy(this.overviewTarget);
        this.controls.update();
        if (onDone) onDone();
        return;
      }
      this._runMotion(this.overviewPosition, this.overviewTarget, d, onDone);
    }

    topView(duration) {
      const d = duration == null ? 1.4 : duration;
      this._runMotion(new THREE.Vector3(0, 66, 14), new THREE.Vector3(0, 0, 0), d);
    }

    /** 聚焦某个节点：position 为节点世界坐标，radius 决定接近距离 */
    focus(position, radius, duration, onDone) {
      const dist = U.clamp(radius * 6.0 + 9.0, 12, 24);
      const dir = new THREE.Vector3(position.x, 0, position.z);
      if (dir.lengthSq() < 0.0001) dir.set(0, 0, 1);
      dir.normalize();
      const camPos = new THREE.Vector3(
        position.x + dir.x * dist * 0.82,
        position.y + dist * 0.52,
        position.z + dir.z * dist * 0.82
      );
      const target = new THREE.Vector3(position.x, position.y + radius * 0.15, position.z);
      this._runMotion(camPos, target, duration == null ? 1.5 : duration, onDone);
    }

    /** 页面跳转转场：镜头推近星球直到占满画面 */
    zoomTo(position, radius, duration, onDone) {
      const dir = new THREE.Vector3().subVectors(this.camera.position, position);
      dir.y = 0;
      if (dir.lengthSq() < 0.0001) dir.set(0, 0, 1);
      dir.normalize();
      const dist = Math.max(radius * 2.2, 4.2);
      const camPos = new THREE.Vector3(
        position.x + dir.x * dist,
        position.y + radius * 0.6,
        position.z + dir.z * dist
      );
      const target = new THREE.Vector3(position.x, position.y + radius * 0.08, position.z);
      this._runMotion(camPos, target, duration == null ? 1.0 : duration, onDone);
    }

    cancelMotion() {
      if (this.tween) {
        this.tween.kill();
        this.tween = null;
        this.locked = false;
        this.controls.enabled = true;
        this.controls.update();
      }
    }
  }

  AU.CameraController = CameraController;
})();
