const fs = require('fs');
const path = require('path');

const musicDir = path.join(__dirname, '../public/music');

// Organize existing files into folders
const files = fs.readdirSync(musicDir);

// group by some logic, or just manually for now
const map = {
  '拼接遗憾': ['拼接遗憾.mp3', '拼接遗憾_cover.jpg', 'Montagem Pitty.lrc'],
  '莫愁乡': ['莫愁乡 - 亚细亚旷世奇才.mp3', '莫愁乡 - 亚细亚旷世奇才_cover.jpg']
};

for (const [folderName, items] of Object.entries(map)) {
  const folderPath = path.join(musicDir, folderName);
  if (!fs.existsSync(folderPath)) {
    fs.mkdirSync(folderPath);
  }
  for (const item of items) {
    const itemPath = path.join(musicDir, item);
    if (fs.existsSync(itemPath)) {
      // For LRC, maybe rename to match the mp3 so the current script finds it
      let targetName = item;
      if (item.endsWith('.lrc')) targetName = folderName + '.lrc';
      if (item.endsWith('.mp3')) targetName = folderName + '.mp3';
      if (item.endsWith('.jpg')) targetName = 'cover.jpg';
      
      fs.renameSync(itemPath, path.join(folderPath, targetName));
    }
  }
}

// remove old manifest so it regenerates cleanly
if (fs.existsSync(path.join(musicDir, 'manifest.json'))) {
  fs.rmSync(path.join(musicDir, 'manifest.json'));
}
