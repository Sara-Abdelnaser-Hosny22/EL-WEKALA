// backend/models/Listing.js
const mongoose = require('mongoose');

const listingSchema = new mongoose.Schema(
  {
    owner: { // صاحب المنتج (اليوزر)
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    title: {
      type: String,
      required: true
    },
    
    price: {
      type: Number,
      required: true
    },
    
    // ✅ NEW: Sizes with stock AND dimensions
    sizes: [{
      size: {
        type: String,
        required: true,
        trim: true
      },
      stock: {
        type: Number,
        required: true,
        min: 0,
        default: 0
      },
      length: {
        type: Number,
        min: 0
      },
      width: {
        type: Number,
        min: 0
      }
    }],
    
    // ⚠️ DEPRECATED: Keep for backward compatibility (optional)
    size: String,
    length: Number,
    width: Number,
    
    category: String,      // Men / Women / Kids
    imageUrl: String,      // مثلا: "uploads/xxxxx.jpg"
    status: {
      type: String,
      enum: ['active', 'sold', 'hidden'],
      default: 'active'
    }
  },
  { timestamps: true }     // createdAt, updatedAt
);

// ✅ Virtual: Calculate total stock from all sizes
listingSchema.virtual('totalStock').get(function() {
  if (!this.sizes || this.sizes.length === 0) return 0;
  return this.sizes.reduce((total, sizeObj) => total + (sizeObj.stock || 0), 0);
});

// ✅ Virtual: Get sizes as comma-separated string (for display in cards)
listingSchema.virtual('sizesDisplay').get(function() {
  if (!this.sizes || this.sizes.length === 0) return '—';
  return this.sizes.map(s => s.size).join(', ');
});

// ✅ Method: Check if specific size is available
listingSchema.methods.isSizeAvailable = function(size, quantity = 1) {
  const sizeObj = this.sizes.find(s => s.size === size);
  return sizeObj && sizeObj.stock >= quantity;
};

// ✅ Method: Reduce stock for a size
listingSchema.methods.reduceStock = function(size, quantity) {
  const sizeObj = this.sizes.find(s => s.size === size);
  if (sizeObj && sizeObj.stock >= quantity) {
    sizeObj.stock -= quantity;
    return true;
  }
  return false;
};

// ✅ Method: Increase stock for a size (for returns/cancellations)
listingSchema.methods.increaseStock = function(size, quantity) {
  const sizeObj = this.sizes.find(s => s.size === size);
  if (sizeObj) {
    sizeObj.stock += quantity;
    return true;
  }
  return false;
};

// ✅ Configure virtuals to be included in JSON/Object output
listingSchema.set('toJSON', { virtuals: true });
listingSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Listing', listingSchema);