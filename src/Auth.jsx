import React, { useState } from 'react';
import { api } from './api';
import { Icon } from './ui';

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', username: '', password: '' });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      if (mode === 'register') {
        await api('/api/register', 'POST', form);
        setMode('login');
        setForm({ ...form, name: '', password: '' });
        setMsg({ type: 'ok', text: 'Account created. Please sign in.' });
      } else onLogin(await api('/api/login', 'POST', form));
    } catch (err) { setMsg({ type: 'err', text: err.message }); }
  }

  return (
    <div className="auth">
      <section className="hero">
        <div className="brand"><Icon name="shield" size={26} /> CampusCare</div>
        <h1>Report. Track. Resolve.</h1>
        <p>A single place for students to report issues with classrooms, labs, furniture, electricity and
          internet — and for the administration to resolve them quickly.</p>
        <ul>
          <li><Icon name="check" /> Submit complaints in under a minute</li>
          <li><Icon name="check" /> Track status and admin remarks live</li>
          <li><Icon name="check" /> Full history of every update</li>
        </ul>
      </section>
      <section className="panel">
        <form onSubmit={submit}>
          <h2>{mode === 'login' ? 'Welcome back' : 'Create student account'}</h2>
          <p className="sub">{mode === 'login' ? 'Sign in to continue' : 'Register with your registration number'}</p>
          {mode === 'register' && (
            <label>Full name<input value={form.name} onChange={set('name')} placeholder="Ali Raza" /></label>
          )}
          <label>{mode === 'login' ? 'Reg. No. / Username' : 'Registration No.'}
            <input value={form.username} onChange={set('username')} placeholder="FA23-BSE-001" autoComplete="username" />
          </label>
          <label>Password
            <input type="password" value={form.password} onChange={set('password')} placeholder="••••••" autoComplete="current-password" />
          </label>
          {msg.text && <div className={'alert ' + msg.type}>{msg.text}</div>}
          <button className="btn primary block">{mode === 'login' ? 'Sign in' : 'Create account'}</button>
          <p className="switch">
            {mode === 'login' ? 'New student? ' : 'Already registered? '}
            <a onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMsg({}); }}>
              {mode === 'login' ? 'Create an account' : 'Sign in'}
            </a>
          </p>
        </form>
      </section>
    </div>
  );
}
