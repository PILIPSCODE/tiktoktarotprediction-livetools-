class TtsSettingsRepo {
  constructor(db) {
    this.db = db;
    this.stmts = {
      get: db.prepare('SELECT * FROM tts_settings WHERE id = 1'),
      update: db.prepare('UPDATE tts_settings SET voice_type = @voice_type, speed = @speed, pitch = @pitch, volume = @volume WHERE id = 1'),
    };
  }

  get() { return this.stmts.get.get(); }

  update(settings) {
    this.stmts.update.run(settings);
    return this.get();
  }
}

module.exports = { TtsSettingsRepo };
