const express = require("express");
const { authMiddleware, adminMiddleware } = require("../Middleware/authMiddleware");
const { getUsers } = require("../Controllers/usersController");

const router = express.Router();

router.get("/", authMiddleware, adminMiddleware, getUsers);

module.exports = router;