// ═══════════════════════════════════════════════
// SETTINGS PANEL — Full Settings UI Controller
// ═══════════════════════════════════════════════

export class SettingsPanel {
  constructor({ ttsEngine, avatarPlayer, soundManager }) {
    this.tts = ttsEngine;
    this.avatar = avatarPlayer;
    this.sound = soundManager;

    this.modal = document.getElementById('settingsModal');
    this.onConnectionChange = null;

    this._initTabs();
    this._initConnection();
    this._initAvatar();
    this._initTTS();
    this._initTheme();
    this._initCards();
    this._initTemplates();
    this._initGifts();
    this._initGiftCardRules();
    this._initSounds();
    this._initVisual();
    this._initTriggers();
    this._initCustomInteractions();
    this._initAlertSettings();
  }

  open() {
    this.modal.classList.remove('hidden');
    this._loadAllData();

    // Auto-focus username input after a small delay to wait for animation
    setTimeout(() => {
      const input = document.getElementById('tiktokUsername');
      if (input) {
        input.focus();
        input.select(); // Select all text for easy editing
      }
    }, 350);
  }

  close() {
    this.modal.classList.add('hidden');
  }

  // ─── Tab Navigation ───
  _initTabs() {
    const tabs = this.modal.querySelectorAll('.settings-tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        const panes = this.modal.querySelectorAll('.settings-pane');
        panes.forEach(p => p.classList.remove('active'));
        document.getElementById(`pane-${tab.dataset.tab}`).classList.add('active');
      });
    });
  }

  // ─── Connection ───
  _initConnection() {
    const btnConnect = document.getElementById('btnConnect');
    const btnDisconnect = document.getElementById('btnDisconnect');
    const usernameInput = document.getElementById('tiktokUsername');
    const infoBox = document.getElementById('connectionInfo');

    btnConnect.addEventListener('click', async () => {
      const username = usernameInput.value.trim();
      if (!username) return;
      if (!window.api) return alert('Fitur ini hanya bisa digunakan di aplikasi Electron.');

      btnConnect.textContent = '⏳ Connecting...';
      btnConnect.disabled = true;

      try {
        const result = await window.api.connectTikTok(username);

        if (result.success) {
          btnConnect.classList.add('hidden');
          btnDisconnect.classList.remove('hidden');
          infoBox.classList.remove('hidden');
          document.getElementById('connStatusText').textContent = 'Connected ✅';
          document.getElementById('connRoomId').textContent = result.roomId || '-';

          if (this.onConnectionChange) {
            this.onConnectionChange(true, username);
          }
        } else {
          alert(`Gagal connect: ${result.error}`);
        }
      } catch (err) {
        alert(`Error: ${err.message}`);
      }

      btnConnect.innerHTML = '<span class="btn__icon">🔌</span> Connect';
      btnConnect.disabled = false;
    });

    btnDisconnect.addEventListener('click', async () => {
      if (!window.api) return;
      await window.api.disconnectTikTok();
      btnDisconnect.classList.add('hidden');
      btnConnect.classList.remove('hidden');
      infoBox.classList.add('hidden');

      if (this.onConnectionChange) {
        this.onConnectionChange(false);
      }
    });

    // Load saved settings
    if (window.api) {
      window.api.getSetting('tiktok_username').then(val => {
        if (val) usernameInput.value = val;
      }).catch(() => {});
    }

    usernameInput.addEventListener('change', () => {
      if (window.api) window.api.setSetting('tiktok_username', usernameInput.value.trim());
    });
  }

  // ─── Avatar ───
  _initAvatar() {
    document.getElementById('btnUploadAvatar').addEventListener('click', async () => {
      const filePath = await window.api.selectVideoFile();
      if (!filePath) return;

      const name = filePath.split(/[\\/]/).pop();
      await window.api.createAvatar({ name, file_path: filePath, is_active: 1 });
      await window.api.setActiveAvatar(
        (await window.api.getAvatars())[0]?.id
      );
      this.avatar.setVideo(filePath);
      this._loadAvatars();
    });
  }

  async _loadAvatars() {
    const avatars = await window.api.getAvatars();
    const list = document.getElementById('avatarList');

    if (avatars.length === 0) {
      list.innerHTML = '<div class="crud-list__empty">Belum ada avatar.</div>';
      return;
    }

    list.innerHTML = avatars.map(a => `
      <div class="crud-item" data-id="${a.id}">
        <div class="crud-item__info">
          <div class="crud-item__name">${a.name}</div>
          <div class="crud-item__meta">${a.is_active ? '✅ Aktif' : ''}</div>
        </div>
        ${a.is_active ? '<span class="crud-item__badge crud-item__badge--active">Aktif</span>' : ''}
        <div class="crud-item__actions">
          ${!a.is_active ? `<button class="btn-icon-sm" onclick="window.__settings.activateAvatar(${a.id})" title="Aktifkan">✅</button>` : ''}
          <button class="btn-icon-sm" onclick="window.__settings.deleteAvatar(${a.id})" title="Hapus">🗑️</button>
        </div>
      </div>
    `).join('');
  }

  async activateAvatar(id) {
    const avatar = await window.api.setActiveAvatar(id);
    if (avatar) this.avatar.setVideo(avatar.file_path);
    this._loadAvatars();
  }

  async deleteAvatar(id) {
    await window.api.deleteAvatar(id);
    this._loadAvatars();
  }

  // ─── TTS ───
  _initTTS() {
    const speed = document.getElementById('ttsSpeed');
    const pitch = document.getElementById('ttsPitch');
    const volume = document.getElementById('ttsVolume');

    speed.addEventListener('input', () => {
      document.getElementById('ttsSpeedVal').textContent = speed.value;
    });
    pitch.addEventListener('input', () => {
      document.getElementById('ttsPitchVal').textContent = pitch.value;
    });
    volume.addEventListener('input', () => {
      document.getElementById('ttsVolumeVal').textContent = volume.value;
    });

    document.getElementById('btnTestTts').addEventListener('click', () => {
      this._applyTtsValues();
      this.tts.test();
    });

    // Populate voice list when voices are ready
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = () => this._populateVoiceList();
    }
    this._populateVoiceList();

    document.getElementById('btnResetTts').addEventListener('click', () => {
      this.tts.stop();
      alert('Mesin suara telah diperbarui (Reset). SIlakan coba Test Suara lagi.');
    });

    document.getElementById('btnSaveTts').addEventListener('click', async () => {
      this._applyTtsValues();
      await window.api.updateTtsSettings(this.tts.settings);
    });
  }

  _applyTtsValues() {
    this.tts.updateSettings({
      voice_type: document.getElementById('ttsVoiceType').value,
      preferred_voice_name: document.getElementById('ttsVoiceSelect').value,
      speed: parseFloat(document.getElementById('ttsSpeed').value),
      pitch: parseFloat(document.getElementById('ttsPitch').value),
      volume: parseFloat(document.getElementById('ttsVolume').value),
    });
  }

  _populateVoiceList() {
    const select = document.getElementById('ttsVoiceSelect');
    if (!select) return;

    const voices = window.speechSynthesis.getVoices();
    const currentVal = select.value;
    
    select.innerHTML = `
      <option value="">-- Auto Detect --</option>
      <option value="google-online">🌐 Google Online (Perempuan - Rekomendasi)</option>
      <option value="google-online-male">🌐 Google Online (Laki-laki)</option>
    `;
    
    // Sort logically: Indo voices first
    const sortedVoices = [...voices].sort((a, b) => {
      const aIsId = a.lang.startsWith('id');
      const bIsId = b.lang.startsWith('id');
      if (aIsId && !bIsId) return -1;
      if (!aIsId && bIsId) return 1;
      return a.name.localeCompare(b.name);
    });

    sortedVoices.forEach(v => {
      const opt = document.createElement('option');
      opt.value = v.name;
      opt.textContent = `${v.name} (${v.lang})`;
      select.appendChild(opt);
    });

    if (currentVal) select.value = currentVal;
  }

  async _loadTtsSettings() {
    const settings = await window.api.getTtsSettings();
    if (!settings) return;
    document.getElementById('ttsVoiceType').value = settings.voice_type;
    document.getElementById('ttsSpeed').value = settings.speed;
    document.getElementById('ttsSpeedVal').textContent = settings.speed;
    document.getElementById('ttsPitch').value = settings.pitch;
    document.getElementById('ttsPitchVal').textContent = settings.pitch;
    document.getElementById('ttsVolume').value = settings.volume;
    document.getElementById('ttsVolumeVal').textContent = settings.volume;
    
    if (settings.preferred_voice_name) {
      document.getElementById('ttsVoiceSelect').value = settings.preferred_voice_name;
    }
    
    this.tts.updateSettings(settings);
  }

  // ─── Theme Customization ───
  _initTheme() {
    const btnSave = document.getElementById('btnSaveTheme');
    if (!btnSave) return;

    btnSave.addEventListener('click', async () => {
      const labels = [
        document.getElementById('themeLabel1').value.trim() || '💕 Percintaan',
        document.getElementById('themeLabel2').value.trim() || '❤️ Perasaan Dia',
        document.getElementById('themeLabel3').value.trim() || '⚡ Hambatan',
        document.getElementById('themeLabel4').value.trim() || '💑 Potensi Jodoh'
      ];

      await window.api.setSetting('tarot_theme_labels', JSON.stringify(labels));
      
      // Notify components
      if (window.__app) {
        window.__app.tarot.updateLabels(labels);
      }
      
      this.updateThemeLabels(labels);
      alert('Tema Tarot berhasil disimpan! ✨');
    });
  }

  async _loadTheme() {
    if (!window.api) return;
    const saved = await window.api.getSetting('tarot_theme_labels');
    if (saved) {
      const labels = JSON.parse(saved);
      document.getElementById('themeLabel1').value = labels[0] || '';
      document.getElementById('themeLabel2').value = labels[1] || '';
      document.getElementById('themeLabel3').value = labels[2] || '';
      document.getElementById('themeLabel4').value = labels[3] || '';
      this.updateThemeLabels(labels);
    }
  }

  updateThemeLabels(labels) {
    this.themeLabels = labels;
    // Update Category Dropdown in Cards Tab
    const select = document.getElementById('cardCategory');
    if (select) {
      const options = select.querySelectorAll('option');
      const cats = ['percintaan', 'perasaan', 'hambatan', 'jodoh'];
      options.forEach(opt => {
        const idx = cats.indexOf(opt.value);
        if (idx !== -1 && labels[idx]) {
          opt.textContent = labels[idx];
        }
      });
    }
    // Refresh card list to show new labels
    this._loadCards();
  }

  // ─── Tarot Cards ───
  _initCards() {
    this.cards = []; // Cache for editing lookup

    document.getElementById('btnUploadCardImage').addEventListener('click', async () => {
      const path = await window.api.selectImageFile();
      if (path) {
        document.getElementById('cardImagePath').value = path;
        document.getElementById('cardImageName').textContent = path.split(/[\\/]/).pop();
      }
    });

    document.getElementById('btnCancelCardEdit').addEventListener('click', () => {
      this._resetCardForm();
    });

    document.getElementById('cardSearch').addEventListener('input', (e) => {
      this._loadCards(e.target.value);
    });

    document.getElementById('btnDeleteAllCards').addEventListener('click', async () => {
      if (await confirm('⚠️ PERINGATAN! Anda akan menghapus SELURUH database kartu tarot. Tindakan ini tidak bisa dibatalkan.\n\nApakah Anda yakin ingin menghapus semua kartu?')) {
        const secondConfirm = await confirm('KONFIRMASI TERAKHIR: Hapus semua kartu sekarang?');
        if (secondConfirm) {
          await window.api.deleteAllTarotCards();
          this._loadCards();
          alert('Database kartu tarot telah dikosongkan.');
        }
      }
    });

    document.getElementById('btnAddCard').addEventListener('click', async () => {
      const id = document.getElementById('cardId').value;
      const name = document.getElementById('cardName').value.trim();
      const meaning = document.getElementById('cardMeaning').value.trim();
      const category = document.getElementById('cardCategory').value;
      const image_path = document.getElementById('cardImagePath').value || null;

      if (!name || !meaning) return alert('Nama dan arti kartu wajib diisi!');

      if (id) {
        // Update mode
        await window.api.updateTarotCard(parseInt(id), { name, meaning, category, image_path });
      } else {
        // Create mode
        await window.api.createTarotCard({ name, meaning, category, image_path });
      }

      this._resetCardForm();
      this._loadCards();
    });
  }

  _resetCardForm() {
    document.getElementById('cardId').value = '';
    document.getElementById('cardName').value = '';
    document.getElementById('cardMeaning').value = '';
    document.getElementById('cardImagePath').value = '';
    document.getElementById('cardImageName').textContent = 'Belum dipilih';
    document.getElementById('btnAddCard').textContent = '➕ Tambah Kartu';
    document.getElementById('btnCancelCardEdit').classList.add('hidden');
  }

  async editCard(id) {
    const card = this.cards.find(c => c.id === id);
    if (!card) return;

    document.getElementById('cardId').value = card.id;
    document.getElementById('cardName').value = card.name;
    document.getElementById('cardMeaning').value = card.meaning;
    document.getElementById('cardCategory').value = card.category;
    document.getElementById('cardImagePath').value = card.image_path || '';
    document.getElementById('cardImageName').textContent = card.image_path ? card.image_path.split(/[\\/]/).pop() : 'Belum dipilih';

    document.getElementById('btnAddCard').textContent = '💾 Simpan Perubahan';
    document.getElementById('btnCancelCardEdit').classList.remove('hidden');
    
    // Smooth scroll to top of pane
    document.getElementById('pane-cards').scrollTop = 0;
  }

  async _loadCards(searchQuery = '') {
    const cards = await window.api.getTarotCards();
    this.cards = cards; // Store in cache

    const total = cards.length;
    const catCounts = { percintaan: 0, perasaan: 0, hambatan: 0, jodoh: 0 };
    cards.forEach(c => {
      if (catCounts[c.category] !== undefined) catCounts[c.category]++;
    });

    const elTotal = document.getElementById('overviewTotal');
    if (elTotal) {
      elTotal.textContent = total;
      document.getElementById('overviewPercintaan').textContent = catCounts.percintaan;
      document.getElementById('overviewPerasaan').textContent = catCounts.perasaan;
      document.getElementById('overviewHambatan').textContent = catCounts.hambatan;
      document.getElementById('overviewJodoh').textContent = catCounts.jodoh;

      const lbls = this.themeLabels || ['💕 Percintaan', '❤️ Perasaan', '⚡ Hambatan', '💑 Jodoh'];
      // Extract text nicely, ignoring starting emojis if possible
      document.getElementById('lblPercintaan').textContent = (lbls[0] || 'Percintaan').replace(/^[^\w\s]+/g, '').trim() || 'Percintaan';
      document.getElementById('lblPerasaan').textContent = (lbls[1] || 'Perasaan').replace(/^[^\w\s]+/g, '').trim() || 'Perasaan';
      document.getElementById('lblHambatan').textContent = (lbls[2] || 'Hambatan').replace(/^[^\w\s]+/g, '').trim() || 'Hambatan';
      document.getElementById('lblJodoh').textContent = (lbls[3] || 'Jodoh').replace(/^[^\w\s]+/g, '').trim() || 'Jodoh';
    }

    const list = document.getElementById('cardList');

    const q = searchQuery.toLowerCase().trim();
    const filteredCards = q === '' 
      ? cards 
      : cards.filter(c => c.name.toLowerCase().includes(q) || c.meaning.toLowerCase().includes(q));

    if (filteredCards.length === 0) {
      list.innerHTML = `<div class="crud-list__empty">${q === '' ? 'Belum ada kartu tarot.' : 'Tidak ada kartu yang cocok dengan pencarian.'}</div>`;
      return;
    }

    const defaultLabels = ['💕 Percintaan', '❤️ Perasaan', '⚡ Hambatan', '💑 Jodoh'];
    const cats = ['percintaan', 'perasaan', 'hambatan', 'jodoh'];
    
    list.innerHTML = filteredCards.map(c => {
      const idx = cats.indexOf(c.category);
      const label = (this.themeLabels && this.themeLabels[idx]) || defaultLabels[idx] || '🔮 ' + c.category;
      
      const imgHtml = c.image_path 
        ? `<img src="tarot-data://cards/${c.image_path.split(/[\\/]/).pop()}" alt="${c.name}">`
        : `<span>🔮</span>`;

      return `
      <div class="crud-item" data-id="${c.id}">
        <div class="crud-item__image">
          ${imgHtml}
        </div>
        <div class="crud-item__info">
          <div class="crud-item__name">${c.name}</div>
          <div class="crud-item__meta">${c.meaning.substring(0, 60)}...</div>
        </div>
        <span class="crud-item__badge crud-item__badge--category">${label}</span>
        <div class="crud-item__actions">
          <button class="btn-icon-sm" onclick="window.__settings.editCard(${c.id})" title="Edit">✏️</button>
          <button class="btn-icon-sm" onclick="window.__settings.deleteCard(${c.id})" title="Hapus">🗑️</button>
        </div>
      </div>
    `}).join('');
  }

  async deleteCard(id) {
    await window.api.deleteTarotCard(id);
    this._loadCards();
  }

  // ─── Speak Templates ───
  _initTemplates() {
    this.templateCache = [];

    document.getElementById('btnCancelTemplateEdit').addEventListener('click', () => {
      this._resetTemplateForm();
    });

    document.getElementById('btnAddTemplate').addEventListener('click', async () => {
      const id = document.getElementById('templateId').value;
      const event_type = document.getElementById('templateEvent').value;
      const template_text = document.getElementById('templateText').value.trim();
      
      if (!template_text) return alert('Template teks wajib diisi!');

      if (id) {
        // Update mode
        await window.api.updateSpeakTemplate(parseInt(id), { event_type, template_text });
      } else {
        // Create mode
        await window.api.createSpeakTemplate({ event_type, template_text });
      }

      this._resetTemplateForm();
      this._loadTemplates();
    });
  }

  _resetTemplateForm() {
    document.getElementById('templateId').value = '';
    document.getElementById('templateText').value = '';
    document.getElementById('btnAddTemplate').textContent = '➕ Tambah Template';
    document.getElementById('btnCancelTemplateEdit').classList.add('hidden');
  }

  async editTemplate(id) {
    const tpl = this.templateCache.find(t => t.id === id);
    if (!tpl) return;

    document.getElementById('templateId').value = tpl.id;
    document.getElementById('templateEvent').value = tpl.event_type;
    document.getElementById('templateText').value = tpl.template_text;

    document.getElementById('btnAddTemplate').textContent = '💾 Simpan Perubahan';
    document.getElementById('btnCancelTemplateEdit').classList.remove('hidden');
    
    // Smooth scroll to top of pane
    document.getElementById('pane-templates').scrollTop = 0;
  }

  async _loadTemplates() {
    const templates = await window.api.getSpeakTemplates();
    this.templateCache = templates; // Store in cache
    const list = document.getElementById('templateList');

    if (templates.length === 0) {
      list.innerHTML = '<div class="crud-list__empty">Belum ada template.</div>';
      return;
    }

    const eventLabels = {
      'welcome': '👋 Welcome',
      'gift_tarot': '🃏 Intro Tarot',
      'gift_thanks': '🎁 Terima Kasih Gift',
      'new_follower': '👤 Follower Baru',
      'idle': '💤 Idle (Penghidup)',
      'card_reveal_1': '🃏 Kartu 1',
      'card_reveal_2': '🃏 Kartu 2',
      'card_reveal_3': '🃏 Kartu 3',
      'card_reveal_4': '🃏 Kartu 4'
    };

    list.innerHTML = templates.map(t => `
      <div class="crud-item" data-id="${t.id}">
        <div class="crud-item__info">
          <div class="crud-item__name">${eventLabels[t.event_type] || t.event_type}</div>
          <div class="crud-item__meta">${t.template_text.substring(0, 80)}...</div>
        </div>
        <div class="crud-item__actions">
          <button class="btn-icon-sm" onclick="window.__settings.editTemplate(${t.id})" title="Edit">✏️</button>
          <button class="btn-icon-sm" onclick="window.__settings.deleteTemplate(${t.id})" title="Hapus">🗑️</button>
        </div>
      </div>
    `).join('');
  }

  async deleteTemplate(id) {
    await window.api.deleteSpeakTemplate(id);
    this._loadTemplates();
  }

  // ─── Gift Mappings ───
  _initGifts() {
    const actionSelect = document.getElementById('giftAction');

    document.getElementById('btnAddGift').addEventListener('click', async () => {
      const gift_name = document.getElementById('giftName').value.trim();
      const coin_value = parseInt(document.getElementById('giftCoins').value) || 1;
      const action_type = document.getElementById('giftAction').value;
      const custom_response = null;

      if (!gift_name && coin_value <= 0) {
        return alert('Harap isi Nama Gift atau Nominal Koin!');
      }

      await window.api.createGiftMapping({ gift_name, coin_value, action_type, custom_response });
      document.getElementById('giftName').value = '';
      this._loadGifts();
      
      // Notify App to refresh trigger badges
      if (window.__app) window.__app.refreshTriggerDisplay();
    });
  }

  // ─── Gift Card Rules (Coin-based) ───
  _initGiftCardRules() {
    const btnAdd = document.getElementById('btnAddRule');
    if (!btnAdd) return;

    btnAdd.addEventListener('click', async () => {
      const minCoins = parseInt(document.getElementById('ruleMinCoins').value);
      const cardCount = parseInt(document.getElementById('ruleCardCount').value);

      if (isNaN(minCoins) || minCoins <= 0) {
        return alert('Minimal koin harus berupa angka positif!');
      }

      const rules = await this._getGiftCardRules();
      
      // Check for duplicate minCoins
      const existing = rules.findIndex(r => r.minCoins === minCoins);
      if (existing !== -1) {
        if (await confirm(`Aturan untuk ${minCoins} koin sudah ada. Ingin memperbarui?`)) {
          rules[existing].cardCount = cardCount;
        } else {
          return;
        }
      } else {
        rules.push({ minCoins, cardCount });
      }

      // Sort by minCoins descending for calculation efficiency
      rules.sort((a, b) => b.minCoins - a.minCoins);

      await window.api.setSetting('gift_card_rules', JSON.stringify(rules));
      document.getElementById('ruleMinCoins').value = '';
      this._loadGiftCardRules();
    });
  }

  async _getGiftCardRules() {
    const saved = await window.api.getSetting('gift_card_rules');
    try {
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  }

  async _loadGiftCardRules() {
    const rules = await this._getGiftCardRules();
    const list = document.getElementById('ruleList');
    if (!list) return;

    if (rules.length === 0) {
      list.innerHTML = '<div class="crud-list__empty">Belum ada aturan koin.</div>';
      return;
    }

    list.innerHTML = rules.map((r, idx) => `
      <div class="crud-item">
        <div class="crud-item__info">
          <div class="crud-item__name">🪙 ${r.minCoins} Koin</div>
          <div class="crud-item__meta">👉 Buka ${r.cardCount} Kartu</div>
        </div>
        <div class="crud-item__actions">
          <button class="btn-icon-sm" onclick="window.__settings.deleteGiftCardRule(${idx})" title="Hapus">🗑️</button>
        </div>
      </div>
    `).join('');
  }

  async deleteGiftCardRule(idx) {
    const rules = await this._getGiftCardRules();
    rules.splice(idx, 1);
    await window.api.setSetting('gift_card_rules', JSON.stringify(rules));
    this._loadGiftCardRules();
  }

  async _loadGifts() {
    const gifts = await window.api.getGiftMappings();
    const list = document.getElementById('giftList');

    if (gifts.length === 0) {
      list.innerHTML = '<div class="crud-list__empty">Belum ada gift mapping.</div>';
      return;
    }

    const actionLabels = {
      tarot_single: '🃏 1 Kartu',
      tarot_double: '🃏 2 Kartu',
      tarot_triple: '🃏 3 Kartu',
      tarot_full: '🃏 Semua Kartu',
      custom_response: '💬 Custom',
    };

    list.innerHTML = gifts.map(g => `
      <div class="crud-item" data-id="${g.id}">
        <div class="crud-item__info">
          <div class="crud-item__name">🎁 ${g.gift_name || 'Nominal: ' + g.coin_value + ' koin'} ${g.gift_name ? '(' + g.coin_value + ' coins)' : ''}</div>
          <div class="crud-item__meta">${actionLabels[g.action_type] || g.action_type}${g.custom_response ? ': ' + g.custom_response.substring(0, 40) : ''}</div>
        </div>
        <div class="crud-item__actions">
          <button class="btn-icon-sm" onclick="window.__settings.deleteGift(${g.id})" title="Hapus">🗑️</button>
        </div>
      </div>
    `).join('');
  }

  async deleteGift(id) {
    await window.api.deleteGiftMapping(id);
    this._loadGifts();
  }

  // ─── Sound Effects ───
  _initSounds() {
    document.getElementById('soundVolume').addEventListener('input', (e) => {
      document.getElementById('soundVolVal').textContent = e.target.value;
    });

    document.getElementById('btnUploadSound').addEventListener('click', async () => {
      const path = await window.api.selectAudioFile();
      if (path) {
        document.getElementById('soundFilePath').value = path;
        document.getElementById('soundFileName').textContent = path.split(/[\\/]/).pop();
      }
    });

    document.getElementById('btnAddSound').addEventListener('click', async () => {
      const name = document.getElementById('soundName').value.trim();
      const event_type = document.getElementById('soundEvent').value;
      const file_path = document.getElementById('soundFilePath').value;
      const volume = parseFloat(document.getElementById('soundVolume').value);

      if (!name || !file_path) return alert('Nama dan file audio wajib diisi!');

      await window.api.createSoundEffect({ name, file_path, event_type, volume });
      document.getElementById('soundName').value = '';
      document.getElementById('soundFilePath').value = '';
      document.getElementById('soundFileName').textContent = 'Belum dipilih';
      this._loadSounds();
      this.sound.loadSounds();
    });
  }

  async _loadSounds() {
    const sounds = await window.api.getSoundEffects();
    const list = document.getElementById('soundList');

    if (sounds.length === 0) {
      list.innerHTML = '<div class="crud-list__empty">Belum ada sound effect.</div>';
      return;
    }

    const eventLabels = {
      'gift': '🎁 Gift',
      'follow': '👤 Follow',
      'share': '📢 Share',
      'tarot_intro': '🃏 Intro Kartu',
      'tarot_intro_1': '🃏 Intro Kartu 1',
      'tarot_intro_2': '🃏 Intro Kartu 2',
      'tarot_intro_3': '🃏 Intro Kartu 3',
      'tarot_intro_4': '🃏 Intro Kartu 4',
      'tarot_reset': '🧹 Tutup/Reset',
      'card_flip': '🔄 Buka Kartu',
      'card_flip_1': '🔄 Buka Kartu 1',
      'card_flip_2': '🔄 Buka Kartu 2',
      'card_flip_3': '🔄 Buka Kartu 3',
      'card_flip_4': '🔄 Buka Kartu 4',
      'tarot_reveal': '✨ Reveal Kartu',
    };

    list.innerHTML = sounds.map(s => `
      <div class="crud-item" data-id="${s.id}">
        <div class="crud-item__info">
          <div class="crud-item__name">🔔 ${s.name}</div>
          <div class="crud-item__meta">${eventLabels[s.event_type] || s.event_type} | Vol: ${s.volume}</div>
        </div>
        <div class="crud-item__actions">
          <button class="btn-icon-sm" onclick="window.__settings.testSound(${s.id})" title="Test Play">▶️</button>
          <button class="btn-icon-sm" onclick="window.__settings.deleteSound(${s.id})" title="Hapus">🗑️</button>
        </div>
      </div>
    `).join('');
  }

  async testSound(id) {
    this.sound.playById(id);
  }

  async deleteSound(id) {
    await window.api.deleteSoundEffect(id);
    this._loadSounds();
    this.sound.loadSounds();
  }

  // ─── Visual Customization ───
  _initVisual() {
    const yOffset = document.getElementById('visualYOffset');
    const scale = document.getElementById('visualScale');
    const yOffsetVal = document.getElementById('visualYOffsetVal');
    const scaleVal = document.getElementById('visualScaleVal');

    yOffset.addEventListener('input', () => {
      yOffsetVal.textContent = yOffset.value;
      this._applyVisualChanges();
    });

    scale.addEventListener('input', () => {
      scaleVal.textContent = scale.value;
      this._applyVisualChanges();
    });

    const cardGap = document.getElementById('visualCardGap');
    const cardGapVal = document.getElementById('visualCardGapVal');
    if (cardGap) {
      cardGap.addEventListener('input', () => {
        cardGapVal.textContent = cardGap.value;
        this._applyVisualChanges();
      });
    }

    const titleX = document.getElementById('visualTitleX');
    const titleY = document.getElementById('visualTitleY');
    const titleXVal = document.getElementById('visualTitleXVal');
    const titleYVal = document.getElementById('visualTitleYVal');
    const titleText = document.getElementById('visualTitleText');

    document.getElementById('btnUploadVisualCardBack').addEventListener('click', async () => {
      const path = await window.api.selectImageFile();
      if (path) {
        document.getElementById('visualCustomCardBackPath').value = path;
        document.getElementById('visualCustomCardBackName').textContent = path.split(/[\\/]/).pop();
        this._applyVisualChanges();
      }
    });

    titleX.addEventListener('input', () => {
      titleXVal.textContent = titleX.value;
      this._applyVisualChanges();
    });

    titleY.addEventListener('input', () => {
      titleYVal.textContent = titleY.value;
      this._applyVisualChanges();
    });

    titleText.addEventListener('input', () => {
      this._applyVisualChanges();
    });

    // Also auto-apply on change for other inputs
    document.getElementById('visualCardBack').addEventListener('change', (e) => {
      document.getElementById('customCardBackGroup').style.display = e.target.value === 'custom' ? 'block' : 'none';
      this._applyVisualChanges();
    });
    document.querySelectorAll('input[name="visualAvatarSlot"]').forEach(radio => {
      radio.addEventListener('change', () => this._applyVisualChanges());
    });
    document.getElementById('visualShowHeader').addEventListener('change', () => this._applyVisualChanges());
    document.getElementById('visualShowTheme').addEventListener('change', () => this._applyVisualChanges());
    document.getElementById('visualShowTarget').addEventListener('change', () => this._applyVisualChanges());
    document.getElementById('visualShowJoinPopup').addEventListener('change', () => this._applyVisualChanges());
    document.getElementById('visualWidgetMode')?.addEventListener('change', () => this._applyVisualChanges());

    const popupX = document.getElementById('visualPopupX');
    const popupY = document.getElementById('visualPopupY');
    const popupXVal = document.getElementById('visualPopupXVal');
    const popupYVal = document.getElementById('visualPopupYVal');

    if (popupX) {
      popupX.addEventListener('input', () => {
        popupXVal.textContent = popupX.value;
        this._applyVisualChanges();
      });
    }

    if (popupY) {
      popupY.addEventListener('input', () => {
        popupYVal.textContent = popupY.value;
        this._applyVisualChanges();
      });
    }

    // Alert Visual Customizations
    const alertTextColor = document.getElementById('visualAlertTextColor');
    const alertBgColor = document.getElementById('visualAlertBgColor');
    const alertScale = document.getElementById('visualAlertScale');
    const alertScaleVal = document.getElementById('visualAlertScaleVal');
    
    if (alertTextColor) alertTextColor.addEventListener('input', () => this._applyVisualChanges());
    if (alertBgColor) alertBgColor.addEventListener('input', () => this._applyVisualChanges());
    if (alertScale) {
      alertScale.addEventListener('input', () => {
        alertScaleVal.textContent = alertScale.value;
        this._applyVisualChanges();
      });
    }

    document.getElementById('btnUploadAlertBg').addEventListener('click', async () => {
      const path = await window.api.selectImageFile();
      if (path) {
        document.getElementById('visualAlertBgImg').value = path;
        document.getElementById('visualAlertBgName').textContent = path.split(/[\\/]/).pop();
        document.getElementById('btnClearAlertBg').classList.remove('hidden');
        this._applyVisualChanges();
      }
    });

    document.getElementById('btnClearAlertBg').addEventListener('click', () => {
      document.getElementById('visualAlertBgImg').value = '';
      document.getElementById('visualAlertBgName').textContent = 'Belum dipilih';
      document.getElementById('btnClearAlertBg').classList.add('hidden');
      this._applyVisualChanges();
    });

    // Main Background
    const mainBgColor = document.getElementById('visualMainBgColor');
    if (mainBgColor) mainBgColor.addEventListener('input', () => this._applyVisualChanges());

    document.getElementById('btnUploadMainBg')?.addEventListener('click', async () => {
      const path = await window.api.selectImageFile();
      if (path) {
        document.getElementById('visualMainBgImg').value = path;
        document.getElementById('visualMainBgName').textContent = path.split(/[\\/]/).pop();
        document.getElementById('btnClearMainBg').classList.remove('hidden');
        this._applyVisualChanges();
      }
    });

    document.getElementById('btnClearMainBg')?.addEventListener('click', () => {
      document.getElementById('visualMainBgImg').value = '';
      document.getElementById('visualMainBgName').textContent = 'Belum dipilih';
      document.getElementById('btnClearMainBg').classList.add('hidden');
      this._applyVisualChanges();
    });

    // Queue Visual Customizations
    const showQueue = document.getElementById('visualShowQueue');
    const queuePosition = document.getElementById('visualQueuePosition');
    const queueGap = document.getElementById('visualQueueGap');
    const queueGapVal = document.getElementById('visualQueueGapVal');
    const queueScale = document.getElementById('visualQueueScale');
    const queueScaleVal = document.getElementById('visualQueueScaleVal');
    const queueX = document.getElementById('visualQueueX');
    const queueXVal = document.getElementById('visualQueueXVal');
    const queueY = document.getElementById('visualQueueY');
    const queueYVal = document.getElementById('visualQueueYVal');
    const queueFreePos = document.getElementById('visualQueueFreePos');
    const visualQueueText = document.getElementById('visualQueueText');
    const visualQueueColor = document.getElementById('visualQueueColor');
    const visualQueueItemTextColor = document.getElementById('visualQueueItemTextColor');
    const visualQueueContainerBgColor = document.getElementById('visualQueueContainerBgColor');
    const visualQueueContainerOpacity = document.getElementById('visualQueueContainerOpacity');
    const visualQueueContainerOpacityVal = document.getElementById('visualQueueContainerOpacityVal');
    const visualValueText1 = document.getElementById('visualValueText1');
    const visualValueText2 = document.getElementById('visualValueText2');
    const visualValueText3 = document.getElementById('visualValueText3');
    const visualValueText4 = document.getElementById('visualValueText4');
    const visualCoinText = document.getElementById('visualCoinText');
    const visualTargetBadgeColor = document.getElementById('visualTargetBadgeColor');
    const visualTargetBadgeTextColor = document.getElementById('visualTargetBadgeTextColor');
    
    // Marquee and Queue styles
    const queueBgColor = document.getElementById('visualQueueBgColor');
    const queueOpacity = document.getElementById('visualQueueOpacity');
    const queueOpacityVal = document.getElementById('visualQueueOpacityVal');
    const showMarquee = document.getElementById('visualShowMarquee');
    const marqueeText = document.getElementById('visualMarqueeText');
    const marqueeSpeed = document.getElementById('visualMarqueeSpeed');
    const marqueeSpeedVal = document.getElementById('marqueeSpeedVal');
    const marqueeY = document.getElementById('visualMarqueeY');
    const marqueeYVal = document.getElementById('visualMarqueeYVal');
    const marqueeColor = document.getElementById('visualMarqueeColor');

    if (showQueue) showQueue.addEventListener('change', () => this._applyVisualChanges());
    if (visualQueueText) visualQueueText.addEventListener('input', () => this._applyVisualChanges());
    if (visualQueueColor) visualQueueColor.addEventListener('input', () => this._applyVisualChanges());
    if (visualQueueItemTextColor) visualQueueItemTextColor.addEventListener('input', () => this._applyVisualChanges());
    if (visualQueueContainerBgColor) visualQueueContainerBgColor.addEventListener('input', () => this._applyVisualChanges());
    if (visualQueueContainerOpacity) {
      visualQueueContainerOpacity.addEventListener('input', () => {
        if (visualQueueContainerOpacityVal) visualQueueContainerOpacityVal.textContent = visualQueueContainerOpacity.value;
        this._applyVisualChanges();
      });
    }
    if (visualValueText1) visualValueText1.addEventListener('input', () => this._applyVisualChanges());
    if (visualValueText2) visualValueText2.addEventListener('input', () => this._applyVisualChanges());
    if (visualValueText3) visualValueText3.addEventListener('input', () => this._applyVisualChanges());
    if (visualValueText4) visualValueText4.addEventListener('input', () => this._applyVisualChanges());
    if (visualCoinText) visualCoinText.addEventListener('input', () => this._applyVisualChanges());
    if (visualTargetBadgeColor) visualTargetBadgeColor.addEventListener('input', () => this._applyVisualChanges());
    if (visualTargetBadgeTextColor) visualTargetBadgeTextColor.addEventListener('input', () => this._applyVisualChanges());
    if (queueBgColor) queueBgColor.addEventListener('input', () => this._applyVisualChanges());
    if (queueOpacity) {
      queueOpacity.addEventListener('input', () => {
        if (queueOpacityVal) queueOpacityVal.textContent = queueOpacity.value;
        this._applyVisualChanges();
      });
    }
    
    if (showMarquee) showMarquee.addEventListener('change', () => this._applyVisualChanges());
    if (marqueeText) marqueeText.addEventListener('input', () => this._applyVisualChanges());
    if (marqueeSpeed) {
      marqueeSpeed.addEventListener('input', () => {
        if (marqueeSpeedVal) marqueeSpeedVal.textContent = marqueeSpeed.value;
        this._applyVisualChanges();
      });
    }
    if (marqueeY) {
      marqueeY.addEventListener('input', () => {
        if (marqueeYVal) marqueeYVal.textContent = marqueeY.value;
        this._applyVisualChanges();
      });
    }
    if (marqueeColor) marqueeColor.addEventListener('input', () => this._applyVisualChanges());
    const marqueeBgColor = document.getElementById('visualMarqueeBgColor');
    const marqueeOpacity = document.getElementById('visualMarqueeOpacity');
    const marqueeOpacityVal = document.getElementById('visualMarqueeOpacityVal');

    if (marqueeBgColor) marqueeBgColor.addEventListener('input', () => this._applyVisualChanges());
    if (marqueeOpacity) {
      marqueeOpacity.addEventListener('input', () => {
        if (marqueeOpacityVal) marqueeOpacityVal.textContent = marqueeOpacity.value;
        this._applyVisualChanges();
      });
    }

    if (queuePosition) {
      queuePosition.addEventListener('change', (e) => {
        if (queueFreePos) queueFreePos.style.display = e.target.value === 'free' ? 'grid' : 'none';
        this._applyVisualChanges();
      });
    }
    if (queueGap) {
      queueGap.addEventListener('input', () => {
        queueGapVal.textContent = queueGap.value;
        this._applyVisualChanges();
      });
    }
    if (queueScale) {
      queueScale.addEventListener('input', () => {
        queueScaleVal.textContent = queueScale.value;
        this._applyVisualChanges();
      });
    }
    if (queueX) {
      queueX.addEventListener('input', () => {
        queueXVal.textContent = queueX.value;
        this._applyVisualChanges();
      });
    }
    if (queueY) {
      queueY.addEventListener('input', () => {
        queueYVal.textContent = queueY.value;
        this._applyVisualChanges();
      });
    }

    document.getElementById('btnSaveVisual').addEventListener('click', async () => {
      const settings = this._getVisualValues();
      await window.api.setSetting('visual_settings', JSON.stringify(settings));
      alert('Pengaturan visual berhasil disimpan! ✨');
    });
  }

  _getVisualValues() {
    return {
      avatar_slot: parseInt(document.querySelector('input[name="visualAvatarSlot"]:checked')?.value || 0),
      y_offset: parseInt(document.getElementById('visualYOffset').value),
      scale: parseFloat(document.getElementById('visualScale').value),
      card_gap: parseInt(document.getElementById('visualCardGap')?.value || 10),
      card_back: document.getElementById('visualCardBack').value,
      custom_card_back_path: document.getElementById('visualCustomCardBackPath').value,
      show_header: document.getElementById('visualShowHeader').checked,
      show_theme: document.getElementById('visualShowTheme').checked,
      show_target: document.getElementById('visualShowTarget').checked,
      show_join_popup: document.getElementById('visualShowJoinPopup').checked,
      popup_x: parseInt(document.getElementById('visualPopupX')?.value || 0),
      popup_y: parseInt(document.getElementById('visualPopupY')?.value || 100),
      title_text: document.getElementById('visualTitleText')?.value || '',
      title_x: parseInt(document.getElementById('visualTitleX')?.value || 0),
      title_y: parseInt(document.getElementById('visualTitleY')?.value || 0),
      
      alert_text_color: document.getElementById('visualAlertTextColor')?.value || '#e8e8f4',
      alert_bg_color: document.getElementById('visualAlertBgColor')?.value || '#0d0d28',
      alert_bg_img: document.getElementById('visualAlertBgImg')?.value || '',
      alert_scale: parseFloat(document.getElementById('visualAlertScale')?.value || 1.0),
      
      show_queue: document.getElementById('visualShowQueue')?.checked ?? true,
      queue_position: document.getElementById('visualQueuePosition')?.value || 'bottom-right',
      queue_gap: parseInt(document.getElementById('visualQueueGap')?.value || 10),
      queue_scale: parseFloat(document.getElementById('visualQueueScale')?.value || 1.0),
      queue_x: parseInt(document.getElementById('visualQueueX')?.value || 0),
      queue_y: parseInt(document.getElementById('visualQueueY')?.value || 0),
      queue_text: document.getElementById('visualQueueText')?.value || '📋 Antrian',
      queue_color: document.getElementById('visualQueueColor')?.value || '#e2b04a',
      queue_item_text_color: document.getElementById('visualQueueItemTextColor')?.value || '#ffffff',
      queue_container_bg_color: document.getElementById('visualQueueContainerBgColor')?.value || '#000000',
      queue_container_opacity: parseFloat(document.getElementById('visualQueueContainerOpacity')?.value || 0.3),
      
      value_text_1: document.getElementById('visualValueText1')?.value || '',
      value_text_2: document.getElementById('visualValueText2')?.value || '',
      value_text_3: document.getElementById('visualValueText3')?.value || '',
      value_text_4: document.getElementById('visualValueText4')?.value || '',
      coin_text: document.getElementById('visualCoinText')?.value || '',
      target_badge_color: document.getElementById('visualTargetBadgeColor')?.value || '#f8b500',
      target_badge_text_color: document.getElementById('visualTargetBadgeTextColor')?.value || '#000000',
      
      queue_bg_color: document.getElementById('visualQueueBgColor')?.value || '#000000',
      queue_opacity: parseFloat(document.getElementById('visualQueueOpacity')?.value || 0.3),
      main_bg_color: document.getElementById('visualMainBgColor')?.value || '#000000',
      main_bg_img: document.getElementById('visualMainBgImg')?.value || '',
      
      show_marquee: document.getElementById('visualShowMarquee')?.checked ?? false,
      marquee_text: document.getElementById('visualMarqueeText')?.value || 'Selamat datang di Live Tarot!',
      marquee_speed: parseInt(document.getElementById('visualMarqueeSpeed')?.value || 15),
      marquee_y: parseInt(document.getElementById('visualMarqueeY')?.value || 0),
      marquee_color: document.getElementById('visualMarqueeColor')?.value || '#ffffff',
      marquee_bg_color: document.getElementById('visualMarqueeBgColor')?.value || '#000000',
      marquee_opacity: parseFloat(document.getElementById('visualMarqueeOpacity')?.value || 0.3),
      widget_mode: document.getElementById('visualWidgetMode')?.checked || false
    };
  }

  _applyVisualChanges() {
    const settings = this._getVisualValues();
    if (window.__app && window.__app.tarot) {
      window.__app.tarot.updateVisuals(settings);
    }
    if (window.__app) {
      window.__app.updateVisualSettings(settings);
    }
  }

  async _loadVisualSettings() {
    if (!window.api) return;
    const saved = await window.api.getSetting('visual_settings');
    if (saved) {
      const s = JSON.parse(saved);
      
      const radio = document.querySelector(`input[name="visualAvatarSlot"][value="${s.avatar_slot}"]`);
      if (radio) radio.checked = true;

      document.getElementById('visualYOffset').value = s.y_offset;
      document.getElementById('visualYOffsetVal').textContent = s.y_offset;

      document.getElementById('visualScale').value = s.scale;
      document.getElementById('visualScaleVal').textContent = s.scale;

      if (document.getElementById('visualCardGap')) {
        document.getElementById('visualCardGap').value = s.card_gap ?? 10;
        document.getElementById('visualCardGapVal').textContent = s.card_gap ?? 10;
      }

      document.getElementById('visualCardBack').value = s.card_back || 'classic';
      document.getElementById('customCardBackGroup').style.display = s.card_back === 'custom' ? 'block' : 'none';
      document.getElementById('visualCustomCardBackPath').value = s.custom_card_back_path || '';
      document.getElementById('visualCustomCardBackName').textContent = s.custom_card_back_path ? s.custom_card_back_path.split(/[\\/]/).pop() : 'Belum dipilih';

      document.getElementById('visualShowHeader').checked = s.show_header !== false;
      document.getElementById('visualShowTheme').checked = s.show_theme !== false;
      document.getElementById('visualShowTarget').checked = s.show_target !== false;
      document.getElementById('visualShowJoinPopup').checked = s.show_join_popup !== false;

      if (document.getElementById('visualPopupX')) {
        document.getElementById('visualPopupX').value = s.popup_x || 0;
        document.getElementById('visualPopupXVal').textContent = s.popup_x || 0;
      }
      if (document.getElementById('visualPopupY')) {
        document.getElementById('visualPopupY').value = s.popup_y || 100;
        document.getElementById('visualPopupYVal').textContent = s.popup_y || 100;
      }

      document.getElementById('visualTitleText').value = s.title_text || 'Tarot Prediction';
      document.getElementById('visualTitleX').value = s.title_x || 0;
      document.getElementById('visualTitleXVal').textContent = s.title_x || 0;
      document.getElementById('visualTitleY').value = s.title_y || 0;
      document.getElementById('visualTitleYVal').textContent = s.title_y || 0;

      if (document.getElementById('visualAlertTextColor')) document.getElementById('visualAlertTextColor').value = s.alert_text_color || '#e8e8f4';
      if (document.getElementById('visualAlertBgColor')) document.getElementById('visualAlertBgColor').value = s.alert_bg_color || '#0d0d28';
      
      if (document.getElementById('visualAlertBgImg')) {
        document.getElementById('visualAlertBgImg').value = s.alert_bg_img || '';
        document.getElementById('visualAlertBgName').textContent = s.alert_bg_img ? s.alert_bg_img.split(/[\\/]/).pop() : 'Belum dipilih';
        if (s.alert_bg_img) document.getElementById('btnClearAlertBg').classList.remove('hidden');
        else document.getElementById('btnClearAlertBg').classList.add('hidden');
      }

      if (document.getElementById('visualAlertScale')) {
        document.getElementById('visualAlertScale').value = s.alert_scale || 1.0;
        document.getElementById('visualAlertScaleVal').textContent = s.alert_scale || 1.0;
      }

      if (document.getElementById('visualWidgetMode')) {
        document.getElementById('visualWidgetMode').checked = s.widget_mode || false;
      }

      if (document.getElementById('visualShowQueue')) document.getElementById('visualShowQueue').checked = s.show_queue !== false;
      if (document.getElementById('visualQueuePosition')) {
        document.getElementById('visualQueuePosition').value = s.queue_position || 'bottom-right';
        if (document.getElementById('visualQueueFreePos')) {
          document.getElementById('visualQueueFreePos').style.display = s.queue_position === 'free' ? 'grid' : 'none';
        }
      }
      
      if (document.getElementById('visualQueueGap')) {
        document.getElementById('visualQueueGap').value = s.queue_gap ?? 10;
        document.getElementById('visualQueueGapVal').textContent = s.queue_gap ?? 10;
      }
      if (document.getElementById('visualQueueScale')) {
        document.getElementById('visualQueueScale').value = s.queue_scale || 1.0;
        document.getElementById('visualQueueScaleVal').textContent = s.queue_scale || 1.0;
      }
      if (document.getElementById('visualQueueX')) {
        document.getElementById('visualQueueX').value = s.queue_x ?? 0;
        document.getElementById('visualQueueXVal').textContent = s.queue_x ?? 0;
      }
      if (document.getElementById('visualQueueY')) {
        document.getElementById('visualQueueY').value = s.queue_y ?? 0;
        document.getElementById('visualQueueYVal').textContent = s.queue_y ?? 0;
      }

      if (document.getElementById('visualQueueText')) document.getElementById('visualQueueText').value = s.queue_text || '📋 Antrian';
      if (document.getElementById('visualQueueColor')) document.getElementById('visualQueueColor').value = s.queue_color || '#e2b04a';
      if (document.getElementById('visualQueueItemTextColor')) document.getElementById('visualQueueItemTextColor').value = s.queue_item_text_color || '#ffffff';
      
      if (document.getElementById('visualQueueContainerBgColor')) document.getElementById('visualQueueContainerBgColor').value = s.queue_container_bg_color || '#000000';
      if (document.getElementById('visualQueueContainerOpacity')) {
        document.getElementById('visualQueueContainerOpacity').value = s.queue_container_opacity ?? 0.3;
        if (document.getElementById('visualQueueContainerOpacityVal')) document.getElementById('visualQueueContainerOpacityVal').textContent = s.queue_container_opacity ?? 0.3;
      }
      
      if (document.getElementById('visualValueText1')) document.getElementById('visualValueText1').value = s.value_text_1 || '';
      if (document.getElementById('visualValueText2')) document.getElementById('visualValueText2').value = s.value_text_2 || '';
      if (document.getElementById('visualValueText3')) document.getElementById('visualValueText3').value = s.value_text_3 || '';
      if (document.getElementById('visualValueText4')) document.getElementById('visualValueText4').value = s.value_text_4 || '';
      if (document.getElementById('visualCoinText')) document.getElementById('visualCoinText').value = s.coin_text ?? '';
      if (document.getElementById('visualTargetBadgeColor')) document.getElementById('visualTargetBadgeColor').value = s.target_badge_color || '#f8b500';
      if (document.getElementById('visualTargetBadgeTextColor')) document.getElementById('visualTargetBadgeTextColor').value = s.target_badge_text_color || '#000000';
      
      if (document.getElementById('visualQueueBgColor')) document.getElementById('visualQueueBgColor').value = s.queue_bg_color || '#000000';
      if (document.getElementById('visualQueueOpacity')) {
        document.getElementById('visualQueueOpacity').value = s.queue_opacity ?? 0.3;
        if (document.getElementById('visualQueueOpacityVal')) document.getElementById('visualQueueOpacityVal').textContent = s.queue_opacity ?? 0.3;
      }
      
      if (document.getElementById('visualShowMarquee')) document.getElementById('visualShowMarquee').checked = s.show_marquee !== false;
      if (document.getElementById('visualMarqueeText')) document.getElementById('visualMarqueeText').value = s.marquee_text || 'Selamat datang di Live Tarot!';
      if (document.getElementById('visualMarqueeSpeed')) {
        document.getElementById('visualMarqueeSpeed').value = s.marquee_speed ?? 15;
        if (document.getElementById('visualMarqueeSpeedVal')) document.getElementById('visualMarqueeSpeedVal').textContent = s.marquee_speed ?? 15;
      }
      if (document.getElementById('visualMarqueeY')) {
        document.getElementById('visualMarqueeY').value = s.marquee_y ?? 0;
        if (document.getElementById('visualMarqueeYVal')) document.getElementById('visualMarqueeYVal').textContent = s.marquee_y ?? 0;
      }
      if (document.getElementById('visualMarqueeColor')) document.getElementById('visualMarqueeColor').value = s.marquee_color || '#ffffff';
      if (document.getElementById('visualMarqueeBgColor')) document.getElementById('visualMarqueeBgColor').value = s.marquee_bg_color || '#000000';
      if (document.getElementById('visualMarqueeOpacity')) {
        document.getElementById('visualMarqueeOpacity').value = s.marquee_opacity ?? 0.3;
        if (document.getElementById('visualMarqueeOpacityVal')) document.getElementById('visualMarqueeOpacityVal').textContent = s.marquee_opacity ?? 0.3;
      }

      if (document.getElementById('visualMainBgColor')) document.getElementById('visualMainBgColor').value = s.main_bg_color || '#000000';
      if (document.getElementById('visualMainBgImg')) {
        document.getElementById('visualMainBgImg').value = s.main_bg_img || '';
        document.getElementById('visualMainBgName').textContent = s.main_bg_img ? s.main_bg_img.split(/[\\/]/).pop() : 'Belum dipilih';
        if (s.main_bg_img) document.getElementById('btnClearMainBg')?.classList.remove('hidden');
        else document.getElementById('btnClearMainBg')?.classList.add('hidden');
      }

      this._applyVisualChanges();
    }
  }

  // ─── Event Triggers ───
  _initTriggers() {
    const btnSave = document.getElementById('btnSaveInteractions');
    if (!btnSave) return;

    btnSave.addEventListener('click', async () => {
      const settings = {
        follow: document.getElementById('triggerFollowAction').value,
        share: document.getElementById('triggerShareAction').value,
        spam: {
          keyword: document.getElementById('triggerSpamKeyword').value.trim().toLowerCase(),
          threshold: parseInt(document.getElementById('triggerSpamCount').value) || 5,
          action: document.getElementById('triggerSpamAction').value,
        },
        spamLike: {
          threshold: parseInt(document.getElementById('triggerSpamLikeCount').value) || 100,
          action: document.getElementById('triggerSpamLikeAction').value,
        }
      };

      await window.api.setSetting('event_triggers', JSON.stringify(settings));
      
      // Notify App
      if (window.__app) {
        window.__app.updateTriggerSettings(settings);
      }
      
      alert('Semua setingan kartu berhasil disimpan! ✨');
    });
  }

  async _loadTriggerSettings() {
    if (!window.api) return;
    const saved = await window.api.getSetting('event_triggers');
    if (saved) {
      const s = JSON.parse(saved);
      
      if (s.follow) document.getElementById('triggerFollowAction').value = s.follow;
      if (s.share) document.getElementById('triggerShareAction').value = s.share;
      
      if (s.spam) {
        document.getElementById('triggerSpamKeyword').value = s.spam.keyword || '';
        document.getElementById('triggerSpamCount').value = s.spam.threshold || 5;
        document.getElementById('triggerSpamAction').value = s.spam.action || 'none';
      }

      if (s.spamLike) {
        document.getElementById('triggerSpamLikeCount').value = s.spamLike.threshold || 100;
        document.getElementById('triggerSpamLikeAction').value = s.spamLike.action || 'none';
      }

      if (window.__app) {
        window.__app.updateTriggerSettings(s);
      }
    }
  }

  // ─── Load All Data ───
  async _loadAllData() {
    if (!window.api) return;
    try {
      await Promise.all([
        this._loadAvatars(),
        this._loadTtsSettings(),
        this._loadCards(),
        this._loadTemplates(),
        this._loadGifts(),
        this._loadGiftCardRules(),
        this._loadSounds(),
        this._loadTheme(),
        this._loadVisualSettings(),
        this._loadTriggerSettings(),
        this._loadCustomInteractions(),
        this._loadAlertSettings(),
      ]);
    } catch (err) {
      console.error('[Settings] Error loading data:', err);
    }
  }

  // ─── Custom Interactions (Interaction Tab) ───
  _initCustomInteractions() {
    this.customInteractions = [];
    this.editingInteractionId = null;

    const typeSelect = document.getElementById('customInteractType');
    if (!typeSelect) return;

    typeSelect.addEventListener('change', () => this._renderCustomInteractForm());
    this._renderCustomInteractForm(); // Initial render

    document.getElementById('btnCreateCustomInteract').addEventListener('click', async () => {
      await this._saveCustomInteraction();
    });

    document.getElementById('btnCancelCustomInteract').addEventListener('click', () => {
      this._resetCustomInteractionForm();
    });
  }

  _renderCustomInteractForm() {
    const type = document.getElementById('customInteractType').value;
    const container = document.getElementById('customInteractForm');
    if (!container) return;

    let html = '';

    // Trigger Value Section
    if (type === 'gift') {
      html += `
        <div class="form-row">
          <div class="form-group form-group--flex">
            <label class="form-label">Nama Gift</label>
            <input type="text" id="customInteractGiftName" class="form-input" placeholder="Misal: Rose" />
          </div>
          <div class="form-group">
            <label class="form-label">Teks Koin</label>
            <input type="text" id="visualCoinText" class="form-input" placeholder="🪙" />
          </div>
          <div class="form-group form-group--sm">
            <label class="form-label">Min Koin</label>
            <input type="number" id="customInteractGiftCoins" class="form-input" value="1" min="1" />
          </div>
        </div>
      `;
    } else if (type === 'comment') {
      html += `
        <div class="form-group">
          <label class="form-label">Kata Kunci (Keyword)</label>
          <input type="text" id="customInteractKeyword" class="form-input" placeholder="Ketik kata kunci di sini..." />
        </div>
      `;
    } else if (type === 'taptap') {
      html += `
        <div class="form-group">
          <label class="form-label">Jumlah Tap Diperlukan</label>
          <input type="number" id="customInteractTapCount" class="form-input" value="100" min="1" />
        </div>
      `;
    }

    // Action Selection Section
    html += `
      <div class="form-group mt-4">
        <label class="form-label">Aksi (Bisa pilih lebih dari satu)</label>
        <div class="checkbox-group">
          <label class="checkbox-item"><input type="checkbox" name="customAction" value="tts"> <span>🗣️ TTS</span></label>
          <label class="checkbox-item"><input type="checkbox" name="customAction" value="alert"> <span>🔔 Alert Teks</span></label>
          <label class="checkbox-item"><input type="checkbox" name="customAction" value="media"> <span>🖼️ Media</span></label>
          <label class="checkbox-item"><input type="checkbox" name="customAction" value="sfx"> <span>🔊 SFX</span></label>
        </div>
      </div>
      
      <!-- Dynamic Action Inputs -->
      <div id="actionInputs" class="mt-4"></div>
    `;

    container.innerHTML = html;

    // Add listeners to checkboxes to show/hide detail inputs
    container.querySelectorAll('input[name="customAction"]').forEach(cb => {
      cb.addEventListener('change', () => this._renderActionDetailInputs());
    });
  }

  _renderActionDetailInputs() {
    const container = document.getElementById('actionInputs');
    const selected = Array.from(document.querySelectorAll('input[name="customAction"]:checked')).map(cb => cb.value);
    
    let html = '';
    if (selected.includes('tts')) {
      html += `
        <div class="form-group">
          <label class="form-label text-xs">✍️ Teks TTS</label>
          <input type="text" id="actionDataTts" class="form-input" placeholder="Halo {username}, makasih ya!" />
        </div>
      `;
    }
    if (selected.includes('alert')) {
      html += `
        <div class="form-group">
          <label class="form-label text-xs">💬 Judul & Pesan Alert</label>
          <input type="text" id="actionDataAlertTitle" class="form-input mb-2" placeholder="Judul Alert" />
          <input type="text" id="actionDataAlertMsg" class="form-input" placeholder="Pesan Alert..." />
        </div>
      `;
    }
    if (selected.includes('media')) {
      html += `
        <div class="form-group">
          <label class="form-label text-xs">📁 File Media (Gambar/GIF)</label>
          <div class="input-group">
            <button class="btn btn--outline btn--sm" onclick="window.__settings.selectActionMedia()">📁 Pilih File</button>
            <input type="text" id="actionDataMediaPath" class="form-input" readonly placeholder="Belum ada file" />
          </div>
        </div>
      `;
    }
    if (selected.includes('sfx')) {
      html += `
        <div class="form-group">
          <label class="form-label text-xs">🔊 File SFX (Audio)</label>
          <div class="input-group">
            <button class="btn btn--outline btn--sm" onclick="window.__settings.selectActionSfx()">📁 Pilih Audio</button>
            <input type="text" id="actionDataSfxPath" class="form-input" readonly placeholder="Belum ada file" />
          </div>
        </div>
      `;
    }

    container.innerHTML = html;
  }

  async selectActionMedia() {
    const path = await window.api.selectVideoFile();
    if (path) {
      document.getElementById('actionDataMediaPath').value = path;
    }
  }

  async selectActionSfx() {
    const path = await window.api.selectAudioFile();
    if (path) {
      document.getElementById('actionDataSfxPath').value = path;
    }
  }

  async _saveCustomInteraction() {
    const type = document.getElementById('customInteractType').value;
    const actions = [];
    const selectedActions = Array.from(document.querySelectorAll('input[name="customAction"]:checked')).map(cb => cb.value);

    selectedActions.forEach(act => {
      const data = {};
      if (act === 'tts') data.text = document.getElementById('actionDataTts').value;
      if (act === 'alert') {
        data.title = document.getElementById('actionDataAlertTitle').value;
        data.message = document.getElementById('actionDataAlertMsg').value;
      }
      if (act === 'media') data.path = document.getElementById('actionDataMediaPath').value;
      if (act === 'sfx') data.path = document.getElementById('actionDataSfxPath').value;
      
      actions.push({ type: act, data });
    });

    let trigger_value = null;
    if (type === 'gift') {
      trigger_value = JSON.stringify({
        name: document.getElementById('customInteractGiftName').value,
        coins: parseInt(document.getElementById('customInteractGiftCoins').value) || 1
      });
    } else if (type === 'comment') {
      trigger_value = document.getElementById('customInteractKeyword').value;
    } else if (type === 'taptap') {
      trigger_value = document.getElementById('customInteractTapCount').value;
    }

    const payload = { event_type: type, trigger_value, actions, is_active: 1 };

    if (this.editingInteractionId) {
      await window.api.updateCustomInteraction(this.editingInteractionId, payload);
    } else {
      await window.api.createCustomInteraction(payload);
    }

    this._resetCustomInteractionForm();
    await this._loadCustomInteractions();
    alert('Interaksi berhasil disimpan! ✨');
  }

  _resetCustomInteractionForm() {
    this.editingInteractionId = null;
    document.getElementById('btnCreateCustomInteract').textContent = '➕ Buat Interaksi';
    document.getElementById('btnCancelCustomInteract').classList.add('hidden');
    document.getElementById('customInteractType').disabled = false;
    this._renderCustomInteractForm();
  }

  async _loadCustomInteractions() {
    const list = await window.api.getCustomInteractions();
    this.customInteractions = list;
    const container = document.getElementById('customInteractList');
    if (!container) return;

    if (list.length === 0) {
      container.innerHTML = '<div class="crud-list__empty">Belum ada interaksi kustom.</div>';
      return;
    }

    const typeIcons = { gift: '🎁', follow: '👤', share: '📢', comment: '💬', taptap: '🖐️' };

    container.innerHTML = list.map(item => {
      let triggerDesc = '';
      if (item.event_type === 'gift') {
        const val = JSON.parse(item.trigger_value || '{}');
        triggerDesc = `${val.name || 'Semua Gift'} (${val.coins} koin)`;
      } else if (item.event_type === 'comment') {
        triggerDesc = `Keyword: ${item.trigger_value}`;
      } else if (item.event_type === 'taptap') {
        triggerDesc = `${item.trigger_value} Taps`;
      } else {
        triggerDesc = 'Setiap ' + item.event_type;
      }

      const actionsDesc = item.actions.map(a => a.type.toUpperCase()).join(', ');

      return `
        <div class="crud-item">
          <div class="crud-item__info">
            <div class="crud-item__name">${typeIcons[item.event_type]} ${item.event_type.charAt(0).toUpperCase() + item.event_type.slice(1)}</div>
            <div class="crud-item__meta">${triggerDesc} | Aksi: ${actionsDesc}</div>
          </div>
          <div class="crud-item__actions">
            <button class="btn-icon-sm" onclick="window.__settings.editCustomInteraction(${item.id})">✏️</button>
            <button class="btn-icon-sm" onclick="window.__settings.deleteCustomInteraction(${item.id})">🗑️</button>
          </div>
        </div>
      `;
    }).join('');
  }

  async editCustomInteraction(id) {
    const item = this.customInteractions.find(i => i.id === id);
    if (!item) return;

    this.editingInteractionId = id;
    document.getElementById('customInteractType').value = item.event_type;
    document.getElementById('customInteractType').disabled = true;
    this._renderCustomInteractForm();

    // Fill trigger values
    if (item.event_type === 'gift') {
      const val = JSON.parse(item.trigger_value || '{}');
      document.getElementById('customInteractGiftName').value = val.name || '';
      document.getElementById('customInteractGiftCoins').value = val.coins || 1;
    } else if (item.event_type === 'comment') {
      document.getElementById('customInteractKeyword').value = item.trigger_value;
    } else if (item.event_type === 'taptap') {
      document.getElementById('customInteractTapCount').value = item.trigger_value;
    }

    // Fill actions
    item.actions.forEach(act => {
      const cb = document.querySelector(`input[name="customAction"][value="${act.type}"]`);
      if (cb) {
        cb.checked = true;
        this._renderActionDetailInputs();
        if (act.type === 'tts') document.getElementById('actionDataTts').value = act.data.text;
        if (act.type === 'alert') {
          document.getElementById('actionDataAlertTitle').value = act.data.title;
          document.getElementById('actionDataAlertMsg').value = act.data.message;
        }
        if (act.type === 'media') document.getElementById('actionDataMediaPath').value = act.data.path;
        if (act.type === 'sfx') document.getElementById('actionDataSfxPath').value = act.data.path;
      }
    });

    document.getElementById('btnCreateCustomInteract').textContent = '💾 Simpan Perubahan';
    document.getElementById('btnCancelCustomInteract').classList.remove('hidden');
    document.getElementById('pane-custom_interactions').scrollTop = 0;
  }

  async deleteCustomInteraction(id) {
    if (await confirm('Hapus interaksi ini?')) {
      await window.api.deleteCustomInteraction(id);
      await this._loadCustomInteractions();
    }
  }

  // ─── Alert Status (Alert Settings Tab) ───
  _initAlertSettings() {
    document.getElementById('btnSaveAlertSettings').addEventListener('click', async () => {
      const settings = {
        gift: document.getElementById('alertActiveGift').checked,
        follow: document.getElementById('alertActiveFollow').checked,
        share: document.getElementById('alertActiveShare').checked,
        comment: document.getElementById('alertActiveComment').checked,
        taptap: document.getElementById('alertActiveTaptap').checked,
      };

      await window.api.setSetting('alert_visibility_settings', JSON.stringify(settings));
      if (window.__app) {
        window.__app.updateAlertSettings(settings);
      }
      alert('Pengaturan visibilitas alert disimpan! 🔔');
    });
  }

  async _loadAlertSettings() {
    const saved = await window.api.getSetting('alert_visibility_settings');
    if (saved) {
      const s = JSON.parse(saved);
      document.getElementById('alertActiveGift').checked = s.gift !== false;
      document.getElementById('alertActiveFollow').checked = s.follow !== false;
      document.getElementById('alertActiveShare').checked = s.share !== false;
      document.getElementById('alertActiveComment').checked = s.comment !== false;
      document.getElementById('alertActiveTaptap').checked = s.taptap !== false;
      
      if (window.__app) {
        window.__app.updateAlertSettings(s);
      }
    }
  }
}
