const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    items: [
      {
        listing: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Listing',
          required: true
        },
        title:    String,
        price:    Number,
        size:     String,
        quantity: { type: Number, default: 1 },
        imageUrl: String
      }
    ],
    total: {
      type: Number,
      required: true
    },
    status: {
      type: String,
      enum: ['Pending', 'Completed', 'Cancelled', 'Returned', 'Delivered'],
      default: 'Pending'
    },

    // ✅ بيانات التسليم — بيرفعها الـ Seller
    pickupInfo: {
      name:          { type: String },
      phone:         { type: String },
      street:        { type: String },
      city:          { type: String },
      gov:           { type: String },
      notes:         { type: String },
      scheduledDate: { type: String },
      submittedAt:   { type: Date }
    },

    // ✅ حالة الاستلام من السيلر — بتتغير من الـ Admin
    // null        → السيلر مسلمش pickup info لسه
    // 'Pending'   → السيلر رفع البيانات — مستنى الأدمن يكونفرم
    // 'Confirmed' → الأدمن كونفرم — هييجي ياخد المنتج من السيلر
    // 'Collected' → الأدمن استلم المنتج من السيلر
    pickupStatus: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Collected'],
      default: null
    },

    // ✅ حالة التوصيل للـ Buyer — بتتغير من الـ Admin
    // null              → لسه ما بدأش التوصيل
    // 'Processing'      → الأدمن عنده المنتج وبيجهزه للشحن
    // 'OutForDelivery'  → المنتج خرج للتوصيل للـ buyer
    // 'Delivered'       → المنتج وصل للـ buyer (بيغير order.status لـ Delivered أوتوماتيك)
    deliveryStatus: {
      type: String,
      enum: ['Processing', 'OutForDelivery', 'Delivered'],
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);