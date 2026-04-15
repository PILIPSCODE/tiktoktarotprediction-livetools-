// ═══════════════════════════════════════════════
// MAIN APP — Entry Point / Controller
// ═══════════════════════════════════════════════

import { TtsEngine } from './components/ttsEngine.js';
import { SoundManager } from './components/soundManager.js';
import { AvatarPlayer } from './components/avatarPlayer.js';
import { EventLog } from './components/eventLog.js';
import { TarotDisplay } from './components/tarotDisplay.js';
import { SettingsPanel } from './components/settingsPanel.js';
import { ParticleSystem } from './components/particles.js';
import { AlertManager } from './components/alertManager.js';

// Custom Async Alert & Confirm to prevent Electron Windows focus bugs!
window.alert = function(msg) {
  return new Promise(resolve => {
    showCustomModal('Perhatian', msg, false).then(resolve);
  });
};

window.confirm = function(msg) {
  return showCustomModal('Konfirmasi', msg, true);
};

function showCustomModal(title, msg, isConfirm) {
  return new Promise(resolve => {
    const overlay = document.createElement('div');
    Object.assign(overlay.style, {
      position: 'fixed', inset: '0', background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
      zIndex: '999999', display: 'flex', alignItems: 'center', justifyContent: 'center'
    });

    const box = document.createElement('div');
    Object.assign(box.style, {
      background: '#1a1a24', border: '1px solid #e2b04a', borderRadius: '12px',
      padding: '24px', width: '360px', maxWidth: '90%', textAlign: 'center',
      boxShadow: '0 10px 40px rgba(0,0,0,0.8), 0 0 20px rgba(226,176,74,0.3)',
      color: '#fff', fontFamily: 'inherit'
    });

    box.innerHTML = `
      <h3 style="margin-top: 0; color: #e2b04a; font-size: 18px;">${title}</h3>
      <p style="font-size: 14px; color: #ccc; margin-bottom: 24px; line-height: 1.5;">${msg.replace(/\\n/g, '<br>')}</p>
      <div style="display: flex; gap: 12px; justify-content: center;">
        ${isConfirm ? `<button id="custom-modal-cancel" style="padding: 8px 16px; border: 1px solid #666; background: transparent; color: #fff; border-radius: 6px; cursor: pointer;">Batal</button>` : ''}
        <button id="custom-modal-ok" style="padding: 8px 16px; border: none; background: #e2b04a; color: #000; border-radius: 6px; font-weight: bold; cursor: pointer;">Oke</button>
      </div>
    `;

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    const btnOk = box.querySelector('#custom-modal-ok');
    const btnCancel = box.querySelector('#custom-modal-cancel');

    const cleanup = (result) => {
      document.body.removeChild(overlay);
      const activeModal = document.querySelector('.modal:not(.hidden) .settings-body');
      if (activeModal) activeModal.focus(); // try to return focus
      resolve(result);
    };

    btnOk.addEventListener('click', () => cleanup(true));
    if (btnCancel) btnCancel.addEventListener('click', () => cleanup(false));
  });
}

class App {
  constructor() {
    // Core modules
    this.tts = new TtsEngine();
    this.sound = new SoundManager();
    this.avatar = new AvatarPlayer();
    this.eventLog = new EventLog();
    this.tarot = new TarotDisplay();
    this.particles = new ParticleSystem();
    this.alerts = new AlertManager();

    // App state
    this.giftQueue = [];
    this.isProcessingQueue = false;
    this.isResetting = false;
    this.idleIndex = 0;
    this.queueSessionId = 0;
    this.currentReading = null;
    this.triggerSettings = { follow: 'none', share: 'none', spam: { keyword: '', threshold: 5, action: 'none' } };
    this.commentCounters = new Map(); // username -> count
    this.tapCounters = 0; // global likes counter
    this.alertSettings = { gift: true, follow: true, share: true, comment: true, taptap: true };
    this.visualSettings = { show_join_popup: true, widget_mode: false };
    
    // Deduplication caches for incoming events
    this.processedGifts = new Set();
    this.activeGiftsByGroup = new Map();
    this.processedGroups = new Set(); // Track fully processed groupIds to prevent dupes
    this.comboTimers = new Map(); // Timeout timers for combo auto-processing
    this.slotTargets = []; // Array of slot data for live target unlocking


    // Settings panel
    this.settings = new SettingsPanel({
      ttsEngine: this.tts,
      avatarPlayer: this.avatar,
      soundManager: this.sound,
    });

    // Expose for debugging/inline events
    window.__app = this;
    window.__settings = this.settings;

    this._initUI();
    this._initTikTokEvents();
    this._initTarotCallbacks();
    this._loadInitialData();
  }

  // ─── UI Event Bindings ───
  _initUI() {
    console.log('[App] Initializing UI Bindings...');
    
    // Helper to add listener safely
    const bind = (id, event, fn) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener(event, fn);
      } else {
        console.warn(`[App] UI Element not found: #${id}`);
      }
    };

    // Modal controls
    bind('btnSettings', 'click', () => {
      this.particles.pause();
      this.settings.open();
    });
    
    bind('btnCloseSettings', 'click', () => {
      this.particles.resume();
      this.settings.close();
    });
    
    const overlay = document.querySelector('.modal__overlay');
    if (overlay) {
      overlay.addEventListener('click', () => {
        this.particles.resume();
        this.settings.close();
      });
    }

    // Reset and Logs
    bind('btnResetAll', 'click', () => this._resetAll());
    bind('btnClearLog', 'click', () => this.eventLog.clear());
    bind('btnToggleLog', 'click', () => {
      const sidebar = document.getElementById('sidebarPanel');
      if (sidebar) sidebar.classList.toggle('hidden');
    });

    // Widget Mode Toggle
    bind('btnToggleWidget', 'click', () => {
      const isTransparent = !document.body.classList.contains('transparent-background');
      this.setWidgetMode(isTransparent);
    });

    // Window Controls
    bind('btnMinimize', 'click', () => window.api.minimize());
    bind('btnMaximize', 'click', async () => {
      window.api.maximize();
      // Update icon after a short delay to let Electron finish maximizing
      setTimeout(async () => {
        const isMax = await window.api.isMaximized();
        document.getElementById('svgMaximize').style.display = isMax ? 'none' : 'block';
        document.getElementById('svgRestore').style.display = isMax ? 'block' : 'none';
      }, 100);
    });
    bind('btnClose', 'click', () => window.api.close());

    // TTS Toggle
    const ttsToggle = document.querySelector('#ttsToggle input');
    if (ttsToggle) {
      ttsToggle.addEventListener('change', () => this.tts.setEnabled(ttsToggle.checked));
    }

    // Callbacks
    this.settings.onConnectionChange = (connected, username) => {
      this._updateConnectionUI(connected, username);
    };

    this.tts.onSpeakStart = () => this.avatar.setSpeaking(true);
    this.tts.onSpeakEnd = () => this.avatar.setSpeaking(false);

    // Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.settings.close();
    });

    console.log('[App] UI Bindings Complete ✅');
  }




  // ─── TikTok Event Handling ───
  _initTikTokEvents() {
    if (!window.api) return;

    window.api.onTikTokEvent(async (event) => {
      // Ignore ALL events if resetting or disconnected
      const connStatus = document.getElementById('connectionStatus');
      const isDisconnected = connStatus?.classList.contains('disconnected');
      if (this.isResetting || isDisconnected) return;

      this.eventLog.addEvent(event);

      switch (event.type) {
        case 'gift':
          this._handleGift(event);
          break;
        case 'follow':
          this._handleFollow(event);
          const followHandled = await this._handleCustomInteractions('follow', event);
          if (this.alertSettings.follow && !followHandled) {
            this.alerts.show('👤 Follower Baru', `@${event.nickname} baru saja mengikuti!`, 'follow');
          }
          break;
        case 'share':
          this._handleShare(event);
          const shareHandled = await this._handleCustomInteractions('share', event);
          if (this.alertSettings.share && !shareHandled) {
            this.alerts.show('📢 Share Live', `@${event.nickname} membagikan siaran ini!`, 'share');
          }
          break;
        case 'chat':
          this._handleChat(event);
          this._handleCustomInteractions('comment', event);
          break;
        case 'member':
          this._handleMember(event);
          break;
        case 'like':
          this._handleLike(event);
          this._handleCustomInteractions('taptap', event);
          break;
      }
    });

    window.api.onTikTokStatus((status) => {
      this._updateConnectionUI(status.connected, status.username);
    });
  }

  updateTriggerSettings(settings) {
    this.triggerSettings = settings;
    console.log('[App] Trigger settings updated:', settings);
    this._updateTarotPrices();
  }

  updateAlertSettings(settings) {
    this.alertSettings = settings;
    console.log('[App] Alert visibility updated:', settings);
  }

  updateVisualSettings(settings) {
    this.visualSettings = Object.assign(this.visualSettings || {}, settings);
    this._applyDynamicVisualStyles();
    this._updateTarotPrices(); // Refresh prices to update target/coin labels
  }

  _applyDynamicVisualStyles() {
    const vs = this.visualSettings;
    const root = document.documentElement;
    
    // Alert Customizations
    if (vs.alert_text_color) root.style.setProperty('--alert-text-color', vs.alert_text_color);
    if (vs.alert_bg_color) root.style.setProperty('--alert-bg-color', vs.alert_bg_color);
    if (vs.alert_bg_img) {
      const imgName = vs.alert_bg_img.split(/[\\/]/).pop();
      root.style.setProperty('--alert-bg-image', `url('tarot-data://cards/${imgName}')`);
    } else {
      root.style.setProperty('--alert-bg-image', 'none');
    }
    if (vs.alert_scale) root.style.setProperty('--alert-scale', vs.alert_scale);

    // Queue Customizations
    const qContainer = document.getElementById('interactionQueue');
    if (qContainer) {
      if (vs.show_queue === false) {
        qContainer.style.display = 'none';
      } else {
        qContainer.style.display = 'flex';
        // Reset classes and apply position
        qContainer.className = 'interaction-queue';
        if (vs.queue_position) {
          qContainer.classList.add(`queue-position-${vs.queue_position}`);
        }
        root.style.setProperty('--queue-gap', `${vs.queue_gap ?? 10}px`);
        root.style.setProperty('--queue-scale', `${vs.queue_scale ?? 1.0}`);
        root.style.setProperty('--queue-x', `${vs.queue_x ?? 0}px`);
        root.style.setProperty('--queue-y', `${vs.queue_y ?? 0}px`);

        const qHeader = qContainer.querySelector('.iq-header');
        if (qHeader) {
          const qCountSpan = document.getElementById('queueCount');
          const currentCount = qCountSpan ? qCountSpan.textContent : '0';
          const customText = vs.queue_text || '📋 Antrian';
          
          qHeader.innerHTML = `${customText}: <span id="queueCount">${currentCount}</span>`;
          if (vs.queue_color) {
            qHeader.style.color = vs.queue_color;
            qHeader.style.borderColor = vs.queue_color;
            const newQCount = document.getElementById('queueCount');
            if (newQCount) newQCount.style.color = vs.queue_color;
          }
        }
      }
    }

    if (vs.queue_item_text_color) {
      root.style.setProperty('--queue-item-text-color', vs.queue_item_text_color);
    }
    
    // Queue Container Background
    if (vs.queue_container_bg_color && vs.queue_container_opacity !== undefined) {
      const hex = vs.queue_container_bg_color.replace('#', '');
      const r = parseInt(hex.substring(0, 2), 16);
      const g = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);
      root.style.setProperty('--queue-container-bg', `rgba(${r}, ${g}, ${b}, ${vs.queue_container_opacity})`);
    }
    
    // Convert hex + opacity to rgba for queue item backgrounds
    if (vs.queue_bg_color && vs.queue_opacity !== undefined) {
      const hex = vs.queue_bg_color.replace('#', '');
      const r = parseInt(hex.substring(0, 2), 16);
      const g = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);
      root.style.setProperty('--queue-item-bg', `rgba(${r}, ${g}, ${b}, ${vs.queue_opacity})`);
    } else {
      root.style.setProperty('--queue-item-bg', 'rgba(0, 0, 0, 0.4)'); // Default
    }

    // Marquee Customizations
    const marqueeContainer = document.getElementById('marqueeContainer');
    const marqueeContent = document.getElementById('marqueeContent');
    if (marqueeContainer && marqueeContent) {
      if (vs.show_marquee) {
        marqueeContainer.classList.remove('hidden');
        marqueeContent.textContent = vs.marquee_text || 'Selamat datang di Live Tarot!';
        root.style.setProperty('--marquee-speed', `${vs.marquee_speed ?? 15}s`);
        root.style.setProperty('--marquee-color', vs.marquee_color || '#ffffff');
        root.style.setProperty('--marquee-y', `${vs.marquee_y ?? 60}px`);
        
        if (vs.marquee_bg_color && vs.marquee_opacity !== undefined) {
          const hex = vs.marquee_bg_color.replace('#', '');
          const r = parseInt(hex.substring(0, 2), 16);
          const g = parseInt(hex.substring(2, 4), 16);
          const b = parseInt(hex.substring(4, 6), 16);
          root.style.setProperty('--marquee-bg', `rgba(${r}, ${g}, ${b}, ${vs.marquee_opacity})`);
        }
      } else {
        marqueeContainer.classList.add('hidden');
      }
    }

    // Target Badge Customizations
    if (vs.target_badge_color) {
      root.style.setProperty('--target-badge-bg', vs.target_badge_color);
    }
    if (vs.target_badge_text_color) {
      root.style.setProperty('--target-badge-text-color', vs.target_badge_text_color);
    }


    // Main Background Customizations
    const avatarPanel = document.querySelector('.avatar-panel');
    if (avatarPanel) {
      if (vs.main_bg_color) avatarPanel.style.backgroundColor = vs.main_bg_color;
      if (vs.main_bg_img) {
        const imgName = vs.main_bg_img.split(/[\\/]/).pop();
        avatarPanel.style.backgroundImage = `url('tarot-data://cards/${imgName}')`;
        avatarPanel.style.backgroundSize = 'cover';
        avatarPanel.style.backgroundPosition = 'center';
      } else {
        avatarPanel.style.backgroundImage = 'none';
      }
    }

    // Apply Widget Mode from settings (default to false if not set)
    this.setWidgetMode(!!vs.widget_mode, false);
  }

  setWidgetMode(enabled, shouldSave = true) {
    console.log('[App] setWidgetMode called:', enabled, 'shouldSave:', shouldSave);
    if (enabled) {
      document.body.classList.add('transparent-background');
      document.documentElement.classList.add('transparent-background');
      
      // Force clear any problematic backgrounds that might be "red" or opaque
      const avatarPanel = document.querySelector('.avatar-panel');
      if (avatarPanel) {
        avatarPanel.style.backgroundColor = 'transparent';
        avatarPanel.style.backgroundImage = 'none';
      }
      const tarotHeader = document.querySelector('.tarot-header');
      if (tarotHeader) {
        tarotHeader.style.backgroundColor = 'transparent';
        tarotHeader.style.backgroundImage = 'none';
        tarotHeader.style.backdropFilter = 'none';
      }
    } else {
      document.body.classList.remove('transparent-background');
      document.documentElement.classList.remove('transparent-background');

      // Re-apply standard backgrounds if mode is off
      const avatarPanel = document.querySelector('.avatar-panel');
      if (avatarPanel && this.visualSettings) {
        if (this.visualSettings.main_bg_color) {
          avatarPanel.style.backgroundColor = this.visualSettings.main_bg_color;
        } else {
          avatarPanel.style.backgroundColor = ''; // Revert to CSS
        }
      }
      const tarotHeader = document.querySelector('.tarot-header');
      if (tarotHeader) {
        tarotHeader.style.backgroundColor = '';
        tarotHeader.style.backgroundImage = '';
        tarotHeader.style.backdropFilter = '';
      }
    }

    // Update settings checkbox if it exists
    const cb = document.getElementById('visualWidgetMode');
    if (cb) cb.checked = !!enabled;

    if (shouldSave && this.visualSettings) {
      this.visualSettings.widget_mode = !!enabled;
      window.api.setSetting('visual_settings', JSON.stringify(this.visualSettings));
    }
  }



  // Public method for SettingsPanel to request price refresh
  refreshTriggerDisplay() {
    this._updateTarotPrices();
  }

  async _calculateCardSessions(totalCoins) {
    const saved = await window.api.getSetting('gift_card_rules');
    let rules = [];
    try {
      rules = saved ? JSON.parse(saved) : [
        { minCoins: 30, cardCount: 4 },
        { minCoins: 10, cardCount: 3 },
        { minCoins: 5, cardCount: 2 },
        { minCoins: 1, cardCount: 1 }
      ];
    } catch (e) {
      rules = [
        { minCoins: 30, cardCount: 4 },
        { minCoins: 10, cardCount: 3 },
        { minCoins: 5, cardCount: 2 },
        { minCoins: 1, cardCount: 1 }
      ];
    }

    // Sort descending by minCoins
    rules.sort((a, b) => b.minCoins - a.minCoins);

    const sessions = [];
    let remaining = totalCoins;

    for (const rule of rules) {
      while (remaining >= rule.minCoins) {
        sessions.push({ cardCount: rule.cardCount, usedCoins: rule.minCoins });
        remaining -= rule.minCoins;
      }
    }

    return sessions;
  }

  // ─── Gift Handler ───
  async _handleGift(event) {
    // Ignore events if resetting or if UI shows disconnected
    const connStatus = document.getElementById('connectionStatus');
    const isDisconnected = connStatus?.classList.contains('disconnected');
    
    if (this.isResetting || isDisconnected) {
      console.log('[App] Gift ignored (System resetting or disconnected)');
      return;
    }

    // 1. Suppression of actual raw network duplicates/retries (msgId)
    // We only block if the msgId itself has been processed.
    if (event.msgId) {
      if (this.processedGifts.has(event.msgId)) return;
      this.processedGifts.add(event.msgId);
      if (this.processedGifts.size > 5000) {
        const iter = this.processedGifts.values();
        for (let i = 0; i < 1000; i++) this.processedGifts.delete(iter.next().value);
      }
    }

    // 2. Combo Aggregation & Action Suppression (groupId)
    // Wait until combo is FINISHED before triggering. Uses timeout as fallback
    // since TikTok doesn't always send repeatEnd:true for cheap gifts.
    if (event.groupId) {
      // DEDUP: If this groupId was already fully processed, block future events
      if (this.processedGroups.has(event.groupId)) {
        return;
      }

      const existingEvent = this.activeGiftsByGroup.get(event.groupId);
      const comboStillGoing = event.repeatEnd === false;

      if (existingEvent) {
        // Update the stored event with latest count
        existingEvent.repeatCount = event.repeatCount;
        this._updateQueueUI();
      } else {
        // First time seeing this groupId — store it
        this.activeGiftsByGroup.set(event.groupId, event);
        if (comboStillGoing) {
          this._updateQueueUI();
          this.sound.playForEvent('gift');
        }
      }

      if (comboStillGoing) {
        // Combo still in progress — reset the auto-process timer
        // If no new event arrives within 3s, auto-process the combo
        if (this.comboTimers.has(event.groupId)) {
          clearTimeout(this.comboTimers.get(event.groupId));
        }
        this.comboTimers.set(event.groupId, setTimeout(() => {
          console.log(`[App] Combo timeout for groupId ${event.groupId}, auto-processing`);
          this.comboTimers.delete(event.groupId);
          const pendingEvent = this.activeGiftsByGroup.get(event.groupId);
          if (pendingEvent) {
            this._processComboFinished(pendingEvent);
          }
        }, 3000));
        return;
      }

      // repeatEnd is true (or undefined for single gifts) — process immediately
      if (this.comboTimers.has(event.groupId)) {
        clearTimeout(this.comboTimers.get(event.groupId));
        this.comboTimers.delete(event.groupId);
      }
      
      // Use the stored event (has latest repeatCount) or current event
      const finalEvent = this.activeGiftsByGroup.get(event.groupId) || event;
      this._processComboFinished(finalEvent);
      return;
    }

    // Gifts without groupId fall through directly to processing below
    this._processGiftAction(event);
  }

  /**
   * Called when a combo is confirmed finished (either by repeatEnd:true or timeout).
   * Marks the groupId as processed and triggers gift action processing.
   */
  async _processComboFinished(event) {
    const groupId = event.groupId;
    this.activeGiftsByGroup.delete(groupId);
    this.processedGroups.add(groupId);
    
    // Evict old entries to prevent memory leak
    if (this.processedGroups.size > 2000) {
      const iter = this.processedGroups.values();
      for (let i = 0; i < 500; i++) this.processedGroups.delete(iter.next().value);
    }

    console.log(`[App] Processing combo finished: ${event.giftName} x${event.repeatCount} (groupId: ${groupId})`);
    await this._processGiftAction(event);
  }

  /**
   * Core gift action processing — calculates sessions and queues tarot readings.
   * Called after combo aggregation is complete.
   */
  async _processGiftAction(event) {
    this.sound.playForEvent('gift');
    const handledByCustom = await this._handleCustomInteractions('gift', event);

    const mappings = await window.api.getGiftMappings();
    const coinValue = event.diamondCount || 0;
    const multiplier = event.repeatCount || 1;
    const totalCoins = coinValue * multiplier;
    const cleanName = (event.giftName || '').trim().toLowerCase();

    // --- MILESTONE TRIGGER LOGIC ---
    let actionType = null;
    let cardCount = 0;

    // 1. Find mapping for the gift
    let mapping = mappings.find(m => m.gift_name && m.gift_name.trim().toLowerCase() === cleanName);
    
    // Fallback: Check mapping by coin value if no name match
    if (!mapping && coinValue > 0) {
      mapping = mappings.find(m => (!m.gift_name || m.gift_name.trim() === "") && m.coin_value === coinValue);
    }
    
    // Final Fallback: Check any mapping with this coin value
    if (!mapping && coinValue > 0) {
      mapping = mappings.find(m => m.coin_value === coinValue);
    }

    if (mapping && mapping.custom_response) {
      // Process Custom Response Text if available
      const text = this.tts.processTemplate(mapping.custom_response, {
        username: event.nickname || event.username,
        gift_name: event.giftName,
        multiplier: multiplier,
      });
      this.alerts.show('🎁 Hadiah Spesial', text, 'gift');
    }

    // --- NEW RULE-BASED TRIGGER LOGIC ---
    // Calculate sessions from total coins using greedy algorithm
    let sessions = await this._calculateCardSessions(totalCoins);
    let totalCardCount = sessions.reduce((sum, s) => sum + s.cardCount, 0);
    let unlockedAny = false;
    let remainingCoins = totalCoins;
    let isForCurrentReader = this.currentReading && 
                             (this.currentReading.event.groupId === event.groupId || 
                              this.currentReading.event.uniqueId === event.uniqueId);

    if (this.tarot.isReading && isForCurrentReader && !this.tarot.isRevealingSequential) {
       // --- LIVE TARGET UNLOCKING ---
       // Use coins from this gift to unlock remaining slots in the ACTIVE reading
       for (let i = 0; i < 4; i++) {
         if (remainingCoins <= 0) break;

         const target = this.slotTargets[i];
         const el = this.tarot.cardElements[i];
         if (!el || !target) continue;

         // If the target for this slot is met by the remaining coins, unlock it
         if (!el.classList.contains('flipped') && target.minCoins > 0 && remainingCoins >= target.minCoins) {
           console.log(`[App] Live Unlock Slot ${i+1} with remaining coins ${remainingCoins}`);
           await this.tarot.revealCard(i);
           unlockedAny = true;
           remainingCoins -= target.minCoins; // Deduct the coins used for this slot
         }
       }

       if (unlockedAny) {
         if (this.alertSettings.gift && !handledByCustom) {
           this.alerts.show('🔓 Slot Terbuka!', `@${event.nickname || event.username} membuka kartu!`, 'gift');
         }
       }

       // If no coins remain after live unlocking, we are done
       if (remainingCoins <= 0) return;
    }

    // Recalculate sessions from remaining coins (after any live unlock deductions)
    let queuedSessions = [];
    if (remainingCoins < totalCoins) {
      // Coins were spent on live unlocks — recalculate from remaining
      const newSessions = await this._calculateCardSessions(remainingCoins);
      queuedSessions = newSessions.map(s => s.cardCount);
    } else {
      // No live unlocks — use original session calculation directly
      queuedSessions = sessions.map(s => s.cardCount);
    }

    if (queuedSessions.length > 0) {
      const totalQueued = queuedSessions.reduce((sum, c) => sum + c, 0);
      let alertMsg = `@${event.nickname || event.username} membuka ${totalQueued} Kartu Tarot!`;

      for (const cardCount of queuedSessions) {
        this._queueTarotReading(event, cardCount);
      }

      if (queuedSessions.length > 1) {
        alertMsg = `@${event.nickname || event.username} memicu ${queuedSessions.length}x Sesi Tarot (${totalQueued} kartu)!`;
      }

      if (this.alertSettings.gift && !handledByCustom) {
        this.alerts.show('🔮 Tarot Trigger', alertMsg, 'gift');
      }
    } else if (!unlockedAny) {
      // Fallback: Thanks only (if nothing was mapped, nothing unlocked, or no triggers left)
      const templates = await window.api.getSpeakTemplates();
      const thanksTpl = this._getRandomTemplate(templates, 'gift_thanks');
      const text = thanksTpl 
        ? this.tts.processTemplate(thanksTpl.template_text, { 
            username: event.nickname || event.username, 
            gift_name: event.giftName,
            multiplier: multiplier 
          })
        : `Terima kasih kak @${event.nickname || event.username}!`;

      if (this.alertSettings.gift && !handledByCustom) {
        this.alerts.show('🎁 Terima Kasih!', text, 'gift');
      }
    }


  }

  // ─── Trigger Actions ───
  async _triggerCardAction(event, actionType, labelPrefix = '') {
    if (!actionType || actionType === 'none') return;

    // --- LIVE TARGET UNLOCKING (Social Actions) ---
    if (this.tarot.isReading && !this.tarot.isRevealingSequential) {
      let unlockedAny = false;
      
      // Determine how many cards this action allows to be open
      let allowedMaxSlot = 0;
      if (actionType === 'tarot_single') allowedMaxSlot = 1;
      else if (actionType === 'tarot_double') allowedMaxSlot = 2;
      else if (actionType === 'tarot_triple') allowedMaxSlot = 3;
      else if (actionType === 'tarot_full') allowedMaxSlot = 4;

      for (let i = 0; i < allowedMaxSlot; i++) {
        const el = this.tarot.cardElements[i];
        if (el && !el.classList.contains('flipped')) {
          await this.tarot.revealCard(i);
          unlockedAny = true;
          break; // Only open ONE card for social triggers unless mapped otherwise
        }
      }

      if (unlockedAny) {
        this.alerts.show('🔓 Target Tercapai!', `${labelPrefix} @${event.nickname || event.username} membuka kartu!`, 'gift');
        return; // Don't queue new session
      }

      // If it's the current reader performing a social action, don't re-queue
      if (this.currentReading && (event.uniqueId === this.currentReading.event.uniqueId)) {
        return;
      }
    }



    // --- QUEUE NEW SESSION (If not reading or not a target match) ---
    let cardCount = 0;
    switch (actionType) {
      case 'tarot_single': cardCount = 1; break;
      case 'tarot_double': cardCount = 2; break;
      case 'tarot_triple': cardCount = 3; break;
      case 'tarot_full':   cardCount = 4; break;
    }

    if (cardCount > 0) {
      const alertMsg = `${labelPrefix} @${event.nickname || event.username} membuka ${cardCount} Kartu!`;
      this._queueTarotReading(event, cardCount);
      this.alerts.show('🔮 Tarot Trigger', alertMsg, 'gift');
    }
  }


  // ─── Tarot Queue ───
  async _queueTarotReading(event, cardCount) {
    this.avatar.playActive();
    this.giftQueue.push({ event, cardCount });
    this._updateQueueUI(); // Update UI immediately when new gift arrives
    
    if (this.isProcessingQueue) return;

    this.isProcessingQueue = true;
    this._processGiftQueue();
  }

  async _processGiftQueue() {
    try {
      const sessionId = this.queueSessionId;
      
      if (this.giftQueue.length === 0) {
        this.isProcessingQueue = false;
        this._updateQueueUI();
        return;
      }


      const { event, cardCount } = this.giftQueue.shift();
      this.currentReading = { event, cardCount };
      this._updateQueueUI();
      this._updateCurrentReadingUI();

      // UI State (Avatar & Name)
      const photo = document.getElementById('currentUserPhoto');
      const placeholder = document.querySelector('.current-user-card__placeholder');
      const nameEl = document.getElementById('currentUserName');

      if (photo) {
        photo.src = event.profilePictureUrl || '';
        photo.style.display = 'block';
      }
      if (placeholder) placeholder.style.display = 'none';
      if (nameEl) nameEl.textContent = `@${event.nickname || event.username}`;

      // Intro
      const templates = await window.api.getSpeakTemplates();
      if (this.queueSessionId !== sessionId) return;
      
      const tpl = this._getRandomTemplate(templates, 'gift_tarot');
      if (tpl) {
        const text = this.tts.processTemplate(tpl.template_text, {
          username: event.nickname || event.username,
          gift_name: event.giftName,
        });
        console.log(`[Queue] Triggering tarot reading intro for ${event.nickname}`);
        await this.tts.speakAsync(text, false); 
        await this.tts.waitUntilFinished(); // Ensure intro is DONE before dealing cards
        await this._delay(500);
        
        if (this.queueSessionId !== sessionId) return;
      } else {
         await this._delay(500);
         if (this.queueSessionId !== sessionId) return;
      }

      
      // Reading
      await this.tarot.startReading(event.nickname || event.username, cardCount);
      if (this.queueSessionId !== sessionId) return;

      await this._delay(1000); 
      if (this.queueSessionId !== sessionId) return;

      // Finalize
      await this.tts.waitUntilFinished(); // Ensure final card reading is DONE before closing
      await this._delay(3000); // 3 seconds delay for audience to see results
      if (this.queueSessionId !== sessionId) return;

      if (photo) {
        photo.src = '';
        photo.style.display = 'none';
      }
      if (placeholder) placeholder.style.display = 'flex';
      if (nameEl) nameEl.textContent = 'Menunggu...';
      document.getElementById('readingStatus').textContent = '🌙 Siap untuk sesi tarot';
      this.tarot.resetCards();
      
      this.currentReading = null;
      this._processGiftQueue();
    } catch (err) {
      console.error('[Queue Error]', err);
      // Fallback: Tampilkan pesan error JS asli di layar!
      if (this.alerts) this.alerts.show('Queue Crash', err.message || String(err), 'error');
      this.isProcessingQueue = false;
      this.currentReading = null;
      document.getElementById('currentUserCard')?.classList.add('hidden');
    }
  }

  _updateCurrentReadingUI() {
    if (!this.currentReading) return;
    const { event } = this.currentReading;
    const nameEl = document.getElementById('currentUserName');
    if (nameEl) {
      const multiplier = event.repeatCount > 1 ? ` x${event.repeatCount}` : '';
      nameEl.textContent = `@${event.nickname || event.username}${multiplier}`;
    }
  }

  /**
   * EMERGENCY RESET 
   */
  async _resetAll() {
    console.warn('[App] EMERGENCY RESET TRIGGERED (Queue & Log Only)');
    
    // 0. Kill Active Session (Stops current reading)
    this.queueSessionId++;
    
    // 1. Clear Data IMMEDIATELY
    this.giftQueue = [];
    this.isProcessingQueue = false;
    this.eventLog.clear();

    // 2. Clear UI instantly
    this.tts.stop();
    this.avatar.setSpeaking(false);
    this.avatar.playIdle();
    this.tarot.resetCards();

    document.getElementById('currentUserPhoto').style.display = 'none';
    document.querySelector('.current-user-card__placeholder').style.display = 'flex';
    document.getElementById('currentUserName').textContent = 'Menunggu...';
    document.getElementById('readingStatus').textContent = '🌙 Siap untuk sesi tarot';
    this._updateQueueUI();
    
    // 3. Reset Idle
    this.idleIndex = 0;
    
    console.log('[App] System reset complete (Connection preserved) ✅');
  }

  // ─── Handlers ───
  async _handleFollow(event) {
    this.sound.playForEvent('follow');
    const templates = (await window.api.getSpeakTemplates()) || [];
    const tpl = this._getRandomTemplate(templates, 'new_follower');
    if (tpl && tpl.template_text) {
      const text = this.tts.processTemplate(tpl.template_text, { username: event.nickname || event.username });
      // this.tts.speak(text, false);
    }

    // Trigger Action
    if (this.triggerSettings.follow && this.triggerSettings.follow !== 'none') {
      this._triggerCardAction(event, this.triggerSettings.follow, '👤 Follower!');
    }
  }

  async _handleShare(event) {
    this.sound.playForEvent('share');
    // Trigger Action
    if (this.triggerSettings.share && this.triggerSettings.share !== 'none') {
      this._triggerCardAction(event, this.triggerSettings.share, '📢 Share!');
    }
  }

  async _handleChat(event) {
    const spam = this.triggerSettings.spam;
    if (!spam || spam.action === 'none' || !spam.keyword) return;

    const msg = (event.comment || '').trim().toLowerCase();
    const keyword = spam.keyword.toLowerCase();
    
    // Use .includes to support keywords with emojis or trailing characters in comments
    if (msg.includes(keyword)) {
      const user = event.uniqueId || event.nickname || event.username || 'User';
      const currentCount = (this.commentCounters.get(user) || 0) + 1;
      
      console.log(`[App] Spam Counter for ${user}: ${currentCount}/${spam.threshold}`);
      
      if (currentCount >= spam.threshold) {
        this.commentCounters.set(user, 0); // Reset
        this._triggerCardAction(event, spam.action, '💬 Spam! ');
      } else {
        this.commentCounters.set(user, currentCount);
      }
    }
  }

  async _handleLike(event) {
    this.tapCounters += (event.likeCount || 1);
    console.log(`[App] Total Taps: ${this.tapCounters}`);
    
    // Process global taptap spam for Tarot Cards
    const likeSpam = this.triggerSettings.spamLike;
    if (likeSpam && likeSpam.action !== 'none' && likeSpam.threshold > 0) {
      if (this.tapCounters >= likeSpam.threshold) {
        this.tapCounters = 0; // Reset
        this._triggerCardAction(event, likeSpam.action, '❤️ Spam Like! ');
      }
    }

    if (this.visualSettings && this.visualSettings.show_join_popup) {
      this._showJoinLikePopup(event, 'Liked!');
    }
  }

  async _handleMember(event) {
    if (this.visualSettings && this.visualSettings.show_join_popup) {
      this._showJoinLikePopup(event, 'Joined!');
    }
  }

  _showJoinLikePopup(event, actionText) {
    const popup = document.getElementById('joinLikePopup');
    const photo = document.getElementById('joinLikePhoto');
    const name = document.getElementById('joinLikeName');

    if (!popup || !photo || !name) return;

    if (event.profilePictureUrl) {
      photo.src = event.profilePictureUrl;
      photo.style.display = 'block';
    } else {
      photo.style.display = 'none';
    }

    name.textContent = `@${event.nickname || event.username} ${actionText}`;
    popup.classList.add('visible');
    
    if (this.joinPopupTimeout) clearTimeout(this.joinPopupTimeout);
    this.joinPopupTimeout = setTimeout(() => {
      popup.classList.remove('visible');
      // Delay clearing content to allow fade-out animation to finish
      setTimeout(() => {
        photo.style.display = 'none';
        name.textContent = 'Menunggu...';
      }, 400);
    }, 4000);
  }

  async _handleCustomInteractions(type, event) {
    if (!window.api) return false;

    try {
      const interactions = await window.api.getCustomInteractionsByType(type);
      if (!interactions || interactions.length === 0) return false;

      let anyTriggered = false;
      for (const inter of interactions) {
        let isTriggered = false;

        // Trigger condition check
        if (type === 'gift') {
          const val = JSON.parse(inter.trigger_value || '{}');
          const eventCoins = event.diamondCount || 0;
          const eventName = (event.giftName || '').trim().toLowerCase();
          
          if (val.name) {
            if (eventName === val.name.trim().toLowerCase()) isTriggered = true;
          } else {
            if (eventCoins >= val.coins) isTriggered = true;
          }
        } else if (type === 'comment') {
          const keyword = inter.trigger_value.toLowerCase();
          const comment = (event.comment || '').toLowerCase();
          if (comment.includes(keyword)) isTriggered = true;
        } else if (type === 'taptap') {
          const target = parseInt(inter.trigger_value) || 100;
          if (this.tapCounters >= target) {
            isTriggered = true;
            this.tapCounters = 0; // Reset after trigger
          }
        } else {
          // follow, share triggers on every event
          isTriggered = true;
        }

        if (isTriggered) {
          this._executeActions(inter.actions, event, type);
          anyTriggered = true;
        }
      }
      return anyTriggered;
    } catch (err) {
      console.error('[App] Custom Interaction Error:', err);
      return false;
    }
  }

  async _executeActions(actions, event, eventType) {
    const username = event.nickname || event.username || 'User';
    
    const showUiAlert = this.alertSettings[eventType] !== false;

    let mergedAlert = {
      title: null,
      message: null,
      mediaPath: null
    };

    for (const action of actions) {
      const { type, data } = action;

      switch (type) {
        case 'tts':
          if (data.text) {
            const speechText = this.tts.processTemplate(data.text, {
              username,
              gift_name: event.giftName || '',
            });
            this.tts.speak(speechText, false);
          }
          break;

        case 'alert':
          if (showUiAlert && data.message) {
            mergedAlert.title = this.tts.processTemplate(data.title || 'Alert', { username });
            mergedAlert.message = this.tts.processTemplate(data.message, {
              username,
              gift_name: event.giftName || '',
            });
          }
          break;

        case 'media':
          if (showUiAlert && data.path) {
            const fileName = data.path.split(/[\\/]/).pop();
            const lowerPath = data.path.toLowerCase();
            let subfolder = 'cards';
            if (lowerPath.includes('\\avatars\\') || lowerPath.includes('/avatars/')) {
              subfolder = 'avatars';
            } else if (fileName.match(/\.(mp4|webm|mov|avi)$/i)) {
              subfolder = 'avatars';
            }
            mergedAlert.mediaPath = `tarot-data://${subfolder}/${fileName}`;
          }
          break;

        case 'sfx':
          if (data.path) {
            const fileName = data.path.split(/[\\/]/).pop();
            const sfxUrl = `tarot-data://sounds/${fileName}`;
            const audio = new Audio(sfxUrl);
            audio.volume = 1.0;
            audio.play().catch(e => console.error('[SFX] Play failed:', e));
          }
          break;
      }
    }

    // Now show the consolidated alert if applicable
    if (showUiAlert && (mergedAlert.title || mergedAlert.message || mergedAlert.mediaPath)) {
      const finalTitle = mergedAlert.title || (mergedAlert.mediaPath ? '🌟 Special!' : 'Notification');
      const finalMessage = mergedAlert.message || (mergedAlert.mediaPath ? `@${username} memicu efek!` : '');
      
      this.alerts.show(finalTitle, finalMessage, eventType, {
        mediaPath: mergedAlert.mediaPath
      });
    }
  }

  _initTarotCallbacks() {
    this.tarot.onReadingStart = () => {
      // General intro start (silent for now, sounds move to onCardIntro)
    };

    this.tarot.onReadingReset = () => {
      this.sound.playForEvent('tarot_reset');
      this._updateTarotPrices();
    };

    this.tarot.onCardIntro = (slotIndex) => {
      // Prioritize specific card intro, fallback to general intro
      this.sound.playPrioritizedEvent([`tarot_intro_${slotIndex + 1}`, 'tarot_intro']);
    };

    this.tarot.onCardReveal = async (slotIndex, card) => {
      // Prioritize specific card flip, fallback to general flip, fallback to legacy reveal
      this.sound.playPrioritizedEvent([`card_flip_${slotIndex + 1}`, 'card_flip', 'tarot_reveal']);

      const templates = await window.api.getSpeakTemplates();
      // Try slot-specific template first (card_reveal_1, card_reveal_2, etc.)
      // Fall back to generic card_reveal if no slot-specific template exists
      let tpl = this._getRandomTemplate(templates, `card_reveal_${slotIndex + 1}`);
      if (!tpl) {
        tpl = this._getRandomTemplate(templates, 'card_reveal');
      }

      if (tpl) {
        const text = this.tts.processTemplate(tpl.template_text, {
          username: this.tarot.currentUser || this.currentReading?.event?.nickname || 'Tamu',
          card_name: card.name,
          card_meaning: card.meaning,
        });
        console.log(`[Tarot] Speaking reveal for Card ${slotIndex + 1}: "${text.substring(0, 40)}..."`);
        await this.tts.speakAsync(text, true);
        await this.tts.waitUntilFinished();
        await this._delay(500); // Rhythmic pause after reading
      } else {
        console.warn(`[Tarot] No TTS template found for card_reveal_${slotIndex + 1} or card_reveal. Skipping TTS.`);
        await this._delay(1500); // Still pause so the card is visible before next
      }
    };

    this.tarot.onReadingComplete = () => {
      document.getElementById('readingStatus').textContent = '✨ Bacaan selesai!';
      // Reset is now handled exclusively by the _processGiftQueue loop
    };

    this._startIdleTimer();
    this._updateTarotPrices();
  }

  // ─── Helpers ───
  _updateConnectionUI(connected, username) {
    const badge = document.getElementById('connectionStatus');
    const text = document.getElementById('connectionText');
    if (!badge || !text) return;

    if (connected) {
      badge.className = 'connection-badge connected';
      text.textContent = `@${username || 'TikTok'}`;
    } else {
      badge.className = 'connection-badge disconnected';
      text.textContent = 'Belum Terhubung';
    }
  }

  _updateQueueUI() {
    // 1. Update legacy bottom status bar
    const status = document.getElementById('queueStatus');
    if (status) status.textContent = `Antrian: ${this.giftQueue.length}`;

    // 2. Update Interactive Queue Overlay
    const qContainer = document.getElementById('interactionQueue');
    const qList = document.getElementById('iqList');
    const qCount = document.getElementById('queueCount');
    
    if (!qContainer || !qList || !qCount) return;

    // Show if there is ANY activity (pending or current)
    const hasActivity = this.giftQueue.length > 0 || this.currentReading;
    if (hasActivity && this.visualSettings?.show_queue !== false) {
      qContainer.classList.remove('hidden');
    } else {
      qContainer.classList.add('hidden');
      return; 
    }
    
    qCount.textContent = this.giftQueue.length;

    // Build the list of items to display
    const itemsToProcess = [];
    const groupedMap = new Map();

    const addToGroup = (q, isActive) => {
      // Group items only if they are gifts with a groupId
      if (q.event && q.event.type === 'gift' && q.event.groupId) {
        const groupId = q.event.groupId;
        if (groupedMap.has(groupId)) {
          const groupItem = groupedMap.get(groupId);
          groupItem.sessionsLeft += 1;
          if (isActive) groupItem.isActive = true;
        } else {
          const groupItem = { ...q, isActive, sessionsLeft: 1 };
          groupedMap.set(groupId, groupItem);
          itemsToProcess.push(groupItem);
        }
      } else {
        itemsToProcess.push({ ...q, isActive });
      }
    };

    if (this.currentReading) addToGroup(this.currentReading, true);
    this.giftQueue.forEach(q => addToGroup(q, false));

    const individualItems = itemsToProcess.map((q, index) => {
      const { event, isActive, cardCount, sessionsLeft } = q;
      const username = event.nickname || event.username || 'User';
      const uniqueId = event.uniqueId || username; 
      const triggerType = event.type;
      const giftName = event.giftName || '';
      const multiplier = event.repeatCount || 1;
      
      let icon = '🔮';
      let subText = triggerType;
      let badgeHtml = '';

      if (triggerType === 'gift') { 
        icon = ''; 
        subText = giftName ? giftName : 'Gift'; 
        
        // Show remaining sessions badge if it was grouped
        if (sessionsLeft && sessionsLeft > 1) {
           subText += ` • Sisa ${sessionsLeft} Sesi`;
           badgeHtml = `<div class="iq-badge update-pulse iq-badge--cards">📝 Sisa ${sessionsLeft}</div>`;
        } else if (multiplier > 1) {
           badgeHtml = `<div class="iq-badge update-pulse">x${multiplier}</div>`;
        }
      }
      else if (triggerType === 'follow') { icon = ''; subText = 'Follow'; }
      else if (triggerType === 'share') { icon = ''; subText = 'Share'; }
      else if (triggerType === 'chat') { icon = ''; subText = 'Komentar'; }
      else if (triggerType === 'like' || triggerType === 'taptap') { icon = ''; subText = 'Tap Tap'; }

      return {
        id: `queue-${index}-${uniqueId}-${triggerType}`,
        uniqueId,
        username,
        icon,
        subText,
        triggerType,
        giftName,
        totalCount: multiplier,
        cardCount: cardCount || 0,
        badgeHtml,
        isActive: isActive
      };
    });

    // Take top 5
    const visibleItems = individualItems.slice(0, 5);
    const newDataIds = visibleItems.map(item => item.id);

    // Virtual DOM diffing rendering
    const existingDomNodes = Array.from(qList.children);

    // Remove old
    existingDomNodes.forEach(node => {
      if (!newDataIds.includes(node.dataset.id)) {
        node.classList.add('leaving');
        setTimeout(() => {
          if (node.parentNode === qList) qList.removeChild(node);
        }, 300);
      }
    });

    // Add or update
    visibleItems.forEach((item, index) => {
      let node = qList.querySelector(`[data-id="${item.id}"]`);
      
      const contentHtml = `
        <div class="iq-info">
          <div class="iq-user">${item.isActive ? '⚡ ' : ''}@${item.username}</div>
          <div class="iq-action">${item.subText}</div>
        </div>
        ${item.badgeHtml}
      `;

      if (!node) {
        node = document.createElement('div');
        node.className = 'interaction-item entering';
        if (item.isActive) node.classList.add('interaction-item--active');
        node.dataset.id = item.id;
        node.innerHTML = contentHtml;
        qList.appendChild(node);
        
        requestAnimationFrame(() => {
          setTimeout(() => node.classList.remove('entering'), 300);
        });
      } else {
        const currentBadgeHtml = node.querySelector('.iq-badge')?.outerHTML || '';
        const newBadgeHtml = item.badgeHtml;
        const currentActive = node.classList.contains('interaction-item--active');
        
        if (currentBadgeHtml !== newBadgeHtml || currentActive !== item.isActive) {
           if (item.isActive) node.classList.add('interaction-item--active');
           else node.classList.remove('interaction-item--active');
           node.innerHTML = contentHtml;
        }
        
        // Ensure correct order - move to end of currently processed items
        qList.appendChild(node);
      }
    });
  }

  _startIdleTimer() {
    if (this.idleInterval) clearInterval(this.idleInterval);
    // Increased to 30 seconds for a more natural idle behavior
    this.idleInterval = setInterval(async () => {
      // Menampilkan status di konsol untuk memantau kalau Idle Speak tidak jalan
      console.log('[Idle] Status Check:', { 
        sedangBicara: this.tts.isSpeaking, 
        sedangBacaKartu: this.tarot.isReading, 
        jumlahAntrian: this.giftQueue.length 
      });
      
      if (this.tts.isSpeaking || this.tarot.isReading || this.giftQueue.length > 0) return;
      
      const templates = await window.api.getSpeakTemplates();
      const idleTpls = templates.filter(t => t.event_type === 'idle' && t.is_active !== 0);
      
      if (idleTpls.length > 0) {
        const tpl = idleTpls[this.idleIndex % idleTpls.length];
        const text = this.tts.processTemplate(tpl.template_text, { username: 'Temen-temen' });
        console.log('[Idle] Triggering idle speak:', text);
        this.tts.speak(text, false);
        this.idleIndex++;
      }
    }, 2000); // 2 seconds
  }

  async _loadInitialData() {
    if (!window.api) return;
    try {
      const ttsSettings = await window.api.getTtsSettings();
      if (ttsSettings) this.tts.updateSettings(ttsSettings);
      
      await this._updateTarotPrices();
      
      await this.avatar.init();

      await this.sound.loadSounds();
      
      // Load Custom Theme Labels
      const themeSaved = await window.api.getSetting('tarot_theme_labels');
      if (themeSaved) {
        const labels = JSON.parse(themeSaved);
        this.tarot.updateLabels(labels);
        this.settings.updateThemeLabels(labels);
      }

      // Load Visual Settings
      const visualSaved = await window.api.getSetting('visual_settings');
      if (visualSaved) {
        try {
          const vs = typeof visualSaved === 'string' ? JSON.parse(visualSaved) : visualSaved;
          this.tarot.updateVisuals(vs);
          this.visualSettings = vs;
          // Apply widget mode from loaded settings (default to false if not found)
          this.setWidgetMode(!!vs.widget_mode, false);
        } catch (e) {
          console.error('[App] Failed to parse visual settings:', e);
          this.setWidgetMode(false, false);
        }
      } else {
        // Factory default: Opaque
        this.setWidgetMode(false, false);
      }

      const status = await window.api.getTikTokStatus();
      this._updateConnectionUI(status.connected, status.username);

      // Load Trigger Settings
      const triggerSaved = await window.api.getSetting('event_triggers');
      if (triggerSaved) {
        this.updateTriggerSettings(JSON.parse(triggerSaved));
      }

      // Connect Queue and Alerts Visuals
      if (this.visualSettings) this._applyDynamicVisualStyles();

      // Load Alert Visibility Settings
      const alertSaved = await window.api.getSetting('alert_visibility_settings');
      if (alertSaved) {
        this.updateAlertSettings(JSON.parse(alertSaved));
      }

    } catch (err) {
      console.error('[App] Failed to load initial data:', err);
    }
  }

  async _updateTarotPrices() {
    try {
      const mappings = await window.api.getGiftMappings();
      if (!mappings) return;

      const getMinCoinsForSlots = (requiredActions) => {
        const matching = mappings.filter(m => requiredActions.includes(m.action_type) && m.is_active !== 0);
        if (matching.length === 0) return -1;
        return Math.min(...matching.map(m => m.coin_value));
      };

      const checkSocial = (action, slotIdx) => {
        if (!action || action === 'none') return false;
        const map = { tarot_single: 1, tarot_double: 2, tarot_triple: 3, tarot_full: 4 };
        return (map[action] || 0) >= (slotIdx + 1);
      };

      const slotData = [];
      const actionMap = ['tarot_single', 'tarot_double', 'tarot_triple', 'tarot_full'];

      for (let i = 0; i < 4; i++) {
        const slotAction = actionMap[i];

        // Specific mapping check
        const getMinCoinsSpecific = (action) => {
          const matching = mappings.filter(m => m.action_type === action && m.is_active !== 0);
          if (matching.length === 0) return -1;
          return Math.min(...matching.map(m => m.coin_value));
        };

        slotData.push({
          minCoins: getMinCoinsSpecific(slotAction),
          hasFollow: this.triggerSettings.follow === slotAction,
          hasShare: this.triggerSettings.share === slotAction,
          hasSpam: this.triggerSettings.spam?.action === slotAction,
          spamKeyword: this.triggerSettings.spam?.keyword || '',
          spamCount: this.triggerSettings.spam?.threshold || 5,
          hasLikeSpam: this.triggerSettings.spamLike?.action === slotAction,
          likeSpamCount: this.triggerSettings.spamLike?.threshold || 100
        });
      }

      this.slotTargets = slotData;
      this.tarot.updatePrices(slotData);

    } catch (err) {
      console.error('[App] Failed to update tarot prices:', err);
    }
  }

  _getRandomTemplate(templates, eventType) {
    const matches = templates.filter(t => t.event_type === eventType && t.is_active !== 0);
    if (matches.length === 0) return null;
    return matches[Math.floor(Math.random() * matches.length)];
  }

  _delay(ms) { return new Promise(r => setTimeout(r, ms)); }
}

document.addEventListener('DOMContentLoaded', () => { window.app = new App(); });
