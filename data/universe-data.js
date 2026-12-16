/* ==========================================================================
   AI UNIVERSE · 模拟数据源（UI/three-dashboard/data/universe-data.js）
   --------------------------------------------------------------------------
   唯一业务数据源：3D 场景、导航、详情面板、事件日志全部读 window.AI_UNIVERSE_DATA。
   接真实接口时替换本文件（或请求后注入同名对象）即可，场景代码不写死业务数字。
   数值为 Demo 模拟值：Token 128.6M / Agent 18,642 / 活跃用户 1,254 / 成功率 99.42%
   ========================================================================== */
window.AI_UNIVERSE_DATA = {
  platform: {
    name: 'AI UNIVERSE',
    version: 'v4.2.0',
    status: 'ONLINE',
    tokenTotal: 128600000,
    tokenText: '128.6M',
    agentCalls: 18642,
    activeUsers: 1254,
    successRate: 99.42,
    avgLatency: 1842,
    kbRetrieval: 9873,
    toolCalls: 3412,
    quotaUsed: 0.72,
    quotaText: '128.6M / 178.6M',
    uptime: '99.98%',
    cluster: 'ap-east-1 / 12 nodes'
  },

  /* 栏目星球 —— 对应个人网站页面，点击跳转 pageId */
  models: [
    {
      id: 'planet-1', name: '我的资源', short: 'RESOURCES', pageId: 'planet-1',
      share: 48.5, tokensText: '62.4M', requests: 9042, success: 99.52, latency: 1286,
      color: '#e95722', accent: '#ffd08a', size: 1.8,
      orbit: { radius: 10.4, angle: 18, y: 0.9, speed: 0.055, tilt: 2.5 },
      texture: {
        type: 'rock', seed: 11,
        palette: ['#3a0c08', '#7a1e0c', '#e95722', '#ff8a3c', '#ffd08a'],
        clouds: false, cityLights: false
      },
      desc: 'Lava Planet · 我的资源'
    },
    {
      id: 'planet-3', name: '项目经历', short: 'PROJECT', pageId: 'planet-3',
      share: 14.4, tokensText: '18.5M', requests: 2684, success: 99.18, latency: 2210,
      color: '#8654d7', accent: '#f0ddff', size: 2.0,
      orbit: { radius: 11.6, angle: 168, y: 1.7, speed: 0.048, tilt: 6 },
      texture: {
        type: 'ice', seed: 37,
        palette: ['#211344', '#3b2470', '#8654d7', '#b58cff', '#e6d4ff', '#ffffff'],
        clouds: true, cityLights: false
      },
      desc: 'Purple Ice Planet · 项目经历'
    },
    {
      id: 'planet-4', name: '工作经历', short: 'WORK', pageId: 'planet-4',
      share: 24.3, tokensText: '31.3M', requests: 4532, success: 99.31, latency: 1964,
      color: '#c99f48', accent: '#fff0bc', size: 2.5,
      orbit: { radius: 13.6, angle: 96, y: -0.6, speed: 0.042, tilt: -7 },
      texture: {
        type: 'gas', seed: 23,
        palette: ['#473317', '#8a5a24', '#c99f48', '#e8c878', '#fff0bc'],
        clouds: false, cityLights: false
      },
      desc: 'Gas Giant · 工作经历'
    },
    {
      id: 'planet-5', name: '掌握技能', short: 'SKILLS', pageId: 'planet-5',
      share: 8.8, tokensText: '11.3M', requests: 1640, success: 98.74, latency: 3420,
      color: '#35c7d8', accent: '#eaffff', size: 2.15, rings: true,
      orbit: { radius: 15.8, angle: 240, y: -0.3, speed: 0.034, tilt: -5 },
      texture: {
        type: 'gas', seed: 51,
        palette: ['#073348', '#0e5a74', '#35c7d8', '#8feaf5', '#eaffff'],
        clouds: true, cityLights: false
      },
      desc: 'Silver Ring Planet · 掌握技能'
    },
    {
      id: 'planet-6', name: '个人介绍', short: 'ABOUT', pageId: 'planet-6',
      share: 4.0, tokensText: '5.1M', requests: 744, success: 97.90, latency: 2680,
      color: '#35a5ff', accent: '#8b9cab', size: 1.9,
      orbit: { radius: 17.4, angle: 312, y: 1.1, speed: 0.03, tilt: 9 },
      texture: {
        type: 'ice', seed: 67,
        palette: ['#06080d', '#0e1620', '#1c2a3a', '#2e3743', '#5d6e7c', '#8b9cab'],
        clouds: true, cityLights: false
      },
      desc: 'Aurora Planet · 个人介绍'
    }
  ],

  agents: [
    {
      id: 'agent-orchestrator', name: '编排中枢', code: 'ORCH-01', color: '#34e6ff',
      status: 'ONLINE', calls: 5842, success: 99.7, latency: 940,
      orbit: { radius: 19.6, angle: 38, y: 3.2, speed: 0.09, tilt: 14 },
      modules: ['任务分解', '子智能体调度', '结果融合'],
      desc: '平台总编排器，负责把用户意图拆解为可执行子任务并分发给专业智能体。'
    },
    {
      id: 'agent-researcher', name: '检索智能体', code: 'RSRC-02', color: '#5b8dff',
      status: 'ONLINE', calls: 3214, success: 99.1, latency: 1620,
      orbit: { radius: 21.9, angle: 140, y: 4.6, speed: 0.07, tilt: -10 },
      modules: ['多路召回', 'RRF 融合', '证据筛选'],
      desc: '知识检索与证据链构建，连接 Milvus 向量库和 BM25 全文索引。'
    },
    {
      id: 'agent-coder', name: '代码智能体', code: 'CODE-03', color: '#46f0b0',
      status: 'ONLINE', calls: 2186, success: 98.8, latency: 2140,
      orbit: { radius: 20.4, angle: 222, y: 2.2, speed: 0.075, tilt: 8 },
      modules: ['代码生成', '沙箱执行', '结果校验'],
      desc: '代码生成、补全与沙箱执行，工具调用密度最高的智能体。'
    },
    {
      id: 'agent-guardian', name: '风控智能体', code: 'GRDN-04', color: '#7f9dff',
      status: 'ONLINE', calls: 1402, success: 99.9, latency: 610,
      orbit: { radius: 23.8, angle: 310, y: 5.2, speed: 0.06, tilt: -16 },
      modules: ['内容审核', '权限校验', '异常熔断'],
      desc: '内容安全与调用风控，异常事件的第一响应者。'
    }
  ],

  tools: [
    {
      id: 'tool-knowledge', name: '知识库检索', code: 'KB-01', color: '#38e8ff',
      calls: 9873, success: 99.4, latency: 412,
      orbit: { radius: 24.6, angle: 76, y: 0.5, speed: 0.05, tilt: 0 },
      desc: 'Milvus 向量召回 + BM25 混合检索，RRF 融合后返回 Top-K 片段。'
    },
    {
      id: 'tool-code', name: '代码执行沙箱', code: 'EXEC-02', color: '#5c7cff',
      calls: 1284, success: 98.2, latency: 1120,
      orbit: { radius: 26.2, angle: 190, y: 1.9, speed: 0.045, tilt: 0 },
      desc: '隔离容器内执行 Python / Node 代码，限制 CPU 与内存配额。'
    },
    {
      id: 'tool-web', name: '网页抓取', code: 'WEB-03', color: '#48d8ff',
      calls: 1436, success: 97.6, latency: 890,
      orbit: { radius: 23.9, angle: 262, y: -0.4, speed: 0.055, tilt: 0 },
      desc: '网页读取与正文抽取，为 Agent 提供实时外部上下文。'
    },
    {
      id: 'tool-file', name: '文件存储', code: 'FILE-04', color: '#7ba3ff',
      calls: 692, success: 99.9, latency: 240,
      orbit: { radius: 26.8, angle: 338, y: 2.4, speed: 0.04, tilt: 0 },
      desc: '对象存储与文件元数据生命周期管理，统一走 file-manager。'
    }
  ],

  /* 日志模板：{node} / {value} 会被 Simulation 替换 */
  eventPool: [
    { level: 'info', node: 'planet-1', text: '批量推理完成，Token 吞吐 +{value}%' },
    { level: 'info', node: 'agent-orchestrator', text: '调度 {count} 个子智能体任务，全部入队' },
    { level: 'ok', node: 'tool-knowledge', text: '知识库检索命中 {count} 条片段，RRF 融合完成' },
    { level: 'ok', node: 'agent-researcher', text: '证据链构建完成，置信度 {pct}%' },
    { level: 'info', node: 'planet-4', text: '长上下文请求进入推理集群，队列深度 {count}' },
    { level: 'ok', node: 'tool-code', text: '代码沙箱执行完成，耗时 {ms}ms' },
    { level: 'ok', node: 'planet-3', text: '结构化输出校验通过，字段完整率 {pct}%' },
    { level: 'info', node: 'tool-web', text: '网页抓取完成，正文抽取 {count} 字符' },
    { level: 'warn', node: 'planet-5', text: '单次推理耗时 {ms}ms，超过均值 38%' },
    { level: 'info', node: 'agent-guardian', text: '权限校验通过，放行 {count} 个并发请求' },
    { level: 'ok', node: 'tool-file', text: '文件转正完成，元数据同步至 file-manager' },
    { level: 'info', node: 'planet-6', text: '边缘模型路由命中，回退链路健康' }
  ],

  anomalies: [
    { node: 'planet-5', text: '推理链路延迟突增，已切换降级路由' },
    { node: 'tool-web', text: '外部站点响应超时，重试队列 +1' },
    { node: 'planet-1', text: '上游限流触发，请求进入排队窗口' },
    { node: 'agent-coder', text: '沙箱内存占用超阈值，任务已重新调度' }
  ],

  /* 时间轴范围（分钟） */
  timeline: { spanMinutes: 60, tickCount: 6 }
};
