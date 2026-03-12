const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  accountType: { type: String, required: true }, // 'personal' or 'charity'

  // Personal fields
  username: String,
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phone: String,

  // Charity fields
  charityName: String,
  charityEmail: String,
  charityAddress: String,
  charityWebsite: String,

  // ✅ Array بدل String عشان نخزن أكتر من ملف
  // default: undefined عشان متظهرش في بيانات الـ personal users
  charityLicensePath: { type: [String], default: undefined }

}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);