class AvatarRepo {
  constructor(db) {
    this.db = db;
    this.stmts = {
      getAll: db.prepare('SELECT * FROM avatar_videos ORDER BY created_at DESC'),
      getById: db.prepare('SELECT * FROM avatar_videos WHERE id = ?'),
      getActive: db.prepare('SELECT * FROM avatar_videos WHERE is_active = 1 LIMIT 1'),
      create: db.prepare('INSERT INTO avatar_videos (name, file_path, is_active) VALUES (@name, @file_path, @is_active)'),
      delete: db.prepare('DELETE FROM avatar_videos WHERE id = ?'),
      deactivateAll: db.prepare('UPDATE avatar_videos SET is_active = 0'),
      activate: db.prepare('UPDATE avatar_videos SET is_active = 1 WHERE id = ?'),
    };
  }

  getAll() { return this.stmts.getAll.all(); }
  getById(id) { return this.stmts.getById.get(id); }
  getActive() { return this.stmts.getActive.get(); }

  create(avatar) {
    const info = this.stmts.create.run({ ...avatar, is_active: avatar.is_active || 0 });
    return { id: info.lastInsertRowid, ...avatar };
  }

  setActive(id) {
    const txn = this.db.transaction(() => {
      this.stmts.deactivateAll.run();
      this.stmts.activate.run(id);
    });
    txn();
    return this.getById(id);
  }

  delete(id) {
    return this.stmts.delete.run(id);
  }
}

module.exports = { AvatarRepo };
