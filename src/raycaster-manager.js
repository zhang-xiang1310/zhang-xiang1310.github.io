/* ==========================================================================
   AU.RaycasterManager —— 鼠标拾取（球体命中区，轻量、无需逐帧射线）
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});

  class RaycasterManager {
    constructor(camera, domElement, hitMeshes, handlers) {
      this.camera = camera;
      this.dom = domElement;
      this.hitMeshes = hitMeshes;
      this.handlers = handlers || {};
      this.raycaster = new THREE.Raycaster();
      this.pointer = new THREE.Vector2();
      this.down = null;
      this.lastHoverAt = 0;
      this.hovered = null;

      this._onDown = this.onPointerDown.bind(this);
      this._onUp = this.onPointerUp.bind(this);
      this._onMove = this.onPointerMove.bind(this);
      this._onLeave = this.onPointerLeave.bind(this);

      domElement.addEventListener('pointerdown', this._onDown);
      window.addEventListener('pointerup', this._onUp);
      domElement.addEventListener('pointermove', this._onMove);
      domElement.addEventListener('pointerleave', this._onLeave);
    }

    setPointer(event) {
      const rect = this.dom.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    }

    pick(event) {
      this.setPointer(event);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
      if (!hits.length) return null;
      return hits[0].object.userData.nodeId || null;
    }

    onPointerDown(event) {
      if (event.button !== 0) return;
      this.down = { x: event.clientX, y: event.clientY, t: performance.now() };
      this.dom.style.cursor = 'grabbing';
    }

    onPointerUp(event) {
      if (!this.down) return;
      const dx = event.clientX - this.down.x;
      const dy = event.clientY - this.down.y;
      const moved = Math.hypot(dx, dy);
      const elapsed = performance.now() - this.down.t;
      this.down = null;
      if (moved < 6 && elapsed < 600) {
        const id = this.pick(event);
        if (id && this.handlers.onClick) this.handlers.onClick(id);
      }
      this.dom.style.cursor = 'grab';
      this.updateHover(event);
    }

    onPointerMove(event) {
      if (this.down) {
        this.dom.style.cursor = 'grabbing';
        return;
      }
      const now = performance.now();
      if (now - this.lastHoverAt < 45) return;
      this.lastHoverAt = now;
      this.updateHover(event);
    }

    updateHover(event) {
      const id = this.pick(event);
      this.dom.style.cursor = id ? 'pointer' : 'grab';
      if (id !== this.hovered) {
        this.hovered = id;
        if (this.handlers.onHover) this.handlers.onHover(id, event.clientX, event.clientY);
      } else if (id && this.handlers.onHoverMove) {
        this.handlers.onHoverMove(id, event.clientX, event.clientY);
      }
    }

    onPointerLeave() {
      if (this.hovered) {
        this.hovered = null;
        if (this.handlers.onHover) this.handlers.onHover(null, 0, 0);
      }
    }
  }

  AU.RaycasterManager = RaycasterManager;
})();
