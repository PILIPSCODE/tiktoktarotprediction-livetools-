// ═══════════════════════════════════════════════
// SOUND MANAGER — Audio playback for events
// ═══════════════════════════════════════════════

export class SoundManager {
  constructor() {
    this.sounds = []; // from DB
    this.audioPool = new Map(); // event_type -> Audio[]
    this.enabled = true;
  }

  async loadSounds() {
    if (!window.api) return;
    try {
      this.sounds = await window.api.getSoundEffects();
      // Preload audio elements
      this.audioPool.clear();
      for (const sfx of this.sounds) {
        if (!this.audioPool.has(sfx.event_type)) {
          this.audioPool.set(sfx.event_type, []);
        }
        const fileName = sfx.file_path.split(/[\\/]/).pop();
        const audio = new Audio(`tarot-data://sounds/${fileName}`);
        audio.volume = sfx.volume ?? 1.0;
        audio.dataset.id = sfx.id; // Store ID for testing
        audio.preload = 'auto';
        this.audioPool.get(sfx.event_type).push(audio);
      }
      console.log(`[SFX] ${this.sounds.length} sounds loaded`);
    } catch (err) {
      console.error('[SFX] Error loading sounds:', err);
    }
  }

  playForEvent(eventType) {
    if (!this.enabled) return;

    const pool = this.audioPool.get(eventType);
    if (!pool || pool.length === 0) {
      console.log(`[SFX] No sounds registered for event: ${eventType}`);
      return false; // Return false if not played
    }

    // Pick random sound from pool for this event
    const audio = pool[Math.floor(Math.random() * pool.length)];
    this._playAudio(audio, eventType);
    return true; // Return true if played
  }

  playPrioritizedEvent(eventTypes) {
    if (!this.enabled) return;

    for (const eventType of eventTypes) {
      const pool = this.audioPool.get(eventType);
      if (pool && pool.length > 0) {
        const audio = pool[Math.floor(Math.random() * pool.length)];
        this._playAudio(audio, eventType);
        return; // Stop checking after the first successful play
      }
    }
    console.log(`[SFX] No sounds registered for prioritized events: ${eventTypes.join(', ')}`);
  }

  playById(id) {
    for (const [event, pool] of this.audioPool.entries()) {
      const found = pool.find(a => a.dataset.id == id);
      if (found) {
        this._playAudio(found, `test_${id}`);
        return;
      }
    }
  }

  _playAudio(audio, context) {
    console.log(`[SFX] Playing sound [${context}]:`, audio.src);
    try {
      const clone = audio.cloneNode();
      clone.volume = audio.volume;
      clone.play().catch(e => console.error('[SFX] Playback error:', e));
    } catch (err) {
      console.error('[SFX] Error cloning/playing audio:', err);
    }
  }

  setEnabled(enabled) {
    this.enabled = enabled;
  }
}
