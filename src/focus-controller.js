/* ==========================================================================
   AU.FocusController —— 选中节点后的镜头聚焦 / 取消聚焦
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});

  class FocusController {
    constructor(cameraController) {
      this.cameraController = cameraController;
      this.currentId = null;
      this._pos = new THREE.Vector3();
    }

    get isFocused() {
      return !!this.currentId;
    }

    focus(node) {
      this.currentId = node.id;
      node.group.getWorldPosition(this._pos);
      const radius = node.radius || 2;
      this.cameraController.focus(this._pos, radius, 1.5);
    }

    clear(duration) {
      this.currentId = null;
      this.cameraController.overview(duration == null ? 1.5 : duration);
    }

    top() {
      this.cameraController.topView();
    }
  }

  AU.FocusController = FocusController;
})();
