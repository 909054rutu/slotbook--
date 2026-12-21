import { useCallback, useEffect, useState } from 'react';
import * as api from '../api.js';
import { fmtDateTime, fmtTime, todayISO } from '../format.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function ProviderView({ user }) {
  const [av, setAv] = useState(user.availability);
  const [date, setDate] = useState(todayISO());
  const [appts, setAppts] = useState([]);
  const [stats, setStats] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const load = useCallback(() => {
    api.mine(date).then(setAppts).catch((e) => setMsg({ type: 'error', text: e.message }));
    api.stats().then(setStats).catch((e) => setMsg({ type: 'error', text: `Could not load appointment statistics: ${e.message}` }));
  }, [date]);
  useEffect(load, [load]);

  const toggleDay = (d) =>
    setAv({ ...av, workDays: av.workDays.includes(d) ? av.workDays.filter((x) => x !== d) : [...av.workDays, d] });
  const num = (k) => (e) => setAv({ ...av, [k]: Number(e.target.value) });

  const saveAv = async () => {
    try { await api.saveAvailability(av); setMsg({ type: 'ok', text: 'Availability saved.' }); }
    catch (e) { setMsg({ type: 'error', text: e.message }); }
  };
  const act = async (fn) => {
    try { await fn(); } catch (e) { setMsg({ type: 'error', text: e.message }); }
    load();
  };

  return (
    <>
      {msg.text && <div className={`banner ${msg.type}`} role={msg.type === 'error' ? 'alert' : 'status'}>{msg.text}</div>}
      {stats && (
        <section className="panel row stats">
          <div><b>{stats.total}</b><span className="muted"> total</span></div>
          <div><b>{stats.byStatus.booked || 0}</b><span className="muted"> upcoming</span></div>
          <div><b>{stats.byStatus.completed || 0}</b><span className="muted"> completed</span></div>
          <div><b>{Math.round(stats.cancellationRate * 100)}%</b><span className="muted"> cancelled</span></div>
        </section>
      )}

      <section className="panel stack">
        <h2>Working hours</h2>
        <div className="row">
          {DAYS.map((d, i) => (
            <label key={d} className="check"><input type="checkbox" checked={av.workDays.includes(i)} onChange={() => toggleDay(i)} />{d}</label>
          ))}
        </div>
        <div className="row">
          <label>From <input type="number" min="0" max="23" step="1" value={av.startHour} onChange={num('startHour')} /></label>
          <label>To <input type="number" min="1" max="24" step="1" value={av.endHour} onChange={num('endHour')} /></label>
          <label>Slot
            <select value={av.slotMinutes} onChange={num('slotMinutes')}>
              {[15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
          <button onClick={saveAv}>Save hours</button>
        </div>
      </section>

      <section className="panel">
        <div className="row between">
          <h2>Schedule</h2>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Schedule date" />
        </div>
        {appts.length === 0 && <p className="muted">No appointments on this day.</p>}
        <ul className="list">
          {appts.map((a) => (
            <li key={a._id}>
              <div><strong>{fmtTime(a.start)}</strong> {a.patient?.name} <span className={`tag ${a.status}`}>{a.status}</span></div>
              {a.status === 'booked' && (
                <div className="row">
                  <button className="ghost" onClick={() => act(() => api.setStatus(a._id, 'completed'))}>Completed</button>
                  <button className="ghost" onClick={() => act(() => api.setStatus(a._id, 'no-show'))}>No-show</button>
                  <button className="ghost danger" onClick={() => act(() => api.cancel(a._id))}>Cancel</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
