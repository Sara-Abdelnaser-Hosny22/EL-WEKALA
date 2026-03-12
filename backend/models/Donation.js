// models/Donation.js — EL-WEKALA
const mongoose = require('mongoose');

const donationItemSchema = new mongoose.Schema({
  title:    { type: String, required: true },
  category: { type: String, default: 'Others' },
  imageUrl: { type: String },
  sizes: [{
    size:   { type: String, required: true },
    stock:  { type: Number, required: true, min: 1 },
    length: { type: Number },
    width:  { type: Number }
  }]
}, { _id: true });

const donationSchema = new mongoose.Schema({
  donor:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  charity: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items:   [donationItemSchema],

  status: {
    type: String,
    enum: ['Pending', 'Accepted', 'Rejected', 'PickupScheduled', 'OutForPickup', 'Received'],
    default: 'Pending'
  },

  // بيانات الاستلام — بتتضاف بعد قبول الجمعية
  pickup: {
    name:    { type: String },
    phone:   { type: String },
    street:  { type: String },
    city:    { type: String },
    gov:     { type: String },
    postal:  { type: String },
    notes:   { type: String },
    scheduledDate: { type: String }
  },

  rejectionReason: { type: String },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

donationSchema.pre('save', function() {
  this.updatedAt = new Date();
});

module.exports = mongoose.model('Donation', donationSchema);