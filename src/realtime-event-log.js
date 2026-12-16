/* ==========================================================================
   AU.RealtimeEventLog —— 底部实时事件日志
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  const LEVEL_TEXT = { info: 'INFO', ok: 'OK', warn: 'WARN', alert: 'ALERT' };

  function timeText(date) {
    return date.toLocaleTimeString('zh-CN', { hour12: false });
  }

  class RealtimeEventLog {
    constructor(listEl, countEl, maxRows) {
      this.listEl = listEl;
      this.countEl = countEl;
      this.maxRows = maxRows || 26;
      this.count = 0;
      this.paused = false;
    }

    push(event) {
      const li = document.createElement('li');
      li.className = 'au-log__row au-log__row--' + event.level;
      li.innerHTML =
        '<span class="au-log__time">' + timeText(event.time) + '</span>' +
        '<span class="au-log__level">' + (LEVEL_TEXT[event.level] || 'INFO') + '</span>' +
        '<span class="au-log__node">' + event.node + '</span>' +
        '<span class="au-log__text">' + event.text + '</span>';
      this.listEl.prepend(li);
      while (this.listEl.children.length > this.maxRows) {
        this.listEl.removeChild(this.listEl.lastElementChild);
      }
      this.count += 1;
      if (this.countEl) this.countEl.textContent = String(this.count);
    }

    seed(events) {
      events.forEach((e) => this.push(e));
    }

    setPaused(paused) {
      this.paused = !!paused;
      this.listEl.classList.toggle('is-paused', this.paused);
      const wrap = this.listEl.closest('.au-log');
      if (wrap) wrap.classList.toggle('is-paused', this.paused);
    }
  }

  AU.RealtimeEventLog = RealtimeEventLog;
})();
