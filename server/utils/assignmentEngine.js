const User = require('../models/User');

/**
 * Finds the nearest available delivery agent to a given [lng, lat] pickup point
 * using MongoDB's $nearSphere geospatial query against the 2dsphere index on
 * User.currentLocation. Optionally excludes an agent id (used on reassignment
 * after a failed delivery, so the same agent isn't picked again).
 */
async function findNearestAvailableAgent(pickupCoordinates, { excludeAgentId, maxDistanceMeters = 25000 } = {}) {
  if (
    !Array.isArray(pickupCoordinates) ||
    pickupCoordinates.length !== 2 ||
    pickupCoordinates.some((n) => typeof n !== 'number')
  ) {
    throw new Error('pickupCoordinates must be a [longitude, latitude] tuple.');
  }

  const query = {
    role: 'delivery_agent',
    isAvailable: true,
    currentLocation: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: pickupCoordinates },
        $maxDistance: maxDistanceMeters
      }
    }
  };

  if (excludeAgentId) {
    query._id = { $ne: excludeAgentId };
  }

  // $nearSphere already returns documents sorted nearest-first.
  const agent = await User.findOne(query);
  return agent;
}

/**
 * Auto-assigns the nearest available agent to an order document (in-memory mutation only;
 * caller is responsible for saving). Pushes an entry to assignmentHistory when successful.
 */
async function autoAssignAgent(order, { reason = 'initial-assignment', excludeAgentId } = {}) {
  const agent = await findNearestAvailableAgent(order.pickupLocation.coordinates, { excludeAgentId });

  if (!agent) {
    order.assignedAgent = null;
    return null;
  }

  order.assignedAgent = agent._id;
  order.assignmentHistory.push({ agent: agent._id, reason });
  return agent;
}

module.exports = { findNearestAvailableAgent, autoAssignAgent };
