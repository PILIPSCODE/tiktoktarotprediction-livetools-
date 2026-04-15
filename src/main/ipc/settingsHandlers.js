const { ipcMain } = require('electron');
const { TarotCardRepo } = require('../database/repositories/tarotCardRepo.js');
const { AvatarRepo } = require('../database/repositories/avatarRepo.js');
const { TtsSettingsRepo } = require('../database/repositories/ttsSettingsRepo.js');
const { GiftMappingRepo } = require('../database/repositories/giftMappingRepo.js');
const { SpeakTemplateRepo } = require('../database/repositories/speakTemplateRepo.js');
const { SoundEffectRepo } = require('../database/repositories/soundEffectRepo.js');
const { SessionRepo } = require('../database/repositories/sessionRepo.js');
const { CustomInteractionRepo } = require('../database/repositories/customInteractionRepo.js');

function registerSettingsHandlers(getDb, dataDir) {
  let repos = null;

  function ensureRepos() {
    if (!repos) {
      const db = getDb();
      repos = {
        cards: new TarotCardRepo(db),
        avatars: new AvatarRepo(db),
        tts: new TtsSettingsRepo(db),
        gifts: new GiftMappingRepo(db),
        templates: new SpeakTemplateRepo(db),
        sounds: new SoundEffectRepo(db),
        sessions: new SessionRepo(db),
        customEvents: new CustomInteractionRepo(db),
      };
    }
    return repos;
  }

  // ─── Tarot Cards ───
  ipcMain.handle('tarot-cards:getAll', () => ensureRepos().cards.getAll());
  ipcMain.handle('tarot-cards:create', (_e, card) => ensureRepos().cards.create(card));
  ipcMain.handle('tarot-cards:update', (_e, id, card) => ensureRepos().cards.update(id, card));
  ipcMain.handle('tarot-cards:delete', (_e, id) => ensureRepos().cards.delete(id));
  ipcMain.handle('tarot-cards:deleteAll', () => ensureRepos().cards.deleteAll());
  ipcMain.handle('tarot-cards:getRandom', (_e, count) => ensureRepos().cards.getRandom(count));

  // ─── Avatars ───
  ipcMain.handle('avatars:getAll', () => ensureRepos().avatars.getAll());
  ipcMain.handle('avatars:create', (_e, avatar) => ensureRepos().avatars.create(avatar));
  ipcMain.handle('avatars:delete', (_e, id) => ensureRepos().avatars.delete(id));
  ipcMain.handle('avatars:setActive', (_e, id) => ensureRepos().avatars.setActive(id));
  ipcMain.handle('avatars:getActive', () => ensureRepos().avatars.getActive());

  // ─── TTS ───
  ipcMain.handle('tts:getSettings', () => ensureRepos().tts.get());
  ipcMain.handle('tts:updateSettings', (_e, settings) => ensureRepos().tts.update(settings));

  // ─── Gifts ───
  ipcMain.handle('gifts:getAll', () => ensureRepos().gifts.getAll());
  ipcMain.handle('gifts:create', (_e, mapping) => ensureRepos().gifts.create(mapping));
  ipcMain.handle('gifts:update', (_e, id, mapping) => ensureRepos().gifts.update(id, mapping));
  ipcMain.handle('gifts:delete', (_e, id) => ensureRepos().gifts.delete(id));

  // ─── Templates ───
  ipcMain.handle('templates:getAll', () => ensureRepos().templates.getAll());
  ipcMain.handle('templates:create', (_e, tpl) => ensureRepos().templates.create(tpl));
  ipcMain.handle('templates:update', (_e, id, tpl) => ensureRepos().templates.update(id, tpl));
  ipcMain.handle('templates:delete', (_e, id) => ensureRepos().templates.delete(id));

  // ─── Sounds ───
  ipcMain.handle('sounds:getAll', () => ensureRepos().sounds.getAll());
  ipcMain.handle('sounds:create', (_e, sfx) => ensureRepos().sounds.create(sfx));
  ipcMain.handle('sounds:update', (_e, id, sfx) => ensureRepos().sounds.update(id, sfx));
  ipcMain.handle('sounds:delete', (_e, id) => ensureRepos().sounds.delete(id));

  // ─── Custom Interactions ───
  ipcMain.handle('custom-events:getAll', () => ensureRepos().customEvents.getAll());
  ipcMain.handle('custom-events:getByType', (_e, type) => ensureRepos().customEvents.getByType(type));
  ipcMain.handle('custom-events:create', (_e, data) => ensureRepos().customEvents.create(data));
  ipcMain.handle('custom-events:update', (_e, id, data) => ensureRepos().customEvents.update(id, data));
  ipcMain.handle('custom-events:delete', (_e, id) => ensureRepos().customEvents.delete(id));

  // ─── Sessions ───
  ipcMain.handle('sessions:log', (_e, event) => ensureRepos().sessions.log(event));
  ipcMain.handle('sessions:getRecent', (_e, limit) => ensureRepos().sessions.getRecent(limit));
  ipcMain.handle('sessions:clear', () => ensureRepos().sessions.clear());

  // ─── App Settings (key-value) ───
  ipcMain.handle('settings:get', (_e, key) => {
    const db = getDb();
    const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key);
    return row ? row.value : null;
  });

  ipcMain.handle('settings:set', (_e, key, value) => {
    const db = getDb();
    db.prepare('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)').run(key, value);
    return { key, value };
  });
}

module.exports = { registerSettingsHandlers };
