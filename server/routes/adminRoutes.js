const express = require('express');
const {
  listZones,
  createZone,
  listRateCards,
  createRateCard,
  updateRateCard,
  listAgents,
  updateAgentAvailability
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/zones', authorize('admin'), listZones);
router.post('/zones', authorize('admin'), createZone);

router.get('/rate-cards', authorize('admin'), listRateCards);
router.post('/rate-cards', authorize('admin'), createRateCard);
router.patch('/rate-cards/:id', authorize('admin'), updateRateCard);

router.get('/agents', authorize('admin'), listAgents);

// Admins can update any agent; agents can update their own availability/location.
router.patch('/agents/:id/availability', authorize('admin', 'delivery_agent'), (req, res, next) => {
  if (req.user.role === 'delivery_agent' && req.user._id.toString() !== req.params.id) {
    return res.status(403).json({ success: false, message: 'Agents may only update their own availability.' });
  }
  next();
}, updateAgentAvailability);

module.exports = router;
