const mongoose = require('mongoose');

const PointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true } // [lng, lat]
  },
  { _id: false }
);

// Append-only tracking history entry. This sub-schema has no update endpoints exposed -
// entries are only ever pushed via $push, never edited or removed, keeping the history immutable.
const TrackingEventSchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    actor: { type: String, required: true }, // e.g. "admin:<id>", "agent:<id>", "customer:<id>", "system"
    note: { type: String },
    timestamp: { type: Date, default: Date.now }
  },
  { _id: false }
);

const ORDER_STATUSES = [
  'Pending',
  'Assigned',
  'Picked Up',
  'In Transit',
  'Out for Delivery',
  'Delivered',
  'Failed',
  'Rescheduled',
  'Cancelled'
];

const OrderSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    pickupAddress: { type: String, required: true },
    pickupPincode: { type: String, required: true },
    pickupLocation: { type: PointSchema, required: true },

    dropAddress: { type: String, required: true },
    dropPincode: { type: String, required: true },
    dropLocation: { type: PointSchema, required: true },

    pickupZone: { type: mongoose.Schema.Types.ObjectId, ref: 'Zone' },
    dropZone: { type: mongoose.Schema.Types.ObjectId, ref: 'Zone' },

    dimensions: {
      length: { type: Number, required: true, min: 0 }, // cm
      breadth: { type: Number, required: true, min: 0 }, // cm
      height: { type: Number, required: true, min: 0 } // cm
    },
    actualWeight: { type: Number, required: true, min: 0 }, // kg
    volumetricWeight: { type: Number, min: 0 },
    billableWeight: { type: Number, min: 0 },

    orderType: { type: String, enum: ['B2B', 'B2C'], required: true },
    paymentType: { type: String, enum: ['Prepaid', 'COD'], required: true },

    charges: {
      ratePerKg: { type: Number, default: 0 },
      freightCharge: { type: Number, default: 0 },
      codSurcharge: { type: Number, default: 0 },
      totalCharge: { type: Number, default: 0 }
    },

    status: { type: String, enum: ORDER_STATUSES, default: 'Pending' },

    assignedAgent: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assignmentHistory: [
      {
        agent: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        assignedAt: { type: Date, default: Date.now },
        reason: { type: String } // "initial-assignment" | "reassignment-after-failure"
      }
    ],

    failureCount: { type: Number, default: 0 },
    rescheduleDate: { type: Date, default: null },

    // Append-only, immutable tracking timeline. Only ever grown via $push.
    trackingHistory: { type: [TrackingEventSchema], default: [] }
  },
  { timestamps: true }
);

OrderSchema.index({ pickupLocation: '2dsphere' });
OrderSchema.index({ dropLocation: '2dsphere' });
OrderSchema.index({ customer: 1, createdAt: -1 });
OrderSchema.index({ assignedAgent: 1, status: 1 });

module.exports = mongoose.models.Order || mongoose.model('Order', OrderSchema);
module.exports.ORDER_STATUSES = ORDER_STATUSES;
