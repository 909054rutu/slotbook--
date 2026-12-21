const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('./asyncHandler');
const { HttpError } = require('./errorHandler');

exports.requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) throw new HttpError(401, 'Authentication required');
  const { id } = jwt.verify(header.slice(7), process.env.JWT_SECRET);
  const user = await User.findById(id);
  if (!user) throw new HttpError(401, 'User no longer exists');
  req.user = user;
  next();
});

exports.requireRole = (role) => (req, res, next) =>
  req.user.role === role ? next() : next(new HttpError(403, `Only ${role}s can do this`));
