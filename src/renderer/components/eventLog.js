// ═══════════════════════════════════════════════
// EVENT LOG — Sidebar event feed
// ═══════════════════════════════════════════════

const EVENT_ICONS = {
  gift: '🎁',
  follow: '👤',
  chat: '💬',
  member: '👋',
  like: '❤️',
  system: '⚡',
};

export class EventLog {
  constructor() {
    this.container = document.getElementById('eventLog');
    this.maxItems = 100;
    this.items = [];
  }

  addEvent(event) {
    // Remove empty state
    const emptyEl = this.container.querySelector('.event-log__empty');
    if (emptyEl) emptyEl.remove();

    const item = this._createEventItem(event);
    this.container.prepend(item);
    this.items.unshift(event);

    // Limit items
    if (this.items.length > this.maxItems) {
      this.items.pop();
      const last = this.container.lastElementChild;
      if (last) last.remove();
    }

    /* Disabled DB logging to prevent SQLITE_FULL error
    window.api.logSession({
      username: event.username || 'system',
      event_type: event.type,
      event_data: event,
    }).catch(() => {});
    */
  }

  _createEventItem(event) {
    const div = document.createElement('div');
    div.className = `event-item event-item--${event.type}`;

    const icon = EVENT_ICONS[event.type] || '📌';
    const time = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });

    let text = '';
    switch (event.type) {
      case 'gift':
        text = `mengirim ${event.giftName || 'gift'}`;
        break;
      case 'follow':
        text = 'mulai mengikuti';
        break;
      case 'chat':
        text = event.comment || '';
        break;
      case 'member':
        text = 'bergabung';
        break;
      case 'like':
        text = `liked (${event.likeCount || 1})`;
        break;
      default:
        text = event.text || '';
    }

    div.innerHTML = `
      <span class="event-item__icon">${icon}</span>
      <div class="event-item__content">
        <span class="event-item__username">${event.username || 'unknown'}</span>
        <span class="event-item__text">${text}</span>
      </div>
      <span class="event-item__time">${time}</span>
    `;

    return div;
  }

  clear() {
    this.container.innerHTML = `
      <div class="event-log__empty">
        <span>🌙</span>
        <p>Log dibersihkan.</p>
      </div>
    `;
    this.items = [];
    window.api.clearSessions().catch(() => {});
  }
}
