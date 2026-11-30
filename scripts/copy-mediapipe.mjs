// 把 MediaPipe 的手部识别运行资源从 node_modules 复制到 public/mediapipe，
// 让页面不再依赖 jsdelivr 等 CDN（国内网络经常连不上）。
// 由 package.json 的 postinstall 自动执行，也可手动 `node scripts/copy-mediapipe.mjs`。
import { copyFile, mkdir, readdir, readFile, writeFile, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const handsDir = path.join(root, 'node_modules', '@mediapipe', 'hands');
const cameraUtils = path.join(root, 'node_modules', '@mediapipe', 'camera_utils', 'camera_utils.js');
const outDir = path.join(root, 'public', 'mediapipe');

const ASSET_EXT = new Set(['.js', '.wasm', '.data', '.tflite', '.binarypb']);

async function exists(p) {
  try {
    await access(p, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

if (!(await exists(handsDir))) {
  console.warn('[copy-mediapipe] 未找到 @mediapipe/hands，跳过。请先 npm install。');
  process.exit(0);
}

await mkdir(outDir, { recursive: true });

let copied = 0;
for (const name of await readdir(handsDir)) {
  if (!ASSET_EXT.has(path.extname(name))) continue;
  await copyFile(path.join(handsDir, name), path.join(outDir, name));
  copied++;
}

if (await exists(cameraUtils)) {
  // camera_utils 拿不到摄像头时会 alert() 阻塞页面，改成 console.error 交给组件自身的错误提示
  const src = await readFile(cameraUtils, 'utf8');
  const patched = src
    .replace('alert("No navigator.mediaDevices.getUserMedia exists.")', 'console.error("No navigator.mediaDevices.getUserMedia exists.")')
    .replace('alert(h)', 'console.error(h)');
  await writeFile(path.join(outDir, 'camera_utils.js'), patched);
  copied++;
}

console.log(`[copy-mediapipe] 已同步 ${copied} 个资源到 public/mediapipe`);
