const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'email is not a valid email address'],
    },
    phone: {
      type: String,
      trim: true,
      match: [/^\+?[0-9 -]{7,15}$/, 'phone must be 7-15 digits'],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
