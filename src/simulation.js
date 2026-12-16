/* ==========================================================================
   AU.Simulation —— Mock 实时数据引擎
   --------------------------------------------------------------------------
   · 每秒推进一次指标，产生平滑波动的业务数据
   · 周期性生成事件日志，随机触发异常与恢复
   · 所有数值可替换为真实接口，场景只消费 snapshot()
   ========================================================================== */
(function () {
  'use strict';
  const AU = (window.AU = window.AU || {});
  const U = AU.utils;

  class Simulation {
    constructor(data, handlers) {
      this.data = data;
      this.handlers = handlers || {};
      this.running = true;
      this.live = true;
      this.simTime = 0;
      this.acc = 0;
      this.eventTimer = 2.4;
      this.anomalyCooldown = U.rand(14, 22);
      this.anomaly = null;
      this.timelineStart = Date.now();

      this.stats = {
        token: data.platform.tokenTotal,
        tokenText: data.platform.tokenText,
        agentCalls: data.platform.agentCalls,
        activeUsers: data.platform.activeUsers,
        successRate: data.platform.successRate,
        avgLatency: data.platform.avgLatency,
        kbRetrieval: data.platform.kbRetrieval,
        toolCalls: data.platform.toolCalls
      };

      this.nodeActivity = {};
      this.nodeStats = {};

      const initNode = (def, kind) => {
        this.nodeActivity[def.id] = U.rand(0.35, 0.72);
        this.nodeStats[def.id] = {
          id: def.id,
          kind: kind,
          name: def.name,
          calls: def.calls || def.requests || 0,
          success: def.success,
          latency: def.latency,
          share: def.share,
          tokensText: def.tokensText,
          color: def.color
        };
      };
      data.models.forEach((d) => initNode(d, 'model'));
      data.agents.forEach((d) => initNode(d, 'agent'));
      data.tools.forEach((d) => initNode(d, 'tool'));

      this.pickName = (id) => {
        const all = data.models.concat(data.agents, data.tools);
        const found = all.find((n) => n.id === id || n.name === id);
        return found ? found.name : id;
      };

      this.emit('ok', 'core', 'AI UNIVERSE 控制台已接管实时链路，全部星域在线');
    }

    activityFor(id) {
      return this.nodeActivity[id] == null ? 0.5 : this.nodeActivity[id];
    }

    setRunning(running) {
      this.running = !!running;
      this.live = false;
      this.emit(
        this.running ? 'info' : 'warn',
        'core',
        this.running ? '数据流已恢复自动推进' : '数据流已暂停，冻结当前快照'
      );
    }

    resumeLive() {
      this.running = true;
      this.live = true;
      this.timelineStart = Date.now();
      this.emit('ok', 'core', '实时模式已恢复，重新同步全平台指标');
    }

    emit(level, nodeId, text, extra) {
      const event = {
        time: new Date(),
        level: level,
        nodeId: nodeId,
        node: this.pickName(nodeId),
        text: text,
        id: 'ev-' + Date.now() + '-' + Math.random().toString(16).slice(2, 6)
      };
      if (extra) Object.assign(event, extra);
      if (this.handlers.onEvent) this.handlers.onEvent(event);
      return event;
    }

    randomEvent() {
      const pool = this.data.eventPool;
      const tpl = pool[Math.floor(Math.random() * pool.length)];
      const text = tpl.text
        .replace('{value}', (U.rand(4, 23)).toFixed(1))
        .replace('{count}', U.randInt(3, 48).toString())
        .replace('{pct}', U.randInt(92, 99).toString())
        .replace('{ms}', U.randInt(280, 3600).toString());
      this.emit(tpl.level, tpl.node, text);
    }

    startAnomaly() {
      const pool = this.data.anomalies.filter((a) => !this.anomaly || a.node !== this.anomaly.id);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (!pick) return;
      const duration = U.rand(8, 12);
      this.anomaly = { id: pick.node, text: pick.text, until: this.simTime + duration };
      this.nodeActivity[pick.node] = 0.96;
      this.emit('alert', pick.node, pick.text + '，监控已介入');
      if (this.handlers.onAnomaly) this.handlers.onAnomaly(pick.node, pick.text);
    }

    endAnomaly() {
      if (!this.anomaly) return;
      const id = this.anomaly.id;
      this.anomaly = null;
      this.anomalyCooldown = U.rand(22, 38);
      this.nodeActivity[id] = U.rand(0.45, 0.68);
      this.stats.successRate = Math.min(99.6, this.stats.successRate + 0.08);
      this.emit('ok', id, '异常已收敛，链路恢复正常，成功率回升');
      if (this.handlers.onRecover) this.handlers.onRecover(id);
    }

    tick() {
      const s = this.stats;
      s.token += U.rand(18000, 42000);
      s.agentCalls += U.randInt(6, 22);
      s.activeUsers = U.clamp(s.activeUsers + U.rand(-9, 13), 1120, 1490);
      s.successRate = U.clamp(s.successRate + U.rand(-0.035, 0.03), 98.95, 99.68);
      s.avgLatency = U.clamp(s.avgLatency + U.rand(-42, 46), 1480, 2280);
      s.kbRetrieval += U.randInt(1, 8);
      s.toolCalls += U.randInt(0, 4);
      s.tokenText = (s.token / 1e6).toFixed(1) + 'M';

      // 节点活动度随机游走
      Object.keys(this.nodeActivity).forEach((id) => {
        if (this.anomaly && this.anomaly.id === id) {
          this.nodeActivity[id] = 0.92 + Math.random() * 0.06;
          return;
        }
        const current = this.nodeActivity[id];
        const target = 0.48 + Math.sin(this.simTime * 0.11 + id.length) * 0.18 + U.rand(-0.12, 0.12);
        this.nodeActivity[id] = U.clamp(U.lerp(current, target, 0.42), 0.18, 0.92);
      });

      // 节点累计调用量
      Object.keys(this.nodeStats).forEach((id) => {
        const n = this.nodeStats[id];
        if (n.kind === 'model') {
          n.calls += U.randInt(3, 12);
          n.success = U.clamp(n.success + U.rand(-0.02, 0.015), 97.2, 99.8);
          n.latency = Math.round(U.clamp(n.latency + U.rand(-25, 30), 820, 4200));
        } else if (n.kind === 'agent') {
          n.calls += U.randInt(1, 5);
          n.success = U.clamp(n.success + U.rand(-0.015, 0.01), 97.5, 99.95);
          n.latency = Math.round(U.clamp(n.latency + U.rand(-18, 22), 420, 2800));
        } else {
          n.calls += U.randInt(1, 6);
          n.success = U.clamp(n.success + U.rand(-0.03, 0.015), 96.5, 99.95);
          n.latency = Math.round(U.clamp(n.latency + U.rand(-22, 26), 180, 1800));
        }
      });

      if (this.handlers.onTick) this.handlers.onTick(this.snapshot());
    }

    snapshot() {
      return {
        stats: this.stats,
        activities: this.nodeActivity,
        nodes: this.nodeStats,
        anomalyId: this.anomaly ? this.anomaly.id : null,
        running: this.running,
        live: this.live
      };
    }

    update(dt) {
      if (!this.running) return;
      this.simTime += dt;
      this.acc += dt;
      this.eventTimer -= dt;
      this.anomalyCooldown -= dt;

      if (this.eventTimer <= 0) {
        this.eventTimer = U.rand(2.6, 5.4);
        this.randomEvent();
      }

      if (this.anomaly) {
        if (this.simTime >= this.anomaly.until) this.endAnomaly();
      } else if (this.anomalyCooldown <= 0) {
        this.startAnomaly();
      }

      if (this.acc >= 1) {
        this.acc -= 1;
        this.tick();
      }
    }
  }

  AU.Simulation = Simulation;
})();
