// Clinic times are UTC end to end, so display them in UTC to avoid confusing shifts.
export const fmtTime = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
export const fmtDateTime = (iso) =>
  new Date(iso).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
export const todayISO = () => new Date().toISOString().slice(0, 10);
