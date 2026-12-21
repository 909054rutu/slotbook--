import { useCallback, useEffect, useState } from 'react';
import * as api from '../api.js';
import { fmtDateTime, fmtTime, todayISO } from '../format.js';

export default function PatientView() {
  const [providers, setProviders] = useState([]);
  const [providerId, setProviderId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [slots, setSlots] = useState([]);
  const [appts, setAppts] = useState([]);
  const [resched, setResched] = useState(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState('');
  const [providersError, setProvidersError] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });

  const loadAppts = useCallback(() => api.mine().then(setAppts).catch((e) => setMsg({ type: 'error', text: e.message })), []);
  const loadSlots = useCallback(() => {
    if (!providerId || !date) {
      setSlots([]);
      setSlotsError('');
      setLoadingSlots(false);
      return;
    }
    setLoadingSlots(true);
    setSlotsError('');
    api.getSlots(providerId, date)
      .then(setSlots)
      .catch((e) => { setSlots([]); setSlotsError(e.message); })
      .finally(() => setLoadingSlots(false));
  }, [providerId, date]);

  useEffect(() => {
    api.getProviders().then(setProviders).catch((e) => setProvidersError(e.message));
    loadAppts();
  }, [loadAppts]);
  useEffect(loadSlots, [loadSlots]);

  const pick = async (start) => {
    try {
      if (resched) { await api.reschedule(resched, start); setMsg({ type: 'ok', text: 'Appointment rescheduled.' }); setResched(null); }
      else { await api.book({ providerId, start }); setMsg({ type: 'ok', text: 'Appointment booked.' }); }
    } catch (e) {
      setMsg({ type: 'error', text: e.status === 409 ? 'Someone just took that slot. Pick another time.' : e.message });
    }
    loadSlots(); loadAppts();
  };

  const cancel = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return;
    try { await api.cancel(id); setMsg({ type: 'ok', text: 'Appointment cancelled.' }); } catch (e) { setMsg({ type: 'error', text: e.message }); }
    loadSlots(); loadAppts();
  };

  return (
    <>
      {msg.text && <div className={`banner ${msg.type}`} role={msg.type === 'error' ? 'alert' : 'status'}>{msg.text}</div>}
      <section className="panel">
        <h2>{resched ? 'Pick a new time' : 'Book an appointment'}</h2>
        {resched && <button className="ghost" onClick={() => setResched(null)}>Stop rescheduling</button>}
        <div className="row">
          <select value={providerId} onChange={(e) => setProviderId(e.target.value)} aria-label="Provider">
            <option value="">Choose a provider</option>
            {providers.map((p) => <option key={p._id} value={p._id}>{p.name}{p.specialty ? `, ${p.specialty}` : ''}</option>)}
          </select>
          <input type="date" min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
        </div>
        {providersError && <p className="error" role="alert">Could not load providers: {providersError}</p>}
        {loadingSlots && <p className="muted" role="status">Loading available times…</p>}
        {slotsError && <p className="error" role="alert">Could not load available times: {slotsError}</p>}
        {providerId && !loadingSlots && !slotsError && slots.length === 0 && <p className="muted">No working hours on this day. Try another date.</p>}
        {providerId && !loadingSlots && !slotsError && slots.length > 0 && !slots.some((s) => s.available) && <p className="muted">No appointment times are available on this day.</p>}
        <div className="slots">
          {slots.map((s) => (
            <button key={s.start} className="slot" disabled={!s.available} onClick={() => pick(s.start)}>{fmtTime(s.start)}</button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>My appointments</h2>
        {appts.length === 0 && <p className="muted">Nothing booked yet. Choose a provider and a time above.</p>}
        <ul className="list">
          {appts.map((a) => (
            <li key={a._id}>
              <div><strong>{fmtDateTime(a.start)}</strong> with {a.provider?.name} <span className={`tag ${a.status}`}>{a.status}</span></div>
              {a.status === 'booked' && new Date(a.start) > new Date() && (
                <div className="row">
                  <button className="ghost" onClick={() => { setResched(a._id); setProviderId(a.provider._id); }}>Reschedule</button>
                  <button className="ghost danger" onClick={() => cancel(a._id)}>Cancel</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
