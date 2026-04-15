const { ipcMain } = require('electron');
const { TarotCardRepo } = require('../database/repositories/tarotCardRepo.js');

function registerTarotHandlers(getDb) {
  ipcMain.handle('tarot:getSpread', () => {
    const db = getDb();
    const repo = new TarotCardRepo(db);
    return repo.getSpread();
  });
}

module.exports = { registerTarotHandlers };
