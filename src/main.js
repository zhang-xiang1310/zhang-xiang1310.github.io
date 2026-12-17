/* ==========================================================================
   AU.main —— 场景装配、交互、实时数据接线
   ========================================================================== */
(function () {
  'use strict';
  const AU = window.AU;
  const U = AU.utils;
  const data = window.AI_UNIVERSE_DATA;

  const canvas = document.getElementById('stage');
  const boot = document.getElementById('au-boot');
  const bootStatus = document.getElementById('au-boot-status');
  const tip = document.getElementById('au-tip');

  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 28)));

  let scene;
  let sim;
  let hud;
  let detail;
  let log;
  let labels;
  let focus;
  let marker;
  let raycaster;
  let core;
  let particles;
  let background;
  let starfield;
  let hologram;
  let nodes = [];
  let nodeById = {};
  let flows = [];
  let selectedId = null;
  let pageTransitioning = false;
  let elapsed = 0;
  let fpsFrames = 0;
  let fpsTime = 0;
  let qualityAdjusted = false;

  const nodeName = (id) => {
    const all = data.models.concat(data.agents, data.tools);
    const found = all.find((n) => n.id === id || n.name === id);
    return found ? found.name : id;
  };

  function buildModels(textures) {
    return data.models.map((def) => {
      const ring = new AU.OrbitalRing(scene.scene, def.orbit, def.color, { opacity: 0.16, ticks: 84 });
      const planet = new AU.ModelPlanet(scene.scene, def, textures[def.id]);
      return {
        id: def.id,
        type: 'model',
        name: def.name,
        def: def,
        group: planet.group,
        anchor: planet.anchor,
        radius: def.size,
        object: planet,
        ring: ring,
        activity: 0.5,
        anomaly: false
      };
    });
  }

  function buildAgents() {
    return data.agents.map((def) => {
      const ring = new AU.OrbitalRing(scene.scene, def.orbit, def.color, { opacity: 0.1, ticks: 56 });
      const station = new AU.AgentStation(scene.scene, def);
      return {
        id: def.id,
        type: 'agent',
        name: def.name,
        def: def,
        group: station.group,
        anchor: station.anchor,
        radius: 2.0,
        object: station,
        ring: ring,
        activity: 0.6,
        anomaly: false
      };
    });
  }

  function buildTools() {
    return data.tools.map((def) => {
      const ring = new AU.OrbitalRing(scene.scene, def.orbit, def.color, { opacity: 0.08, ticks: 44 });
      const tool = new AU.ToolSatellite(scene.scene, def);
      return {
        id: def.id,
        type: 'tool',
        name: def.name,
        def: def,
        group: tool.group,
        anchor: tool.anchor,
        radius: 1.2,
        object: tool,
        ring: ring,
        activity: 0.5,
        anomaly: false
      };
    });
  }

  function buildFlows() {
    const list = [];
    const add = (from, to, kind, lift) => {
      if (!from || !to) return;
      list.push(new AU.DataFlow(scene.scene, from, to, { kind: kind, lift: lift }));
    };

    data.models.forEach((def) => add(nodeById.core, nodeById[def.id], 'model', 3.2));
    data.agents.forEach((def) => add(nodeById.core, nodeById[def.id], 'agent', 4.2));
    data.tools.forEach((def) => add(nodeById.core, nodeById[def.id], 'tool', 2.4));

    // 跨星域链路：模型 → 工具
    add(nodeById['planet-1'], nodeById['tool-knowledge'], 'cross', 2.0);
    add(nodeById['planet-4'], nodeById['tool-web'], 'cross', 2.0);
    add(nodeById['planet-3'], nodeById['tool-code'], 'cross', 2.0);
    add(nodeById['planet-5'], nodeById['tool-knowledge'], 'cross', 1.6);
    add(nodeById['planet-6'], nodeById['tool-file'], 'cross', 1.6);

    // 编排中枢 → 模型（少量，让 Agent 星域真正接入主链路）
    add(nodeById['agent-orchestrator'], nodeById['planet-1'], 'agent', 1.8);
    add(nodeById['agent-researcher'], nodeById['tool-knowledge'], 'agent', 1.6);
    return list;
  }

  function applyApps(apps) {
    const list = Array.isArray(apps) ? apps : [];
    data.tools.forEach((def, index) => {
      const app = list[index];
      if (app) {
        def.app = app;
        def.appName = app.name;
      } else {
        delete def.app;
        delete def.appName;
      }
    });
  }

  async function reloadApps() {
    try {
      const response = await fetch('/api/apps');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const payload = await response.json();
      applyApps(payload.apps);
      if (labels) labels.refresh();
    } catch (error) {
      console.error('[apps] 加载失败', error);
    }
  }

  function triggerDownload(app) {
    if (!app || !app.url) return;
    const link = document.createElement('a');
    link.href = app.url;
    link.download = app.fileName || 'download';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function coreLoad() {
    let sum = 0;
    let count = 0;
    data.models.forEach((def) => {
      const n = nodeById[def.id];
      if (n) {
        sum += n.activity;
        count += 1;
      }
    });
    return count ? sum / count : 0.6;
  }

  function applySnapshot(snapshot) {
    nodes.forEach((node) => {
      if (node.type === 'core') return;
      const act = snapshot.activities[node.id];
      if (act != null) {
        node.activity = act;
        if (node.object && node.object.setActivity) node.object.setActivity(act);
      }
    });
    setAnomaly(snapshot.anomalyId);
  }

  function setAnomaly(id) {
    nodes.forEach((node) => {
      if (node.type === 'core') return;
      const on = node.id === id;
      if (!!node.anomaly !== on) {
        node.anomaly = on;
        if (node.object && node.object.setAnomaly) node.object.setAnomaly(on);
        if (labels) labels.setAlert(node.id, on);
      }
    });
    flows.forEach((flow) => {
      flow.setAnomaly(!!id && (flow.from.id === id || flow.to.id === id));
    });
  }

  function updateFlowDim() {
    flows.forEach((flow) => {
      const connected = !selectedId || flow.from.id === selectedId || flow.to.id === selectedId;
      flow.setDimmed(!!selectedId && !connected);
    });
  }

  function setViewButtons(name) {
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.view === name);
    });
  }

  function selectById(id) {
    if (!nodeById[id]) return;
    if (id === 'core') {
      resetView();
      return;
    }
    if (selectedId === id) {
      focus.focus(nodeById[id]);
      return;
    }
    selectedId = id;
    const node = nodeById[id];

    nodes.forEach((n) => {
      const isSelected = n.id === id;
      if (n.object && n.object.setSelected) n.object.setSelected(isSelected);
      if (n.object && n.object.setDimmed) n.object.setDimmed(!isSelected);
      if (n.ring) {
        n.ring.setSelected(isSelected);
        n.ring.setDimmed(!isSelected);
      }
    });

    labels.setActive(id);
    hud.setActive(id);
    marker.setTarget(node);
    detail.renderNode(node, sim.snapshot());
    scene.cameraController.setAutoRotate(false);
    focus.focus(node);
    updateFlowDim();
    hideTip();
    setViewButtons(null);
  }

  function clearSelection(animate) {
    selectedId = null;
    nodes.forEach((n) => {
      if (n.object && n.object.setSelected) n.object.setSelected(false);
      if (n.object && n.object.setDimmed) n.object.setDimmed(false);
      if (n.ring) {
        n.ring.setSelected(false);
        n.ring.setDimmed(false);
      }
    });
    labels.setActive(null);
    hud.setActive(null);
    marker.clear();
    detail.renderGlobal(sim.snapshot());
    focus.clear(animate === false ? 0 : 1.5);
    scene.cameraController.setAutoRotate(hud.autoRotate);
    updateFlowDim();
    setViewButtons('overview');
    hideTip();
  }

  function resetView() {
    clearSelection(true);
    setViewButtons('overview');
  }

  function onView(mode) {
    if (mode === 'overview') {
      clearSelection(true);
      return;
    }
    if (mode === 'top') {
      if (selectedId) clearSelection(false);
      setViewButtons('top');
      focus.top();
      scene.cameraController.setAutoRotate(false);
      return;
    }
    if (mode === 'core') {
      if (selectedId) clearSelection(false);
      setViewButtons('core');
      const pos = new THREE.Vector3();
      nodeById.core.group.getWorldPosition(pos);
      scene.cameraController.focus(pos, 3.2, 1.5);
      scene.cameraController.setAutoRotate(false);
    }
  }

  function transitionToPage(pageId) {
    if (pageTransitioning) return;
    const node = nodes.find((n) => n.def && n.def.pageId === pageId);
    if (!node) return;
    pageTransitioning = true;
    hideTip();
    const position = new THREE.Vector3();
    node.group.getWorldPosition(position);
    const radius = node.radius || (node.def && node.def.size) || 2;
    scene.cameraController.zoomTo(position, radius, 1.1, () => {
      pageTransitioning = false;
      window.location.hash = pageId;
    });
  }

  function transitionToLogin() {
    if (pageTransitioning) return;
    pageTransitioning = true;
    hideTip();
    const position = new THREE.Vector3();
    nodeById.core.group.getWorldPosition(position);
    scene.cameraController.zoomTo(position, 2.6, 1.1, () => {
      pageTransitioning = false;
      window.location.hash = 'login';
    });
  }

  function togglePlay() {
    if (sim.running) {
      sim.setRunning(false);
      hud.setPaused(true);
      log.setPaused(true);
    } else {
      sim.setRunning(true);
      hud.setPaused(false);
      log.setPaused(false);
    }
  }

  function onLive() {
    sim.resumeLive();
    hud.setLive(true);
    hud.setPaused(false);
    log.setPaused(false);
  }

  function showTip(id, x, y) {
    if (!id || !nodeById[id]) {
      hideTip();
      return;
    }
    const node = nodeById[id];
    let meta = '';
    let title = node.def.name;
    if (id === 'core') {
      title = '平台核心 CORE';
      meta = 'PLATFORM CORE · 点击登录';
    } else if (node.def.pageId) {
      meta = '点击进入';
    } else if (node.type === 'model') {
      meta = node.def.share.toFixed(1) + '% TOKEN · ' + U.formatInt(node.def.requests) + ' req';
    } else if (node.type === 'agent') {
      title = node.def.code;
      meta = U.formatInt(node.def.calls) + ' calls · ' + node.def.status;
    } else if (node.type === 'tool' && node.def.app) {
      title = node.def.app.name;
      meta = '点击下载 · ' + (node.def.app.fileName || '');
    } else {
      title = node.def.code;
      meta = U.formatInt(node.def.calls) + ' calls';
    }
    tip.querySelector('.au-tip__name').textContent = title;
    tip.querySelector('.au-tip__meta').textContent = meta;
    tip.classList.add('is-visible');
    moveTip(x, y);
  }

  function moveTip(x, y) {
    const w = 220;
    const h = 62;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, x + 16));
    const top = Math.max(8, Math.min(window.innerHeight - h - 8, y + 16));
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }

  function hideTip() {
    tip.classList.remove('is-visible');
  }

  function seedLog() {
    const seeds = [
      { tpl: data.eventPool[2], offset: 38000, count: '1,284' },
      { tpl: data.eventPool[0], offset: 96000, value: '8.4' },
      { tpl: data.eventPool[8], offset: 172000, ms: '3,960' },
      { tpl: data.eventPool[1], offset: 248000, count: '12' },
      { tpl: data.eventPool[3], offset: 310000, pct: '97' }
    ];
    seeds.forEach((seed, i) => {
      const text = seed.tpl.text
        .replace('{value}', seed.value || '6.2')
        .replace('{count}', seed.count || '24')
        .replace('{pct}', seed.pct || '96')
        .replace('{ms}', seed.ms || '1,240');
      log.push({
        time: new Date(Date.now() - seed.offset),
        level: seed.tpl.level,
        node: nodeName(seed.tpl.node),
        text: text,
        id: 'seed-' + i
      });
    });
  }

  function bindKeys() {
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (selectedId) clearSelection(true);
        else resetView();
      }
    });
  }

  async function init() {
    if (!window.THREE || !window.THREE_ADDONS) {
      throw new Error('Three.js 资源未加载：请检查 vendor/three.bundle.js');
    }
    if (!window.gsap) {
      throw new Error('GSAP 资源未加载：请检查 vendor/gsap.min.js');
    }

    bootStatus.textContent = '正在构建星图 · 初始化全息空间…';
    await nextFrame();

    scene = new AU.UniverseScene(canvas);
    background = new AU.GalaxyBackground(scene.scene);
    starfield = new AU.StarField(scene.scene);
    hologram = new AU.HologramFloor(scene.scene, 28);
    core = new AU.EnergyCore(scene.scene);

    const modelTextures = {};
    for (let i = 0; i < data.models.length; i++) {
      const def = data.models[i];
      bootStatus.textContent = '正在生成星球纹理 ' + (i + 1) + '/' + data.models.length + ' · ' + def.name + '…';
      await nextFrame();
      modelTextures[def.id] = await AU.TextureFactory.get(def);
    }

    bootStatus.textContent = '正在构建模型星球…';
    await nextFrame();

    const models = buildModels(modelTextures);
    const agents = buildAgents();
    const tools = buildTools();
    nodes = [core.node].concat(models, agents, tools);
    nodeById = {};
    nodes.forEach((n) => { nodeById[n.id] = n; });

    reloadApps();

    bootStatus.textContent = '正在铺设数据链路…';
    await nextFrame();

    flows = buildFlows();
    particles = new AU.FlowParticles(scene.scene, flows, 7);

    labels = new AU.LabelLayer(document.getElementById('labels'), nodes);
    detail = new AU.NodeDetailPanel(document.getElementById('au-detail'), data, (id) => selectById(id));
    log = new AU.RealtimeEventLog(
      document.getElementById('au-log'),
      document.getElementById('au-log-count'),
      30
    );
    seedLog();

    hud = new AU.HUD(data, {
      onSelect: (id) => selectById(id),
      onView: onView,
      onReset: resetView,
      onTogglePlay: togglePlay,
      onLive: onLive,
      onToggleAutoRotate: (on) => {
        scene.cameraController.setAutoRotate(on && !selectedId);
      }
    });

    focus = new AU.FocusController(scene.cameraController);
    marker = new AU.SelectionMarker(scene.scene);

    sim = new AU.Simulation(data, {
      onTick: (snapshot) => {
        applySnapshot(snapshot);
        hud.update(snapshot);
        detail.update(snapshot);
      },
      onEvent: (event) => {
        log.push(event);
        hud.pushEvent(event);
      },
      onAnomaly: (id) => setAnomaly(id),
      onRecover: () => setAnomaly(null)
    });

    const hitMeshes = [core.hit];
    nodes.forEach((n) => {
      if (n.object && n.object.hit) hitMeshes.push(n.object.hit);
    });

    raycaster = new AU.RaycasterManager(scene.camera, canvas, hitMeshes, {
      onClick: (id) => {
        if (id === 'core') {
          transitionToLogin();
          return;
        }
        const node = nodeById[id];
        if (node && node.type === 'tool' && node.def && node.def.app) {
          triggerDownload(node.def.app);
          hideTip();
          return;
        }
        if (node && node.def && node.def.pageId) {
          transitionToPage(node.def.pageId);
          return;
        }
        selectById(id);
      },
      onHover: (id, x, y) => {
        if (!id || selectedId) hideTip();
        else showTip(id, x, y);
      },
      onHoverMove: (id, x, y) => {
        if (!selectedId) moveTip(x, y);
        else hideTip();
      }
    });

    // 等待一帧后设置初始活动度，再启动镜头推近
    applySnapshot(sim.snapshot());
    hud.update(sim.snapshot());
    detail.update(sim.snapshot());

    scene.camera.position.set(0, 58, 80);
    scene.cameraController.controls.target.set(0, 0, 0);
    scene.camera.lookAt(0, 0, 0);
    scene.cameraController.overview(2.8);

    bindKeys();

    window.__aiUniverse = {
      scene: scene,
      sim: sim,
      detail: detail,
      nodes: nodes,
      flows: flows,
      select: selectById,
      reset: resetView,
      reloadApps: reloadApps,
      transitionToPage: transitionToPage
    };

    await nextFrame();
    boot.classList.add('is-done');
    setTimeout(() => {
      if (boot && boot.parentNode) boot.parentNode.removeChild(boot);
    }, 900);

    startLoop();
  }

  function startLoop() {
    let last = performance.now();
    let started = false;

    const frame = (now) => {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0.0001, (now - last) / 1000));
      last = now;
      elapsed += dt;

      sim.update(dt);
      background.update(dt);
      starfield.update(dt, elapsed);
      hologram.update(dt, elapsed);

      const load = coreLoad();
      core.update(dt, elapsed, load);

      nodes.forEach((n) => {
        if (n.type === 'core') return;
        if (n.ring) n.ring.update(dt);
        if (n.object) n.object.update(dt, elapsed);
      });

      marker.update(dt, elapsed);

      flows.forEach((flow) => {
        const a = flow.from.id === 'core' ? load : nodeById[flow.from.id].activity;
        const b = flow.to.id === 'core' ? load : nodeById[flow.to.id].activity;
        flow.energy = U.clamp((a + b) * 0.5, 0, 1);
        flow.update(dt, elapsed);
      });
      particles.update(dt, elapsed);

      scene.cameraController.update(dt);
      scene.render();
      labels.update(scene.camera, window.innerWidth, window.innerHeight);

      fpsFrames += 1;
      fpsTime += dt;
      if (fpsTime >= 0.6) {
        const fps = fpsFrames / fpsTime;
        hud.setFps(fps);
        if (!started) started = true;
        if (!qualityAdjusted && elapsed > 5 && fps < 40 && scene.pixelRatio > 1) {
          qualityAdjusted = true;
          scene.renderer.setPixelRatio(1);
          scene.composer.setPixelRatio(1);
          scene.composer.setSize(window.innerWidth, window.innerHeight);
          scene.bloom.strength = 0.62;
        }
        fpsFrames = 0;
        fpsTime = 0;
      }
    };

    requestAnimationFrame(frame);
  }

  function start() {
    init().catch((err) => {
      console.error('[AI UNIVERSE] 初始化失败', err);
      if (bootStatus) bootStatus.textContent = '初始化失败：' + err.message;
      if (boot) boot.classList.remove('is-done');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
