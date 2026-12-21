const User = require('../models/User');
const Appointment = require('../models/Appointment');
const asyncHandler = require('../middleware/asyncHandler');
const { HttpError } = require('../middleware/errorHandler');
const { parseDate, generateSlots } = require('../utils/slots');

exports.list = asyncHandler(async (req, res) => {
  const providers = await User.find({ role: 'provider' }).select('name specialty availability').sort('name');
  res.json(providers);
});

exports.slots = asyncHandler(async (req, res) => {
  const day = parseDate(req.query.date);
  if (!day) throw new HttpError(400, 'date must be YYYY-MM-DD');
  const provider = await User.findOne({ _id: req.params.id, role: 'provider' });
  if (!provider) throw new HttpError(404, 'Provider not found');

  const taken = await Appointment.find({
    provider: provider._id, status: 'booked',
    start: { $gte: day, $lt: new Date(day.getTime() + 864e5) },
  }).select('start');
  const takenSet = new Set(taken.map((a) => a.start.getTime()));
  const now = Date.now();

  res.json(generateSlots(provider, day).map((s) => ({
    start: s.toISOString(),
    available: !takenSet.has(s.getTime()) && s.getTime() > now,
  })));
});

exports.updateAvailability = asyncHandler(async (req, res) => {
  const { workDays, startHour, endHour, slotMinutes } = req.body;
  const errors = [];
  if (!Array.isArray(workDays) || !workDays.length || !workDays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) errors.push('workDays must be a non-empty list of 0-6');
  if (!Number.isInteger(startHour) || startHour < 0 || startHour > 23) errors.push('startHour must be an integer 0-23');
  if (!Number.isInteger(endHour) || endHour < 1 || endHour > 24 || endHour <= startHour) errors.push('endHour must be an integer after startHour (max 24)');
  if (![15, 20, 30, 45, 60].includes(slotMinutes)) errors.push('slotMinutes must be 15, 20, 30, 45 or 60');
  if (errors.length) throw new HttpError(400, 'Validation failed', errors);

  req.user.availability = { workDays: [...new Set(workDays)].sort(), startHour, endHour, slotMinutes };
  await req.user.save();
  res.json(req.user.availability);
});
