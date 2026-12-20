import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, initials } from './api';
import { Icon, Toast } from './ui';
import Auth from './Auth';
import Student from './Student';
import Admin from './Admin';

function App() {
  const [user, setUser] = useState(undefined);
  const [toast, setToast] = useState(null);
  useEffect(() => { api('/api/me').then(setUser).catch(() => setUser(null)); }, []);
  if (user === undefined) return null;
  const logout = async () => { await api('/api/logout', 'POST'); setUser(null); };
  const notify = (type, text) => setToast({ type, text, k: Date.now() });

  let body;
  if (!user) body = <Auth onLogin={setUser} />;
  else if (user.role === 'admin') body = <Admin user={user} onLogout={logout} toast={notify} />;
  else body = (
    <>
      <header className="navbar">
        <div className="brand"><Icon name="shield" size={22} /> CampusCare</div>
        <div className="me"><div className="avatar">{initials(user.name)}</div><span>{user.name}</span>
          <button className="btn ghost" onClick={logout}><Icon name="logout" size={16} /> Logout</button></div>
      </header>
      <Student user={user} toast={notify} />
    </>
  );
  return <>{body}<Toast toast={toast} onDone={() => setToast(null)} /></>;
}
createRoot(document.getElementById('root')).render(<App />);
