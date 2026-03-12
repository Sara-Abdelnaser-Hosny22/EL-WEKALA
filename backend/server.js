// ====== IMPORTS ======
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');
const multer = require('multer');
const bcrypt = require('bcrypt');

const User = require('./models/User');
const Order = require('./models/Order');
const Listing = require('./models/Listing');
const Message = require('./models/Message');
const Donation = require('./models/Donation');

const app = express();

// ====== CONSTANTS ======
const SHIPPING_FEE = 50;

// ====== MIDDLEWARE ======
app.use(cors());
app.use(express.json());

// ====== MULTER STORAGE ======
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, 'uploads'));
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, unique + ext);
  }
});
const upload = multer({ storage });

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ====== MongoDB Connection ======
mongoose.connect('mongodb://127.0.0.1:27018/EL-WEKALA')
  .then(() => console.log('MongoDB Connected'))
  .catch(err => console.error('Mongo Error:', err));


// =====================================
// ========== AUTH & SIGNUP ============
// =====================================

app.post('/api/signup', async (req, res) => {
  try {
    const hashedPassword = await bcrypt.hash(req.body.password, 10);
    const newUser = new User({ ...req.body, password: hashedPassword, accountType: 'personal' });
    await newUser.save();
    res.status(201).json({ message: 'Personal user registered successfully', user: newUser });
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ message: 'Email already exists' });
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/signup/charity', upload.single('charityLicense'), async (req, res) => {
  try {
    const hashedPassword = await bcrypt.hash(req.body.password, 10);
    const newUser = new User({
      accountType: 'charity',
      email: req.body.charityEmail,
      password: hashedPassword,
      phone: req.body.phone,
      charityName: req.body.charityName,
      charityEmail: req.body.charityEmail,
      charityAddress: req.body.charityAddress,
      charityWebsite: req.body.charityWebsite,
      charityLicensePath: req.file ? [req.file.filename] : []
    });
    await newUser.save();
    res.status(201).json({ message: 'Charity registered successfully', user: newUser });
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ message: 'Email already exists' });
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/signin', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: 'Invalid email or password' });
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) return res.status(400).json({ message: 'Invalid email or password' });
    res.json({ message: 'Login successful', user });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});


// =====================================
// ========== ORDERS APIs ==============
// =====================================

app.post('/api/orders', async (req, res) => {
  try {
    const { userId, items } = req.body;
    if (!userId || !items || !Array.isArray(items) || items.length === 0)
      return res.status(400).json({ message: 'Missing required fields' });

    let orderItems = [], totalAmount = 0;
    for (const item of items) {
      const { listingId, size, quantity } = item;
      if (!listingId || !size || !quantity) return res.status(400).json({ message: 'Invalid item data' });
      const listing = await Listing.findById(listingId);
      if (!listing) return res.status(404).json({ message: `Product ${listingId} not found` });
      if (String(listing.owner) === String(userId)) return res.status(400).json({ message: 'You cannot buy your own product' });
      const sizeObj = listing.sizes.find(s => s.size === size);
      if (!sizeObj) return res.status(400).json({ message: `Size ${size} not found` });
      orderItems.push({ listing: listing._id, title: listing.title, price: listing.price, size, quantity, imageUrl: listing.imageUrl });
      totalAmount += listing.price * quantity;
    }
    const order = new Order({ user: userId, items: orderItems, total: totalAmount + SHIPPING_FEE, status: 'Pending' });
    await order.save();
    return res.status(201).json({ message: 'Order placed successfully', order });
  } catch (err) {
    console.error('BUY ORDER ERROR:', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// ✅ GET incoming orders للـ Seller
// ⚠️ لازم يكون قبل /api/orders/:orderId
app.get('/api/orders/seller/:userId', async (req, res) => {
  try {
    const listings   = await Listing.find({ owner: req.params.userId }).select('_id');
    const listingIds = listings.map(l => l._id);

    const orders = await Order.find({
      'items.listing': { $in: listingIds }
    }).sort({ createdAt: -1 });

    res.json({ orders });
  } catch (err) {
    console.error('GET seller orders error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/orders/:orderId', async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    return res.json({ order });
  } catch (err) { return res.status(500).json({ message: 'Server error' }); }
});

// ✅ FIXED: Cancel — بس لما status = Pending وما فيش pickupStatus
app.put('/api/orders/:orderId/cancel', async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.status !== 'Pending')
      return res.status(400).json({ message: 'Only pending orders can be cancelled' });

    if (order.pickupStatus)
      return res.status(400).json({ message: 'Cannot cancel after seller has submitted pickup info' });

    for (const item of order.items) {
      const listing = await Listing.findById(item.listing);
      if (listing) {
        const sizeObj = listing.sizes.find(s => s.size === item.size);
        if (sizeObj) sizeObj.stock += item.quantity;
        const totalStock = listing.sizes.reduce((sum, s) => sum + s.stock, 0);
        if (totalStock > 0) listing.status = 'active';
        await listing.save();
      }
    }
    order.status = 'Cancelled';
    await order.save();
    return res.json({ message: 'Order cancelled successfully', order });
  } catch (err) { return res.status(500).json({ message: 'Server error' }); }
});

// ✅ FIXED: Deliver — بس لما deliveryStatus = OutForDelivery
app.put('/api/orders/:orderId/deliver', async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.deliveryStatus !== 'OutForDelivery')
      return res.status(400).json({ message: 'Order must be out for delivery first' });

    order.status         = 'Delivered';
    order.deliveryStatus = 'Delivered';
    await order.save();
    return res.json({ message: 'Order marked as delivered', order });
  } catch (err) { return res.status(500).json({ message: 'Server error' }); }
});

app.put('/api/orders/:orderId/return', async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.status !== 'Delivered') return res.status(400).json({ message: 'Only delivered orders can be returned' });
    for (const item of order.items) {
      const listing = await Listing.findById(item.listing);
      if (listing) {
        const sizeObj = listing.sizes.find(s => s.size === item.size);
        if (sizeObj) sizeObj.stock += item.quantity;
        const totalStock = listing.sizes.reduce((sum, s) => sum + s.stock, 0);
        if (totalStock > 0) listing.status = 'active';
        await listing.save();
      }
    }
    order.status = 'Returned';
    await order.save();
    return res.json({ message: 'Order returned successfully', order });
  } catch (err) { return res.status(500).json({ message: 'Server error' }); }
});


// =====================================
// ========== LISTINGS APIs ============
// =====================================

app.get('/api/listings', async (req, res) => {
  const listings = await Listing.find({ status: 'active' }).sort({ createdAt: -1 });
  res.json({ listings });
});

app.get('/api/listings/:id', async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });
    res.json({ listing });
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

app.post('/api/listings', upload.single('productPhoto'), async (req, res) => {
  try {
    const { userId, productName, productPrice, productCategory } = req.body;
    let sizes = [];
    if (req.body.sizes) {
      try { sizes = typeof req.body.sizes === 'string' ? JSON.parse(req.body.sizes) : req.body.sizes; }
      catch (e) { return res.status(400).json({ message: 'Invalid sizes format' }); }
    }
    if (!Array.isArray(sizes) || sizes.length === 0)
      return res.status(400).json({ message: 'Please provide at least one size with stock' });

    for (const sizeObj of sizes) {
      if (!sizeObj.size || sizeObj.stock === undefined || sizeObj.stock < 0)
        return res.status(400).json({ message: 'Each size must have a valid size name and stock number' });
    }

    const imagePath = req.file ? `uploads/${req.file.filename}` : null;
    const listing = new Listing({ owner: userId, title: productName, price: Number(productPrice), category: productCategory, sizes, imageUrl: imagePath, status: 'active' });
    await listing.save();
    res.status(201).json({ message: 'Listing created successfully', listing });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

app.put('/api/listings/:id/stock', async (req, res) => {
  try {
    const { size, quantity, action } = req.body;
    if (!size || !quantity || !action) return res.status(400).json({ message: 'Missing required fields' });
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });
    const sizeObj = listing.sizes.find(s => s.size === size);
    if (!sizeObj) return res.status(404).json({ message: 'Size not found' });
    if (action === 'decrease') {
      if (sizeObj.stock < quantity) return res.status(400).json({ message: `Only ${sizeObj.stock} pieces available` });
      sizeObj.stock -= quantity;
    } else if (action === 'increase') {
      sizeObj.stock += quantity;
    }
    const totalStock = listing.sizes.reduce((sum, s) => sum + s.stock, 0);
    listing.status = totalStock === 0 ? 'sold' : 'active';
    await listing.save();
    res.json({ message: 'Stock updated successfully', updatedStock: sizeObj.stock });
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

app.put('/api/listings/:id', upload.single('productPhoto'), async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });
    const { userId } = req.body;
    if (String(listing.owner) !== String(userId)) return res.status(403).json({ message: 'Unauthorized' });
    if (req.body.productName)     listing.title    = req.body.productName;
    if (req.body.productPrice)    listing.price    = Number(req.body.productPrice);
    if (req.body.productCategory) listing.category = req.body.productCategory;
    if (req.body.sizes) {
      try { const sizes = typeof req.body.sizes === 'string' ? JSON.parse(req.body.sizes) : req.body.sizes; listing.sizes = sizes; }
      catch (e) { return res.status(400).json({ message: 'Invalid sizes format' }); }
    }
    if (req.file) listing.imageUrl = `uploads/${req.file.filename}`;
    const totalStock = listing.sizes.reduce((sum, s) => sum + s.stock, 0);
    if (totalStock > 0) listing.status = 'active';
    await listing.save();
    res.json({ message: 'Listing updated successfully', listing });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

app.delete('/api/listings/:id', async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });
    const userId = req.query.userId || req.body.userId;
    if (!userId) return res.status(400).json({ message: 'userId is required' });
    if (String(listing.owner) !== String(userId)) return res.status(403).json({ message: 'Unauthorized' });
    await Listing.findByIdAndDelete(req.params.id);
    res.json({ message: 'Listing deleted successfully' });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});


// =====================================
// ========== ACCOUNT APIs =============
// =====================================

app.get('/api/users/:userId', async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

app.get('/api/account/:userId/orders', async (req, res) => {
  const orders = await Order.find({ user: req.params.userId }).sort({ createdAt: -1 });
  res.json({ orders });
});

app.get('/api/account/:userId/listings', async (req, res) => {
  const listings = await Listing.find({ owner: req.params.userId }).sort({ createdAt: -1 });
  res.json({ listings });
});

app.put('/api/account/:userId/display-name', async (req, res) => {
  const { displayName } = req.body;
  const user = await User.findById(req.params.userId);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (user.accountType === 'charity') user.charityName = displayName;
  else user.username = displayName;
  await user.save();
  res.json({ message: 'Display name updated successfully', user });
});

app.get('/api/account/:userId/profile', async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

app.put('/api/account/:userId/profile', async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    const { name, phone, email, charityName, charityAddress, charityWebsite } = req.body;
    if (user.accountType === 'personal') {
      if (name  !== undefined) user.username = name;
      if (phone !== undefined) user.phone    = phone;
      if (email && email !== user.email) {
        const exists = await User.findOne({ email, _id: { $ne: user._id } });
        if (exists) return res.status(400).json({ message: 'Email already in use' });
        user.email = email;
      }
    }
    if (user.accountType === 'charity') {
      if (charityName    !== undefined) user.charityName    = charityName;
      if (charityAddress !== undefined) user.charityAddress = charityAddress;
      if (charityWebsite !== undefined) user.charityWebsite = charityWebsite;
      if (phone          !== undefined) user.phone          = phone;
      if (email && email !== user.email) {
        const exists = await User.findOne({ email, _id: { $ne: user._id } });
        if (exists) return res.status(400).json({ message: 'Email already in use' });
        user.email = email; user.charityEmail = email;
      }
    }
    await user.save();
    const updated = user.toObject(); delete updated.password;
    res.json({ message: 'Profile updated successfully', user: updated });
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

app.put('/api/account/:userId/password', async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return res.status(400).json({ message: 'Missing required fields' });
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) return res.status(400).json({ message: 'Current password is incorrect' });
    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    res.json({ message: 'Password updated successfully' });
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

app.post('/api/account/:userId/license', upload.single('licenseFile'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.accountType !== 'charity') return res.status(403).json({ message: 'Only charity accounts can upload licenses' });
    if (!Array.isArray(user.charityLicensePath)) user.charityLicensePath = user.charityLicensePath ? [user.charityLicensePath] : [];
    user.charityLicensePath.push(req.file.filename);
    await user.save();
    const updated = user.toObject(); delete updated.password;
    res.json({ message: 'License uploaded successfully', user: updated });
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

app.delete('/api/account/:userId/license/:filename', async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!Array.isArray(user.charityLicensePath)) user.charityLicensePath = [];
    user.charityLicensePath = user.charityLicensePath.filter(f => f !== req.params.filename);
    await user.save();
    const updated = user.toObject(); delete updated.password;
    res.json({ message: 'License removed successfully', user: updated });
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});


// =====================================
// ========== MESSAGES APIs ============
// =====================================

app.post('/api/messages', upload.single('msgImage'), async (req, res) => {
  try {
    const { senderId, receiverId, productId, productTitle, content } = req.body;
    const imageUrl = req.file ? `uploads/${req.file.filename}` : null;

    if (!senderId || !receiverId || !productId)
      return res.status(400).json({ message: 'Missing required fields' });
    if (!content && !imageUrl)
      return res.status(400).json({ message: 'Message must have text or image' });
    if (String(senderId) === String(receiverId))
      return res.status(400).json({ message: 'You cannot message yourself' });

    let conversation = await Message.findOne({
      productId,
      $or: [
        { senderId, receiverId },
        { senderId: receiverId, receiverId: senderId }
      ]
    });

    const newMsg = { from: senderId, content: content || '', imageUrl };

    if (conversation) {
      conversation.messages.push(newMsg);
      conversation.updatedAt = new Date();
      await conversation.save();
    } else {
      conversation = new Message({ senderId, receiverId, productId, productTitle, messages: [newMsg] });
      await conversation.save();
    }

    res.status(201).json({ message: 'Message sent successfully', conversation });
  } catch (err) {
    console.error('Send message error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/messages/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const conversations = await Message.find({
      $or: [{ senderId: userId }, { receiverId: userId }]
    }).sort({ updatedAt: -1 });

    const enriched = await Promise.all(conversations.map(async (conv) => {
      const isSender  = String(conv.senderId) === String(userId);
      const otherId   = isSender ? conv.receiverId : conv.senderId;
      const otherUser = await User.findById(otherId).select('username charityName email');
      const unreadCount = conv.messages.filter(m => String(m.from) !== String(userId) && !m.read).length;
      const lastMsg = conv.messages[conv.messages.length - 1];
      return {
        _id:          conv._id,
        productId:    conv.productId,
        productTitle: conv.productTitle,
        senderId:     conv.senderId,
        receiverId:   conv.receiverId,
        otherUser: {
          _id:   otherId,
          name:  otherUser?.username || otherUser?.charityName || 'Unknown',
          email: otherUser?.email || ''
        },
        lastMessage:  lastMsg || null,
        unreadCount,
        updatedAt:    conv.updatedAt
      };
    }));

    res.json({ conversations: enriched });
  } catch (err) {
    console.error('Get conversations error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/messages/:conversationId', async (req, res) => {
  try {
    const conversation = await Message.findById(req.params.conversationId);
    if (!conversation) return res.status(404).json({ message: 'Conversation not found' });
    res.json({ conversation });
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

app.put('/api/messages/:conversationId/read', async (req, res) => {
  try {
    const { userId } = req.body;
    const conversation = await Message.findById(req.params.conversationId);
    if (!conversation) return res.status(404).json({ message: 'Conversation not found' });
    conversation.messages.forEach(m => { if (String(m.from) !== String(userId)) m.read = true; });
    await conversation.save();
    res.json({ message: 'Messages marked as read' });
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});

app.get('/api/messages/user/:userId/unread-count', async (req, res) => {
  try {
    const { userId } = req.params;
    const conversations = await Message.find({
      $or: [{ senderId: userId }, { receiverId: userId }]
    });
    const totalUnread = conversations.reduce((sum, conv) => {
      return sum + conv.messages.filter(m => String(m.from) !== String(userId) && !m.read).length;
    }, 0);
    res.json({ unreadCount: totalUnread });
  } catch (err) { res.status(500).json({ message: 'Server error' }); }
});


// =====================================
// ========== DONATIONS APIs ===========
// =====================================

app.post('/api/donations', upload.array('itemImages', 10), async (req, res) => {
  try {
    const { donorId, charityId, items } = req.body;

    if (!donorId || !charityId || !items)
      return res.status(400).json({ message: 'donorId, charityId, and items are required' });

    const donor   = await User.findById(donorId);
    const charity = await User.findById(charityId);

    if (!donor)   return res.status(404).json({ message: 'Donor not found' });
    if (!charity) return res.status(404).json({ message: 'Charity not found' });
    if (charity.accountType !== 'charity')
      return res.status(400).json({ message: 'Target must be a charity account' });

    let parsedItems = [];
    try { parsedItems = JSON.parse(items); } catch (e) {
      return res.status(400).json({ message: 'Invalid items format' });
    }

    const files = req.files || [];
    parsedItems = parsedItems.map((item, i) => ({
      ...item,
      imageUrl: files[i] ? `uploads/${files[i].filename}` : null
    }));

    const donation = new Donation({ donor: donorId, charity: charityId, items: parsedItems });
    await donation.save();

    res.status(201).json({ message: 'Donation submitted successfully', donation });
  } catch (err) {
    console.error('POST /api/donations error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/donations/user/:userId', async (req, res) => {
  try {
    const donations = await Donation.find({ donor: req.params.userId })
      .populate('charity', 'charityName email phone')
      .sort({ createdAt: -1 });
    res.json({ donations });
  } catch (err) {
    console.error('GET /api/donations/user error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/donations/charity/:charityId', async (req, res) => {
  try {
    const donations = await Donation.find({ charity: req.params.charityId })
      .populate('donor', 'username email phone')
      .sort({ createdAt: -1 });
    res.json({ donations });
  } catch (err) {
    console.error('GET /api/donations/charity error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/donations/stats', async (req, res) => {
  try {
    const totalDonations = await Donation.countDocuments();
    const donations = await Donation.find({}, 'items');
    const totalItems = donations.reduce((sum, d) => sum + (d.items?.length || 0), 0);
    res.json({ totalDonations, totalItems });
  } catch (err) {
    console.error('GET /api/donations/stats error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/donations/:id', async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id)
      .populate('donor',   'username email phone')
      .populate('charity', 'charityName email phone address');

    if (!donation) return res.status(404).json({ message: 'Donation not found' });
    res.json({ donation });
  } catch (err) {
    console.error('GET /api/donations/:id error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.put('/api/donations/:id/accept', async (req, res) => {
  try {
    const { charityId } = req.body;
    const donation = await Donation.findById(req.params.id);
    if (!donation) return res.status(404).json({ message: 'Donation not found' });
    if (String(donation.charity) !== String(charityId)) return res.status(403).json({ message: 'Not authorized' });
    if (donation.status !== 'Pending') return res.status(400).json({ message: 'Donation is not pending' });
    donation.status = 'Accepted';
    await donation.save();
    res.json({ message: 'Donation accepted', donation });
  } catch (err) {
    console.error('PUT /api/donations/:id/accept error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.put('/api/donations/:id/reject', async (req, res) => {
  try {
    const { charityId, reason } = req.body;
    const donation = await Donation.findById(req.params.id);
    if (!donation) return res.status(404).json({ message: 'Donation not found' });
    if (String(donation.charity) !== String(charityId)) return res.status(403).json({ message: 'Not authorized' });
    if (donation.status !== 'Pending') return res.status(400).json({ message: 'Donation is not pending' });
    donation.status = 'Rejected';
    donation.rejectionReason = reason || '';
    await donation.save();
    res.json({ message: 'Donation rejected', donation });
  } catch (err) {
    console.error('PUT /api/donations/:id/reject error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.put('/api/donations/:id/pickup', async (req, res) => {
  try {
    const { donorId, name, phone, street, city, gov, postal, notes, scheduledDate } = req.body;
    const donation = await Donation.findById(req.params.id);
    if (!donation) return res.status(404).json({ message: 'Donation not found' });
    if (String(donation.donor) !== String(donorId)) return res.status(403).json({ message: 'Not authorized' });
    if (donation.status !== 'Accepted') return res.status(400).json({ message: 'Donation must be accepted first' });
    if (!name || !phone || !street || !city || !gov)
      return res.status(400).json({ message: 'Please fill all required pickup fields' });
    donation.pickup = { name, phone, street, city, gov, postal, notes, scheduledDate };
    donation.status = 'PickupScheduled';
    await donation.save();
    res.json({ message: 'Pickup info saved', donation });
  } catch (err) {
    console.error('PUT /api/donations/:id/pickup error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.put('/api/donations/:id/out-for-pickup', async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id);
    if (!donation) return res.status(404).json({ message: 'Donation not found' });
    if (donation.status !== 'PickupScheduled') return res.status(400).json({ message: 'Pickup not scheduled yet' });
    donation.status = 'OutForPickup';
    await donation.save();
    res.json({ message: 'Out for pickup', donation });
  } catch (err) {
    console.error('PUT /api/donations/:id/out-for-pickup error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.put('/api/donations/:id/received', async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id);
    if (!donation) return res.status(404).json({ message: 'Donation not found' });
    if (donation.status !== 'OutForPickup') return res.status(400).json({ message: 'Donation is not out for pickup' });
    donation.status = 'Received';
    await donation.save();
    res.json({ message: 'Donation received by charity', donation });
  } catch (err) {
    console.error('PUT /api/donations/:id/received error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.put('/api/donations/:id/complete', async (req, res) => {
  try {
    const { charityId } = req.body;
    const donation = await Donation.findById(req.params.id);
    if (!donation) return res.status(404).json({ message: 'Donation not found' });
    if (String(donation.charity) !== String(charityId)) return res.status(403).json({ message: 'Not authorized' });
    if (donation.status !== 'Received') return res.status(400).json({ message: 'Donation must be received first' });
    donation.status = 'Completed';
    await donation.save();
    res.json({ message: 'Donation completed', donation });
  } catch (err) {
    console.error('PUT /api/donations/:id/complete error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.put('/api/donations/:id/cancel', async (req, res) => {
  try {
    const { donorId } = req.body;
    const donation = await Donation.findById(req.params.id);
    if (!donation) return res.status(404).json({ message: 'Donation not found' });
    if (String(donation.donor) !== String(donorId)) return res.status(403).json({ message: 'Not authorized' });
    if (!['Pending', 'Accepted'].includes(donation.status))
      return res.status(400).json({ message: 'Cannot cancel at this stage' });
    donation.status = 'Cancelled';
    donation.rejectionReason = 'Cancelled by donor';
    await donation.save();
    res.json({ message: 'Donation cancelled', donation });
  } catch (err) {
    console.error('PUT /api/donations/:id/cancel error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/charities', async (req, res) => {
  try {
    const charities = await User.find({ accountType: 'charity' })
      .select('_id charityName email phone address website');
    res.json({ charities });
  } catch (err) {
    console.error('GET /api/charities error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});


// =====================================
// ========== PICKUP INFO APIs =========
// =====================================

// ✅ Seller يرفع بيانات التسليم
app.post('/api/orders/:orderId/pickup-info', async (req, res) => {
  try {
    const { userId, name, phone, street, city, gov, notes, scheduledDate } = req.body;
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const listing = await Listing.findById(order.items[0].listing);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });
    if (String(listing.owner) !== String(userId))
      return res.status(403).json({ message: 'Not authorized' });

    if (!name || !phone || !street || !city || !gov)
      return res.status(400).json({ message: 'Please fill all required fields' });

    order.pickupInfo   = { name, phone, street, city, gov, notes, scheduledDate, submittedAt: new Date() };
    order.pickupStatus = 'Pending';
    await order.save();

    res.json({ message: 'Pickup info submitted successfully', order });
  } catch (err) {
    console.error('POST pickup-info error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ جلب بيانات التسليم
app.get('/api/orders/:orderId/pickup-info', async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!order.pickupInfo) return res.status(404).json({ message: 'No pickup info submitted yet' });
    res.json({ pickupInfo: order.pickupInfo, pickupStatus: order.pickupStatus });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ Admin يغير حالة الـ Pickup
app.put('/api/orders/:orderId/pickup-status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['Pending', 'Confirmed', 'Collected'].includes(status))
      return res.status(400).json({ message: 'Invalid pickup status' });

    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!order.pickupInfo) return res.status(400).json({ message: 'No pickup info submitted yet' });

    order.pickupStatus = status;
    await order.save();

    res.json({ message: `Pickup status updated to ${status}`, order });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});


// =====================================
// ========== ADMIN APIs ===============
// =====================================

// ✅ GET all orders (admin)
app.get('/api/orders-admin', async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json({ orders });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ GET all users (admin)
app.get('/api/users-admin', async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ users });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ GET all listings including sold (admin)
app.get('/api/listings-all', async (req, res) => {
  try {
    const listings = await Listing.find().sort({ createdAt: -1 });
    res.json({ listings });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ GET all donations (admin)
app.get('/api/donations-admin', async (req, res) => {
  try {
    const donations = await Donation.find()
      .populate('donor',   'username email')
      .populate('charity', 'charityName email')
      .sort({ createdAt: -1 });
    res.json({ donations });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ Admin Login
const ADMIN_EMAIL    = 'admin@elwekala.com';
const ADMIN_PASSWORD = 'Admin@2025';

app.post('/api/admin/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });
    if (email !== ADMIN_EMAIL)       return res.status(401).json({ message: 'Invalid credentials' });
    if (password !== ADMIN_PASSWORD) return res.status(401).json({ message: 'Invalid credentials' });
    res.json({
      message: 'Admin login successful',
      admin: { _id: 'admin', username: 'Admin', email: ADMIN_EMAIL, isAdmin: true, accountType: 'admin' }
    });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ FIXED: Admin يغير delivery status
// Flow: Processing → OutForDelivery → Delivered
app.put('/api/orders/:orderId/delivery-status', async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['Processing', 'OutForDelivery', 'Delivered'];
    if (!validStatuses.includes(status))
      return res.status(400).json({ message: 'Invalid delivery status' });

    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    // التحقق من الـ flow الصح
    if (status === 'OutForDelivery' && order.deliveryStatus !== 'Processing')
      return res.status(400).json({ message: 'Order must be Processing first' });

    if (status === 'Delivered' && order.deliveryStatus !== 'OutForDelivery')
      return res.status(400).json({ message: 'Order must be Out for Delivery first' });

    order.deliveryStatus = status;
    if (status === 'Delivered') order.status = 'Delivered';
    await order.save();

    res.json({ message: `Delivery status updated to ${status}`, order });
  } catch (err) {
    console.error('delivery-status error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ Admin يشوف كل الأوردرات اللي فيها pickup info
app.get('/api/admin/orders-with-pickup', async (req, res) => {
  try {
    const orders = await Order.find({ pickupInfo: { $exists: true } }).sort({ createdAt: -1 });
    res.json({ orders });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ Admin يبدأ الـ delivery (يحول الأوردر لـ Processing بعد Collected)
app.put('/api/orders/:orderId/start-delivery', async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.pickupStatus !== 'Collected')
      return res.status(400).json({ message: 'Item must be collected first' });

    if (order.deliveryStatus)
      return res.status(400).json({ message: 'Delivery already started' });

    order.deliveryStatus = 'Processing';
    await order.save();

    res.json({ message: 'Delivery started — status set to Processing', order });
  } catch (err) {
    console.error('start-delivery error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});


// ====== START SERVER ======
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});