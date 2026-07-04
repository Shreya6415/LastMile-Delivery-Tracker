const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const PointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    // GeoJSON order is [longitude, latitude]
    coordinates: { type: [Number], default: [0, 0] }
  },
  { _id: false }
);

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    phone: { type: String, trim: true },
    role: {
      type: String,
      enum: ['admin', 'customer', 'delivery_agent'],
      required: true,
      default: 'customer'
    },

    // --- Delivery agent specific fields ---
    // Current agent location, used by the $nearSphere geospatial auto-assignment query.
    currentLocation: { type: PointSchema, default: () => ({ type: 'Point', coordinates: [0, 0] }) },
    isAvailable: { type: Boolean, default: true }, // only meaningful for delivery_agent
    vehicleType: { type: String, default: 'bike' },

    // --- Customer specific fields ---
    defaultAddress: { type: String }
  },
  { timestamps: true }
);

// 2dsphere index required for $nearSphere / $geoNear geospatial queries
UserSchema.index({ currentLocation: '2dsphere' });

UserSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

UserSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

UserSchema.methods.toSafeObject = function toSafeObject() {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.models.User || mongoose.model('User', UserSchema);
