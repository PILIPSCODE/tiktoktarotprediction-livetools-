// ═══════════════════════════════════════════════
// AVATAR PLAYER — Video playback controller
// ═══════════════════════════════════════════════

export class AvatarPlayer {
  constructor() {
    this.videoEl = document.getElementById('avatarVideo');
    this.imageEl = document.getElementById('avatarImage');
    this.placeholder = document.getElementById('avatarPlaceholder');
    this.speakingIndicator = document.getElementById('speakingIndicator');
    this.currentPath = null;
    this.activeAvatar = null;

    if (this.videoEl) {
      this.videoEl.addEventListener('error', (e) => {
        const err = this.videoEl.error;
        console.error('[Avatar] Video Element Error:', {
          code: err ? err.code : 'unknown',
          message: err ? err.message : 'no message',
          src: this.videoEl.src
        });
      });
      this.videoEl.addEventListener('stalled', () => console.warn('[Avatar] Video stalled'));
      this.videoEl.addEventListener('waiting', () => console.log('[Avatar] Video waiting...'));
      this.videoEl.addEventListener('canplay', () => console.log('[Avatar] Video canplay'));
      this.videoEl.addEventListener('loadstart', () => console.log('[Avatar] Video loadstart'));
    }
  }

  async init() {
    if (!window.api) return;
    try {
      console.log('[Avatar] Initializing...');
      this.activeAvatar = await window.api.getActiveAvatar();
      if (this.activeAvatar && this.activeAvatar.file_path) {
        console.log('[Avatar] Found active avatar on init:', this.activeAvatar.name);
        // Small delay to ensure everything is ready
        setTimeout(() => this.setVideo(this.activeAvatar.file_path), 500);
      } else {
        console.log('[Avatar] No active avatar found on init');
      }
    } catch (err) {
      console.error('[Avatar] Failed to load active avatar during init:', err);
    }
  }

  setVideo(filePath) {
    if (!filePath) {
      console.log('[Avatar] setVideo called with no path, clearing.');
      this.clearVideo();
      return;
    }

    const fileName = filePath.split(/[\\/]/).pop();
    const isImage = /\.(gif|jpg|jpeg|png|webp)$/i.test(fileName);
    const newSrc = `tarot-data://avatars/${fileName}`;

    console.log(`[Avatar] setVideo: ${fileName} (IsImage: ${isImage})`);
    
    // Hide placeholder
    if (this.placeholder) this.placeholder.classList.add('hidden');

    if (isImage) {
      // Handle GIF / Image
      if (this.videoEl) {
        this.videoEl.classList.add('hidden');
        this.videoEl.pause();
        this.videoEl.src = '';
      }
      
      if (this.imageEl) {
        this.imageEl.src = newSrc;
        this.imageEl.classList.remove('hidden');
      }
    } else {
      // Handle Video
      if (this.imageEl) this.imageEl.classList.add('hidden');
      
      if (this.videoEl) {
        if (this.currentPath !== filePath || this.videoEl.src === '' || this.videoEl.src.includes('null')) {
          console.log(`[Avatar] Setting/Switching video source to: ${newSrc}`);
          this.videoEl.src = newSrc;
          this.videoEl.load();
        }
        
        this.videoEl.classList.remove('hidden');
        this.videoEl.play().then(() => {
          console.log('[Avatar] Video play() started successfully');
        }).catch(err => {
          console.warn('[Avatar] Video play() failed:', err.message);
          // Don't retry immediately if it's a format error
          if (!err.message.includes('supported source')) {
            setTimeout(() => {
              this.videoEl.play().catch(e => {});
            }, 2000);
          }
        });
      }
    }

    this.currentPath = filePath;
  }

  playActive() {
    if (this.activeAvatar && this.activeAvatar.file_path) {
      this.setVideo(this.activeAvatar.file_path);
    }
  }

  playIdle() {
    // For now, idle is just playing the active avatar video in loop
    console.log('[Avatar] playIdle called');
    this.playActive();
  }

  clearVideo() {
    console.log('[Avatar] clearing video');
    if (this.videoEl) {
      this.videoEl.pause();
      this.videoEl.src = '';
      this.videoEl.classList.add('hidden');
    }
    if (this.imageEl) {
      this.imageEl.src = '';
      this.imageEl.classList.add('hidden');
    }
    if (this.placeholder) {
      this.placeholder.classList.remove('hidden');
    }
    this.currentPath = null;
  }

  setSpeaking(isSpeaking) {
    if (!this.speakingIndicator) return;
    if (isSpeaking) {
      this.speakingIndicator.classList.remove('hidden');
    } else {
      this.speakingIndicator.classList.add('hidden');
    }
  }

}

