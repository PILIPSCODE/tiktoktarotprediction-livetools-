const Database = require('better-sqlite3');
const path = require('path');
const os = require('os');

// Updated path to match main.js output:
// C:\Users\acer\AppData\Roaming\Tarot TikTok Live\tarot-data\tarot.db
const dataDir = path.join(os.homedir(), 'AppData', 'Roaming', 'Tarot TikTok Live', 'tarot-data');
const dbPath = path.join(dataDir, 'tarot.db');

console.log('Checking database at:', dbPath);

try {
  const db = new Database(dbPath, { readonly: true });
  
  const templates = db.prepare("SELECT * FROM speak_templates WHERE event_type = 'idle'").all();
  console.log('\n--- Idle Speak Templates ---');
  if (templates.length === 0) {
    console.log('WARNING: No idle templates found!');
  } else {
    console.table(templates);
  }

  const tts = db.prepare('SELECT * FROM tts_settings LIMIT 1').get();
  console.log('\n--- TTS Settings ---');
  console.log(tts);

  db.close();
} catch (err) {
  console.error('Error reading DB:', err.message);
}
