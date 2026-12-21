const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../middleware/asyncHandler');
const { HttpError } = require('../middleware/errorHandler');

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, specialty: u.specialty, availability: u.availability });
const sign = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, role, specialty } = req.body;
  if (typeof password !== 'string' || password.length < 8) {
    throw new HttpError(400, 'Validation failed', ['Password must be at least 8 characters']);
  }
  const user = await User.create({
    name, email, role, specialty: role === 'provider' ? specialty : undefined,
    passwordHash: await bcrypt.hash(password, 10),
  });
  res.status(201).json({ token: sign(user), user: publicUser(user) });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email || '').trim().toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(String(password || ''), user.passwordHash))) {
    throw new HttpError(401, 'Incorrect email or password');
  }
  res.json({ token: sign(user), user: publicUser(user) });
});

exports.me = (req, res) => res.json({ user: publicUser(req.user) });
