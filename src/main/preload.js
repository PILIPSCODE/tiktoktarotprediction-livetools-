const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // ─── Data Dir ───
  getDataDir: () => ipcRenderer.invoke('get-data-dir'),

  // ─── Tarot Cards ───
  getTarotCards: () => ipcRenderer.invoke('tarot-cards:getAll'),
  createTarotCard: (card) => ipcRenderer.invoke('tarot-cards:create', card),
  updateTarotCard: (id, card) => ipcRenderer.invoke('tarot-cards:update', id, card),
  deleteTarotCard: (id) => ipcRenderer.invoke('tarot-cards:delete', id),
  deleteAllTarotCards: () => ipcRenderer.invoke('tarot-cards:deleteAll'),
  getRandomTarotCards: (count) => ipcRenderer.invoke('tarot-cards:getRandom', count),

  // ─── Avatar Videos ───
  getAvatars: () => ipcRenderer.invoke('avatars:getAll'),
  createAvatar: (avatar) => ipcRenderer.invoke('avatars:create', avatar),
  deleteAvatar: (id) => ipcRenderer.invoke('avatars:delete', id),
  setActiveAvatar: (id) => ipcRenderer.invoke('avatars:setActive', id),
  getActiveAvatar: () => ipcRenderer.invoke('avatars:getActive'),

  // ─── TTS Settings ───
  getTtsSettings: () => ipcRenderer.invoke('tts:getSettings'),
  updateTtsSettings: (settings) => ipcRenderer.invoke('tts:updateSettings', settings),
  getGoogleAudio: (text) => ipcRenderer.invoke('tts:get-google-audio', text),
  getGoogleAudioMale: (text) => ipcRenderer.invoke('tts:get-google-audio-male', text),

  // ─── Gift Mapping ───
  getGiftMappings: () => ipcRenderer.invoke('gifts:getAll'),
  createGiftMapping: (mapping) => ipcRenderer.invoke('gifts:create', mapping),
  updateGiftMapping: (id, mapping) => ipcRenderer.invoke('gifts:update', id, mapping),
  deleteGiftMapping: (id) => ipcRenderer.invoke('gifts:delete', id),

  // ─── Speak Templates ───
  getSpeakTemplates: () => ipcRenderer.invoke('templates:getAll'),
  createSpeakTemplate: (tpl) => ipcRenderer.invoke('templates:create', tpl),
  updateSpeakTemplate: (id, tpl) => ipcRenderer.invoke('templates:update', id, tpl),
  deleteSpeakTemplate: (id) => ipcRenderer.invoke('templates:delete', id),

  // ─── Sound Effects ───
  getSoundEffects: () => ipcRenderer.invoke('sounds:getAll'),
  createSoundEffect: (sfx) => ipcRenderer.invoke('sounds:create', sfx),
  updateSoundEffect: (id, sfx) => ipcRenderer.invoke('sounds:update', id, sfx),
  deleteSoundEffect: (id) => ipcRenderer.invoke('sounds:delete', id),

  // ─── Custom Interactions ───
  getCustomInteractions: () => ipcRenderer.invoke('custom-events:getAll'),
  getCustomInteractionsByType: (type) => ipcRenderer.invoke('custom-events:getByType', type),
  createCustomInteraction: (data) => ipcRenderer.invoke('custom-events:create', data),
  updateCustomInteraction: (id, data) => ipcRenderer.invoke('custom-events:update', id, data),
  deleteCustomInteraction: (id) => ipcRenderer.invoke('custom-events:delete', id),

  // ─── Sessions / Event Log ───
  logSession: (event) => ipcRenderer.invoke('sessions:log', event),
  getRecentSessions: (limit) => ipcRenderer.invoke('sessions:getRecent', limit),
  clearSessions: () => ipcRenderer.invoke('sessions:clear'),

  // ─── App Settings ───
  getSetting: (key) => ipcRenderer.invoke('settings:get', key),
  setSetting: (key, value) => ipcRenderer.invoke('settings:set', key, value),

  // ─── File Dialogs ───
  selectImageFile: () => ipcRenderer.invoke('file:selectImage'),
  selectVideoFile: () => ipcRenderer.invoke('file:selectVideo'),
  selectAudioFile: () => ipcRenderer.invoke('file:selectAudio'),

  // ─── TikTok Connection ───
  connectTikTok: (username) => ipcRenderer.invoke('tiktok:connect', username),
  disconnectTikTok: () => ipcRenderer.invoke('tiktok:disconnect'),
  getTikTokStatus: () => ipcRenderer.invoke('tiktok:status'),

  // ─── TikTok Events (from main to renderer) ───
  onTikTokEvent: (callback) => {
    ipcRenderer.on('tiktok:event', (_event, data) => callback(data));
  },
  onTikTokStatus: (callback) => {
    ipcRenderer.on('tiktok:status-change', (_event, data) => callback(data));
  },
  onTarotTrigger: (callback) => {
    ipcRenderer.on('tarot:trigger', (_event, data) => callback(data));
  },

  removeAllListeners: (channel) => {
    ipcRenderer.removeAllListeners(channel);
  },

  // ─── Window Controls ───
  minimize: () => ipcRenderer.send('window:minimize'),
  maximize: () => ipcRenderer.send('window:maximize'),
  close: () => ipcRenderer.send('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
});
