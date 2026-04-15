// ═══════════════════════════════════════════════
// TTS ENGINE — Web Speech API & Online Google Fallback
// ═══════════════════════════════════════════════

export class TtsEngine {
  constructor() {
    this.synth = window.speechSynthesis;
    this.voices = [];
    this.queue = [];
    this.isSpeaking = false;
    this._sessionId = 0;
    this.enabled = true;
    this.settings = {
      voice_type: 'female',
      preferred_voice_name: '', 
      speed: 1.0,
      pitch: 1.0,
      volume: 1.0,
    };
    this.onSpeakStart = null;
    this.onSpeakEnd = null;
    this.currentAudio = null;
    this.audioContext = null;
    this.isPlayingAudioContext = false;

    this._loadVoices();
    if (this.synth.onvoiceschanged !== undefined) {
      this.synth.onvoiceschanged = () => this._loadVoices();
    }
  }

  _loadVoices() {
    this.voices = this.synth.getVoices();
  }

  /**
   * Returns a local voice based on settings.
   */
  _getIndonesianVoice() {
    const type = this.settings.voice_type;
    const isIndo = (v) => v.lang.toLowerCase().startsWith('id') || v.lang.toLowerCase().startsWith('in');
    
    if (this.settings.preferred_voice_name && 
        this.settings.preferred_voice_name !== 'google-online' && 
        this.settings.preferred_voice_name !== 'google-online-male') {
      const v = this.voices.find(v => v.name === this.settings.preferred_voice_name);
      if (v) return v;
    }

    let voice = this.voices.find(v => {
      if (!isIndo(v)) return false;
      const name = v.name.toLowerCase();
      if (type === 'female') {
        return (name.includes('female') || name.includes('wanita') || name.includes('gadis') || name.includes('siti')) && !name.includes('andika');
      } else {
        return name.includes('male') || name.includes('pria') || name.includes('andika') || name.includes('ardi') || name.includes('david');
      }
    });

    return voice || null;
  }

  updateSettings(settings) {
    this.settings = { ...this.settings, ...settings };
    console.log('[TTS] Settings updated:', this.settings);
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }

  processTemplate(template, variables = {}) {
    let text = template;
    for (const [key, value] of Object.entries(variables)) {
      text = text.replace(new RegExp(`\\{${key}\\}`, 'g'), value || '');
    }
    return text;
  }

  /**
   * Splits text into smaller chunks for Google TTS (max 200 chars)
   */
  _splitText(text, maxLength = 180) {
    if (text.length <= maxLength) return [text];
    const chunks = [];
    const parts = text.split(/([,.;!?]\s+)/);
    let current = '';
    for (let p of parts) {
      if ((current + p).length > maxLength) {
        if (current) chunks.push(current.trim());
        current = p;
      } else {
        current += p;
      }
    }
    if (current) chunks.push(current.trim());
    return chunks;
  }

  /**
   * Queues text for speaking. Resolves when the specific text is finished.
   */
  speakAsync(text, priority = false) {
    if (!this.enabled || !text) return Promise.resolve();
    
    const chunks = this._splitText(text);
    console.log(`[TTS] Queuing speech (${chunks.length} chunks): "${text.substring(0, 30)}..."`);
    
    return new Promise((resolveGroup) => {
      let chunksFinished = 0;
      
      const chunkResolves = chunks.map((chunk, i) => {
        return () => {
          chunksFinished++;
          if (chunksFinished === chunks.length) {
            resolveGroup();
          }
        };
      });

      chunks.forEach((chunk, i) => {
        const item = { text: chunk, resolve: chunkResolves[i] };
        if (priority) {
          this.queue.splice(chunksFinished + i, 0, item);
        } else {
          this.queue.push(item);
        }
      });

      if (!this.isSpeaking) {
        this._processQueue();
      }
    });
  }

  speak(text, priority = false) {
    this.speakAsync(text, priority).catch(e => console.error(e));
  }

  /**
   * Returns a promise that resolves when the TTS is no longer speaking
   * and the queue is empty. Uses debounced checking to avoid false positives
   * from brief idle gaps between audio chunks.
   */
  async waitUntilFinished() {
    return new Promise((resolve) => {
      let consecutiveIdleChecks = 0;
      const REQUIRED_IDLE_CHECKS = 3; // Must be idle for 3 checks (150ms)

      const check = () => {
        // Source of truth 1: Internal flag and queue
        const isInternallySpeaking = this.isSpeaking || this.queue.length > 0;
        
        // Source of truth 2: Native Synthesis (for local voices)
        const isNativeSpeaking = window.speechSynthesis && window.speechSynthesis.speaking;
        
        // Source of truth 3: Audio Element (for Google Online Female)
        const isAudioSpeaking = this.currentAudio && !this.currentAudio.paused && !this.currentAudio.ended;

        // Source of truth 4: Audio Context flag (for Google Online Male pitch-shifted)
        const isContextSpeaking = this.isPlayingAudioContext === true;

        const isAnythingSpeaking = isInternallySpeaking || isNativeSpeaking || isAudioSpeaking || isContextSpeaking;

        if (!isAnythingSpeaking) {
          consecutiveIdleChecks++;
          if (consecutiveIdleChecks >= REQUIRED_IDLE_CHECKS) {
            resolve();
            return;
          }
        } else {
          consecutiveIdleChecks = 0; // Reset if anything is still speaking
        }

        setTimeout(check, 50);
      };
      check();
    });
  }

  _processQueue() {
    if (this.queue.length === 0) {
      console.log('[TTS] Queue empty, idle.');
      this.isSpeaking = false;
      if (this.onSpeakEnd) this.onSpeakEnd();
      return;
    }

    this.isSpeaking = true;
    const sessionAtStart = this._sessionId;
    const { text, resolve: resolveItem } = this.queue.shift();
    
    // Wrap resolveItem so stale callbacks after stop() don't re-enter the queue
    const guardedResolve = () => {
      if (resolveItem) resolveItem();
      if (this._sessionId === sessionAtStart) {
        this._processQueue();
      }
    };

    const localVoice = this._getIndonesianVoice();
    const useGoogleFemale = this.settings.preferred_voice_name === 'google-online' || 
                    (this.settings.voice_type === 'female' && !localVoice);
    const useGoogleMale = this.settings.preferred_voice_name === 'google-online-male';

    if (useGoogleMale) {
      this._speakGoogleOnlineMale(text, guardedResolve);
    } else if (useGoogleFemale) {
      this._speakGoogleOnline(text, guardedResolve);
    } else {
      this._speakLocal(text, guardedResolve, localVoice);
    }
  }

  _speakLocal(text, resolveItem, voice) {
    console.log('[TTS] Local Speak:', text.substring(0, 30));
    
    let resolved = false;
    const safeResolve = () => {
      if (resolved) return;
      resolved = true;
      if (resolveItem) resolveItem();
    };

    // Safety timeout: 15s or 2s per 10 chars, whichever is higher
    const timeoutMs = Math.max(15000, (text.length / 10) * 2000);
    const timeout = setTimeout(() => {
      console.warn(`[TTS] Local safety timeout reached for: ${text.substring(0, 20)}...`);
      safeResolve();
    }, timeoutMs);

    const utterance = new SpeechSynthesisUtterance(text);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = 'id-ID';
    }
    utterance.rate = this.settings.speed;
    utterance.volume = this.settings.volume;
    
    utterance.onstart = () => { if (this.onSpeakStart) this.onSpeakStart(); };
    utterance.onend = () => {
      clearTimeout(timeout);
      safeResolve();
    };
    utterance.onerror = (e) => {
      console.error('[TTS] Local Error:', e);
      clearTimeout(timeout);
      safeResolve();
    };
    this.synth.speak(utterance);
  }

  async _speakGoogleOnline(text, resolveItem) {
    console.log('[TTS] Online Speak (via Proxy):', text.substring(0, 30));
    
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.src = '';
      this.currentAudio = null;
    }

    let resolved = false;
    const safeResolve = () => {
      if (resolved) return;
      resolved = true;
      this.currentAudio = null;
      if (resolveItem) resolveItem();
    };

    // Safety timeout
    const timeoutMs = Math.max(15000, (text.length / 10) * 2000);
    const timeout = setTimeout(() => {
      console.warn(`[TTS] Online safety timeout reached for: ${text.substring(0, 20)}...`);
      safeResolve();
    }, timeoutMs);

    try {
      const audioDataUrl = await window.api.getGoogleAudio(text);
      const audio = new Audio(audioDataUrl);
      this.currentAudio = audio;
      audio.playbackRate = this.settings.speed;
      audio.volume = this.settings.volume;

      audio.onplay = () => { if (this.onSpeakStart) this.onSpeakStart(); };
      audio.onended = () => { 
        clearTimeout(timeout);
        if (this.onSpeakEnd) this.onSpeakEnd(); 
        safeResolve(); 
      };
      audio.onerror = (e) => {
        console.warn('[TTS] Online Audio Error, falling back to local:', e);
        clearTimeout(timeout);
        this._speakLocal(text, safeResolve, null);
      };

      await audio.play();
    } catch (err) {
      console.error('[TTS] Google Proxy failed:', err);
      clearTimeout(timeout);
      this._speakLocal(text, safeResolve, null);
    }
  }

  /**
   * Google Online Male voice — fetches same Google TTS audio,
   * then uses Web Audio API to pitch-shift it lower for a male tone.
   */
  async _speakGoogleOnlineMale(text, resolveItem) {
    console.log('[TTS] Online Male Speak (pitch-shifted):', text.substring(0, 30));

    // Stop any current playback
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.src = '';
      this.currentAudio = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      try { this.audioContext.close(); } catch(e) {}
    }

    let resolved = false;
    const safeResolve = () => {
      if (resolved) return;
      resolved = true;
      this.currentAudio = null;
      if (resolveItem) resolveItem();
    };

    const timeoutMs = Math.max(15000, (text.length / 10) * 2000);
    const timeout = setTimeout(() => {
      console.warn(`[TTS] Online Male safety timeout reached for: ${text.substring(0, 20)}...`);
      safeResolve();
    }, timeoutMs);

    try {
      // Fetch base64 audio from main process
      const audioDataUrl = await window.api.getGoogleAudioMale(text);
      
      // Decode the base64 to ArrayBuffer
      const base64 = audioDataUrl.split(',')[1];
      const binaryStr = atob(base64);
      const len = binaryStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }

      // Create AudioContext for pitch manipulation
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.audioContext = ctx;

      const audioBuffer = await ctx.decodeAudioData(bytes.buffer);

      // Create a buffer source with lower playback rate for male pitch
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;

      // Male pitch: lower the pitch by reducing playbackRate
      // then compensate speed. detune in cents: -400 ~ -600 for male effect
      source.detune.value = -500; // Lower pitch by ~5 semitones for a male tone
      source.playbackRate.value = this.settings.speed;

      // Volume control via gain node
      const gainNode = ctx.createGain();
      gainNode.gain.value = this.settings.volume;

      source.connect(gainNode);
      gainNode.connect(ctx.destination);

      source.onended = () => {
        clearTimeout(timeout);
        this.isPlayingAudioContext = false;
        if (this.onSpeakEnd) this.onSpeakEnd();
        try { ctx.close(); } catch(e) {}
        safeResolve();
      };

      if (this.onSpeakStart) this.onSpeakStart();
      this.isPlayingAudioContext = true;
      source.start(0);

    } catch (err) {
      console.error('[TTS] Google Male Proxy failed, falling back to local:', err);
      clearTimeout(timeout);
      this.isPlayingAudioContext = false;
      this._speakLocal(text, safeResolve, null);
    }
  }

  test() {
    console.log('[TTS] Manual test triggered');
    this.stop();
    this.speak('Tes suara. Satu, dua, tiga. Apakah suara ini terdengar jernih?');
  }

  stop() {
    console.log('[TTS] STOP triggered. Clearing queue and status.');
    this._sessionId++; // Invalidate any in-flight callbacks
    this.synth.cancel();
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.src = '';
      this.currentAudio = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      try { this.audioContext.close(); } catch(e) {}
    }
    this.isPlayingAudioContext = false;
    this.queue = [];
    this.isSpeaking = false;
    if (this.onSpeakEnd) this.onSpeakEnd();
  }
}
