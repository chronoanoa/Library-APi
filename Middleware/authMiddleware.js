const jwt = require("jsonwebtoken");
const { pool } = require("../Config/db");

async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized: token missing" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;
    return next();
  } catch (err) {
    return res.status(401).json({ message: "Unauthorized: invalid or expired token" });
  }
}

function requireRole(...allowedRoles) {
  return async (req, res, next) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const result = await pool.query(
        "SELECT id, role FROM users WHERE id = $1",
        [req.user.id]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({ message: "Unauthorized: user not found" });
      }

      const currentRole = result.rows[0].role;
      req.user.role = currentRole;

      if (!allowedRoles.includes(currentRole)) {
        return res.status(403).json({ message: "Forbidden: insufficient permissions" });
      }

      return next();
    } catch (err) {
      console.error("Role middleware error:", err);
      return res.status(500).json({ message: "Server Error" });
    }
  };
}

const adminMiddleware = requireRole("admin");
const readerMiddleware = requireRole("reader");

module.exports = {
  authMiddleware,
  requireRole,
  adminMiddleware,
  readerMiddleware,
};