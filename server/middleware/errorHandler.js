// Catches errors from async route handlers not already wrapped in try/catch,
// and formats Mongoose validation/cast errors consistently.
function errorHandler(err, req, res, next) {
  console.error('[error]', err);

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ success: false, message: messages.join(' ') });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: `Invalid value for field "${err.path}".` });
  }

  if (err.code === 11000) {
    return res.status(409).json({ success: false, message: 'Duplicate value violates a unique constraint.' });
  }

  res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Internal server error.' });
}

function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.originalUrl} not found.` });
}

module.exports = { errorHandler, notFound };
