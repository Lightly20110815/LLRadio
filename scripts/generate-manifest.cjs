/**
 * generate-manifest.cjs
 *
 * 元数据优先级：
 *  1. 音频文件内嵌标签（ID3 / MP4 / FLAC / OGG …）
 *  2. 同目录 info.txt（key=value 格式，作为整个目录的兜底）
 *  3. 文件名解析（"歌手 - 歌名.mp3"）
 *
 * info.txt 示例：
 *   artist=周杰伦
 *   album=依然范特西
 *   cover=cover.jpg   ← 可选，指向同目录图片
 *
 * 封面优先级：
 *  1. 音频内嵌封面 → 提取并保存为 [basename]_cover.jpg
 *  2. info.txt 中 cover= 指定的图片
 *  3. 同名图片文件（song.jpg / song.png …）
 *  4. 目录内通用封面（cover.jpg / folder.jpg …）
 */

const fs   = require('fs');
const path = require('path');

const MUSIC_DIR  = path.join(__dirname, '..', 'public', 'music');
const AUDIO_EXTS = new Set(['.mp3', '.mp4', '.wav', '.flac', '.ogg', '.aac', '.m4a', '.webm', '.opus']);
const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.avif'];
const COVER_NAMES = ['cover', 'folder', 'album', 'artwork', 'front'];

// ── Helpers ────────────────────────────────────────────────────────────────

/** Parse info.txt → plain object */
function parseInfoTxt(dir) {
  const p = path.join(dir, 'info.txt');
  if (!fs.existsSync(p)) return {};
  const info = {};
  for (const raw of fs.readFileSync(p, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    info[line.slice(0, eq).trim().toLowerCase()] = line.slice(eq + 1).trim();
  }
  return info;
}

/** "歌手 - 歌名.mp3" → { artist, title } */
function parseFilename(filename) {
  const name = path.parse(filename).name;
  const i = name.indexOf(' - ');
  return i !== -1
    ? { artist: name.slice(0, i).trim(), title: name.slice(i + 3).trim() }
    : { artist: '未知艺术家', title: name };
}

/** Find a sibling image file */
function findSiblingCover(dir, baseName) {
  for (const ext of IMAGE_EXTS) {
    if (fs.existsSync(path.join(dir, baseName + ext))) return baseName + ext;
  }
  for (const name of COVER_NAMES) {
    for (const ext of IMAGE_EXTS) {
      if (fs.existsSync(path.join(dir, name + ext))) return name + ext;
    }
  }
  return null;
}

/** Extract embedded cover art → save alongside audio → return filename */
function saveEmbeddedCover(pictures, dir, baseName) {
  if (!pictures?.length) return null;
  const pic = pictures[0];
  const mime = pic.format || 'image/jpeg';
  const ext  = mime.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg';
  const filename = `${baseName}_cover.${ext}`;
  const fullPath = path.join(dir, filename);
  // Skip if already extracted (avoids re-writing on every build)
  if (!fs.existsSync(fullPath)) {
    try { fs.writeFileSync(fullPath, pic.data); } catch { return null; }
    console.log(`    📀 封面提取 → ${filename}`);
  }
  return filename;
}

/** Build a /music/… URL with proper encoding */
function toUrl(parts) {
  return '/music/' + parts.map(encodeURIComponent).join('/');
}

// ── Core scanner ───────────────────────────────────────────────────────────

async function scanDir(parseFile, dir, relParts = []) {
  const tracks = [];

  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
  catch { return tracks; }

  const dirInfo = parseInfoTxt(dir);          // directory-level fallback

  for (const entry of entries) {
    // ── Recurse into subdirectory ────────────────────────────────
    if (entry.isDirectory()) {
      tracks.push(...await scanDir(parseFile, path.join(dir, entry.name), [...relParts, entry.name]));
      continue;
    }

    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!AUDIO_EXTS.has(ext)) continue;

    const baseName  = path.parse(entry.name).name;
    const entryRel  = [...relParts, entry.name];
    const filePath  = path.join(dir, entry.name);

    let title    = '';
    let artist   = '';
    let album    = '';
    let duration;
    let coverFile = null;

    // ── Priority 1: embedded tags ────────────────────────────────
    if (parseFile) {
      try {
        const { common, format } = await parseFile(filePath);
        title  = common.title       ?? '';
        artist = common.artist      ?? common.albumartist ?? '';
        album  = common.album       ?? '';
        if (Number.isFinite(format.duration) && format.duration > 0) {
          duration = Number(format.duration.toFixed(3));
        } else if (Number.isFinite(format.bitrate) && format.bitrate > 0) {
          // Some short CBR MP3 files omit a usable duration index.
          duration = Number(((fs.statSync(filePath).size * 8) / format.bitrate).toFixed(3));
        }

        if (common.picture?.length) {
          coverFile = saveEmbeddedCover(common.picture, dir, baseName);
        }
      } catch {
        // silently skip unreadable files
      }
    }

    // ── Priority 2: info.txt ─────────────────────────────────────
    if (!title)  title  = dirInfo.title  ?? '';
    if (!artist) artist = dirInfo.artist ?? '';
    if (!album)  album  = dirInfo.album  ?? '';

    if (!coverFile && dirInfo.cover) {
      const candidate = path.join(dir, dirInfo.cover);
      if (fs.existsSync(candidate)) coverFile = dirInfo.cover;
    }

    // ── Priority 3: sibling image ────────────────────────────────
    if (!coverFile) coverFile = findSiblingCover(dir, baseName);

    // ── LRC lyrics ───────────────────────────────────────────────
    let lrcFile = fs.existsSync(path.join(dir, baseName + '.lrc'))
      ? baseName + '.lrc'
      : null;
    
    // Fallback: If no exact match but there's exactly 1 .lrc file in the dir, use it
    if (!lrcFile) {
      const allLrc = entries.filter(e => e.isFile() && e.name.toLowerCase().endsWith('.lrc'));
      if (allLrc.length === 1) {
        lrcFile = allLrc[0].name;
      }
    }

    // ── Priority 4: filename parsing ─────────────────────────────
    if (!title || !artist) {
      const parsed = parseFilename(entry.name);
      if (!title)  title  = parsed.title;
      if (!artist) artist = parsed.artist;
    }

    tracks.push({
      id:       Buffer.from(entryRel.join('/')).toString('base64url'),
      url:      toUrl(entryRel),
      title,
      artist,
      album:    album || undefined,
      duration,
      coverUrl: coverFile ? toUrl([...relParts, coverFile]) : null,
      lrcUrl:   lrcFile   ? toUrl([...relParts, lrcFile])   : null,
    });
  }

  // Alphabetical order, stable across builds
  return tracks.sort((a, b) => a.url.localeCompare(b.url, 'zh'));
}

// ── Entry point ────────────────────────────────────────────────────────────

async function main() {
  // Lazy-load ESM package from CJS context
  let parseFile = null;
  try {
    const mm = await import('music-metadata');
    parseFile = mm.parseFile;
    console.log('✅ music-metadata 已就绪，将读取内嵌标签');
  } catch {
    console.warn('⚠️  music-metadata 未安装，将仅使用 info.txt 和文件名');
    console.warn('   提示：运行 npm install --save-dev music-metadata 来启用标签读取');
  }

  if (!fs.existsSync(MUSIC_DIR)) {
    fs.mkdirSync(MUSIC_DIR, { recursive: true });
    console.log('📁 已创建 public/music/');
  }

  console.log('🔍 扫描音频文件…');
  const tracks   = await scanDir(parseFile, MUSIC_DIR);
  const manifest = { tracks, count: tracks.length, generated: new Date().toISOString() };

  fs.writeFileSync(
    path.join(MUSIC_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8',
  );

  console.log(`\n✓ manifest.json → ${tracks.length} 首曲目`);
  for (const [i, t] of tracks.entries()) {
    const cover = t.coverUrl ? '🖼' : '  ';
    const lrc   = t.lrcUrl   ? '📝' : '  ';
    console.log(`  ${cover}${lrc} ${String(i + 1).padStart(3)}. ${t.artist} — ${t.title}${t.album ? ` (${t.album})` : ''}`);
  }
}

main().catch(err => {
  console.error('❌ 生成失败：', err.message);
  process.exit(1);
});
