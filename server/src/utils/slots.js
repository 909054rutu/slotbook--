// Pure slot logic (no DB) so it is easy to unit test. All times are UTC.
const parseDate = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return null;
  const d = new Date(`${s}T00:00:00.000Z`);
  return !isNaN(d) && d.toISOString().slice(0, 10) === s ? d : null;
};

function generateSlots(provider, dayStart) {
  const { workDays, startHour, endHour, slotMinutes } = provider.availability;
  if (!workDays.includes(dayStart.getUTCDay())) return [];
  const slots = [];
  for (let m = startHour * 60; m + slotMinutes <= endHour * 60; m += slotMinutes) {
    slots.push(new Date(dayStart.getTime() + m * 60000));
  }
  return slots;
}

function isValidSlot(provider, start) {
  const day = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  return generateSlots(provider, day).some((s) => s.getTime() === start.getTime());
}

module.exports = { parseDate, generateSlots, isValidSlot };
