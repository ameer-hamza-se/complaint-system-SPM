// Campus Complaint & Maintenance Management System - backend
// Plain Node.js (no external packages) + built-in SQLite. Needs Node 22+.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { openDb } = require('./db');

const CATEGORIES = ['Classroom', 'Laboratory', 'Furniture', 'Electricity', 'Internet'];
const STATUSES = ['Pending', 'In Progress', 'Resolved'];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };

function hashPassword(pw, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex');
}
function checkPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(pw, salt, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(test, 'hex'));
}

function createApp(dbPath) {
  const db = openDb(dbPath);
  const sessions = new Map(); // token -> user id

  // Seed categories and a default admin
  const insCat = db.prepare('INSERT OR IGNORE INTO categories (name) VALUES (?)');
  CATEGORIES.forEach((c) => insCat.run(c));
  if (!db.prepare("SELECT id FROM users WHERE role='admin'").get()) {
    db.prepare('INSERT INTO users (name, username, password_hash, role) VALUES (?,?,?,?)')
      .run('Administrator', 'admin', hashPassword('admin123'), 'admin');
  }

  const send = (res, code, data, headers = {}) => {
    res.writeHead(code, { 'Content-Type': 'application/json', ...headers });
    res.end(JSON.stringify(data));
  };
  const readBody = (req) => new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve(null); } });
  });
  const getUser = (req) => {
    const m = /sid=([a-f0-9]+)/.exec(req.headers.cookie || '');
    const id = m && sessions.get(m[1]);
    return id ? db.prepare('SELECT id, name, username, role FROM users WHERE id=?').get(id) : null;
  };
  const str = (v) => (typeof v === 'string' ? v.trim() : '');

  async function api(req, res, url) {
    const { pathname } = url;
    const method = req.method;
    const body = ['POST', 'PATCH'].includes(method) ? await readBody(req) : {};
    if (body === null) return send(res, 400, { error: 'Invalid JSON' });
    const user = getUser(req);
    const need = (role) => {
      if (!user) { send(res, 401, { error: 'Please log in' }); return false; }
      if (role && user.role !== role) { send(res, 403, { error: 'Access denied' }); return false; }
      return true;
    };

    // ---- Module 1: Authentication & roles ----
    if (method === 'POST' && pathname === '/api/register') {
      const name = str(body.name), username = str(body.username), password = str(body.password);
      if (!name || !username || password.length < 6)
        return send(res, 400, { error: 'Name, registration no. and a password of 6+ characters are required' });
      if (db.prepare('SELECT id FROM users WHERE username=?').get(username))
        return send(res, 409, { error: 'This registration no. is already registered' });
      db.prepare('INSERT INTO users (name, username, password_hash, role) VALUES (?,?,?,?)')
        .run(name, username, hashPassword(password), 'student');
      return send(res, 201, { ok: true });
    }
    if (method === 'POST' && pathname === '/api/login') {
      const row = db.prepare('SELECT * FROM users WHERE username=?').get(str(body.username));
      if (!row || !checkPassword(str(body.password), row.password_hash))
        return send(res, 401, { error: 'Invalid username or password' });
      const token = crypto.randomBytes(24).toString('hex');
      sessions.set(token, row.id);
      return send(res, 200, { id: row.id, name: row.name, username: row.username, role: row.role },
        { 'Set-Cookie': `sid=${token}; HttpOnly; Path=/; SameSite=Strict` });
    }
    if (method === 'POST' && pathname === '/api/logout') {
      const m = /sid=([a-f0-9]+)/.exec(req.headers.cookie || '');
      if (m) sessions.delete(m[1]);
      return send(res, 200, { ok: true }, { 'Set-Cookie': 'sid=; Max-Age=0; Path=/' });
    }
    if (method === 'GET' && pathname === '/api/me') {
      return user ? send(res, 200, user) : send(res, 401, { error: 'Not logged in' });
    }
    if (method === 'GET' && pathname === '/api/categories') {
      return send(res, 200, db.prepare('SELECT id, name FROM categories ORDER BY id').all());
    }

    // ---- Module 2: Complaint submission & tracking (student) ----
    if (method === 'POST' && pathname === '/api/complaints') {
      if (!need('student')) return;
      const title = str(body.title), description = str(body.description), location = str(body.location);
      const categoryId = Number(body.category_id);
      if (!title || !location) return send(res, 400, { error: 'Title and location are required' });
      if (description.length < 10) return send(res, 400, { error: 'Description must be at least 10 characters' });
      if (!db.prepare('SELECT id FROM categories WHERE id=?').get(categoryId))
        return send(res, 400, { error: 'Please choose a valid category' });
      const r = db.prepare(
        'INSERT INTO complaints (user_id, category_id, title, description, location) VALUES (?,?,?,?,?)'
      ).run(user.id, categoryId, title, description, location);
      db.prepare('INSERT INTO status_history (complaint_id, old_status, new_status, remarks) VALUES (?,?,?,?)')
        .run(r.lastInsertRowid, null, 'Pending', 'Complaint submitted');
      return send(res, 201, { id: Number(r.lastInsertRowid) });
    }
    if (method === 'GET' && pathname === '/api/complaints/mine') {
      if (!need('student')) return;
      return send(res, 200, db.prepare(`
        SELECT c.*, cat.name AS category FROM complaints c
        JOIN categories cat ON cat.id = c.category_id
        WHERE c.user_id = ? ORDER BY c.id DESC`).all(user.id));
    }
    // Extra feature 1: status history timeline (owner or admin)
    const hist = /^\/api\/complaints\/(\d+)\/history$/.exec(pathname);
    if (method === 'GET' && hist) {
      if (!need()) return;
      const c = db.prepare('SELECT user_id FROM complaints WHERE id=?').get(Number(hist[1]));
      if (!c) return send(res, 404, { error: 'Complaint not found' });
      if (user.role !== 'admin' && c.user_id !== user.id) return send(res, 403, { error: 'Access denied' });
      return send(res, 200, db.prepare(
        'SELECT old_status, new_status, remarks, changed_at FROM status_history WHERE complaint_id=? ORDER BY id'
      ).all(Number(hist[1])));
    }

    // ---- Module 3: Admin management & summary ----
    if (method === 'GET' && pathname === '/api/admin/complaints') {
      if (!need('admin')) return;
      // Extra feature 2: filter by status / category
      const status = url.searchParams.get('status') || '';
      const category = url.searchParams.get('category') || '';
      const q = (url.searchParams.get('q') || '').trim();
      const sort = url.searchParams.get('sort') === 'oldest' ? 'ASC' : 'DESC';
      let sql = `SELECT c.*, cat.name AS category, u.name AS student_name, u.username AS reg_no
                 FROM complaints c JOIN categories cat ON cat.id=c.category_id
                 JOIN users u ON u.id=c.user_id WHERE 1=1`;
      const args = [];
      if (status) { sql += ' AND c.status=?'; args.push(status); }
      if (category) { sql += ' AND cat.name=?'; args.push(category); }
      if (q) {
        sql += ' AND (c.title LIKE ? OR c.description LIKE ? OR c.location LIKE ? OR u.name LIKE ? OR u.username LIKE ? OR CAST(c.id AS TEXT)=?)';
        const like = `%${q}%`;
        args.push(like, like, like, like, like, q.replace('#', ''));
      }
      return send(res, 200, db.prepare(sql + ` ORDER BY c.id ${sort}`).all(...args));
    }
    const upd = /^\/api\/admin\/complaints\/(\d+)$/.exec(pathname);
    if (method === 'PATCH' && upd) {
      if (!need('admin')) return;
      const id = Number(upd[1]);
      const status = str(body.status), remarks = str(body.remarks);
      if (!STATUSES.includes(status)) return send(res, 400, { error: 'Invalid status' });
      const c = db.prepare('SELECT status FROM complaints WHERE id=?').get(id);
      if (!c) return send(res, 404, { error: 'Complaint not found' });
      db.prepare("UPDATE complaints SET status=?, admin_remarks=?, updated_at=datetime('now') WHERE id=?")
        .run(status, remarks || null, id);
      db.prepare('INSERT INTO status_history (complaint_id, old_status, new_status, remarks) VALUES (?,?,?,?)')
        .run(id, c.status, status, remarks || null);
      return send(res, 200, { ok: true });
    }
    if (method === 'GET' && pathname === '/api/admin/summary') {
      if (!need('admin')) return;
      const total = db.prepare('SELECT COUNT(*) n FROM complaints').get().n;
      const byStatus = db.prepare('SELECT status, COUNT(*) count FROM complaints GROUP BY status').all();
      const byCategory = db.prepare(`SELECT cat.name AS category, COUNT(c.id) count
        FROM categories cat LEFT JOIN complaints c ON c.category_id=cat.id
        GROUP BY cat.id ORDER BY cat.id`).all();
      // complaints per day for the last 7 days (for the dashboard trend chart)
      const rows = db.prepare(`SELECT date(created_at) d, COUNT(*) n FROM complaints
        WHERE date(created_at) >= date('now','-6 days') GROUP BY d`).all();
      const trend = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
        trend.push({ date: d, count: (rows.find((r) => r.d === d) || { n: 0 }).n });
      }
      const get = (s) => (byStatus.find((r) => r.status === s) || { count: 0 }).count;
      return send(res, 200, {
        total, pending: get('Pending'), inProgress: get('In Progress'), resolved: get('Resolved'),
        resolutionRate: total ? Math.round((get('Resolved') / total) * 100) : 0,
        byCategory, trend,
      });
    }
    return send(res, 404, { error: 'Not found' });
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      api(req, res, url).catch((e) => { console.error(e); send(res, 500, { error: 'Server error' }); });
      return;
    }
    const file = path.join(__dirname, 'public', url.pathname === '/' ? 'index.html' : url.pathname);
    if (!file.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  server.on('close', () => db.close());
  return server;
}

module.exports = { createApp };

if (require.main === module) {
  const port = process.env.PORT || 3000;
  createApp(process.env.DB_PATH || path.join(__dirname, 'complaints.db'))
    .listen(port, () => console.log(`Server running at http://localhost:${port}`));
}
