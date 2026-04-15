class CustomInteractionRepo {
  constructor(db) {
    this.db = db;
    this.stmts = {
      getAll: db.prepare('SELECT * FROM custom_interactions ORDER BY created_at DESC'),
      getByType: db.prepare('SELECT * FROM custom_interactions WHERE event_type = ? AND is_active = 1'),
      getById: db.prepare('SELECT * FROM custom_interactions WHERE id = ?'),
      create: db.prepare('INSERT INTO custom_interactions (event_type, trigger_value, actions, is_active) VALUES (@event_type, @trigger_value, @actions, @is_active)'),
      update: db.prepare('UPDATE custom_interactions SET event_type = @event_type, trigger_value = @trigger_value, actions = @actions, is_active = @is_active WHERE id = @id'),
      delete: db.prepare('DELETE FROM custom_interactions WHERE id = ?'),
    };
  }

  getAll() {
    return this.stmts.getAll.all().map(row => ({
      ...row,
      actions: JSON.parse(row.actions)
    }));
  }

  getByType(type) {
    return this.stmts.getByType.all(type).map(row => ({
      ...row,
      actions: JSON.parse(row.actions)
    }));
  }

  getById(id) {
    const row = this.stmts.getById.get(id);
    if (row) {
      row.actions = JSON.parse(row.actions);
    }
    return row;
  }

  create(data) {
    const payload = {
      ...data,
      actions: JSON.stringify(data.actions),
      is_active: data.is_active ?? 1
    };
    const info = this.stmts.create.run(payload);
    return { id: info.lastInsertRowid, ...data };
  }

  update(id, data) {
    const existing = this.getById(id);
    if (!existing) throw new Error(`Interaction with ID ${id} not found`);
    
    const payload = {
      ...existing,
      ...data,
      id,
      actions: JSON.stringify(data.actions || existing.actions)
    };
    this.stmts.update.run(payload);
    return this.getById(id);
  }

  delete(id) {
    return this.stmts.delete.run(id);
  }
}

module.exports = { CustomInteractionRepo };
