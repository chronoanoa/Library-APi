const express = require("express");
const { loginUser, getProfile } = require("../Controllers/authController");
const { authMiddleware } = require("../Middleware/authMiddleware");

const router = express.Router();

router.post("/login", loginUser);
router.get("/profile", authMiddleware, getProfile);

module.exports = router;