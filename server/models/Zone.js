const mongoose = require('mongoose');

const ZoneSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    pincodes: [{ type: String, required: true, trim: true }],
    // Approximate center point of the zone; useful as a fallback pickup/drop
    // coordinate when a client does not supply live GPS coordinates.
    center: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] } // [lng, lat]
    }
  },
  { timestamps: true }
);

ZoneSchema.index({ center: '2dsphere' });
ZoneSchema.index({ pincodes: 1 });

module.exports = mongoose.models.Zone || mongoose.model('Zone', ZoneSchema);
