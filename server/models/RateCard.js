const mongoose = require('mongoose');

const RateCardSchema = new mongoose.Schema(
  {
    pickupZone: { type: mongoose.Schema.Types.ObjectId, ref: 'Zone', required: true },
    dropZone: { type: mongoose.Schema.Types.ObjectId, ref: 'Zone', required: true },
    customerType: { type: String, enum: ['B2B', 'B2C'], required: true },

    ratePerKg: { type: Number, required: true, min: 0 },
    minCharge: { type: Number, default: 0, min: 0 },

    // COD surcharge can be a flat fee, a percentage of the freight charge, or both.
    codSurchargeFlat: { type: Number, default: 0, min: 0 },
    codSurchargePercent: { type: Number, default: 0, min: 0 },

    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

// A given pickup/drop/customerType combination should resolve to a single active rate card.
RateCardSchema.index({ pickupZone: 1, dropZone: 1, customerType: 1 }, { unique: true });

module.exports = mongoose.models.RateCard || mongoose.model('RateCard', RateCardSchema);
