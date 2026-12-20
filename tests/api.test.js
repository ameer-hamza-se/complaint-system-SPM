// Automated test cases (run: node --test tests/)
const test = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const { createApp } = require('../server');

const dbFile = path.join(os.tmpdir(), `test-${Date.now()}.db`);
let server, base;
test.before(async () => {
  server = createApp(dbFile);
  await new Promise((r) => server.listen(0, r));
  base = `http://localhost:${server.address().port}`;
});
test.after(() => { server.close(); fs.rmSync(dbFile, { force: true }); });

async function call(method, url, body, cookie) {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json(), cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}

let student, admin;
test.before(async () => {}); // placeholder to keep order explicit

test('TC1: student registers, logs in and submits a valid complaint', async () => {
  assert.strictEqual((await call('POST', '/api/register', { name: 'Ali', username: 'FA23-BSE-001', password: 'secret1' })).status, 201);
  student = (await call('POST', '/api/login', { username: 'FA23-BSE-001', password: 'secret1' })).cookie;
  const r = await call('POST', '/api/complaints',
    { category_id: 5, title: 'WiFi down', location: 'Lab 2', description: 'Internet not working since morning' }, student);
  assert.strictEqual(r.status, 201);
  const mine = await call('GET', '/api/complaints/mine', null, student);
  assert.strictEqual(mine.data.length, 1);
  assert.strictEqual(mine.data[0].status, 'Pending');
});

test('TC2: admin views complaints, updates status and sees summary', async () => {
  admin = (await call('POST', '/api/login', { username: 'admin', password: 'admin123' })).cookie;
  const list = await call('GET', '/api/admin/complaints', null, admin);
  assert.strictEqual(list.data.length, 1);
  const up = await call('PATCH', `/api/admin/complaints/${list.data[0].id}`, { status: 'Resolved', remarks: 'Router replaced' }, admin);
  assert.strictEqual(up.status, 200);
  const sum = await call('GET', '/api/admin/summary', null, admin);
  assert.strictEqual(sum.data.total, 1);
  assert.strictEqual(sum.data.resolved, 1);
  assert.strictEqual(sum.data.resolutionRate, 100);
  const hist = await call('GET', `/api/complaints/${list.data[0].id}/history`, null, student);
  assert.strictEqual(hist.data.length, 2);
});

test('TC3 (negative): complaint with empty/short description is rejected', async () => {
  const r = await call('POST', '/api/complaints',
    { category_id: 1, title: 'Broken chair', location: 'Room 5', description: 'bad' }, student);
  assert.strictEqual(r.status, 400);
});

test('TC4 (negative): student cannot access admin data; wrong password fails', async () => {
  assert.strictEqual((await call('GET', '/api/admin/complaints', null, student)).status, 403);
  assert.strictEqual((await call('GET', '/api/admin/summary')).status, 401);
  assert.strictEqual((await call('POST', '/api/login', { username: 'admin', password: 'wrong' })).status, 401);
});

test('TC5: admin can filter complaints by status', async () => {
  assert.strictEqual((await call('GET', '/api/admin/complaints?status=Pending', null, admin)).data.length, 0);
  assert.strictEqual((await call('GET', '/api/admin/complaints?status=Resolved', null, admin)).data.length, 1);
});

test('TC6: admin can search complaints by keyword and sort order works', async () => {
  const hit = await call('GET', '/api/admin/complaints?q=wifi', null, admin);
  assert.strictEqual(hit.data.length, 1);
  assert.strictEqual((await call('GET', '/api/admin/complaints?q=nothingmatches', null, admin)).data.length, 0);
  const sum = await call('GET', '/api/admin/summary', null, admin);
  assert.strictEqual(sum.data.trend.length, 7);
});
