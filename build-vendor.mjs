/**
 * 一次性重建 vendor/three.bundle.js
 * ---------------------------------------------------------------------------
 * 设计稿要求「双击 index.html 就能打开」，而 file:// 下浏览器会拦掉
 * <script type="module"> 的相对 import（CORS: origin null）。
 * 所以把 three + 官方 addons（OrbitControls / EffectComposer / UnrealBloomPass /
 * RenderPass / ShaderPass / OutputPass）打成经典脚本（IIFE），暴露：
 *   window.THREE        three 命名空间
 *   window.THREE_ADDONS 上述 addons
 * 同一个 bundle 内只有一份 three 实例，避免 addons 与场景各持一份 THREE 的问题。
 *
 * 用法：node UI/three-dashboard/build-vendor.mjs
 * 依赖：frontend/node_modules/three + esbuild（vite 自带，无需联网）
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const frontendDir = resolve(here, '../../frontend');
const outfile = resolve(here, 'vendor/three.bundle.js');

const require = createRequire(resolve(frontendDir, 'package.json'));
const { build } = require('esbuild');
const threeVersion = JSON.parse(readFileSync(resolve(frontendDir, 'node_modules/three/package.json'), 'utf8')).version;

const entry = [
  "import * as THREE from 'three';",
  "import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';",
  "import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';",
  "import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';",
  "import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';",
  "import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';",
  "import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';",
  "window.THREE = THREE;",
  "window.THREE_ADDONS = { OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass };",
].join('\n');

await build({
  stdin: { contents: entry, resolveDir: frontendDir, sourcefile: 'au-three-entry.js' },
  bundle: true,
  format: 'iife',
  globalName: '__AU_BUNDLE__',
  minify: true,
  legalComments: 'none',
  outfile,
  logLevel: 'silent',
});

const banner = '/* three.js r' + threeVersion.split('.')[1] + ' (' + threeVersion + ') + addons — IIFE bundle, global THREE / THREE_ADDONS; rebuilt by build-vendor.mjs */\n';
writeFileSync(outfile, banner + readFileSync(outfile, 'utf8'));
console.log('vendor/three.bundle.js  ←  three@' + threeVersion + ' + OrbitControls/EffectComposer/UnrealBloomPass');
