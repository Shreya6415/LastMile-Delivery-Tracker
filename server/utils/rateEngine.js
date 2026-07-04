const Zone = require('../models/Zone');
const RateCard = require('../models/RateCard');

class RateEngineError extends Error {}

/**
 * Resolves the Zone document that owns a given pincode.
 */
async function resolveZoneByPincode(pincode) {
  const zone = await Zone.findOne({ pincodes: pincode });
  if (!zone) {
    throw new RateEngineError(`No serviceable zone configured for pincode "${pincode}".`);
  }
  return zone;
}

/**
 * Computes volumetric weight, billable weight, and total charge for an order.
 * dimensions are in cm, weight in kg. Volumetric formula: (L * B * H) / 5000
 */
async function calculateOrderRate({ pickupPincode, dropPincode, dimensions, actualWeight, orderType, paymentType }) {
  if (!dimensions || !dimensions.length || !dimensions.breadth || !dimensions.height) {
    throw new RateEngineError('Package dimensions (length, breadth, height) are required.');
  }
  if (!actualWeight || actualWeight <= 0) {
    throw new RateEngineError('A positive actual weight is required.');
  }
  if (!['B2B', 'B2C'].includes(orderType)) {
    throw new RateEngineError('orderType must be either "B2B" or "B2C".');
  }
  if (!['Prepaid', 'COD'].includes(paymentType)) {
    throw new RateEngineError('paymentType must be either "Prepaid" or "COD".');
  }

  const pickupZone = await resolveZoneByPincode(pickupPincode);
  const dropZone = await resolveZoneByPincode(dropPincode);

  const volumetricWeight = (dimensions.length * dimensions.breadth * dimensions.height) / 5000;
  const billableWeight = Math.max(actualWeight, volumetricWeight);

  const rateCard = await RateCard.findOne({
    pickupZone: pickupZone._id,
    dropZone: dropZone._id,
    customerType: orderType,
    isActive: true
  });

  if (!rateCard) {
    throw new RateEngineError(
      `No active rate card found for ${pickupZone.name} -> ${dropZone.name} (${orderType}).`
    );
  }

  let freightCharge = billableWeight * rateCard.ratePerKg;
  if (rateCard.minCharge && freightCharge < rateCard.minCharge) {
    freightCharge = rateCard.minCharge;
  }

  let codSurcharge = 0;
  if (paymentType === 'COD') {
    codSurcharge = rateCard.codSurchargeFlat + (freightCharge * rateCard.codSurchargePercent) / 100;
  }

  const totalCharge = Math.round((freightCharge + codSurcharge) * 100) / 100;

  return {
    pickupZone,
    dropZone,
    volumetricWeight: Math.round(volumetricWeight * 100) / 100,
    billableWeight: Math.round(billableWeight * 100) / 100,
    ratePerKg: rateCard.ratePerKg,
    freightCharge: Math.round(freightCharge * 100) / 100,
    codSurcharge: Math.round(codSurcharge * 100) / 100,
    totalCharge
  };
}

module.exports = { calculateOrderRate, resolveZoneByPincode, RateEngineError };
