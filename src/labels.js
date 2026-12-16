/* ==========================================================================
   AU.LabelLayer —— 3D 节点名称标签（DOM 投影层，保证文字清晰）
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  class LabelLayer {
    constructor(container, nodes) {
      this.container = container;
      this.nodes = nodes;
      this.items = [];
      this.activeId = null;
      this._v = new THREE.Vector3();

      nodes.forEach((node) => {
        const el = document.createElement('div');
        el.className = 'au-label au-label--' + node.type;
        el.dataset.id = node.id;
        el.style.setProperty('--c', node.def && node.def.color ? node.def.color : '#45e6ff');
        container.appendChild(el);
        const item = { node: node, el: el, alert: null };
        this.renderItem(item);
        this.items.push(item);
      });
    }

    renderItem(item) {
      const meta = this.metaFor(item.node);
      item.el.innerHTML =
        '<span class="au-label__line"></span>' +
        '<span class="au-label__dot"></span>' +
        (meta.name ? '<span class="au-label__name">' + meta.name + '</span>' : '') +
        (meta.meta ? '<span class="au-label__meta">' + meta.meta + '</span>' : '') +
        '<span class="au-label__alert">!</span>';
    }

    refresh() {
      this.items.forEach((item) => this.renderItem(item));
    }

    metaFor(node) {
      if (node.type === 'core') return { name: 'CORE', meta: '' };
      if (node.type === 'model') {
        if (node.def.pageId) return { name: node.def.name, meta: '' };
        return { name: node.def.name, meta: node.def.share.toFixed(1) + '%' };
      }
      if (node.type === 'agent') return { name: '', meta: node.def.code };
      if (node.type === 'tool') {
        return { name: (node.def && node.def.appName) || '', meta: node.def.code };
      }
      return { name: '', meta: node.def.code };
    }

    setActive(id) {
      this.activeId = id;
      this.items.forEach((item) => {
        const isActive = item.node.id === id;
        item.el.classList.toggle('is-active', isActive);
        item.el.classList.toggle('is-dim', !!id && !isActive);
      });
    }

    setAlert(nodeId, on) {
      const item = this.items.find((i) => i.node.id === nodeId);
      if (!item) return;
      item.alert = !!on;
      item.el.classList.toggle('is-alert', !!on);
    }

    update(camera, width, height) {
      const placed = [];
      for (let i = 0; i < this.items.length; i++) {
        const item = this.items[i];
        const node = item.node;
        if (!node.anchor) continue;
        node.anchor.getWorldPosition(this._v);
        const p = U.project(this._v, camera, width, height);
        if (!p.visible) {
          item.el.style.display = 'none';
          continue;
        }
        // 屏幕外的标签也隐藏
        if (p.x < -60 || p.x > width + 60 || p.y < -40 || p.y > height + 40) {
          item.el.style.display = 'none';
          continue;
        }

        // 轻量屏幕空间避让：同类标签靠得太近时向上错开，避免叠字
        const isTool = node.type === 'tool';
        const boxW = isTool ? 78 : node.type === 'core' ? 96 : 104;
        const boxH = isTool ? 17 : 21;
        let x = p.x;
        let y = p.y;
        let guard = 0;
        while (guard < 4) {
          let hit = false;
          for (let k = 0; k < placed.length; k++) {
            const r = placed[k];
            if (Math.abs(r.x - x) < (r.w + boxW) * 0.5 - 6 && Math.abs(r.y - y) < (r.h + boxH) * 0.5) {
              hit = true;
              break;
            }
          }
          if (!hit) break;
          y -= boxH + 2;
          guard += 1;
        }
        placed.push({ x: x, y: y, w: boxW, h: boxH });

        item.el.style.display = '';
        item.el.classList.toggle('is-hot', (node.activity || 0) > 0.7);
        item.el.style.transform =
          'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%,-100%)';
        item.el.style.opacity = this.activeId
          ? item.node.id === this.activeId
            ? '1'
            : '0.32'
          : '';
      }
    }
  }

  AU.LabelLayer = LabelLayer;
})();
