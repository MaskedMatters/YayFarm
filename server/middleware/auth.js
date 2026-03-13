const jwt = require('jsonwebtoken');

module.exports = function (req, res, next) {
  // Get token from header
  const token = req.header('Authorization');

  // Check if no token
  if (!token) {
    return res.status(401).json({ msg: 'No token, authorization denied' });
  }

  // Verify token
  try {
    const decoded = jwt.verify({
      // We assume Bearer token format
      // Remove "Bearer " prefix if exists
      token: token.startsWith('Bearer ') ? token.slice(7, token.length) : token
    }.token, process.env.JWT_SECRET || 'supersecretjwtkey_change_in_production');

    req.user = decoded.user;
    next();
  } catch (err) {
    res.status(401).json({ msg: 'Token is not valid' });
  }
};
