function runMigrations(db) {
  // Create all tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS tarot_cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      image_path TEXT,
      meaning TEXT NOT NULL,
      category TEXT DEFAULT 'general',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS avatar_videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      is_active INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tts_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      voice_type TEXT DEFAULT 'female',
      speed REAL DEFAULT 1.0,
      pitch REAL DEFAULT 1.0,
      volume REAL DEFAULT 1.0
    );

    CREATE TABLE IF NOT EXISTS gift_mapping (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gift_name TEXT,
      coin_value INTEGER DEFAULT 0,
      action_type TEXT NOT NULL DEFAULT 'tarot_single',
      custom_response TEXT,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS speak_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      template_text TEXT NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sound_effects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      event_type TEXT NOT NULL,
      volume REAL DEFAULT 1.0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      event_type TEXT NOT NULL,
      event_data TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS custom_interactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      trigger_value TEXT,
      actions TEXT NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // ─── CHECK IF INITIAL SEED IS DONE ───
  const isInitialized = db.prepare('SELECT value FROM app_settings WHERE key = ?').get('db_initialized');
  
  if (!isInitialized) {
    console.log('[DB] Seeding default data for the first time...');

    // Insert default TTS settings
    db.prepare('INSERT OR IGNORE INTO tts_settings (id, voice_type, speed, pitch, volume) VALUES (1, ?, ?, ?, ?)')
      .run('female', 1.0, 1.0, 1.0);

    // Insert default speak templates
    const insertTemplate = db.prepare('INSERT INTO speak_templates (event_type, template_text) VALUES (?, ?)');
    const defaultTemplates = [
      ['gift_tarot', 'Halo {username}, terima kasih atas gift nya! Aku akan bacakan tarot kamu sekarang.'],
      ['card_reveal_1', 'Kartu pertama, Tarot Percintaan. Kartunya adalah {card_name}. {card_meaning}'],
      ['card_reveal_2', 'Kartu kedua, Perasaan Dia. Kartunya adalah {card_name}. {card_meaning}'],
      ['card_reveal_3', 'Kartu ketiga, Hambatan dan Pendukung. Kartunya adalah {card_name}. {card_meaning}'],
      ['card_reveal_4', 'Kartu keempat, Potensi Jodoh. Kartunya adalah {card_name}. {card_meaning}'],
      ['new_follower', 'Terima kasih sudah follow, {username}! Semoga harimu menyenangkan.'],
      ['welcome', 'Selamat datang di sesi tarot live! Kirim gift untuk membuka kartu tarot kamu.'],
      ['idle', 'Yuk tanya tarot! Cek asmara, karir, atau perasaan dia hari ini.'],
      ['idle', 'Jangan lupa tap-tap layar dan share ya teman-teman. Ramai itu seru!'],
      ['idle', 'Bagi yang mau diramal, langsung kirim gift mawar atau apapun ya.'],
      ['idle', 'Konsultasi tarot hari ini dibuka. Silakan yang mau tanya-tanya.'],
      ['gift_thanks', 'Wah, terima kasih {username} atas gift {gift_name} nya! Kamu baik banget.'],
    ];
    for (const [evt, text] of defaultTemplates) insertTemplate.run(evt, text);

    // Insert default gift mappings
    const insertGift = db.prepare('INSERT INTO gift_mapping (gift_name, coin_value, action_type, custom_response) VALUES (?, ?, ?, ?)');
    const defaultGifts = [
      ['Rose', 1, 'tarot_single', 'Cinta kamu sedang berkembang seperti mawar yang indah.'],
      ['TikTok', 1, 'tarot_single', null],
      ['Finger Heart', 5, 'tarot_full', null],
      ['GG', 1, 'custom_response', 'GG! Semangat terus ya {username}!'],
      ['Lion', 50, 'tarot_full', 'Wah lion! Terima kasih banyak {username}! Ini bacaan spesial untukmu.'],
      ['Universe', 100, 'tarot_full', 'Ya ampun, Universe! {username} kamu luar biasa! Ini bacaan tarot premium spesial.'],
    ];
    for (const [name, coins, action, resp] of defaultGifts) insertGift.run(name, coins, action, resp);

    // Insert default tarot cards
    const insertCard = db.prepare('INSERT INTO tarot_cards (name, meaning, category) VALUES (?, ?, ?)');
    const defaultCards = [
      ['The Lovers', 'Hubungan cinta kamu sedang di puncak keharmonisan. Ada koneksi yang sangat kuat antara kamu dan pasangan.', 'percintaan'],
      ['The Empress', 'Kesuburan dan kelimpahan dalam cinta. Hubungan kamu akan berkembang ke tahap yang lebih serius.', 'percintaan'],
      ['The Star', 'Harapan baru dalam percintaan. Jika kamu sedang sendiri, cinta baru akan segera datang.', 'percintaan'],
      ['The Moon', 'Ada hal yang tersembunyi dalam hubungan. Percaya pada intuisimu dan jangan abaikan perasaan.', 'percintaan'],
      ['The Sun', 'Kebahagiaan dan kehangatan dalam cinta. Hubungan kamu akan penuh sukacita.', 'percintaan'],
      ['Two of Cups', 'Koneksi emosional yang mendalam. Kamu dan pasangan saling melengkapi dengan sempurna.', 'perasaan'],
      ['Knight of Cups', 'Dia memikirkan kamu dengan penuh romantis. Ada perasaan cinta yang tulus dari dia.', 'perasaan'],
      ['Queen of Cups', 'Perasaan dia sangat dalam dan intuitif. Dia sangat peduli padamu.', 'perasaan'],
      ['Ace of Cups', 'Perasaan baru mulai berkembang. Ada cinta yang tulus dan murni dari dia untukmu.', 'perasaan'],
      ['Ten of Cups', 'Dia membayangkan masa depan bahagia bersamamu. Keluarga dan keharmonisan.', 'perasaan'],
      ['The Tower', 'Ada perubahan besar yang akan datang. Tapi ini diperlukan untuk pertumbuhan hubungan.', 'hambatan'],
      ['Five of Swords', 'Konflik dan perdebatan mungkin terjadi. Belajar untuk kompromi dan saling mendengarkan.', 'hambatan'],
      ['The Chariot', 'Determinasi dan kekuatan mendukung hubunganmu. Kamu punya kekuatan untuk melewati rintangan.', 'hambatan'],
      ['Strength', 'Keberanian dan kesabaran adalah kunci. Kamu memiliki kekuatan inner yang luar biasa.', 'hambatan'],
      ['Three of Swords', 'Mungkin ada rasa sakit hati yang perlu disembuhkan dulu sebelum melangkah maju.', 'hambatan'],
      ['The Wheel of Fortune', 'Takdir mendukung hubungan ini. Ada potensi jodoh yang sangat kuat di sini.', 'jodoh'],
      ['The World', 'Hubungan yang lengkap dan sempurna. Kamu dan dia memang ditakdirkan bersama.', 'jodoh'],
      ['Temperance', 'Keseimbangan dan kesabaran akan membawa kamu ke jodoh yang tepat.', 'jodoh'],
      ['Justice', 'Karma baik akan membawa jodoh yang tepat. Apa yang kamu tabur, itulah yang akan kamu tuai.', 'jodoh'],
      ['Six of Cups', 'Ada kemungkinan jodoh dari masa lalu. Cinta lama mungkin bersemi kembali.', 'jodoh'],
    ];
    for (const [name, meaning, cat] of defaultCards) insertCard.run(name, meaning, cat);

    // Mark as seeded
    db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?)').run('db_initialized', 'true');
    console.log('[DB] Seeding complete.');
  }

  // ─── RUN OTHER MIGRATIONS (Column additions, etc.) ───
  try {
    const tableInfo = db.prepare("PRAGMA table_info(gift_mapping)").all();
    const giftNameCol = tableInfo.find(c => c.name === 'gift_name');
    if (giftNameCol && giftNameCol.notnull === 1) {
      console.log('[DB] Migrating gift_mapping to allow NULL gift_name...');
      db.transaction(() => {
        db.prepare('ALTER TABLE gift_mapping RENAME TO gift_mapping_old').run();
        db.prepare(`
          CREATE TABLE gift_mapping (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            gift_name TEXT,
            coin_value INTEGER DEFAULT 0,
            action_type TEXT NOT NULL DEFAULT 'tarot_single',
            custom_response TEXT,
            is_active INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `).run();
        db.prepare(`
          INSERT INTO gift_mapping (id, gift_name, coin_value, action_type, custom_response, is_active, created_at)
          SELECT id, gift_name, coin_value, action_type, custom_response, is_active, created_at FROM gift_mapping_old
        `).run();
        db.prepare('DROP TABLE gift_mapping_old').run();
      })();
    }
  } catch (err) { console.error('[DB] Migration failed:', err); }

  // ─── CRITICAL CLEANUP ───
  try {
    db.prepare('DELETE FROM user_sessions').run();
    db.prepare('VACUUM').run();
  } catch (err) {}

  console.log('[DB] Migrations complete');
}

module.exports = { runMigrations };
