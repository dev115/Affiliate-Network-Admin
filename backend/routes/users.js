// users.js  (or routes/users.js)

const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET /users → list all users
router.get('/', (req, res) => {
  const query = `
    SELECT
      u.id,
      e.id AS employeeId,
      e.name AS employeeName,
      e.phone AS employeePhone,
      e.email AS employeeEmail,
      u.prefix,
      u.fullName AS name,
      u.email,
      u.phone,
      u.status,
      u.source,
      u.createdAt AS created,
      u.updatedAt AS updated
    FROM users u
    LEFT JOIN employees e
      ON u.employeeId = e.id
    WHERE u.removedByEmployeeId IS NULL;
  `;

  db.query(query, (err, results) => {
    if (err) {
      console.error('[DB Error - list users]', err);
      return res.status(500).json({
        success: false,
        message: 'Database error while fetching users'
      });
    }

    // Count leads and clients
    let leadCount = 0;
    let clientCount = 0;

    results.forEach(user => {
      if (user.status && user.status.toLowerCase() === 'lead') {
        leadCount++;
      } else {
        clientCount++;
      }
    });

    return res.json({
      success: true,
      totalUsers: results.length,
      leadCount,
      clientCount,
      users: results
    });
  });
});

// GET /users/:id → get single user (useful for edit form)
router.get('/:id', (req, res) => {
  const { id } = req.params;

  const query = `
    SELECT
      id, prefix, fullName, email, phone, status, source, isConverted, createdAt, updatedAt
    FROM users
    WHERE id = ?
  `;

  db.query(query, [id], (err, results) => {
    if (err) {
      console.error('[DB Error - get user]', err);
      return res.status(500).json({ success: false, message: 'Database error' });
    }

    if (results.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Return the raw fields (frontend can decide what to show/edit)
    res.json({
      success: true,
      user: results[0]
    });
  });
});

// PUT /users/:id → update user
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const {
    prefix,
    fullName,
    email,
    phone,
    status,
    source,
    isConverted
  } = req.body;

  const query = `
    UPDATE users
    SET
      prefix      = ?,
      fullName    = ?,
      email       = ?,
      phone       = ?,
      status     = ?,
      source      = ?,
      isConverted = ?,
      updatedAt   = NOW()
    WHERE id = ?
  `;

  const values = [
    prefix || null,
    fullName,
    email,
    phone || null,
    status ,           
    source || null,
    isConverted ? 1 : 0,          
    id
  ];

  db.query(query, values, (err, result) => {
    if (err) {
      console.error('[DB Error - update user]', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to update user',
        error: err.message
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'User updated successfully'
    });
  });
});

// DELETE /users/:id → delete user
router.delete('/:id', (req, res) => {
  const { id } = req.params;

  const query = `DELETE FROM users WHERE id = ?`;

  db.query(query, [id], (err, result) => {
    if (err) {
      console.error('[DB Error - delete user]', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete user',
        error: err.message
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'User deleted successfully'
    });
  });
});

module.exports = router;