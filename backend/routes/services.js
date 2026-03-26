// services.js
const express = require("express");
const router = express.Router();
const db = require("../config/db");

// ==========================
// GET ALL SERVICES
// ==========================
router.get("/", (req, res) => {
  db.query("SELECT * FROM services", (err, results) => {
    if (err) {
      console.error("DB error [get-services]:", err);
      return res.status(500).json({ success: false, message: "Database error" });
    }
    res.json({ success: true, services: results });
  });
});

// ==========================
// ADD A SERVICE
// ==========================
router.post("/", (req, res) => {
  const { name, description, price, status } = req.body;

  if (!name || !price) {
    return res
      .status(400)
      .json({ success: false, message: "name and price are required" });
  }

  const serviceStatus = status === "Inactive" ? "Inactive" : "Active";

  db.query(
    "INSERT INTO services (name, description, price, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, NOW(), NOW())",
    [name, description || null, price, serviceStatus],
    (err, result) => {
      if (err) {
        console.error("DB error [add-service]:", err);
        return res.status(500).json({ success: false, message: "Database error" });
      }

      res.json({
        success: true,
        message: "Service added successfully",
        serviceId: result.insertId,
      });
    }
  );
});

// ==========================
// UPDATE A SERVICE
// ==========================
router.put("/:id", (req, res) => {
  const serviceId = req.params.id;
  const { name, description, price, status } = req.body;

  const serviceStatus = status === "Inactive" ? "Inactive" : "Active";

  db.query(
    "UPDATE services SET name = ?, description = ?, price = ?, status = ?, updatedAt = NOW() WHERE id = ?",
    [name, description || null, price, serviceStatus, serviceId],
    (err, result) => {
      if (err) {
        console.error("DB error [update-service]:", err);
        return res.status(500).json({ success: false, message: "Database error" });
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: "Service not found" });
      }

      res.json({ success: true, message: "Service updated successfully" });
    }
  );
});

// ==========================
// DELETE A SERVICE
// ==========================
router.delete("/:id", (req, res) => {
  const serviceId = req.params.id;

  db.query("DELETE FROM services WHERE id = ?", [serviceId], (err, result) => {
    if (err) {
      console.error("DB error [delete-service]:", err);
      return res.status(500).json({ success: false, message: "Database error" });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Service not found" });
    }

    res.json({ success: true, message: "Service deleted successfully" });
  });
});

module.exports = router;