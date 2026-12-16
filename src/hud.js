/* ==========================================================================
   AU.HUD —— HUD 顶栏 / 视角控制 / 时间轴 / 播放控制
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  class HUD {
    constructor(data, handlers) {
      this.data = data;
      this.handlers = handlers || {};
      this.paused = false;
      this.live = true;
      this.autoRotate = false;
      this.alertCount = 0;
      this.startedAt = Date.now();

      this.clockEl = document.getElementById('au-clock');
      this.fpsEl = document.getElementById('au-fps');
      this.alertEl = document.getElementById('au-alert-count');
      this.playBtn = document.getElementById('au-play');
      this.liveBtn = document.getElementById('au-live');
      this.autoBtn = document.getElementById('au-autorotate');
      this.resetBtn = document.getElementById('au-reset');
      this.cursorEl = document.getElementById('au-cursor');
      this.markersEl = document.getElementById('au-markers');

      this.metrics = new AU.MetricsPanel(data, (id) => {
        if (this.handlers.onSelect) this.handlers.onSelect(id);
      });

      this.buildTimeline();
      this.bind();
      this.startClock();
    }

    buildTimeline() {
      const ticks = document.getElementById('au-ticks');
      if (!ticks) return;
      const span = this.data.timeline.spanMinutes;
      const count = this.data.timeline.tickCount;
      let html = '';
      for (let i = 0; i <= count; i++) {
        const minutesAgo = span - (span / count) * i;
        const label = i === count ? 'NOW' : '-' + Math.round(minutesAgo) + 'm';
        html += '<span class="au-tick" style="left:' + ((i / count) * 100).toFixed(2) + '%"><i></i><em>' + label + '</em></span>';
      }
      ticks.innerHTML = html;

      // 预置几条历史事件标记，让时间轴有"已经发生"的层次
      const seeds = [
        { pct: 18, level: 'info' },
        { pct: 37, level: 'ok' },
        { pct: 56, level: 'warn' },
        { pct: 72, level: 'ok' },
        { pct: 88, level: 'alert' }
      ];
      seeds.forEach((s) => this.addMarker(s.level, s.pct));
    }

    bind() {
      if (this.playBtn) {
        this.playBtn.addEventListener('click', () => {
          if (this.handlers.onTogglePlay) this.handlers.onTogglePlay();
        });
      }
      if (this.liveBtn) {
        this.liveBtn.addEventListener('click', () => {
          if (this.handlers.onLive) this.handlers.onLive();
        });
      }
      if (this.autoBtn) {
        this.autoBtn.addEventListener('click', () => {
          this.autoRotate = !this.autoRotate;
          this.autoBtn.classList.toggle('is-on', this.autoRotate);
          this.autoBtn.setAttribute('aria-pressed', String(this.autoRotate));
          if (this.handlers.onToggleAutoRotate) this.handlers.onToggleAutoRotate(this.autoRotate);
        });
      }
      if (this.resetBtn) {
        this.resetBtn.addEventListener('click', () => {
          if (this.handlers.onReset) this.handlers.onReset();
        });
      }
      document.querySelectorAll('[data-view]').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('[data-view]').forEach((b) => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          if (this.handlers.onView) this.handlers.onView(btn.dataset.view);
        });
      });
    }

    startClock() {
      const tick = () => {
        if (this.clockEl) {
          this.clockEl.textContent = new Date().toLocaleTimeString('zh-CN', { hour12: false });
        }
        this.updateCursor();
      };
      tick();
      this.clockTimer = setInterval(tick, 1000);
    }

    updateCursor() {
      if (!this.cursorEl) return;
      // 时间轴是“截至当前”的滚动窗口，NOW 固定在右端
      this.cursorEl.style.left = 'calc(100% - 1px)';
    }

    addMarker(level, pct) {
      if (!this.markersEl) return;
      const marker = document.createElement('i');
      marker.className = 'au-marker au-marker--' + (level || 'info');
      marker.style.left = (pct == null ? 99.5 : pct) + '%';
      this.markersEl.appendChild(marker);
      while (this.markersEl.children.length > 22) {
        this.markersEl.removeChild(this.markersEl.firstElementChild);
      }
    }

    pushEvent(event) {
      this.addMarker(event.level, 99.4);
      if (event.level === 'alert') {
        this.alertCount += 1;
        if (this.alertEl) this.alertEl.textContent = String(this.alertCount);
      }
    }

    update(snapshot) {
      this.metrics.update(snapshot);
    }

    setActive(id) {
      this.metrics.setActive(id);
    }

    setPaused(paused) {
      this.paused = !!paused;
      if (this.playBtn) {
        this.playBtn.classList.toggle('is-paused', this.paused);
        this.playBtn.setAttribute('aria-label', this.paused ? '继续数据流' : '暂停数据流');
      }
      if (this.liveBtn) this.liveBtn.classList.toggle('is-off', this.paused);
    }

    setLive(live) {
      this.live = !!live;
      if (this.liveBtn) this.liveBtn.classList.toggle('is-off', !this.live);
      if (this.live) {
        this.startedAt = Date.now();
        this.setPaused(false);
      }
    }

    setAutoRotate(on) {
      this.autoRotate = !!on;
      if (this.autoBtn) {
        this.autoBtn.classList.toggle('is-on', this.autoRotate);
        this.autoBtn.setAttribute('aria-pressed', String(this.autoRotate));
      }
    }

    setFps(fps) {
      if (this.fpsEl) this.fpsEl.textContent = Math.round(fps) + ' FPS';
    }

    resetAlerts() {
      this.alertCount = 0;
      if (this.alertEl) this.alertEl.textContent = '0';
    }
  }

  AU.HUD = HUD;
})();
