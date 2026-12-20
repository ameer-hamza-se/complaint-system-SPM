import React, { useEffect, useState } from 'react';
import { api, STATUSES, STATUS_COLOR, fmtDate, initials } from './api';
import { Icon, Badge, Donut, TrendChart, Empty } from './ui';

// ---------- Detail drawer: view complaint, update status, history ----------
function Drawer({ c, onClose, onSaved, toast }) {
  const [status, setStatus] = useState(c.status);
  const [remarks, setRemarks] = useState(c.admin_remarks || '');
  const [hist, setHist] = useState([]);
  const loadHist = () => api(`/api/complaints/${c.id}/history`).then(setHist);
  useEffect(() => { loadHist(); }, [c.id]);

  async function save() {
    try {
      await api('/api/admin/complaints/' + c.id, 'PATCH', { status, remarks });
      toast('ok', `Complaint #${c.id} updated to ${status}`);
      loadHist();
      onSaved();
    } catch (e) { toast('err', e.message); }
  }

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <aside className="drawer">
        <div className="drawer-head">
          <div><small>Complaint #{c.id}</small><h3>{c.title}</h3></div>
          <button className="icon-btn" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="drawer-body">
          <Badge status={c.status} />
          <dl className="kv">
            <dt>Category</dt><dd>{c.category}</dd>
            <dt>Location</dt><dd>{c.location}</dd>
            <dt>Submitted by</dt><dd>{c.student_name} <small>({c.reg_no})</small></dd>
            <dt>Submitted on</dt><dd>{fmtDate(c.created_at)}</dd>
            <dt>Last updated</dt><dd>{fmtDate(c.updated_at)}</dd>
          </dl>
          <h4>Description</h4>
          <p className="desc">{c.description}</p>

          <h4>Update status</h4>
          <div className="seg">
            {STATUSES.map((s) => (
              <button key={s} className={status === s ? 'on' : ''} style={{ '--c': STATUS_COLOR[s] }}
                onClick={() => setStatus(s)}>{s}</button>
            ))}
          </div>
          <label>Remarks for student
            <textarea rows="3" value={remarks} onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Technician assigned, will be fixed by tomorrow" />
          </label>
          <button className="btn primary block" onClick={save}>Save changes</button>

          <h4>Activity</h4>
          <ul className="timeline">
            {hist.map((h, i) => (
              <li key={i}><b>{h.new_status}</b><small>{fmtDate(h.changed_at)}</small>{h.remarks && <p>{h.remarks}</p>}</li>
            ))}
          </ul>
        </div>
      </aside>
    </>
  );
}

// ---------- Dashboard overview ----------
function Overview({ summary, recent, openComplaint, goList }) {
  if (!summary) return null;
  const cards = [
    { l: 'Total complaints', v: summary.total, i: 'inbox', c: '#4f46e5' },
    { l: 'Pending', v: summary.pending, i: 'clock', c: '#f59e0b' },
    { l: 'In progress', v: summary.inProgress, i: 'chart', c: '#3b82f6' },
    { l: 'Resolved', v: summary.resolved, i: 'check', c: '#10b981', sub: `${summary.resolutionRate}% resolution rate` },
  ];
  const maxCat = Math.max(1, ...summary.byCategory.map((c) => c.count));
  return (
    <>
      <div className="stat-row">
        {cards.map((s) => (
          <div className="stat" key={s.l} style={{ '--c': s.c }}>
            <div className="ico"><Icon name={s.i} /></div>
            <div><b>{s.v}</b><span>{s.l}</span>{s.sub && <em>{s.sub}</em>}</div>
          </div>
        ))}
      </div>
      <div className="grid-3">
        <div className="card">
          <h3>Complaints – last 7 days</h3>
          <TrendChart data={summary.trend} />
        </div>
        <div className="card">
          <h3>Status breakdown</h3>
          <Donut total={summary.total} data={[
            { label: 'Pending', value: summary.pending, color: STATUS_COLOR.Pending },
            { label: 'In Progress', value: summary.inProgress, color: STATUS_COLOR['In Progress'] },
            { label: 'Resolved', value: summary.resolved, color: STATUS_COLOR.Resolved },
          ]} />
        </div>
      </div>
      <div className="grid-3 b">
        <div className="card">
          <h3>By category</h3>
          {summary.byCategory.map((c) => (
            <div className="bar" key={c.category}>
              <span>{c.category}</span>
              <div><i style={{ width: (c.count / maxCat) * 100 + '%' }} /></div>
              <b>{c.count}</b>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-head"><h3>Recent complaints</h3><a className="lnk" onClick={goList}>View all</a></div>
          {recent.length === 0 && <Empty text="No complaints yet" />}
          <ul className="recent">
            {recent.map((c) => (
              <li key={c.id} onClick={() => openComplaint(c)}>
                <div><b>{c.title}</b><small>{c.category} · {c.student_name}</small></div>
                <Badge status={c.status} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}

// ---------- Complaints table ----------
function Complaints({ cats, openComplaint, version }) {
  const [list, setList] = useState([]);
  const [f, setF] = useState({ q: '', status: '', category: '', sort: 'newest' });
  useEffect(() => {
    const t = setTimeout(() => {
      const qs = new URLSearchParams(Object.fromEntries(Object.entries(f).filter(([, v]) => v))).toString();
      api('/api/admin/complaints?' + qs).then(setList);
    }, 200);
    return () => clearTimeout(t);
  }, [f, version]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="card">
      <div className="filters">
        <div className="search"><Icon name="search" /><input placeholder="Search title, student, location, #id…" value={f.q} onChange={set('q')} /></div>
        <select value={f.status} onChange={set('status')}>
          <option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={f.category} onChange={set('category')}>
          <option value="">All categories</option>{cats.map((c) => <option key={c.id}>{c.name}</option>)}
        </select>
        <select value={f.sort} onChange={set('sort')}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
        </select>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Complaint</th><th>Category</th><th>Student</th><th>Date</th><th>Status</th></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id} onClick={() => openComplaint(c)}>
                <td className="mono">#{c.id}</td>
                <td><b>{c.title}</b><small>{c.location}</small></td>
                <td>{c.category}</td>
                <td>{c.student_name}<small>{c.reg_no}</small></td>
                <td className="nowrap">{fmtDate(c.created_at)}</td>
                <td><Badge status={c.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <Empty text="No complaints match your filters" />}
      </div>
      <div className="foot">{list.length} complaint{list.length === 1 ? '' : 's'}</div>
    </div>
  );
}

export default function Admin({ user, onLogout, toast }) {
  const [view, setView] = useState('dashboard');
  const [cats, setCats] = useState([]);
  const [summary, setSummary] = useState(null);
  const [recent, setRecent] = useState([]);
  const [sel, setSel] = useState(null);
  const [version, setVersion] = useState(0);

  const refresh = () => {
    api('/api/admin/summary').then(setSummary);
    api('/api/admin/complaints').then((l) => setRecent(l.slice(0, 6)));
    setVersion((v) => v + 1);
  };
  useEffect(() => { api('/api/categories').then(setCats); refresh(); }, []);

  const nav = [
    { id: 'dashboard', l: 'Dashboard', i: 'dashboard' },
    { id: 'complaints', l: 'All Complaints', i: 'list' },
  ];
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><Icon name="shield" size={24} /> CampusCare</div>
        <nav>
          {nav.map((n) => (
            <a key={n.id} className={view === n.id ? 'on' : ''} onClick={() => setView(n.id)}>
              <Icon name={n.i} />{n.l}
              {n.id === 'complaints' && summary && summary.pending > 0 && <span className="pill">{summary.pending}</span>}
            </a>
          ))}
        </nav>
        <a className="logout" onClick={onLogout}><Icon name="logout" />Logout</a>
      </aside>
      <div className="main">
        <header className="topbar">
          <div><h1>{view === 'dashboard' ? 'Dashboard' : 'All Complaints'}</h1>
            <p>{view === 'dashboard' ? 'Overview of campus complaints' : 'Search, filter and manage complaints'}</p></div>
          <div className="me"><div className="avatar">{initials(user.name)}</div><div><b>{user.name}</b><small>Administrator</small></div></div>
        </header>
        <div className="content">
          {view === 'dashboard'
            ? <Overview summary={summary} recent={recent} openComplaint={setSel} goList={() => setView('complaints')} />
            : <Complaints cats={cats} openComplaint={setSel} version={version} />}
        </div>
      </div>
      {sel && <Drawer c={sel} toast={toast} onClose={() => setSel(null)}
        onSaved={() => { refresh(); api('/api/admin/complaints?q=%23' + sel.id).then((r) => r[0] && setSel(r[0])); }} />}
    </div>
  );
}
