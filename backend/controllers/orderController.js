// Intended path: /backend/controllers/orderController.js
const Order = require('../models/Order');
const User = require('../models/User');

async function ensureMongoUser(req) {
  if (req.user) return req.user;
  if (!req.firebaseUser?.firebaseUid) return null;

  return User.findOneAndUpdate(
    { firebaseUid: req.firebaseUser.firebaseUid },
    {
      $setOnInsert: {
        firebaseUid: req.firebaseUser.firebaseUid,
        email: req.firebaseUser.email || `${req.firebaseUser.firebaseUid}@client.local`,
        name: req.firebaseUser.name || req.firebaseUser.email || 'Client',
        role: 'client',
      },
    },
    { new: true, upsert: true }
  );
}

// @desc    Fetch the logged-in client's orders, split into active vs history
// @route   GET /api/orders/me
// @access  Private (any authenticated + synced user)
exports.getMyOrders = async (req, res) => {
  try {
    const user = await ensureMongoUser(req);
    if (!user) {
      return res.status(404).json({ message: 'No profile synced yet. Call POST /api/users/sync first.' });
    }

    const orders = await Order.find({ userId: user._id }).sort({ createdAt: -1 });

    const active = orders.filter((o) => ['pending', 'accepted'].includes(o.status));
    const history = orders.filter((o) => ['completed', 'declined'].includes(o.status));

    res.json({ active, history });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching orders', error: error.message });
  }
};

// @desc    Create a new order for the logged-in client (from gallery item or product)
// @route   POST /api/orders
exports.createOrder = async (req, res) => {
  try {
    const user = await ensureMongoUser(req);
    if (!user) {
      return res.status(404).json({ message: 'No profile synced yet. Call POST /api/users/sync first.' });
    }

    const { items, totalAmount, notes } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'At least one item is required to place an order.' });
    }

    const sanitizedItems = items.map((item) => ({
      ...(item.productId ? { productId: item.productId } : {}),
      ...(item.galleryItemId ? { galleryItemId: item.galleryItemId } : {}),
      ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
      name: String(item.name || '').trim(),
      quantity: Math.max(1, Number(item.quantity) || 1),
      price: Math.max(0, Number(item.price) || 0),
    }));

    const computedTotal =
      totalAmount !== undefined && !Number.isNaN(Number(totalAmount))
        ? Math.max(0, Number(totalAmount))
        : sanitizedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

    const order = await Order.create({
      userId: user._id,
      items: sanitizedItems,
      totalAmount: computedTotal,
      notes: notes ? String(notes).trim() : '',
    });
    res.status(201).json(order);
  } catch (error) {
    res.status(400).json({ message: 'Error creating order', error: error.message });
  }
};
