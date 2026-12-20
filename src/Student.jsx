import React, { useEffect, useState } from 'react';
import { api, fmtDate } from './api';
import { Icon, Badge, Empty } from './ui';

const STEPS = ['Submitted', 'In Progress', 'Resolved'];
const stepIndex = { Pending: 0, 'In Progress': 1, Resolved: 2 };

function Stepper({ status }) {
  const cur = stepIndex[status];
  return (
    <div className="stepper">
      {STEPS.map((s, i) => (
        <div key={s} className={'step ' + (i <= cur ? 'done' : '')}>
          <span>{i <= cur ? <Icon name="check" size={12} /> : i + 1}</span>{s}
        </div>
      ))}
    </div>
  );
}

function History({ id }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { api(`/api/complaints/${id}/history`).then(setRows).catch(() => setRows([])); }, [id]);
  if (!rows) return null;
  return (
    <ul className="timeline">
      {rows.map((r, i) => (
        <li key={i}>
          <b>{r.new_status}</b><small>{fmtDate(r.changed_at)}</small>
          {r.remarks && <p>{r.remarks}</p>}
        </li>
      ))}
    </ul>
  );
}

export default function Student({ user, toast }) {
  const empty = { category_id: '', title: '', location: '', description: '' };
  const [cats, setCats] = useState([]);
  const [list, setList] = useState([]);
  const [form, setForm] = useState(empty);
  const [tab, setTab] = useState('All');
  const [open, setOpen] = useState(null);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const load = () => api('/api/complaints/mine').then(setList);
  useEffect(() => { api('/api/categories').then(setCats); load(); }, []);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      await api('/api/complaints', 'POST', form);
      setForm(empty);
      toast('ok', 'Complaint submitted successfully');
      load();
    } catch (er) { setErr(er.message); }
  }

  const count = (s) => list.filter((c) => c.status === s).length;
  const stats = [
    { l: 'Total', v: list.length, i: 'list', c: '#4f46e5' },
    { l: 'Pending', v: count('Pending'), i: 'clock', c: '#f59e0b' },
    { l: 'In Progress', v: count('In Progress'), i: 'chart', c: '#3b82f6' },
    { l: 'Resolved', v: count('Resolved'), i: 'check', c: '#10b981' },
  ];
  const shown = tab === 'All' ? list : list.filter((c) => c.status === tab);

  return (
    <div className="container">
      <div className="page-head">
        <div><h1>Hello, {user.name.split(' ')[0]} 👋</h1><p>Report a campus issue and track its progress.</p></div>
      </div>

      <div className="stat-row">
        {stats.map((s) => (
          <div className="stat" key={s.l} style={{ '--c': s.c }}>
            <div className="ico"><Icon name={s.i} /></div>
            <div><b>{s.v}</b><span>{s.l}</span></div>
          </div>
        ))}
      </div>

      <div className="grid-2">
        <form className="card" onSubmit={submit}>
          <h3>New complaint</h3>
          <label>Category
            <select value={form.category_id} onChange={set('category_id')}>
              <option value="">Select category</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>Title<input value={form.title} onChange={set('title')} placeholder="Short summary of the issue" /></label>
          <label>Location<input value={form.location} onChange={set('location')} placeholder="e.g. CS Lab 2, Block B" /></label>
          <label>Description
            <textarea rows="5" value={form.description} onChange={set('description')} placeholder="Describe the problem (min. 10 characters)" />
          </label>
          {err && <div className="alert err">{err}</div>}
          <button className="btn primary block"><Icon name="plus" /> Submit complaint</button>
        </form>

        <div className="card">
          <div className="card-head">
            <h3>My complaints</h3>
            <div className="tabs">
              {['All', 'Pending', 'In Progress', 'Resolved'].map((t) => (
                <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>
              ))}
            </div>
          </div>
          {shown.length === 0 && <Empty text="No complaints here yet" />}
          {shown.map((c) => (
            <article className="complaint" key={c.id}>
              <div className="top">
                <div><span className="cid">#{c.id}</span> <b>{c.title}</b></div>
                <Badge status={c.status} />
              </div>
              <div className="meta">
                <span><Icon name="tag" size={13} />{c.category}</span>
                <span><Icon name="pin" size={13} />{c.location}</span>
                <span><Icon name="clock" size={13} />{fmtDate(c.created_at)}</span>
              </div>
              <p>{c.description}</p>
              <Stepper status={c.status} />
              {c.admin_remarks && <div className="remark"><Icon name="shield" size={14} /> <b>Admin:</b> {c.admin_remarks}</div>}
              <a className="lnk" onClick={() => setOpen(open === c.id ? null : c.id)}>
                {open === c.id ? 'Hide history' : 'View history'}
              </a>
              {open === c.id && <History id={c.id} />}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
