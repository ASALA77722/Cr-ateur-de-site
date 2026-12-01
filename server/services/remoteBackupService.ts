import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.env.DATA_DIR?.trim() || path.join(process.cwd(), 'data'));
const UPLOADS_DIR = path.resolve(process.env.UPLOADS_DIR?.trim() || path.join(process.cwd(), 'uploads'));
const BUCKET = (process.env.SUPABASE_BACKUP_BUCKET || 'atelier-private-backups').trim();
const BACKUP_INTERVAL_MS = 60_000;
let privateBucketReady = false;
const uploadedFileSignatures = new Map<string, string>();

function configuration() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url && !key) return null;
  if (!url || !key) throw new Error('Sauvegarde Supabase incomplète : définir SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY ensemble.');
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.supabase.co')) {
    throw new Error('SUPABASE_URL doit être l’URL HTTPS du projet Supabase.');
  }
  if (!/^[a-zA-Z0-9_-]{3,100}$/.test(BUCKET)) throw new Error('Nom de bucket Supabase invalide.');
  return { url, key };
}

function headers(key: string, json = false): Record<string, string> {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    ...(json ? { 'Content-Type': 'application/json' } : {}),
  };
}

async function ensurePrivateBucket(url: string, key: string): Promise<void> {
  const endpoint = `${url}/storage/v1/bucket/${encodeURIComponent(BUCKET)}`;
  const check = await fetch(endpoint, { headers: headers(key) });
  if (check.ok) {
    const bucket = await check.json() as { public?: boolean };
    if (bucket.public) throw new Error(`Le bucket ${BUCKET} est public. Configure un bucket privé pour les sauvegardes.`);
    return;
  }
  if (check.status !== 404) throw new Error(`Vérification du bucket Supabase impossible (${check.status}).`);
  const create = await fetch(`${url}/storage/v1/bucket`, {
    method: 'POST', headers: headers(key, true),
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false, file_size_limit: 52_428_800 }),
  });
  if (!create.ok && create.status !== 409) {
    const detail = await create.text().catch(() => '');
    throw new Error(`Création du bucket privé impossible (${create.status})${detail ? `: ${detail.slice(0, 300)}` : ''}.`);
  }
}

async function uploadObject(url: string, key: string, objectPath: string, body: Buffer): Promise<void> {
  const endpoint = `${url}/storage/v1/object/${encodeURIComponent(BUCKET)}/${objectPath.split('/').map(encodeURIComponent).join('/')}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { ...headers(key), 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' },
    body: new Blob([body as unknown as BlobPart]),
  });
  if (!response.ok) throw new Error(`Sauvegarde Supabase échouée (${response.status}) pour ${objectPath}.`);
}

async function downloadObject(url: string, key: string, objectPath: string): Promise<Buffer | null> {
  const endpoint = `${url}/storage/v1/object/${encodeURIComponent(BUCKET)}/${objectPath.split('/').map(encodeURIComponent).join('/')}`;
  const response = await fetch(endpoint, { headers: headers(key) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Restauration Supabase échouée (${response.status}) pour ${objectPath}.`);
  return Buffer.from(await response.arrayBuffer());
}

async function listUploadedObjects(url: string, key: string): Promise<string[]> {
  const pageSize = 1000;
  const names: string[] = [];
  for (let offset = 0; offset < 1_000_000; offset += pageSize) {
    const response = await fetch(`${url}/storage/v1/object/list/${encodeURIComponent(BUCKET)}`, {
      method: 'POST', headers: headers(key, true),
      body: JSON.stringify({ prefix: 'uploads', limit: pageSize, offset, sortBy: { column: 'name', order: 'asc' } }),
    });
    if (!response.ok) throw new Error(`Lecture des fichiers sauvegardés impossible (${response.status}).`);
    const rows = await response.json() as Array<{ name?: string; id?: string | null }>;
    names.push(...rows.filter((row) => row.name && row.id !== null).map((row) => row.name!));
    if (rows.length < pageSize) return names;
  }
  throw new Error('Trop de fichiers dans le bucket pour une restauration sûre; réduire le volume ou restaurer par lots.');
}

/** Restore the last private snapshot before importing/opening the local SQLite database. */
export async function restoreRemoteState(): Promise<'disabled' | 'no-snapshot' | 'restored'> {
  const config = configuration();
  if (!config) return 'disabled';
  if (!privateBucketReady) {
    await ensurePrivateBucket(config.url, config.key);
    privateBucketReady = true;
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const dbSnapshot = await downloadObject(config.url, config.key, 'runtime/platform.sqlite');
  if (!dbSnapshot) return 'no-snapshot';
  if (dbSnapshot.length < 16 || dbSnapshot.subarray(0, 16).toString('ascii') !== 'SQLite format 3\0') {
    throw new Error('La sauvegarde distante SQLite est invalide; démarrage annulé pour protéger les données.');
  }

  const tempPath = path.join(DATA_DIR, `.restore-${crypto.randomUUID()}.sqlite`);
  fs.writeFileSync(tempPath, dbSnapshot, { mode: 0o600 });
  try {
    const check = new DatabaseSync(tempPath, { readOnly: true });
    const integrity = check.prepare('PRAGMA integrity_check').get() as { integrity_check?: string } | undefined;
    check.close();
    if (integrity?.integrity_check !== 'ok') throw new Error('La sauvegarde SQLite ne passe pas le contrôle d’intégrité.');
    const dbPath = path.join(DATA_DIR, 'platform.sqlite');
    for (const suffix of ['', '-wal', '-shm', '-journal']) {
      const current = `${dbPath}${suffix}`;
      if (fs.existsSync(current)) fs.rmSync(current, { force: true });
    }
    fs.renameSync(tempPath, dbPath);
  } finally {
    if (fs.existsSync(tempPath)) fs.rmSync(tempPath, { force: true });
  }

  const uploadedFiles = await listUploadedObjects(config.url, config.key);
  for (const name of uploadedFiles) {
    if (!/^[a-zA-Z0-9._-]{1,180}$/.test(name)) continue;
    const file = await downloadObject(config.url, config.key, `uploads/${name}`);
    if (file) {
      const localPath = path.join(UPLOADS_DIR, name);
      fs.writeFileSync(localPath, file, { mode: 0o600 });
      const stat = fs.statSync(localPath);
      uploadedFileSignatures.set(name, `${stat.size}:${stat.mtimeMs}`);
    }
  }
  return 'restored';
}

/** Store a consistent SQLite snapshot and all upload files in a private Supabase Storage bucket. */
export async function backupRemoteState(db: DatabaseSync): Promise<void> {
  const config = configuration();
  if (!config) return;
  if (!privateBucketReady) {
    await ensurePrivateBucket(config.url, config.key);
    privateBucketReady = true;
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  // Upload blobs first; update the database snapshot last so it never points to not-yet-backed-up files.
  for (const name of fs.readdirSync(UPLOADS_DIR)) {
    if (!/^[a-zA-Z0-9._-]{1,180}$/.test(name)) continue;
    const fullPath = path.join(UPLOADS_DIR, name);
    const stat = fs.statSync(fullPath);
    if (!stat.isFile()) continue;
    const signature = `${stat.size}:${stat.mtimeMs}`;
    if (uploadedFileSignatures.get(name) === signature) continue;
    await uploadObject(config.url, config.key, `uploads/${name}`, fs.readFileSync(fullPath));
    uploadedFileSignatures.set(name, signature);
  }

  const tempPath = path.join(DATA_DIR, `.backup-${crypto.randomUUID()}.sqlite`);
  try {
    db.exec(`VACUUM INTO '${tempPath.replace(/'/g, "''")}'`);
    const snapshot = fs.readFileSync(tempPath);
    await uploadObject(config.url, config.key, 'runtime/platform.sqlite', snapshot);
  } finally {
    if (fs.existsSync(tempPath)) fs.rmSync(tempPath, { force: true });
  }
}

export function startRemoteBackups(db: DatabaseSync): () => void {
  if (!configuration()) {
    console.warn('[Backup] Supabase non configuré : la base locale ne dispose pas de sauvegarde distante.');
    return () => undefined;
  }
  let busy = false;
  const run = async () => {
    if (busy) return;
    busy = true;
    try {
      await backupRemoteState(db);
      console.info('[Backup] Snapshot SQLite et fichiers envoyés au bucket privé Supabase.');
    } catch (error) {
      console.error('[Backup] Échec de sauvegarde distante :', error);
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(() => void run(), BACKUP_INTERVAL_MS);
  timer.unref();
  void run();
  return () => clearInterval(timer);
}
