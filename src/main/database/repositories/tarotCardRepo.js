class TarotCardRepo {
  constructor(db) {
    this.db = db;
    this.stmts = {
      getAll: db.prepare('SELECT * FROM tarot_cards ORDER BY category, name'),
      getById: db.prepare('SELECT * FROM tarot_cards WHERE id = ?'),
      getRandom: db.prepare('SELECT * FROM tarot_cards ORDER BY RANDOM() LIMIT ?'),
      getByCategory: db.prepare('SELECT * FROM tarot_cards WHERE category = ? ORDER BY RANDOM() LIMIT 1'),
      create: db.prepare('INSERT INTO tarot_cards (name, image_path, meaning, category) VALUES (@name, @image_path, @meaning, @category)'),
      update: db.prepare('UPDATE tarot_cards SET name = @name, image_path = @image_path, meaning = @meaning, category = @category WHERE id = @id'),
      delete: db.prepare('DELETE FROM tarot_cards WHERE id = ?'),
      deleteAll: db.prepare('DELETE FROM tarot_cards'),
    };
  }

  getAll() { return this.stmts.getAll.all(); }
  getById(id) { return this.stmts.getById.get(id); }
  getRandom(count) { return this.stmts.getRandom.all(count); }
  getByCategory(category) { return this.stmts.getByCategory.get(category); }
  deleteAll() { return this.stmts.deleteAll.run(); }

  getSpread() {
    // Get one card from each category for the 4-card spread
    const categories = ['percintaan', 'perasaan', 'hambatan', 'jodoh'];
    const cards = [];
    for (const cat of categories) {
      const card = this.getByCategory(cat);
      if (card) cards.push(card);
    }
    // If we don't have all 4 categories, fill with random
    if (cards.length < 4) {
      const needed = 4 - cards.length;
      const existingIds = cards.map(c => c.id);
      const extras = this.db.prepare(
        `SELECT * FROM tarot_cards WHERE id NOT IN (${existingIds.join(',') || 0}) ORDER BY RANDOM() LIMIT ?`
      ).all(needed);
      cards.push(...extras);
    }
    return cards;
  }

  create(card) {
    const info = this.stmts.create.run(card);
    return { id: info.lastInsertRowid, ...card };
  }

  update(id, card) {
    const existing = this.getById(id);
    if (!existing) throw new Error(`Tarot card with ID ${id} not found`);
    this.stmts.update.run({ ...existing, ...card, id });
    return this.getById(id);
  }

  delete(id) {
    return this.stmts.delete.run(id);
  }
}

module.exports = { TarotCardRepo };
