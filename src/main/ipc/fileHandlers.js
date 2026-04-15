const { ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

function registerFileHandlers(dataDir) {
  // Generate unique filename to avoid collisions
  function uniqueName(originalName) {
    const ext = path.extname(originalName);
    const base = path.basename(originalName, ext);
    const hash = crypto.randomBytes(4).toString('hex');
    return `${base}_${hash}${ext}`;
  }

  // Copy file to data directory and return the new path
  function copyToDataDir(filePath, subDir) {
    const destDir = path.join(dataDir, subDir);
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }
    const newName = uniqueName(path.basename(filePath));
    const destPath = path.join(destDir, newName);
    fs.copyFileSync(filePath, destPath);
    return destPath;
  }

  ipcMain.handle('file:selectImage', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Pilih Gambar Kartu Tarot',
      filters: [
        { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] },
      ],
      properties: ['openFile'],
    });

    if (result.canceled || result.filePaths.length === 0) return null;

    const destPath = copyToDataDir(result.filePaths[0], 'cards');
    return destPath;
  });

  ipcMain.handle('file:selectVideo', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Pilih Video atau Gambar Avatar',
      filters: [
        { name: 'Media', extensions: ['mp4', 'webm', 'mov', 'avi', 'gif'] },
      ],
      properties: ['openFile'],
    });

    if (result.canceled || result.filePaths.length === 0) return null;

    const destPath = copyToDataDir(result.filePaths[0], 'avatars');
    return destPath;
  });

  ipcMain.handle('file:selectAudio', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Pilih Sound Effect',
      filters: [
        { name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'aac'] },
      ],
      properties: ['openFile'],
    });

    if (result.canceled || result.filePaths.length === 0) return null;

    const destPath = copyToDataDir(result.filePaths[0], 'sounds');
    return destPath;
  });
}

module.exports = { registerFileHandlers };
