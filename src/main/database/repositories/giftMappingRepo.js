class GiftMappingRepo {
  constructor(db) {
    this.db = db;
    this.stmts = {
      getAll: db.prepare('SELECT * FROM gift_mapping ORDER BY coin_value ASC'),
      getById: db.prepare('SELECT * FROM gift_mapping WHERE id = ?'),
      getByName: db.prepare('SELECT * FROM gift_mapping WHERE gift_name = ? AND is_active = 1'),
      create: db.prepare('INSERT INTO gift_mapping (gift_name, coin_value, action_type, custom_response, is_active) VALUES (@gift_name, @coin_value, @action_type, @custom_response, @is_active)'),
      update: db.prepare('UPDATE gift_mapping SET gift_name = @gift_name, coin_value = @coin_value, action_type = @action_type, custom_response = @custom_response, is_active = @is_active WHERE id = @id'),
      delete: db.prepare('DELETE FROM gift_mapping WHERE id = ?'),
    };
  }

  getAll() { return this.stmts.getAll.all(); }
  getById(id) { return this.stmts.getById.get(id); }
  getByName(name) { return this.stmts.getByName.get(name); }

  create(mapping) {
    const info = this.stmts.create.run({ ...mapping, is_active: mapping.is_active ?? 1 });
    return { id: info.lastInsertRowid, ...mapping };
  }

  update(id, mapping) {
    const existing = this.getById(id);
    if (!existing) throw new Error(`Gift mapping with ID ${id} not found`);
    this.stmts.update.run({ ...existing, ...mapping, id });
    return this.getById(id);
  }

  delete(id) { return this.stmts.delete.run(id); }
}

module.exports = { GiftMappingRepo };
