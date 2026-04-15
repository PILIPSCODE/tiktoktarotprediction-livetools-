class SoundEffectRepo {
  constructor(db) {
    this.db = db;
    this.stmts = {
      getAll: db.prepare('SELECT * FROM sound_effects ORDER BY event_type, name'),
      getById: db.prepare('SELECT * FROM sound_effects WHERE id = ?'),
      getByEvent: db.prepare('SELECT * FROM sound_effects WHERE event_type = ?'),
      create: db.prepare('INSERT INTO sound_effects (name, file_path, event_type, volume) VALUES (@name, @file_path, @event_type, @volume)'),
      update: db.prepare('UPDATE sound_effects SET name = @name, file_path = @file_path, event_type = @event_type, volume = @volume WHERE id = @id'),
      delete: db.prepare('DELETE FROM sound_effects WHERE id = ?'),
    };
  }

  getAll() { return this.stmts.getAll.all(); }
  getById(id) { return this.stmts.getById.get(id); }
  getByEvent(eventType) { return this.stmts.getByEvent.all(eventType); }

  create(sfx) {
    const info = this.stmts.create.run({ ...sfx, volume: sfx.volume ?? 1.0 });
    return { id: info.lastInsertRowid, ...sfx };
  }

  update(id, sfx) {
    const existing = this.getById(id);
    if (!existing) throw new Error(`Sound effect with ID ${id} not found`);
    this.stmts.update.run({ ...existing, ...sfx, id });
    return this.getById(id);
  }

  delete(id) { return this.stmts.delete.run(id); }
}

module.exports = { SoundEffectRepo };
