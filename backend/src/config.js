import 'dotenv/config';

const int = (v, d) => (Number.isFinite(+v) && v !== '' && v !== undefined ? +v : d);
const env = process.env;

export const config = {
  env: env.NODE_ENV || 'development',
  port: int(env.PORT, 8080),
  databaseUrl: env.DATABASE_URL || '',
  jwtSecret: env.JWT_SECRET || '',
  corsOrigins: (env.CORS_ORIGINS || '').split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, '')).filter(Boolean),
  maxUploadMb: int(env.MAX_UPLOAD_MB, 50),
  jobTimeoutSec: int(env.JOB_TIMEOUT_SEC, 120),
  tmpDir: env.TMP_DIR || '',
  sofficeBin: env.SOFFICE_BIN || 'soffice',
  qpdfBin: env.QPDF_BIN || 'qpdf',
  gsBin: env.GS_BIN || 'gs',
  pythonBin: env.PYTHON_BIN || 'python3',
  ai: { provider: env.AI_PROVIDER || '', apiKey: env.AI_API_KEY || '', model: env.AI_MODEL || '' },
  trustProxy: env.TRUST_PROXY === '1',
  uploadsDir: env.UPLOADS_DIR || 'uploads' // only admin logo is stored here
};

export function assertProductionConfig() {
  if (config.env !== 'production') return;
  const missing = [];
  // DATABASE_URL is optional: without it the PDF tools run and the admin panel is disabled.
  if (config.databaseUrl && (!config.jwtSecret || config.jwtSecret.length < 32)) missing.push('JWT_SECRET (min 32 chars)');
  if (missing.length) { console.error(`Missing required config: ${missing.join(', ')}`); process.exit(1); }
}
