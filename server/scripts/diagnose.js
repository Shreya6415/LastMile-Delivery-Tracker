require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

(async () => {
  console.log('MONGO_URI in use:', process.env.MONGO_URI);
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to DB:', mongoose.connection.name);

  const user = await User.findOne({ email: 'admin@lastmile.com' }).select('+password');
  if (!user) {
    console.log('RESULT: No user found with that email in this database.');
  } else {
    console.log('User found:', user.email, '| role:', user.role);
    console.log('Password hash looks valid:', /^\$2[aby]\$/.test(user.password), '| length:', user.password.length);
    const matches = await bcrypt.compare('Passw0rd!', user.password);
    console.log('Does "Passw0rd!" match the stored hash?', matches);
  }
  await mongoose.disconnect();
})();