const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.join(__dirname, '..');
const MUSIC_DIR = path.join(ROOT_DIR, 'public', 'music');
const MANIFEST_SCRIPT = path.join(__dirname, 'generate-manifest.cjs');
const VITE_ENTRY = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
const VITE_ARGS = process.argv.slice(2);

let manifestRunning = false;
let manifestQueued = false;
let rebuildTimer = null;
let viteProcess = null;
let watcher = null;

function runManifest() {
  if (manifestRunning) {
    manifestQueued = true;
    return Promise.resolve();
  }

  manifestRunning = true;

  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [MANIFEST_SCRIPT], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
    });

    child.once('error', reject);
    child.once('exit', code => {
      manifestRunning = false;

      if (manifestQueued) {
        manifestQueued = false;
        void runManifest();
      }

      if (code === 0) resolve();
      else reject(new Error(`manifest generator exited with code ${code}`));
    });
  });
}

function scheduleManifestRebuild(filename) {
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => {
    console.log(`\n📝 歌词已变化，刷新曲库：${filename}`);
    runManifest().catch(error => console.error('❌ 歌词刷新失败：', error.message));
  }, 350);
}

function startLyricsWatcher() {
  watcher = fs.watch(MUSIC_DIR, { recursive: true }, (_eventType, filename) => {
    if (!filename || path.extname(filename).toLowerCase() !== '.lrc') return;
    scheduleManifestRebuild(filename);
  });

  watcher.on('error', error => {
    console.error('❌ 歌词监听失败：', error.message);
  });

  console.log('👀 开发模式正在监听 public/music/**/*.lrc');
}

function startVite() {
  viteProcess = spawn(process.execPath, [VITE_ENTRY, ...VITE_ARGS], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });

  viteProcess.once('exit', code => {
    watcher?.close();
    process.exit(code ?? 0);
  });
}

function stop() {
  clearTimeout(rebuildTimer);
  watcher?.close();
  viteProcess?.kill();
}

process.once('SIGINT', stop);
process.once('SIGTERM', stop);

runManifest()
  .then(() => {
    startLyricsWatcher();
    startVite();
  })
  .catch(error => {
    console.error('❌ 开发服务器启动失败：', error.message);
    process.exit(1);
  });
