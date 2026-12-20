// Optional: fills the database with sample data for demos.  Run: node seed.js
const path = require('node:path');
const crypto = require('node:crypto');
const { openDb } = require('./db');
const { createApp } = require('./server');
const dbPath = process.env.DB_PATH || path.join(__dirname, 'complaints.db');
createApp(dbPath).close(); // creates tables + default admin + categories
const db = openDb(dbPath);
const hash = (pw) => { const s = crypto.randomBytes(16).toString('hex'); return s + ':' + crypto.scryptSync(pw, s, 32).toString('hex'); };
const students = [['Ali Raza', 'FA23-BSE-001'], ['Sara Khan', 'FA23-BSE-014'], ['Usman Tariq', 'FA23-BSE-027'], ['Hina Malik', 'FA23-BSE-032']];
students.forEach(([n, u]) => db.prepare('INSERT OR IGNORE INTO users (name, username, password_hash, role) VALUES (?,?,?,?)').run(n, u, hash('student123'), 'student'));
const uid = (u) => db.prepare('SELECT id FROM users WHERE username=?').get(u).id;
const cat = (n) => db.prepare('SELECT id FROM categories WHERE name=?').get(n).id;
const rows = [
  ['FA23-BSE-001', 'Internet', 'WiFi not working in CS Lab 2', 'CS Lab 2, Block B', 'Internet has been down since morning and our practical sessions are affected.', 'Resolved', 'Router replaced and tested.', 6],
  ['FA23-BSE-014', 'Classroom', 'Projector not displaying', 'Room C-12', 'The projector shows no signal even after connecting different laptops.', 'In Progress', 'Technician assigned, new cable on order.', 5],
  ['FA23-BSE-027', 'Furniture', 'Broken chairs in lecture hall', 'Lecture Hall 3', 'At least six chairs have broken armrests and are unsafe to sit on.', 'Pending', null, 4],
  ['FA23-BSE-032', 'Electricity', 'Tube lights flickering', 'Room A-07', 'Two tube lights are flickering and one is completely dead.', 'Resolved', 'Replaced all three tubes.', 3],
  ['FA23-BSE-001', 'Laboratory', 'Faulty computers in Lab 1', 'CS Lab 1', 'Five computers restart randomly while running programs.', 'In Progress', 'Under inspection by IT staff.', 2],
  ['FA23-BSE-014', 'Electricity', 'Power sockets not working', 'Library Reading Hall', 'Most sockets near the window side have no power.', 'Pending', null, 1],
  ['FA23-BSE-027', 'Internet', 'Very slow internet in hostel block', 'Hostel Block A', 'Speed drops to almost zero after 8 PM every day.', 'Pending', null, 1],
  ['FA23-BSE-032', 'Classroom', 'Whiteboard markers and board damaged', 'Room B-03', 'The whiteboard is cracked and hard to write on.', 'Pending', null, 0],
];
const ts = (d) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 19).replace('T', ' ');
for (const [u, c, t, loc, desc, st, rem, ago] of rows) {
  const r = db.prepare('INSERT INTO complaints (user_id, category_id, title, description, location, status, admin_remarks, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(uid(u), cat(c), t, desc, loc, st, rem, ts(ago), ts(Math.max(0, ago - 1)));
  const id = Number(r.lastInsertRowid);
  db.prepare('INSERT INTO status_history (complaint_id, old_status, new_status, remarks, changed_at) VALUES (?,?,?,?,?)').run(id, null, 'Pending', 'Complaint submitted', ts(ago));
  if (st !== 'Pending') db.prepare('INSERT INTO status_history (complaint_id, old_status, new_status, remarks, changed_at) VALUES (?,?,?,?,?)').run(id, 'Pending', st, rem, ts(Math.max(0, ago - 1)));
}
console.log('Sample data added. Students: FA23-BSE-001 / 014 / 027 / 032, password: student123');
