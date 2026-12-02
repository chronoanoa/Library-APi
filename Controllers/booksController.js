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

function parseNonNegInt(value) {
  if (typeof value === "number") {
    return Number.isInteger(value) && value >= 0 ? value : null;
  }
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const num = Number(value.trim());
    return num >= 0 ? num : null;
  }
  return null;
}

async function getBooks(req, res) {
  const { search, author, genre, available, limit } = req.query;

  const conditions = [];
  const params = [];

  if (search && String(search).trim() !== "") {
    params.push(`%${String(search).trim()}%`);
    conditions.push(`title ILIKE $${params.length}`);
  }

  if (author && String(author).trim() !== "") {
    params.push(`%${String(author).trim()}%`);
    conditions.push(`author ILIKE $${params.length}`);
  }

  if (genre && String(genre).trim() !== "") {
    params.push(`%${String(genre).trim()}%`);
    conditions.push(`genre ILIKE $${params.length}`);
  }

  if (available !== undefined) {
    if (available === "true") {
      conditions.push("available_quantity > 0");
    } else if (available === "false") {
      conditions.push("available_quantity = 0");
    } else {
      return res.status(400).json({ message: "available must be true or false" });
    }
  }

  let limitClause = "";
  if (limit !== undefined) {
    const parsedLimit = parsePositiveInt(limit);
    if (!parsedLimit || parsedLimit > 100) {
      return res.status(400).json({ message: "limit must be a positive integer up to 100" });
    }
    params.push(parsedLimit);
    limitClause = ` LIMIT $${params.length}`;
  }

  let sql = "SELECT * FROM books";
  if (conditions.length > 0) {
    sql += " WHERE " + conditions.join(" AND ");
  }
  sql += " ORDER BY id ASC" + limitClause;

  try {
    const result = await pool.query(sql, params);
    return res.status(200).json(result.rows);
  } catch (err) {
    console.error("Get books error:", err);
    return res.status(500).json({ message: "Server Error" });
  }
}

async function getBookById(req, res) {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "Invalid book id" });
  }

  try {
    const result = await pool.query("SELECT * FROM books WHERE id = $1", [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Book not found" });
    }
    return res.status(200).json(result.rows[0]);
  } catch (err) {
    console.error("Get book by id error:", err);
    return res.status(500).json({ message: "Server Error" });
  }
}

async function createBook(req, res) {
  const { title, author, genre, published_year, quantity } = req.body;

  if (!title || !author || !genre || quantity === undefined) {
    return res.status(400).json({
      message: "title, author, genre and quantity are required",
    });
  }

  const parsedQty = parseNonNegInt(quantity);
  if (parsedQty === null) {
    return res.status(400).json({ message: "quantity must be a non-negative integer" });
  }

  let parsedYear = null;
  if (published_year !== undefined && published_year !== null) {
    const yr = Number(published_year);
    if (!Number.isInteger(yr) || yr < 0 || yr > 3000) {
      return res.status(400).json({ message: "Invalid published_year" });
    }
    parsedYear = yr;
  }

  try {
    const result = await pool.query(
      `INSERT INTO books (title, author, genre, published_year, quantity, available_quantity)
       VALUES ($1, $2, $3, $4, $5, $5)
       RETURNING *`,
      [
        String(title).trim(),
        String(author).trim(),
        String(genre).trim(),
        parsedYear,
        parsedQty,
      ]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Create book error:", err);
    return res.status(500).json({ message: "Server Error" });
  }
}

async function replaceBook(req, res) {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "Invalid book id" });
  }

  const { title, author, genre, published_year, quantity } = req.body;
  if (!title || !author || !genre || quantity === undefined) {
    return res.status(400).json({
      message: "PUT requires title, author, genre and quantity",
    });
  }

  const newQty = parseNonNegInt(quantity);
  if (newQty === null) {
    return res.status(400).json({ message: "quantity must be a non-negative integer" });
  }

  let parsedYear = null;
  if (published_year !== undefined && published_year !== null) {
    const yr = Number(published_year);
    if (!Number.isInteger(yr) || yr < 0 || yr > 3000) {
      return res.status(400).json({ message: "Invalid published_year" });
    }
    parsedYear = yr;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const currentRes = await client.query(
      "SELECT * FROM books WHERE id = $1 FOR UPDATE",
      [id]
    );

    if (currentRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Book not found" });
    }

    const currentBook = currentRes.rows[0];
    const issued = currentBook.quantity - currentBook.available_quantity;

    if (newQty < issued) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        message: `Cannot set quantity below currently borrowed copies (${issued})`,
      });
    }

    const newAvailable = newQty - issued;

    const updated = await client.query(
      `UPDATE books
       SET title = $1, author = $2, genre = $3, published_year = $4,
           quantity = $5, available_quantity = $6
       WHERE id = $7
       RETURNING *`,
      [
        String(title).trim(),
        String(author).trim(),
        String(genre).trim(),
        parsedYear,
        newQty,
        newAvailable,
        id,
      ]
    );

    await client.query("COMMIT");
    return res.status(200).json(updated.rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("PUT book error:", err);
    return res.status(500).json({ message: "Server Error" });
  } finally {
    client.release();
  }
}

async function updateBook(req, res) {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "Invalid book id" });
  }

  const { title, author, genre, published_year, quantity } = req.body;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const currentRes = await client.query(
      "SELECT * FROM books WHERE id = $1 FOR UPDATE",
      [id]
    );

    if (currentRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Book not found" });
    }

    const book = currentRes.rows[0];
    const issued = book.quantity - book.available_quantity;

    const nextTitle = title !== undefined ? String(title).trim() : book.title;
    const nextAuthor = author !== undefined ? String(author).trim() : book.author;
    const nextGenre = genre !== undefined ? String(genre).trim() : book.genre;

    let nextYear = book.published_year;
    if (published_year !== undefined) {
      if (published_year === null) {
        nextYear = null;
      } else {
        const yr = Number(published_year);
        if (!Number.isInteger(yr) || yr < 0 || yr > 3000) {
          await client.query("ROLLBACK");
          return res.status(400).json({ message: "Invalid published_year" });
        }
        nextYear = yr;
      }
    }

    let nextQty = book.quantity;
    let nextAvailable = book.available_quantity;

    if (quantity !== undefined) {
      const parsedQty = parseNonNegInt(quantity);
      if (parsedQty === null) {
        await client.query("ROLLBACK");
        return res.status(400).json({ message: "quantity must be a non-negative integer" });
      }
      if (parsedQty < issued) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          message: `Cannot set quantity below currently borrowed copies (${issued})`,
        });
      }
      nextQty = parsedQty;
      nextAvailable = parsedQty - issued;
    }

    const updated = await client.query(
      `UPDATE books
       SET title = $1, author = $2, genre = $3, published_year = $4,
           quantity = $5, available_quantity = $6
       WHERE id = $7
       RETURNING *`,
      [nextTitle, nextAuthor, nextGenre, nextYear, nextQty, nextAvailable, id]
    );

    await client.query("COMMIT");
    return res.status(200).json(updated.rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("PATCH book error:", err);
    return res.status(500).json({ message: "Server Error" });
  } finally {
    client.release();
  }
}

async function deleteBook(req, res) {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "Invalid book id" });
  }

  try {
    const bookRes = await pool.query("SELECT id FROM books WHERE id = $1", [id]);
    if (bookRes.rows.length === 0) {
      return res.status(404).json({ message: "Book not found" });
    }

    const loansRes = await pool.query("SELECT 1 FROM loans WHERE book_id = $1 LIMIT 1", [id]);
    if (loansRes.rows.length > 0) {
      return res.status(409).json({
        message: "Cannot delete book with existing loan history",
      });
    }

    await pool.query("DELETE FROM books WHERE id = $1", [id]);
    return res.status(204).send();
  } catch (err) {
    console.error("Delete book error:", err);
    return res.status(500).json({ message: "Server Error" });
  }
}

module.exports = {
  getBooks,
  getBookById,
  createBook,
  replaceBook,
  updateBook,
  deleteBook,
};