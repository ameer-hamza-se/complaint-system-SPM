# Campus Complaint & Maintenance Management System
CSE-494 Software Project Management - Final Term (Fall 2026)

## Tech stack
- Frontend: React 19 (JavaScript/JSX), bundled with esbuild
- Backend: Node.js 22+ (built-in `http`, no Express)
- Database: SQLite (one database type, 4 tables) via Node's built-in `node:sqlite`

## Run
    npm install        # only needed to rebuild the frontend (react, esbuild)
    npm run build      # rebuilds public/bundle.js (a built copy is already included)
    npm start          # http://localhost:3000
    npm run seed       # optional: sample data for demo (students: password student123)
    npm test           # 6 automated test cases

`complaints.db` is created automatically on first start.

Default admin: `admin` / `admin123`. Students register themselves.

## Project limits compliance
| Limit | Used |
|---|---|
| Modules (max 3) | 1 Auth & Roles, 2 Complaint Submission & Tracking, 3 Admin Management & Summary |
| Roles (max 2) | student, admin |
| Tables (max 5) | users, categories, complaints, status_history (4) |
| Database types | SQLite only |
| Extra features (max 2) | 1) complaint status history timeline, 2) admin search/filter/sort |
| External APIs / cloud / AI / payment | none |
| Test cases (min 3, 1 negative) | 6 (2 negative) in tests/api.test.js |

Note: dashboard charts, detail drawer and the new UI are part of Module 3 (summary & complaint management). No new modules, roles or tables were added.
