const Order = require('../models/Order');
const User = require('../models/User');
const { calculateOrderRate, RateEngineError, resolveZoneByPincode } = require('../utils/rateEngine');
const { autoAssignAgent } = require('../utils/assignmentEngine');
const { sendStatusEmail } = require('../utils/mailer');

// Default number of days to push a failed delivery out to when auto-rescheduling.
const AUTO_RESCHEDULE_DAYS = 2;

function actorLabel(user) {
  return `${user.role}:${user._id}`;
}

// POST /api/orders/quote - preview charges before order confirmation (no DB write)
async function getQuote(req, res) {
  try {
    const quote = await calculateOrderRate(req.body);
    res.json({
      success: true,
      volumetricWeight: quote.volumetricWeight,
      billableWeight: quote.billableWeight,
      ratePerKg: quote.ratePerKg,
      freightCharge: quote.freightCharge,
      codSurcharge: quote.codSurcharge,
      totalCharge: quote.totalCharge,
      pickupZone: quote.pickupZone.name,
      dropZone: quote.dropZone.name
    });
  } catch (err) {
    const status = err instanceof RateEngineError ? 400 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// POST /api/orders - create a confirmed order (customer, or admin creating on behalf of a customer)
async function createOrder(req, res) {
  try {
    const body = req.body;
    const quote = await calculateOrderRate(body);

    const customerId = req.user.role === 'admin' && body.customerId ? body.customerId : req.user._id;

    if (!body.pickupLocation || !body.dropLocation) {
      return res.status(400).json({
        success: false,
        message: 'pickupLocation and dropLocation ({lat, lng}) are required for geospatial agent assignment.'
      });
    }

    const order = new Order({
      customer: customerId,
      pickupAddress: body.pickupAddress,
      pickupPincode: body.pickupPincode,
      pickupLocation: { type: 'Point', coordinates: [body.pickupLocation.lng, body.pickupLocation.lat] },
      dropAddress: body.dropAddress,
      dropPincode: body.dropPincode,
      dropLocation: { type: 'Point', coordinates: [body.dropLocation.lng, body.dropLocation.lat] },
      pickupZone: quote.pickupZone._id,
      dropZone: quote.dropZone._id,
      dimensions: body.dimensions,
      actualWeight: body.actualWeight,
      volumetricWeight: quote.volumetricWeight,
      billableWeight: quote.billableWeight,
      orderType: body.orderType,
      paymentType: body.paymentType,
      charges: {
        ratePerKg: quote.ratePerKg,
        freightCharge: quote.freightCharge,
        codSurcharge: quote.codSurcharge,
        totalCharge: quote.totalCharge
      },
      status: 'Pending'
    });

    // Append initial immutable tracking event.
    order.trackingHistory.push({ status: 'Pending', actor: actorLabel(req.user), note: 'Order created.' });

    const agent = await autoAssignAgent(order, { reason: 'initial-assignment' });
    if (agent) {
      order.status = 'Assigned';
      order.trackingHistory.push({
        status: 'Assigned',
        actor: 'system',
        note: `Auto-assigned nearest available agent: ${agent.name}.`
      });
    }

    await order.save();

    const populated = await Order.findById(order._id)
      .populate('customer', 'name email phone')
      .populate('assignedAgent', 'name email phone');

    res.status(201).json({ success: true, order: populated });
  } catch (err) {
    const status = err instanceof RateEngineError ? 400 : 500;
    res.status(status).json({ success: false, message: err.message });
  }
}

// GET /api/orders - role-scoped list
async function listOrders(req, res) {
  try {
    const filter = {};
    if (req.user.role === 'customer') filter.customer = req.user._id;
    if (req.user.role === 'delivery_agent') filter.assignedAgent = req.user._id;
    // admin: no filter, sees everything

    if (req.query.status) filter.status = req.query.status;

    const orders = await Order.find(filter)
      .populate('customer', 'name email phone')
      .populate('assignedAgent', 'name email phone')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: orders.length, orders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/orders/:id
async function getOrder(req, res) {
  try {
    const order = await Order.findById(req.params.id)
      .populate('customer', 'name email phone')
      .populate('assignedAgent', 'name email phone')
      .populate('assignmentHistory.agent', 'name email');

    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    const isOwner = order.customer._id.toString() === req.user._id.toString();
    const isAssignedAgent = order.assignedAgent && order.assignedAgent._id.toString() === req.user._id.toString();
    if (req.user.role !== 'admin' && !isOwner && !isAssignedAgent) {
      return res.status(403).json({ success: false, message: 'You do not have access to this order.' });
    }

    res.json({ success: true, order });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// PATCH /api/orders/:id/status - lifecycle transitions, including the Failed-delivery flow
async function updateOrderStatus(req, res) {
  try {
    const { status, note } = req.body;

    if (!Order.ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: `Invalid status "${status}".` });
    }

    const order = await Order.findById(req.params.id).populate('customer', 'name email');
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    const isAssignedAgent = order.assignedAgent && order.assignedAgent.toString() === req.user._id.toString();
    if (req.user.role === 'delivery_agent' && !isAssignedAgent) {
      return res.status(403).json({ success: false, message: 'You are not assigned to this order.' });
    }
    if (req.user.role === 'customer') {
      return res.status(403).json({ success: false, message: 'Customers cannot update delivery status.' });
    }

    order.status = status;
    // Append-only push - prior tracking entries are never mutated.
    order.trackingHistory.push({ status, actor: actorLabel(req.user), note });

    let emailNote = note || `Your order status has changed to ${status}.`;
    let rescheduleDateForEmail = null;

    if (status === 'Failed') {
      // --- Failed Delivery Flow ---
      order.failureCount += 1;

      const previousAgentId = order.assignedAgent;
      const newRescheduleDate = new Date();
      newRescheduleDate.setDate(newRescheduleDate.getDate() + AUTO_RESCHEDULE_DAYS);
      order.rescheduleDate = newRescheduleDate;

      // Auto reassign a new nearest available agent (excluding the one who just failed, if possible).
      const newAgent = await autoAssignAgent(order, {
        reason: 'reassignment-after-failure',
        excludeAgentId: previousAgentId
      });

      order.status = 'Rescheduled';
      order.trackingHistory.push({
        status: 'Rescheduled',
        actor: 'system',
        note: newAgent
          ? `Delivery failed. Rescheduled for ${newRescheduleDate.toDateString()} and reassigned to ${newAgent.name}.`
          : `Delivery failed. Rescheduled for ${newRescheduleDate.toDateString()}. No agent currently available nearby - will retry assignment.`
      });

      emailNote = 'Unfortunately your delivery attempt was unsuccessful.';
      rescheduleDateForEmail = newRescheduleDate;
    }

    await order.save();

    await sendStatusEmail(order.customer.email, {
      customerName: order.customer.name,
      orderId: order._id,
      status: order.status,
      note: emailNote,
      rescheduleDate: rescheduleDateForEmail
    });

    const populated = await Order.findById(order._id)
      .populate('customer', 'name email phone')
      .populate('assignedAgent', 'name email phone');

    res.json({ success: true, order: populated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/orders/:id/timeline - convenience endpoint returning just the immutable history array
async function getTimeline(req, res) {
  try {
    const order = await Order.findById(req.params.id).select('trackingHistory customer assignedAgent');
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    const isOwner = order.customer.toString() === req.user._id.toString();
    const isAssignedAgent = order.assignedAgent && order.assignedAgent.toString() === req.user._id.toString();
    if (req.user.role !== 'admin' && !isOwner && !isAssignedAgent) {
      return res.status(403).json({ success: false, message: 'You do not have access to this order.' });
    }

    res.json({ success: true, history: order.trackingHistory });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/orders/agents/nearby?lat=..&lng=.. (admin) - preview of geospatial assignment candidates
async function previewNearestAgents(req, res) {
  try {
    const { lat, lng } = req.query;
    if (!lat || !lng) {
      return res.status(400).json({ success: false, message: 'lat and lng query params are required.' });
    }

    const agents = await User.find({
      role: 'delivery_agent',
      isAvailable: true,
      currentLocation: {
        $nearSphere: {
          $geometry: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
          $maxDistance: 50000
        }
      }
    }).select('name email phone currentLocation isAvailable');

    res.json({ success: true, agents });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = {
  getQuote,
  createOrder,
  listOrders,
  getOrder,
  updateOrderStatus,
  getTimeline,
  previewNearestAgents
};
