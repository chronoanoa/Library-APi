require("dotenv").config();
const express = require("express");
const { pool } = require("./Config/db");
const registerRoutes = require("./Routes/registerRoutes");
const loginRoutes = require("./Routes/loginRoutes");
const booksRoutes = require("./Routes/booksRoutes");
const loansRoutes = require("./Routes/loansRoutes");
const usersRoutes = require("./Routes/usersRoutes");

const app = express();

app.use(express.json({ limit: "16kb" }));

app.use("/api/auth", registerRoutes);
app.use("/api/auth", loginRoutes);
app.use("/api/books", booksRoutes);
app.use("/api/loans", loansRoutes);
app.use("/api/users", usersRoutes);

app.use((err, req, res, next) => {
  if (err.status === 400 || err.status === 413) {
    return res.status(err.status).json({
      message: "Incorrect or content too large",
    });
  }
  console.error(err.name, err.code);

  return res.status(500).json({
    message: "Server Error",
  });
});

const PORT = process.env.PORT || 3000;

async function start() {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 64) {
      throw new Error("Type generated JWT_Secret (at least 64 characters)");
    }
    await pool.query("SELECT 1");
    console.log("PostgreSQL connected");

    app.listen(PORT, () => {
      console.log("SERVER STARTED");
    });
  } catch (error) {
    console.error(error.message);
    await pool.end();
    process.exitCode = 1;
  }
}

start();