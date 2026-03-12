// backend/models/Message.js
const mongoose = require('mongoose');

const singleMessageSchema = new mongoose.Schema({
  from: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  content: {
    type: String,
    default: ''
  },
  imageUrl: {
    type: String,
    default: null
  },
  read: {
    type: Boolean,
    default: false
  }
}, { timestamps: true });

const conversationSchema = new mongoose.Schema(
  {
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    receiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Listing',
      required: true
    },
    productTitle: {
      type: String,
      default: ''
    },
    messages: [singleMessageSchema]
  },
  { timestamps: true }
);

module.exports = mongoose.model('Message', conversationSchema);