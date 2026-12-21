const mongoose = require('mongoose');

const availabilitySchema = new mongoose.Schema(
  {
    workDays: { type: [Number], default: [1, 2, 3, 4, 5] }, // 0 = Sunday
    startHour: { type: Number, default: 9 },
    endHour: { type: Number, default: 17 },
    slotMinutes: { type: Number, default: 30 },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Email is invalid'],
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['patient', 'provider'], required: [true, 'Role is required'] },
    specialty: { type: String, trim: true, maxlength: 80 },
    availability: { type: availabilitySchema, default: () => ({}) },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
