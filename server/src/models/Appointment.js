const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
  {
    provider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    start: { type: Date, required: true },
    reason: { type: String, trim: true, maxlength: 200 },
    status: { type: String, enum: ['booked', 'cancelled', 'completed', 'no-show'], default: 'booked' },
  },
  { timestamps: true }
);

// Core guarantee: a provider can have only ONE active booking per start time.
// Partial index => cancelled slots become bookable again. Enforced by MongoDB,
// so it holds even when two requests race.
appointmentSchema.index(
  { provider: 1, start: 1 },
  { unique: true, partialFilterExpression: { status: 'booked' } }
);
appointmentSchema.index({ patient: 1, start: 1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
