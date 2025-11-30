const express = require("express");
const { Pool } = require("pg");
const cors = require("cors");

const app = express();
const PORT = 3000;

app.use(express.static("public"));

// Middleware
app.use(cors());
app.use(express.json());

// Postgres connection pool
const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "t4t_workflow",
  password: "Meaghan1",
  port: 5432,
});

// GET families by status
app.get("/api/recipients", async (req, res) => {
  const { status, control_number } = req.query;
  try {
    let query = `
      SELECT r.*, json_agg(c.*) AS children
      FROM recipients r
      LEFT JOIN children c ON r.control_number = c.control_number
    `;
    const params = [];
    if (control_number) {
      query += ` WHERE r.control_number = $1 GROUP BY r.control_number`;
      params.push(control_number);
    } else if (status) {
      query += ` WHERE r.status = $1 GROUP BY r.control_number`;
      params.push(status);
    } else {
      query += ` GROUP BY r.control_number`;
    }
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).send("Server error");
  }
});

app.post("/api/updateStatus", async (req, res) => {
  const { id, newStatus, pickupDate } = req.body;
  try {
    if (newStatus === "complete" && pickupDate) {
      await pool.query(
        "UPDATE recipients SET status = $1, pickup_date = $2 WHERE control_number = $3",
        [newStatus, pickupDate, id]
      );
    } else {
      await pool.query(
        "UPDATE recipients SET status = $1 WHERE control_number = $2",
        [newStatus, id]
      );
    }
    res.json({ success: true }); // Always respond with JSON
  } catch (err) {
    console.error("Update status error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
