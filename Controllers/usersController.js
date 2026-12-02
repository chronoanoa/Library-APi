const { pool } = require("../Config/db");

async function getUsers(req, res) {
  try {
    const result = await pool.query(
      `SELECT id, name, email, role, created_at
       FROM users
       ORDER BY id ASC`
    );

    return res.status(200).json(result.rows);
  } catch (err) {
    console.error("Get users error:", err);
    return res.status(500).json({ message: "Server Error" });
  }
}

module.exports = {
  getUsers,
};