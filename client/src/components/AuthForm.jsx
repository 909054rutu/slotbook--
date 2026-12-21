import { useState } from 'react';
import * as api from '../api.js';

export default function AuthForm({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'patient', specialty: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => {
    setForm({ ...form, [k]: e.target.value });
    setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      onAuth(await (mode === 'login' ? api.login(form) : api.register(form)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="app narrow">
      <h1>SlotBook</h1>
      <p className="muted">Book clinic appointments without the phone calls.</p>
      <form className="panel stack" onSubmit={submit}>
        <h2>{mode === 'login' ? 'Log in' : 'Create account'}</h2>
        {mode === 'register' && (
          <>
            <input placeholder="Full name" value={form.name} onChange={set('name')} aria-label="Full name" maxLength="80" required />
            <select value={form.role} onChange={set('role')} aria-label="Role">
              <option value="patient">I am a patient</option>
              <option value="provider">I am a provider</option>
            </select>
            {form.role === 'provider' && <input placeholder="Specialty (e.g. Dentist)" value={form.specialty} onChange={set('specialty')} aria-label="Specialty" maxLength="80" />}
          </>
        )}
        <input type="email" placeholder="Email" value={form.email} onChange={set('email')} aria-label="Email" required />
        <input type="password" placeholder="Password (8+ characters)" value={form.password} onChange={set('password')} aria-label="Password" minLength={mode === 'register' ? 8 : undefined} required />
        {error && <p className="error" role="alert">{error}</p>}
        <button disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
        <button type="button" className="ghost" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
          {mode === 'login' ? 'Need an account? Register' : 'Have an account? Log in'}
        </button>
      </form>
    </main>
  );
}
