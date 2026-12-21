const Appointment = require('../models/Appointment');
const User = require('../models/User');
const asyncHandler = require('../middleware/asyncHandler');
const { HttpError } = require('../middleware/errorHandler');
const { parseDate, isValidSlot } = require('../utils/slots');

async function validatedStart(providerId, raw) {
  if (!providerId) throw new HttpError(400, 'providerId is required');
  const start = new Date(raw);
  if (!raw || isNaN(start)) throw new HttpError(400, 'start must be a valid ISO date');
  if (start <= new Date()) throw new HttpError(400, 'Cannot book a time in the past');
  const provider = await User.findOne({ _id: providerId, role: 'provider' });
  if (!provider) throw new HttpError(404, 'Provider not found');
  if (!isValidSlot(provider, start)) throw new HttpError(400, 'That time is not an available slot for this provider');
  return start;
}

async function findOwned(req, { patientOnly = false, providerOnly = false } = {}) {
  const appt = await Appointment.findById(req.params.id);
  if (!appt) throw new HttpError(404, 'Appointment not found');
  const isPatient = appt.patient.equals(req.user._id);
  const isProvider = appt.provider.equals(req.user._id);
  const allowed = patientOnly ? isPatient : providerOnly ? isProvider : isPatient || isProvider;
  if (!allowed) throw new HttpError(403, 'You do not have access to this appointment');
  if (appt.status !== 'booked') throw new HttpError(400, `Appointment is already ${appt.status}`);
  return appt;
}

exports.create = asyncHandler(async (req, res) => {
  const { providerId, start, reason } = req.body;
  const startDate = await validatedStart(providerId, start);
  const appt = await Appointment.create({ provider: providerId, patient: req.user._id, start: startDate, reason });
  res.status(201).json(appt);
});

exports.mine = asyncHandler(async (req, res) => {
  const isProvider = req.user.role === 'provider';
  const filter = isProvider ? { provider: req.user._id } : { patient: req.user._id };
  if (req.query.date) {
    const day = parseDate(req.query.date);
    if (!day) throw new HttpError(400, 'date must be YYYY-MM-DD');
    filter.start = { $gte: day, $lt: new Date(day.getTime() + 864e5) };
  }
  const list = await Appointment.find(filter)
    .sort('start')
    .populate(isProvider ? 'patient' : 'provider', 'name specialty');
  res.json(list);
});

exports.cancel = asyncHandler(async (req, res) => {
  const appt = await findOwned(req);
  appt.status = 'cancelled';
  await appt.save();
  res.json(appt);
});

exports.reschedule = asyncHandler(async (req, res) => {
  const appt = await findOwned(req, { patientOnly: true });
  const start = await validatedStart(appt.provider, req.body.start);
  appt.start = start;
  await appt.save(); // unique index rejects with 11000 => 409 if taken
  res.json(appt);
});

exports.setStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['completed', 'no-show'].includes(status)) throw new HttpError(400, 'status must be completed or no-show');
  const appt = await findOwned(req, { providerOnly: true });
  appt.status = status;
  await appt.save();
  res.json(appt);
});

exports.stats = asyncHandler(async (req, res) => {
  const rows = await Appointment.aggregate([
    { $match: { provider: req.user._id } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
  const by = Object.fromEntries(rows.map((r) => [r._id, r.count]));
  const total = rows.reduce((s, r) => s + r.count, 0);
  res.json({ total, byStatus: by, cancellationRate: total ? +((by.cancelled || 0) / total).toFixed(2) : 0 });
});
