import { createApp } from './app.js';
import { config, assertProductionConfig } from './config.js';
import { startSweeper } from './services/tempfiles.js';
import { detectEngines } from './services/engines.js';
import { getPool } from './database/db.js';
import { migrate } from './database/migrate.js';

assertProductionConfig();
if (getPool()) await migrate().catch((e) => { console.error('Migration failed:', e.message); process.exit(1); });
else console.warn('DATABASE_URL not set: admin panel & usage stats disabled; PDF tools still work.');
startSweeper();
console.log('Engines:', detectEngines());
createApp().listen(config.port, () => console.log(`Global PDF Tools API on :${config.port} (${config.env})`));
