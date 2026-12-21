import { useEffect, useState } from 'react';
import * as api from './api.js';
import AuthForm from './components/AuthForm.jsx';
import PatientView from './components/PatientView.jsx';
import ProviderView from './components/ProviderView.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api.me().then((r) => setUser(r.user)).catch(() => api.setToken('')).finally(() => setReady(true));
  }, []);

  const onAuth = ({ token, user: u }) => { api.setToken(token); setUser(u); };
  const logout = () => { api.setToken(''); setUser(null); };

  if (!ready) return <p className="muted center">Loading…</p>;
  if (!user) return <AuthForm onAuth={onAuth} />;

  return (
    <main className="app">
      <header className="top">
        <div>
          <h1>SlotBook</h1>
          <p className="muted">{user.name} ({user.role}). Times shown in clinic time (UTC).</p>
        </div>
        <button className="ghost" onClick={logout}>Log out</button>
      </header>
      {user.role === 'patient' ? <PatientView /> : <ProviderView user={user} />}
    </main>
  );
}
