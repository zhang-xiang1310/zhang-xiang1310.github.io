/* ==========================================================================
   AU.NodeDetailPanel —— 右侧详情面板（全局总览 / 单节点详情）
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  const TYPE_META = {
    model: { chip: 'MODEL STAR', label: '模型星球' },
    agent: { chip: 'AGENT STATION', label: '智能体空间站' },
    tool: { chip: 'TOOL SATELLITE', label: '工具卫星' }
  };

  class NodeDetailPanel {
    constructor(container, data, onSelect) {
      this.el = container;
      this.data = data;
      this.onSelect = onSelect;
      this.mode = 'global';
      this.currentId = null;
      this.history = [];
      this.refs = {};
      this.renderGlobal(null);
    }

    findNode(id) {
      const all = [];
      this.data.models.forEach((d) => all.push({ id: d.id, type: 'model', def: d, name: d.name }));
      this.data.agents.forEach((d) => all.push({ id: d.id, type: 'agent', def: d, name: d.name }));
      this.data.tools.forEach((d) => all.push({ id: d.id, type: 'tool', def: d, name: d.name }));
      return all.find((n) => n.id === id) || null;
    }

    setActiveNav(id) {
      this.el.querySelectorAll('[data-goto]').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.goto === id);
      });
    }

    renderGlobal(snapshot) {
      this.mode = 'global';
      this.currentId = null;
      this.history = [];
      const d = this.data;
      const bars = d.models.map((m) => {
        return (
          '<div class="au-bar">' +
            '<span class="au-bar__name"><i style="--c:' + m.color + '"></i>' + m.name + '</span>' +
            '<span class="au-bar__track"><i style="width:' + m.share + '%;--c:' + m.color + '"></i></span>' +
            '<span class="au-bar__pct">' + m.share.toFixed(1) + '%</span>' +
          '</div>'
        );
      }).join('');

      this.el.innerHTML =
        '<div class="au-detail__head">' +
          '<div class="au-detail__eyebrow"><span class="au-chip">PLATFORM</span><span class="au-live"><i></i>LIVE</span></div>' +
          '<h2>平台总览</h2>' +
          '<p>全链路运行中 · 5 模型 · 4 智能体 · 4 工具</p>' +
        '</div>' +
        '<div class="au-hero">' +
          '<div class="au-hero__label">TOKEN 消耗 · 24H</div>' +
          '<div class="au-hero__value"><b id="dp-token">' + d.platform.tokenText + '</b><span>tokens</span></div>' +
          '<div class="au-hero__quota"><i style="width:' + (d.platform.quotaUsed * 100).toFixed(1) + '%"></i></div>' +
          '<div class="au-hero__meta"><span>配额 ' + (d.platform.quotaUsed * 100).toFixed(0) + '%</span><span>' + d.platform.quotaText + '</span></div>' +
        '</div>' +
        '<div class="au-grid">' +
          '<div class="au-grid__cell"><span>平均响应</span><b id="dp-latency">1,842<em>ms</em></b></div>' +
          '<div class="au-grid__cell"><span>知识库检索</span><b id="dp-kb">9,873</b></div>' +
          '<div class="au-grid__cell"><span>工具调用</span><b id="dp-tools">3,412</b></div>' +
          '<div class="au-grid__cell"><span>成功率</span><b id="dp-success">99.42<em>%</em></b></div>' +
        '</div>' +
        '<div class="au-block">' +
          '<div class="au-block__head"><span>模型 TOKEN 分布</span><em>DISTRIBUTION</em></div>' +
          '<div class="au-bars">' + bars + '</div>' +
        '</div>' +
        '<div class="au-block">' +
          '<div class="au-block__head"><span>集群负载</span><em>CLUSTER LOAD</em></div>' +
          '<div class="au-loads" id="dp-loads">' +
            this.loadRow('推理集群', 62, 'infer') +
            this.loadRow('检索链路', 48, 'kb') +
            this.loadRow('工具执行', 37, 'tool') +
            this.loadRow('API 网关', 44, 'gw') +
          '</div>' +
        '</div>' +
        '<div class="au-block">' +
          '<div class="au-block__head"><span>节点拓扑</span><em>TOPOLOGY</em></div>' +
          '<div class="au-topo">' +
            '<div class="au-topo__core"><span>CORE</span><em>PLATFORM BUS</em></div>' +
            '<div class="au-topo__row"><b>5</b><span>模型星域</span><i></i><b>4</b><span>智能体</span><i></i><b>4</b><span>工具</span></div>' +
            '<div class="au-topo__hint">蓝色链路 = 正常请求 · 青色 = 高活跃 · 橙色 = 异常</div>' +
          '</div>' +
        '</div>' +
        '<div class="au-detail__foot">点击星球 / 空间站 / 卫星查看节点详情 · ESC 返回总览</div>';

      this.refs = {
        token: document.getElementById('dp-token'),
        latency: document.getElementById('dp-latency'),
        kb: document.getElementById('dp-kb'),
        tools: document.getElementById('dp-tools'),
        success: document.getElementById('dp-success')
      };
      if (snapshot) this.updateGlobal(snapshot);
    }

    loadRow(label, pct, key) {
      return (
        '<div class="au-load" data-load="' + key + '">' +
          '<span>' + label + '</span>' +
          '<span class="au-load__track"><i style="width:' + pct + '%"></i></span>' +
          '<b>' + pct + '%</b>' +
        '</div>'
      );
    }

    updateGlobal(snapshot) {
      if (this.mode !== 'global' || !this.refs.token) return;
      const s = snapshot.stats;
      U.animateNumber(this.refs.token, s.token / 1e6, (v) => v.toFixed(1) + 'M', 420);
      this.refs.token.nextElementSibling.textContent = 'tokens';
      U.animateNumber(this.refs.latency, s.avgLatency, (v) => U.formatInt(v) + 'ms', 420);
      U.animateNumber(this.refs.kb, s.kbRetrieval, U.formatInt, 420);
      U.animateNumber(this.refs.tools, s.toolCalls, U.formatInt, 420);
      U.animateNumber(this.refs.success, s.successRate, (v) => v.toFixed(2) + '%', 420);

      const loads = this.el.querySelectorAll('.au-load');
      if (loads.length >= 4) {
        const acts = snapshot.activities;
        const modelAct = this.avg(this.data.models.map((m) => acts[m.id] == null ? 0.5 : acts[m.id]));
        const agentAct = this.avg(this.data.agents.map((m) => acts[m.id] == null ? 0.5 : acts[m.id]));
        const toolAct = this.avg(this.data.tools.map((m) => acts[m.id] == null ? 0.5 : acts[m.id]));
        const values = [
          Math.round(38 + modelAct * 55),
          Math.round(24 + agentAct * 42),
          Math.round(18 + toolAct * 38),
          Math.round(30 + modelAct * 30)
        ];
        loads.forEach((row, i) => {
          const v = U.clamp(values[i], 6, 96);
          row.querySelector('i').style.width = v + '%';
          row.querySelector('b').textContent = v + '%';
        });
      }
    }

    avg(list) {
      return list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
    }

    renderNode(node, snapshot) {
      this.mode = 'node';
      this.currentId = node.id;
      const meta = TYPE_META[node.type];
      const def = node.def;
      const act = snapshot && snapshot.activities[node.id] != null ? snapshot.activities[node.id] : 0.5;
      this.history = new Array(40).fill(act);
      const isModel = node.type === 'model';
      const metric1Label = isModel ? 'TOKEN 消耗' : '累计调用';
      const metric1 = isModel ? def.tokensText : U.formatInt(def.calls || 0);
      const shareLine = isModel
        ? '占平台 Token 的 ' + def.share.toFixed(1) + '%'
        : '当前活动度 ' + Math.round(act * 100) + '% · 实时链路正常';

      this.el.innerHTML =
        '<div class="au-detail__head">' +
          '<div class="au-detail__eyebrow">' +
            '<span class="au-chip au-chip--' + node.type + '">' + meta.chip + '</span>' +
            '<button type="button" class="au-back" data-goto="core">← 总览</button>' +
          '</div>' +
          '<h2>' + def.name + '</h2>' +
          '<p>' + (def.desc || '') + '</p>' +
        '</div>' +
        '<div class="au-node-status" id="dp-node-status">' +
          '<span class="au-node-status__dot" style="--c:' + def.color + '"></span>' +
          '<span id="dp-node-status-text">' + (node.type === 'model' ? 'MODEL ONLINE' : node.type === 'agent' ? 'AGENT RUNNING' : 'TOOL READY') + '</span>' +
          '<em>' + (def.code || def.short || '') + '</em>' +
        '</div>' +
        '<div class="au-hero au-hero--node">' +
          '<div class="au-hero__label">' + metric1Label + '</div>' +
          '<div class="au-hero__value"><b id="dp-node-main">' + metric1 + '</b></div>' +
          '<div class="au-hero__quota"><i id="dp-node-quota" style="width:' + (isModel ? def.share : act * 100) + '%;--c:' + def.color + '"></i></div>' +
          '<div class="au-hero__meta"><span>' + shareLine + '</span><span id="dp-node-extra">' + (def.code || '') + '</span></div>' +
        '</div>' +
        '<div class="au-grid">' +
          '<div class="au-grid__cell"><span>调用量</span><b id="dp-calls">' + U.formatInt(def.calls || def.requests || 0) + '</b></div>' +
          '<div class="au-grid__cell"><span>成功率</span><b id="dp-rate">' + Number(def.success).toFixed(2) + '<em>%</em></b></div>' +
          '<div class="au-grid__cell"><span>平均响应</span><b id="dp-lat">' + U.formatInt(def.latency) + '<em>ms</em></b></div>' +
          '<div class="au-grid__cell"><span>实时负载</span><b id="dp-act">' + Math.round(act * 100) + '<em>%</em></b></div>' +
        '</div>' +
        '<div class="au-block">' +
          '<div class="au-block__head"><span>实时活动</span><em>ACTIVITY · 60s</em></div>' +
          '<canvas class="au-spark" id="dp-spark"></canvas>' +
        '</div>' +
        '<div class="au-block">' +
          '<div class="au-block__head"><span>关联链路</span><em>DATA LINKS</em></div>' +
          '<div class="au-links" id="dp-links">' + this.buildLinks(node) + '</div>' +
        '</div>' +
        '<div class="au-detail__foot">拖拽旋转 · 滚轮缩放 · ESC 返回总览</div>';

      this.refs = {
        main: document.getElementById('dp-node-main'),
        quota: document.getElementById('dp-node-quota'),
        extra: document.getElementById('dp-node-extra'),
        calls: document.getElementById('dp-calls'),
        rate: document.getElementById('dp-rate'),
        lat: document.getElementById('dp-lat'),
        act: document.getElementById('dp-act'),
        spark: document.getElementById('dp-spark'),
        status: document.getElementById('dp-node-status'),
        statusText: document.getElementById('dp-node-status-text')
      };

      this.el.querySelectorAll('[data-goto]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.onSelect) this.onSelect(btn.dataset.goto);
        });
      });

      this.drawSpark();
      this.updateNode(snapshot);
    }

    buildLinks(node) {
      let ids = [];
      if (node.type === 'model') {
        ids = ['core', node.def.id === 'deepseek-chat' ? 'tool-knowledge' : node.def.id === 'qwen-max' ? 'tool-web' : node.def.id === 'glm-4-plus' ? 'tool-code' : node.def.id === 'deepseek-reasoner' ? 'tool-knowledge' : 'tool-file', 'agent-orchestrator'];
      } else if (node.type === 'agent') {
        ids = ['core', 'tool-knowledge', 'tool-code'];
      } else {
        ids = ['core', 'agent-researcher'];
      }
      const all = [
        { id: 'core', name: 'CORE', type: 'core', color: '#8ff6ff' }
      ];
      this.data.models.forEach((d) => all.push({ id: d.id, name: d.name, type: 'model', color: d.color }));
      this.data.agents.forEach((d) => all.push({ id: d.id, name: d.name, type: 'agent', color: d.color }));
      this.data.tools.forEach((d) => all.push({ id: d.id, name: d.name, type: 'tool', color: d.color }));

      return ids
        .filter((id) => id !== node.id)
        .map((id) => {
          const target = all.find((n) => n.id === id);
          if (!target) return '';
          return (
            '<button type="button" class="au-link" data-goto="' + target.id + '">' +
              '<i style="--c:' + target.color + '"></i>' +
              '<span>' + target.name + '</span>' +
              '<em>' + (target.type === 'core' ? '返回' : target.type === 'model' ? 'MODEL' : target.type === 'agent' ? 'AGENT' : 'TOOL') + '</em>' +
            '</button>'
          );
        })
        .join('');
    }

    updateNode(snapshot) {
      if (this.mode !== 'node' || !snapshot) return;
      const id = this.currentId;
      const ns = snapshot.nodes[id];
      if (!ns) return;
      const act = snapshot.activities[id] == null ? 0.5 : snapshot.activities[id];
      this.history.push(act);
      if (this.history.length > 40) this.history.shift();
      this.drawSpark();

      if (this.refs.calls) U.animateNumber(this.refs.calls, ns.calls, U.formatInt, 520);
      if (this.refs.rate) U.animateNumber(this.refs.rate, ns.success, (v) => v.toFixed(2) + '%', 520);
      if (this.refs.lat) U.animateNumber(this.refs.lat, ns.latency, (v) => U.formatInt(v) + 'ms', 520);
      if (this.refs.act) U.animateNumber(this.refs.act, act * 100, (v) => Math.round(v) + '%', 520);
      if (this.refs.quota) {
        const node = this.findNode(id);
        const quota = ns.kind === 'model' && node ? node.def.share : act * 100;
        this.refs.quota.style.width = quota.toFixed(1) + '%';
      }
      if (this.refs.extra) this.refs.extra.textContent = '活动度 ' + Math.round(act * 100) + '%';
      if (this.refs.main && ns.kind === 'model') {
        const node = this.findNode(id);
        const tokens = node ? (node.def.share / 100) * snapshot.stats.token : 0;
        U.animateNumber(this.refs.main, tokens / 1e6, (v) => v.toFixed(1) + 'M', 0);
      }
      if (this.refs.status) {
        const alert = snapshot.anomalyId === id;
        this.refs.status.classList.toggle('is-anomaly', alert);
        if (this.refs.statusText && this.refs.statusText.dataset.base == null) {
          this.refs.statusText.dataset.base = this.refs.statusText.textContent;
        }
        if (this.refs.statusText) {
          this.refs.statusText.textContent = alert ? 'ANOMALY DETECTED' : this.refs.statusText.dataset.base;
        }
      }
    }

    update(snapshot) {
      if (this.mode === 'global') this.updateGlobal(snapshot);
      else this.updateNode(snapshot);
    }

    drawSpark() {
      const canvas = this.refs.spark;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 250;
      const h = 54;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const found = this.findNode(this.currentId);
      const color = found && found.def ? found.def.color : '#45e6ff';
      const values = this.history;
      const n = values.length;

      ctx.strokeStyle = 'rgba(80, 170, 255, 0.12)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const y = (h / 4) * i + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // 活动度柱：高活跃时形成清晰的能量带
      const slot = w / n;
      values.forEach((v, i) => {
        const bh = Math.max(1.5, v * (h - 8));
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.1 + v * 0.28;
        ctx.fillRect(i * slot, h - bh, Math.max(1, slot - 1), bh);
      });
      ctx.globalAlpha = 1;

      ctx.beginPath();
      values.forEach((v, i) => {
        const x = (i / Math.max(1, n - 1)) * w;
        const y = h - (0.12 + v * 0.8) * h;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      ctx.stroke();
      ctx.shadowBlur = 0;

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(69, 230, 255, 0.16)');
      grad.addColorStop(1, 'rgba(69, 230, 255, 0)');
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }

  AU.NodeDetailPanel = NodeDetailPanel;
})();
