class SessionRepo {
  constructor(db) {
    this.db = db;
    this.stmts = {
      getRecent: db.prepare('SELECT * FROM user_sessions ORDER BY created_at DESC LIMIT ?'),
      log: db.prepare('INSERT INTO user_sessions (username, event_type, event_data) VALUES (@username, @event_type, @event_data)'),
      clear: db.prepare('DELETE FROM user_sessions'),
    };
  }

  getRecent(limit = 50) { return this.stmts.getRecent.all(limit); }

  log(event) {
    const info = this.stmts.log.run({
      username: event.username,
      event_type: event.event_type,
      event_data: event.event_data ? JSON.stringify(event.event_data) : null,
    });
    return { id: info.lastInsertRowid };
  }

  clear() { return this.stmts.clear.run(); }
}

module.exports = { SessionRepo };
