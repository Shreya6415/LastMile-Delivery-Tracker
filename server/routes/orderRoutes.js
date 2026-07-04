const express = require('express');
const {
  getQuote,
  createOrder,
  listOrders,
  getOrder,
  updateOrderStatus,
  getTimeline,
  previewNearestAgents
} = require('../controllers/orderController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect); // every order route requires authentication

router.post('/quote', getQuote); // any authenticated role can preview a quote
router.post('/', authorize('customer', 'admin'), createOrder);
router.get('/', listOrders); // role-scoped inside the controller
router.get('/agents/nearby', authorize('admin'), previewNearestAgents);
router.get('/:id', getOrder);
router.get('/:id/timeline', getTimeline);
router.patch('/:id/status', authorize('admin', 'delivery_agent'), updateOrderStatus);

module.exports = router;
