const { generateSlots, isValidSlot, parseDate } = require('../src/utils/slots');

const provider = { availability: { workDays: [1, 2, 3, 4, 5], startHour: 9, endHour: 11, slotMinutes: 30 } };

describe('slot utils', () => {
  it('generates slots within working hours', () => {
    const slots = generateSlots(provider, parseDate('2030-01-07')); // Monday
    expect(slots.map((s) => s.toISOString().slice(11, 16))).toEqual(['09:00', '09:30', '10:00', '10:30']);
  });
  it('returns nothing on non-working days', () => {
    expect(generateSlots(provider, parseDate('2030-01-06'))).toEqual([]); // Sunday
  });
  it('validates slot alignment', () => {
    expect(isValidSlot(provider, new Date('2030-01-07T09:30:00Z'))).toBe(true);
    expect(isValidSlot(provider, new Date('2030-01-07T09:45:00Z'))).toBe(false);
    expect(isValidSlot(provider, new Date('2030-01-07T11:00:00Z'))).toBe(false);
  });
  it('rejects malformed dates', () => {
    expect(parseDate('07-01-2030')).toBeNull();
  });
  it('rejects calendar dates that overflow into the next month', () => {
    expect(parseDate('2030-02-31')).toBeNull();
  });
  it('accepts a valid leap day', () => {
    expect(parseDate('2028-02-29').toISOString()).toBe('2028-02-29T00:00:00.000Z');
  });
  it('rejects a leap day in a non-leap year', () => {
    expect(parseDate('2027-02-29')).toBeNull();
  });
  it('rejects non-string date values', () => {
    expect(parseDate(20300107)).toBeNull();
  });
});
