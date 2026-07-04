// Seeds the database with sample zones, rate cards, and one user per role.
// Run with: npm run seed  (from inside /server)
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Zone = require('../models/Zone');
const RateCard = require('../models/RateCard');
const User = require('../models/User');

async function seed() {
  await connectDB();

  console.log('[seed] Clearing existing zones, rate cards, and demo users...');
  await Zone.deleteMany({});
  await RateCard.deleteMany({});
  await User.deleteMany({ email: { $in: ['admin@lastmile.com', 'agent1@lastmile.com', 'agent2@lastmile.com', 'customer@lastmile.com'] } });

  console.log('[seed] Creating zones...');
  const zoneNorth = await Zone.create({
    name: 'Zone North',
    pincodes: ['110001', '110002', '110003'],
    center: { type: 'Point', coordinates: [77.209, 28.6139] } // Delhi
  });
  const zoneSouth = await Zone.create({
    name: 'Zone South',
    pincodes: ['560001', '560002', '560003'],
    center: { type: 'Point', coordinates: [77.5946, 12.9716] } // Bengaluru
  });

  console.log('[seed] Creating rate cards...');
  await RateCard.create([
    {
      pickupZone: zoneNorth._id,
      dropZone: zoneNorth._id,
      customerType: 'B2C',
      ratePerKg: 25,
      minCharge: 40,
      codSurchargeFlat: 20,
      codSurchargePercent: 0
    },
    {
      pickupZone: zoneNorth._id,
      dropZone: zoneNorth._id,
      customerType: 'B2B',
      ratePerKg: 18,
      minCharge: 60,
      codSurchargeFlat: 15,
      codSurchargePercent: 0
    },
    {
      pickupZone: zoneNorth._id,
      dropZone: zoneSouth._id,
      customerType: 'B2C',
      ratePerKg: 45,
      minCharge: 80,
      codSurchargeFlat: 30,
      codSurchargePercent: 1.5
    },
    {
      pickupZone: zoneNorth._id,
      dropZone: zoneSouth._id,
      customerType: 'B2B',
      ratePerKg: 35,
      minCharge: 100,
      codSurchargeFlat: 25,
      codSurchargePercent: 1
    },
    {
      pickupZone: zoneSouth._id,
      dropZone: zoneSouth._id,
      customerType: 'B2C',
      ratePerKg: 22,
      minCharge: 35,
      codSurchargeFlat: 20,
      codSurchargePercent: 0
    },
    {
      pickupZone: zoneSouth._id,
      dropZone: zoneNorth._id,
      customerType: 'B2C',
      ratePerKg: 45,
      minCharge: 80,
      codSurchargeFlat: 30,
      codSurchargePercent: 1.5
    }
  ]);

  console.log('[seed] Creating demo users (password for all: Passw0rd!)...');
  await User.create({
    name: 'Ava Admin',
    email: 'admin@lastmile.com',
    password: 'Passw0rd!',
    role: 'admin'
  });

  await User.create({
    name: 'Raj Agent (North)',
    email: 'agent1@lastmile.com',
    password: 'Passw0rd!',
    role: 'delivery_agent',
    isAvailable: true,
    currentLocation: { type: 'Point', coordinates: [77.21, 28.615] } // near Zone North
  });

  await User.create({
    name: 'Priya Agent (South)',
    email: 'agent2@lastmile.com',
    password: 'Passw0rd!',
    role: 'delivery_agent',
    isAvailable: true,
    currentLocation: { type: 'Point', coordinates: [77.595, 12.97] } // near Zone South
  });

  await User.create({
    name: 'Chris Customer',
    email: 'customer@lastmile.com',
    password: 'Passw0rd!',
    role: 'customer'
  });

  console.log('[seed] Done. Demo accounts:');
  console.log('  admin@lastmile.com / Passw0rd!');
  console.log('  agent1@lastmile.com / Passw0rd!  (Zone North)');
  console.log('  agent2@lastmile.com / Passw0rd!  (Zone South)');
  console.log('  customer@lastmile.com / Passw0rd!');

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
