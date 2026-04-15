class SpeakTemplateRepo {
  constructor(db) {
    this.db = db;
    this.stmts = {
      getAll: db.prepare('SELECT * FROM speak_templates ORDER BY event_type, id DESC'),
      getById: db.prepare('SELECT * FROM speak_templates WHERE id = ?'),
      getByEvent: db.prepare('SELECT * FROM speak_templates WHERE event_type = ? AND is_active = 1 ORDER BY id DESC'),
      create: db.prepare('INSERT INTO speak_templates (event_type, template_text, is_active) VALUES (@event_type, @template_text, @is_active)'),
      update: db.prepare('UPDATE speak_templates SET event_type = @event_type, template_text = @template_text, is_active = @is_active WHERE id = @id'),
      delete: db.prepare('DELETE FROM speak_templates WHERE id = ?'),
    };
  }

  getAll() { return this.stmts.getAll.all(); }
  getById(id) { return this.stmts.getById.get(id); }
  getByEvent(eventType) { return this.stmts.getByEvent.all(eventType); }

  getRandomByEvent(eventType) {
    const templates = this.getByEvent(eventType);
    if (templates.length === 0) return null;
    return templates[Math.floor(Math.random() * templates.length)];
  }

  create(tpl) {
    const info = this.stmts.create.run({ ...tpl, is_active: tpl.is_active ?? 1 });
    return { id: info.lastInsertRowid, ...tpl };
  }

  update(id, tpl) {
    const existing = this.getById(id);
    if (!existing) throw new Error(`Template with ID ${id} not found`);
    this.stmts.update.run({ ...existing, ...tpl, id });
    return this.getById(id);
  }

  delete(id) { return this.stmts.delete.run(id); }
}

module.exports = { SpeakTemplateRepo };
