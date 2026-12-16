/* ==========================================================================
   AU.MetricsPanel —— 顶部关键指标 + 左侧星图导航
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  class MetricsPanel {
    constructor(data, onSelect) {
      this.data = data;
      this.onSelect = onSelect;
      this.items = {};
      this.navItems = {};
      this.refs = {
        token: document.getElementById('metric-token'),
        agent: document.getElementById('metric-agent'),
        users: document.getElementById('metric-users'),
        success: document.getElementById('metric-success')
      };
      this.buildNav('nav-models', data.models, 'model', (d) => d.share.toFixed(1) + '%');
      this.buildNav('nav-agents', data.agents, 'agent', (d) => U.formatInt(d.calls));
      this.buildNav('nav-tools', data.tools, 'tool', (d) => U.formatInt(d.calls));
    }

    buildNav(containerId, list, type, valueText) {
      const ul = document.getElementById(containerId);
      if (!ul) return;
      const max = Math.max.apply(null, list.map((d) => d.share || d.calls || 1));
      list.forEach((def) => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'au-nav__item au-nav__item--' + type;
        btn.dataset.id = def.id;
        const width = ((def.share || def.calls) / max) * 100;
        btn.innerHTML =
          '<span class="au-nav__dot" style="--c:' + def.color + '"></span>' +
          '<span class="au-nav__body">' +
            '<span class="au-nav__row">' +
              '<span class="au-nav__name">' + (def.name || def.code) + '</span>' +
              '<span class="au-nav__val">' + valueText(def) + '</span>' +
            '</span>' +
            '<span class="au-nav__meter"><i style="width:' + width.toFixed(1) + '%;--c:' + def.color + '"></i></span>' +
          '</span>';
        btn.addEventListener('click', () => {
          if (this.onSelect) this.onSelect(def.id);
        });
        li.appendChild(btn);
        ul.appendChild(li);
        this.navItems[def.id] = btn;
      });
    }

    update(snapshot) {
      const s = snapshot.stats;
      const refs = this.refs;
      if (refs.token) U.animateNumber(refs.token, s.token / 1e6, (v) => v.toFixed(1) + 'M', 700);
      if (refs.agent) U.animateNumber(refs.agent, s.agentCalls, U.formatInt, 700);
      if (refs.users) U.animateNumber(refs.users, s.activeUsers, U.formatInt, 700);
      if (refs.success) U.animateNumber(refs.success, s.successRate, (v) => v.toFixed(2) + '%', 700);

      Object.keys(this.navItems).forEach((id) => {
        const btn = this.navItems[id];
        const act = snapshot.activities[id] == null ? 0.5 : snapshot.activities[id];
        btn.style.setProperty('--act', act.toFixed(3));
        btn.classList.toggle('is-hot', act > 0.72);
      });
    }

    setActive(id) {
      Object.keys(this.navItems).forEach((key) => {
        this.navItems[key].classList.toggle('is-active', key === id);
      });
    }
  }

  AU.MetricsPanel = MetricsPanel;
})();
