process.env.JWT_SECRET = 'test-secret';
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const User = require('../src/models/User');
const Appointment = require('../src/models/Appointment');

let mongod;
beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Appointment.init(); // make sure the unique index exists before racing requests
  await User.init();
});
afterAll(async () => {
  try {
    if (mongoose.connection.readyState !== mongoose.Connection.STATES.disconnected) {
      await mongoose.disconnect();
    }
  } finally {
    if (mongod) await mongod.stop();
  }
});
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Appointment.deleteMany({})]);
});

let counter = 0;
async function signup(role, extra = {}) {
  const res = await request(app).post('/api/auth/register').send({
    name: `${role} ${++counter}`, email: `${role}${counter}@test.com`, password: 'password123', role, ...extra,
  });
  return { token: res.body.token, id: res.body.user?.id, res };
}
const as = (token) => ({ Authorization: `Bearer ${token}` });

// Next Monday (at least 1 day ahead), 09:00 UTC; default provider hours are Mon-Fri 9-17
function nextMonday(time = '09:00') {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  const date = d.toISOString().slice(0, 10);
  return { date, start: `${date}T${time}:00.000Z` };
}

describe('auth', () => {
  it('registers, logs in and returns the profile', async () => {
    const { res } = await signup('patient');
    expect(res.status).toBe(201);
    expect(res.body.user.passwordHash).toBeUndefined();
    const login = await request(app).post('/api/auth/login').send({ email: 'patient1@test.com', password: 'password123' });
    expect(login.status).toBe(200);
    const me = await request(app).get('/api/auth/me').set(as(login.body.token));
    expect(me.body.user.role).toBe('patient');
  });
  it('rejects weak passwords, duplicate emails and bad logins', async () => {
    const weak = await request(app).post('/api/auth/register').send({ name: 'A', email: 'a@a.com', password: '123', role: 'patient' });
    expect(weak.status).toBe(400);
    await signup('patient');
    const dup = await request(app).post('/api/auth/register').send({ name: 'A', email: 'patient1@test.com', password: 'password123', role: 'patient' });
    expect(dup.status).toBe(409);
    const bad = await request(app).post('/api/auth/login').send({ email: 'patient1@test.com', password: 'wrongpass' });
    expect(bad.status).toBe(401);
  });
  it('protects routes', async () => {
    expect((await request(app).get('/api/providers')).status).toBe(401);
    expect((await request(app).get('/api/providers').set(as('garbage'))).status).toBe(401);
  });
  it('normalizes email casing and surrounding whitespace during login', async () => {
    const registered = await signup('patient');
    const login = await request(app).post('/api/auth/login')
      .send({ email: ` ${registered.res.body.user.email.toUpperCase()} `, password: 'password123' });
    expect(login.status).toBe(200);
    expect(login.body.user.email).toBe(registered.res.body.user.email);
  });
  it('rejects invalid roles and malformed email addresses at registration', async () => {
    const invalidRole = await request(app).post('/api/auth/register')
      .send({ name: 'Test User', email: 'role@test.com', password: 'password123', role: 'admin' });
    const invalidEmail = await request(app).post('/api/auth/register')
      .send({ name: 'Test User', email: 'not-an-email', password: 'password123', role: 'patient' });
    expect(invalidRole.status).toBe(400);
    expect(invalidEmail.status).toBe(400);
  });
  it('rejects non-string passwords instead of returning a server error', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Test User', email: 'number@test.com', password: 12345678, role: 'patient' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });
  it('rejects a validly signed token after its user has been deleted', async () => {
    const patient = await signup('patient');
    await User.findByIdAndDelete(patient.id);
    const res = await request(app).get('/api/auth/me').set(as(patient.token));
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('User no longer exists');
  });
});

describe('availability & slots', () => {
  it('only providers can set availability, with validation', async () => {
    const patient = await signup('patient');
    const provider = await signup('provider');
    const body = { workDays: [1], startHour: 10, endHour: 12, slotMinutes: 60 };
    expect((await request(app).put('/api/providers/me/availability').set(as(patient.token)).send(body)).status).toBe(403);
    expect((await request(app).put('/api/providers/me/availability').set(as(provider.token)).send({ ...body, endHour: 8 })).status).toBe(400);
    expect((await request(app).put('/api/providers/me/availability').set(as(provider.token)).send(body)).status).toBe(200);
  });
  it('lists slots and marks booked ones unavailable', async () => {
    const patient = await signup('patient');
    const provider = await signup('provider');
    const { date, start } = nextMonday();
    await request(app).post('/api/appointments').set(as(patient.token)).send({ providerId: provider.id, start });
    const res = await request(app).get(`/api/providers/${provider.id}/slots?date=${date}`).set(as(patient.token));
    expect(res.body).toHaveLength(16);
    expect(res.body.find((s) => s.start === start).available).toBe(false);
    expect(res.body.filter((s) => s.available)).toHaveLength(15);
  });
  it('rejects an impossible calendar date when listing slots', async () => {
    const patient = await signup('patient');
    const provider = await signup('provider');
    const res = await request(app).get(`/api/providers/${provider.id}/slots?date=2030-02-31`).set(as(patient.token));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('date must be YYYY-MM-DD');
  });
  it('returns a client error for a malformed provider id in the slots route', async () => {
    const patient = await signup('patient');
    const res = await request(app).get('/api/providers/not-an-id/slots?date=2030-01-07').set(as(patient.token));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid _id');
  });
  it('returns only public provider fields in the provider directory', async () => {
    const patient = await signup('patient');
    await signup('provider');
    const res = await request(app).get('/api/providers').set(as(patient.token));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].passwordHash).toBeUndefined();
    expect(res.body[0].email).toBeUndefined();
  });
});

describe('booking', () => {
  it('books a valid slot', async () => {
    const patient = await signup('patient');
    const provider = await signup('provider');
    const res = await request(app).post('/api/appointments').set(as(patient.token)).send({ providerId: provider.id, start: nextMonday().start });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('booked');
  });
  it('rejects past, misaligned and out-of-hours times; providers cannot book', async () => {
    const patient = await signup('patient');
    const provider = await signup('provider');
    const post = (start, t = patient.token) => request(app).post('/api/appointments').set(as(t)).send({ providerId: provider.id, start });
    expect((await post('2020-01-06T09:00:00.000Z')).status).toBe(400);
    expect((await post(nextMonday('09:10').start)).status).toBe(400);
    expect((await post(nextMonday('20:00').start)).status).toBe(400);
    expect((await post('nonsense')).status).toBe(400);
    expect((await post(nextMonday().start, provider.token)).status).toBe(403);
  });
  it('rejects a booking request with no provider id', async () => {
    const patient = await signup('patient');
    const res = await request(app).post('/api/appointments').set(as(patient.token))
      .send({ start: nextMonday().start });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('providerId is required');
  });
  it('rejects appointment reasons longer than the model limit', async () => {
    const patient = await signup('patient');
    const provider = await signup('provider');
    const res = await request(app).post('/api/appointments').set(as(patient.token))
      .send({ providerId: provider.id, start: nextMonday().start, reason: 'x'.repeat(201) });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });
  it('does not allow patients to retrieve provider-only statistics', async () => {
    const patient = await signup('patient');
    const res = await request(app).get('/api/appointments/stats').set(as(patient.token));
    expect(res.status).toBe(403);
  });
  it('returns 409 when the slot is already booked', async () => {
    const p1 = await signup('patient');
    const p2 = await signup('patient');
    const provider = await signup('provider');
    const { start } = nextMonday();
    await request(app).post('/api/appointments').set(as(p1.token)).send({ providerId: provider.id, start });
    const res = await request(app).post('/api/appointments').set(as(p2.token)).send({ providerId: provider.id, start });
    expect(res.status).toBe(409);
  });
  it('allows only ONE of 10 simultaneous bookings for the same slot', async () => {
    const provider = await signup('provider');
    const patients = [];
    for (let i = 0; i < 10; i++) patients.push(await signup('patient'));
    const { start } = nextMonday();
    const results = await Promise.all(
      patients.map((p) => request(app).post('/api/appointments').set(as(p.token)).send({ providerId: provider.id, start }))
    );
    const codes = results.map((r) => r.status);
    expect(codes.filter((c) => c === 201)).toHaveLength(1);
    expect(codes.filter((c) => c === 409)).toHaveLength(9);
    expect(await Appointment.countDocuments({ status: 'booked' })).toBe(1);
  });
});

describe('cancel, reschedule, status', () => {
  async function setup() {
    const patient = await signup('patient');
    const provider = await signup('provider');
    const { start } = nextMonday();
    const appt = (await request(app).post('/api/appointments').set(as(patient.token)).send({ providerId: provider.id, start })).body;
    return { patient, provider, appt, start };
  }
  it('cancelling frees the slot for someone else', async () => {
    const { patient, provider, appt, start } = await setup();
    expect((await request(app).patch(`/api/appointments/${appt._id}/cancel`).set(as(patient.token))).status).toBe(200);
    const other = await signup('patient');
    expect((await request(app).post('/api/appointments').set(as(other.token)).send({ providerId: provider.id, start })).status).toBe(201);
  });
  it('forbids other users from cancelling', async () => {
    const { appt } = await setup();
    const stranger = await signup('patient');
    expect((await request(app).patch(`/api/appointments/${appt._id}/cancel`).set(as(stranger.token))).status).toBe(403);
  });
  it('reschedules to a free slot and rejects a taken one', async () => {
    const { patient, provider, appt } = await setup();
    const free = nextMonday('10:00').start;
    const ok = await request(app).patch(`/api/appointments/${appt._id}/reschedule`).set(as(patient.token)).send({ start: free });
    expect(ok.status).toBe(200);
    expect(new Date(ok.body.start).toISOString()).toBe(free);
    const other = await signup('patient');
    await request(app).post('/api/appointments').set(as(other.token)).send({ providerId: provider.id, start: nextMonday('11:00').start });
    const clash = await request(app).patch(`/api/appointments/${appt._id}/reschedule`).set(as(patient.token)).send({ start: nextMonday('11:00').start });
    expect(clash.status).toBe(409);
  });
  it('lets the provider mark completed, and reports stats', async () => {
    const { patient, provider, appt } = await setup();
    expect((await request(app).patch(`/api/appointments/${appt._id}/status`).set(as(patient.token)).send({ status: 'completed' })).status).toBe(403);
    expect((await request(app).patch(`/api/appointments/${appt._id}/status`).set(as(provider.token)).send({ status: 'bogus' })).status).toBe(400);
    expect((await request(app).patch(`/api/appointments/${appt._id}/status`).set(as(provider.token)).send({ status: 'completed' })).status).toBe(200);
    const stats = await request(app).get('/api/appointments/stats').set(as(provider.token));
    expect(stats.body).toMatchObject({ total: 1, byStatus: { completed: 1 }, cancellationRate: 0 });
  });
  it('shows each user their own appointments', async () => {
    const { patient, provider } = await setup();
    expect((await request(app).get('/api/appointments/mine').set(as(patient.token))).body).toHaveLength(1);
    expect((await request(app).get('/api/appointments/mine').set(as(provider.token))).body).toHaveLength(1);
    const stranger = await signup('patient');
    expect((await request(app).get('/api/appointments/mine').set(as(stranger.token))).body).toHaveLength(0);
  });
  it('rejects an impossible date filter for the appointment list', async () => {
    const { patient } = await setup();
    const res = await request(app).get('/api/appointments/mine?date=2030-02-31').set(as(patient.token));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('date must be YYYY-MM-DD');
  });
  it('allows the provider to cancel their own appointment and release the slot', async () => {
    const { provider, appt, start } = await setup();
    const cancelled = await request(app).patch(`/api/appointments/${appt._id}/cancel`).set(as(provider.token));
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe('cancelled');
    const slots = await request(app).get(`/api/providers/${provider.id}/slots?date=${nextMonday().date}`).set(as(provider.token));
    expect(slots.body.find((slot) => slot.start === start).available).toBe(true);
  });
  it('does not allow changing a completed appointment a second time', async () => {
    const { provider, appt } = await setup();
    const done = await request(app).patch(`/api/appointments/${appt._id}/status`).set(as(provider.token)).send({ status: 'completed' });
    const repeated = await request(app).patch(`/api/appointments/${appt._id}/status`).set(as(provider.token)).send({ status: 'no-show' });
    expect(done.status).toBe(200);
    expect(repeated.status).toBe(400);
    expect(repeated.body.error).toBe('Appointment is already completed');
  });
});
