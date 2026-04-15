// ═══════════════════════════════════════════════
// ALERT MANAGER — On-screen notification system
// ═══════════════════════════════════════════════

export class AlertManager {
  constructor() {
    this.container = document.getElementById('alertContainer');
    this.maxAlerts = 3;
    this.duration = 6000; // 6 seconds
    
    if (!this.container) {
      console.warn('[AlertManager] Container #alertContainer not found in DOM!');
    } else {
      console.log('[AlertManager] Ready.');
    }
  }

  show(title, message, type = 'info', options = {}) {
    console.log(`[Alert] Showing: ${title} - ${message} (${type})`, options);
    if (!this.container) {
      this.container = document.getElementById('alertContainer'); 
    }
    if (!this.container) return;

    const alert = document.createElement('div');
    alert.className = `alert-item alert-item--${type} ${options.mediaPath ? 'alert-item--has-media' : ''}`;
    
    const icon = options.icon || this._getIcon(type);
    
    let mediaHtml = '';
    if (options.mediaPath) {
      const src = options.mediaPath.startsWith('http') || options.mediaPath.startsWith('tarot-data') 
        ? options.mediaPath 
        : `tarot-data://cards/${options.mediaPath}`;
      
      const isVideo = src.match(/\.(mp4|webm|mov|avi)$/i);
      
      if (isVideo) {
        mediaHtml = `
          <div class="alert-item__media">
            <video src="${src}" autoplay muted loop playsinline></video>
          </div>`;
      } else {
        mediaHtml = `
          <div class="alert-item__media">
            <img src="${src}" onerror="this.style.display='none'; console.error('[Alert] Media failed to load:', this.src)" />
          </div>`;
      }
    }

    alert.innerHTML = `
      <div class="alert-item__icon">${icon}</div>
      <div class="alert-item__content">
        <div class="alert-item__title">${title}</div>
        <div class="alert-item__message">${message}</div>
        ${mediaHtml}
      </div>
    `;

    // Manage overflow (remove oldest if too many)
    if (this.container.children.length >= this.maxAlerts) {
      this.container.removeChild(this.container.firstChild);
    }

    this.container.appendChild(alert);

    // Auto-remove with animation
    setTimeout(() => {
      alert.classList.add('alert-item--out');
      setTimeout(() => {
        if (alert.parentNode === this.container) {
          this.container.removeChild(alert);
        }
      }, 500); // Wait for fade-out animation
    }, this.duration);
  }

  _getIcon(type) {
    switch (type) {
      case 'follow': return '👤';
      case 'gift': return '🎁';
      case 'tarot': return '🃏';
      default: return '✨';
    }
  }
}
