import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import express from 'express';
import cookieParser from 'cookie-parser';

const testDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atelier-vecteur-tasks-test-'));
process.env.DATA_DIR = testDataDir;
process.env.ADMIN_EMAIL = 'task-admin@example.test';
process.env.ADMIN_PASSWORD = 'Test-Admin-Only-12345';

const [{ db, initDatabase }, auth, { adminRouter }, { clientRouter }] = await Promise.all([
  import('../server/db/database.ts'),
  import('../server/auth.ts'),
  import('../server/routes/adminRoutes.ts'),
  import('../server/routes/clientRoutes.ts'),
]);
let server: http.Server;
let base = '';
let adminCookie = '';
let clientCookie = '';
let orderId = 0;

before(async () => {
  initDatabase();
  const now = new Date().toISOString();
  const adminId = Number(db.prepare(`INSERT INTO users(email,password_hash,full_name,role,created_at) VALUES(?,?,?,'admin',?)`)
    .run('task-admin@example.test', auth.hashPassword('Test-Admin-Only-12345'), 'Task Admin', now).lastInsertRowid);
  const clientId = Number(db.prepare(`INSERT INTO users(email,password_hash,full_name,role,created_at) VALUES(?,?,?,'client',?)`)
    .run('task-client@example.test', auth.hashPassword('Client-Password-12345'), 'Task Client', now).lastInsertRowid);
  db.exec('PRAGMA foreign_keys = OFF');
  orderId = Number(db.prepare(`INSERT INTO orders(reference,user_id,quote_id,configuration_id,project_name,config_snapshot_json,amount,created_at,updated_at)
    VALUES('TASK-TEST-ORDER',?,1,1,'Test Project',?,100,?,?)`)
    .run(clientId, JSON.stringify({ company: { email: 'task-client@example.test', contactName: 'Task Client' } }), now, now).lastInsertRowid);
  db.exec('PRAGMA foreign_keys = ON');
  adminCookie = `${auth.SESSION_COOKIE_NAME}=${auth.createSession(adminId).token}`;
  clientCookie = `${auth.SESSION_COOKIE_NAME}=${auth.createSession(clientId).token}`;

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use(auth.attachUser);
  app.use('/api/client', clientRouter);
  app.use('/api/admin', adminRouter);
  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port');
  base = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server?.listening) await new Promise<void>((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
  db.close();
  fs.rmSync(testDataDir, { recursive: true, force: true });
});

test('consultation requests stay pending until reviewed and are scoped to the client', async () => {
  const past = await fetch(`${base}/api/client/consultation-requests`, {
    method: 'POST', headers: { cookie: clientCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ requestedAt: new Date(Date.now() - 60000).toISOString(), message: 'Test' }),
  });
  assert.equal(past.status, 400);

  const requestedAt = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
  const create = await fetch(`${base}/api/client/consultation-requests`, {
    method: 'POST', headers: { cookie: clientCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ requestedAt, message: 'Échange sur mon site' }),
  });
  assert.equal(create.status, 201);
  const created = await create.json() as { request: { id: number; status: string } };
  assert.equal(created.request.status, 'pending');

  const dashboardResponse = await fetch(`${base}/api/client/dashboard`, { headers: { cookie: clientCookie } });
  const dashboard = await dashboardResponse.json() as { consultationRequests: Array<{ id: number; status: string; adminNote: string }> };
  assert.equal(dashboard.consultationRequests.length, 1);
  assert.equal(dashboard.consultationRequests[0].status, 'pending');

  const adminListResponse = await fetch(`${base}/api/admin/consultation-requests`, { headers: { cookie: adminCookie } });
  const adminList = await adminListResponse.json() as { requests: Array<{ id: number }> };
  assert.equal(adminList.requests[0].id, created.request.id);
  const reviewed = await fetch(`${base}/api/admin/consultation-requests/${created.request.id}`, {
    method: 'PUT', headers: { cookie: adminCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ status: 'reviewed', adminNote: 'Merci, nous allons vous répondre.' }),
  });
  assert.equal(reviewed.status, 200);
  const updatedDashboardResponse = await fetch(`${base}/api/client/dashboard`, { headers: { cookie: clientCookie } });
  const updatedDashboard = await updatedDashboardResponse.json() as { consultationRequests: Array<{ status: string; adminNote: string }> };
  assert.equal(updatedDashboard.consultationRequests[0].status, 'reviewed');
  assert.equal(updatedDashboard.consultationRequests[0].adminNote, 'Merci, nous allons vous répondre.');
});

test('admin tasks can be shared explicitly and are isolated to the related client', async () => {
  const denied = await fetch(`${base}/api/admin/project-tasks`);
  assert.equal(denied.status, 401);

  const create = await fetch(`${base}/api/admin/project-tasks`, {
    method: 'POST',
    headers: { cookie: adminCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ orderId, title: 'Partager une étape', description: 'Visible au client', dueDate: '2026-12-15', visibleToClient: true }),
  });
  assert.equal(create.status, 201);
  const created = await create.json() as { task: { id: number; visibleToClient: boolean } };
  assert.equal(created.task.visibleToClient, true);

  const privateTask = await fetch(`${base}/api/admin/project-tasks`, {
    method: 'POST',
    headers: { cookie: adminCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ orderId, title: 'Note strictement interne', description: '', dueDate: '', visibleToClient: false }),
  });
  assert.equal(privateTask.status, 201);

  const invalidDate = await fetch(`${base}/api/admin/project-tasks`, {
    method: 'POST',
    headers: { cookie: adminCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ orderId, title: 'Date invalide', dueDate: '2026-02-31' }),
  });
  assert.equal(invalidDate.status, 400);

  const dashboardResponse = await fetch(`${base}/api/client/dashboard`, { headers: { cookie: clientCookie } });
  assert.equal(dashboardResponse.status, 200);
  const dashboard = await dashboardResponse.json() as { projectTasks: Array<{ id: number; title: string }> };
  assert.equal(dashboard.projectTasks.length, 1);
  assert.equal(dashboard.projectTasks[0].id, created.task.id);
  assert.equal(dashboard.projectTasks[0].title, 'Partager une étape');
});
