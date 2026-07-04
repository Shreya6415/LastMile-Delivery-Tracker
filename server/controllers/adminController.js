const Zone = require('../models/Zone');
const RateCard = require('../models/RateCard');
const User = require('../models/User');

// --- Zones ---
async function listZones(req, res) {
  const zones = await Zone.find().sort({ name: 1 });
  res.json({ success: true, zones });
}

async function createZone(req, res) {
  try {
    const { name, pincodes, center } = req.body;
    const zone = await Zone.create({
      name,
      pincodes,
      center: center ? { type: 'Point', coordinates: [center.lng, center.lat] } : undefined
    });
    res.status(201).json({ success: true, zone });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
}

// --- Rate Cards ---
async function listRateCards(req, res) {
  const rateCards = await RateCard.find().populate('pickupZone', 'name').populate('dropZone', 'name');
  res.json({ success: true, rateCards });
}

async function createRateCard(req, res) {
  try {
    const rateCard = await RateCard.create(req.body);
    res.status(201).json({ success: true, rateCard });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
}

async function updateRateCard(req, res) {
  try {
    const rateCard = await RateCard.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    if (!rateCard) return res.status(404).json({ success: false, message: 'Rate card not found.' });
    res.json({ success: true, rateCard });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
}

// --- Agents ---
async function listAgents(req, res) {
  const agents = await User.find({ role: 'delivery_agent' }).select('-password');
  res.json({ success: true, agents });
}

async function updateAgentAvailability(req, res) {
  try {
    const { isAvailable, currentLocation } = req.body;
    const update = {};
    if (typeof isAvailable === 'boolean') update.isAvailable = isAvailable;
    if (currentLocation) update.currentLocation = { type: 'Point', coordinates: [currentLocation.lng, currentLocation.lat] };

    const agent = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'delivery_agent' },
      update,
      { new: true }
    ).select('-password');

    if (!agent) return res.status(404).json({ success: false, message: 'Agent not found.' });
    res.json({ success: true, agent });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
}

module.exports = {
  listZones,
  createZone,
  listRateCards,
  createRateCard,
  updateRateCard,
  listAgents,
  updateAgentAvailability
};
