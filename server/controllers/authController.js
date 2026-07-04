const jwt = require('jsonwebtoken');
const User = require('../models/User');

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
}

// POST /api/auth/register
async function register(req, res) {
  try {
    const { name, email, password, role, phone, currentLocation } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'name, email and password are required.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    // Only allow self-registration as customer or delivery_agent.
    // Admin accounts must be seeded/created by an existing admin (see /api/auth/create-staff).
    const safeRole = ['customer', 'delivery_agent'].includes(role) ? role : 'customer';

    const user = await User.create({
      name,
      email,
      password,
      phone,
      role: safeRole,
      currentLocation:
        safeRole === 'delivery_agent' && currentLocation
          ? { type: 'Point', coordinates: currentLocation }
          : undefined
    });

    const token = signToken(user);
    res.status(201).json({ success: true, token, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// POST /api/auth/login
async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = signToken(user);
    res.json({ success: true, token, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

// GET /api/auth/me
async function getMe(req, res) {
  res.json({ success: true, user: req.user.toSafeObject() });
}

// POST /api/auth/create-staff (admin only) - lets an admin create other admins/agents
async function createStaff(req, res) {
  try {
    const { name, email, password, role, currentLocation, phone } = req.body;
    if (!['admin', 'delivery_agent'].includes(role)) {
      return res.status(400).json({ success: false, message: 'role must be "admin" or "delivery_agent".' });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name,
      email,
      password,
      role,
      phone,
      currentLocation: currentLocation ? { type: 'Point', coordinates: currentLocation } : undefined
    });

    res.status(201).json({ success: true, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = { register, login, getMe, createStaff };
