const express = require("express");
const { authMiddleware, adminMiddleware } = require("../Middleware/authMiddleware");
const {
  getBooks,
  getBookById,
  createBook,
  replaceBook,
  updateBook,
  deleteBook,
} = require("../Controllers/booksController");

const router = express.Router();

router.get("/", getBooks);
router.get("/:id", getBookById);
router.post("/", authMiddleware, adminMiddleware, createBook);
router.put("/:id", authMiddleware, adminMiddleware, replaceBook);
router.patch("/:id", authMiddleware, adminMiddleware, updateBook);
router.delete("/:id", authMiddleware, adminMiddleware, deleteBook);

module.exports = router;