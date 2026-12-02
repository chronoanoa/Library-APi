const { pool } = require("../Config/db");

function parsePositiveInt(value) {
  if (typeof value === "number") {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const num = Number(value.trim());
    return num > 0 ? num : null;
  }
  return null;
}

async function borrowBook(req, res) {
  const userId = req.user.id;
  const bookId = parsePositiveInt(req.body.book_id);

  if (!bookId) {
    return res.status(400).json({ message: "Valid book_id is required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const bookRes = await client.query(
      "SELECT id, available_quantity FROM books WHERE id = $1 FOR UPDATE",
      [bookId]
    );

    if (bookRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Book not found" });
    }

    const book = bookRes.rows[0];
    if (book.available_quantity <= 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "No available copies left" });
    }

    const activeLoanRes = await client.query(
      `SELECT id FROM loans
       WHERE user_id = $1 AND book_id = $2 AND returned_at IS NULL`,
      [userId, bookId]
    );

    if (activeLoanRes.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        message: "You already have an active loan for this book",
      });
    }

    const loanInsert = await client.query(
      `INSERT INTO loans (user_id, book_id, returned_at)
       VALUES ($1, $2, NULL)
       RETURNING id, user_id, book_id, borrowed_at, returned_at`,
      [userId, bookId]
    );

    await client.query(
      `UPDATE books
       SET available_quantity = available_quantity - 1
       WHERE id = $1`,
      [bookId]
    );

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Book successfully borrowed",
      loan: loanInsert.rows[0],
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Borrow book error:", err);
    return res.status(500).json({ message: "Server Error" });
  } finally {
    client.release();
  }
}

async function returnBook(req, res) {
  const loanId = parsePositiveInt(req.params.id);
  if (!loanId) {
    return res.status(400).json({ message: "Invalid loan id" });
  }

  const userId = req.user.id;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const loanRes = await client.query(
      "SELECT id, user_id, book_id, returned_at FROM loans WHERE id = $1 FOR UPDATE",
      [loanId]
    );

    if (loanRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Loan not found" });
    }

    const loan = loanRes.rows[0];

    if (loan.user_id !== userId) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "Forbidden: this loan belongs to another user" });
    }

    if (loan.returned_at !== null) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Book has already been returned" });
    }

    await client.query("SELECT id FROM books WHERE id = $1 FOR UPDATE", [loan.book_id]);

    const updatedLoan = await client.query(
      `UPDATE loans
       SET returned_at = NOW()
       WHERE id = $1 AND returned_at IS NULL
       RETURNING id`,
      [loanId]
    );

    if (updatedLoan.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Book has already been returned" });
    }

    await client.query(
      `UPDATE books
       SET available_quantity = available_quantity + 1
       WHERE id = $1`,
      [loan.book_id]
    );

    await client.query("COMMIT");
    return res.status(200).json({ message: "Book successfully returned" });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Return book error:", err);
    return res.status(500).json({ message: "Server Error" });
  } finally {
    client.release();
  }
}

async function getMyLoans(req, res) {
  try {
    const result = await pool.query(
      `SELECT l.id, b.title AS book_title, b.author, l.borrowed_at, l.returned_at
       FROM loans l
       JOIN books b ON l.book_id = b.id
       WHERE l.user_id = $1
       ORDER BY l.id ASC`,
      [req.user.id]
    );

    return res.status(200).json(result.rows);
  } catch (err) {
    console.error("Get my loans error:", err);
    return res.status(500).json({ message: "Server Error" });
  }
}

async function getAllLoans(req, res) {
  try {
    const result = await pool.query(
      `SELECT l.id, u.name AS user_name, b.title AS book_title, l.borrowed_at, l.returned_at
       FROM loans l
       JOIN users u ON l.user_id = u.id
       JOIN books b ON l.book_id = b.id
       ORDER BY l.id ASC`
    );

    return res.status(200).json(result.rows);
  } catch (err) {
    console.error("Get all loans error:", err);
    return res.status(500).json({ message: "Server Error" });
  }
}

module.exports = {
  borrowBook,
  returnBook,
  getMyLoans,
  getAllLoans,
};