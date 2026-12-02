const express = require("express");
const {
  authMiddleware,
  readerMiddleware,
  adminMiddleware,
} = require("../Middleware/authMiddleware");
const {
  borrowBook,
  returnBook,
  getMyLoans,
  getAllLoans,
} = require("../Controllers/loansController");

const router = express.Router();

router.post("/", authMiddleware, readerMiddleware, borrowBook);
router.patch("/:id/return", authMiddleware, readerMiddleware, returnBook);
router.get("/my", authMiddleware, readerMiddleware, getMyLoans);
router.get("/", authMiddleware, adminMiddleware, getAllLoans);

module.exports = router;