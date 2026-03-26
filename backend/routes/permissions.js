const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET all permissions
router.get('/permissions', (req, res) => {
  const query = `
    SELECT 
      id,
      permission,
      createdAt,
      updatedAt
    FROM permissions
    ORDER BY id ASC;
  `;

  db.query(query, (err, results) => {
    if (err) {
      console.error('[DB Error - list permissions]', err);
      return res.status(500).json({
        success: false,
        message: 'Database error while fetching permissions'
      });
    }

    res.json({
      success: true,
      count: results.length,
      permissions: results
    });
  });
});

// POST create a new permission
router.post('/permissions', (req, res) => {
  const { permission } = req.body;

  if (!permission) {
    return res.status(400).json({
      success: false,
      message: 'Permission name is required'
    });
  }

  const query = 'INSERT INTO permissions (permission, createdAt, updatedAt) VALUES (?, NOW(), NOW())';
  db.query(query, [permission], (err, result) => {
    if (err) {
      console.error('[DB Error - create permission]', err);
      return res.status(500).json({
        success: false,
        message: 'Database error while creating permission'
      });
    }

    res.json({
      success: true,
      message: 'Permission created successfully',
      permissionId: result.insertId
    });
  });
});

// PUT update an existing permission
router.put('/permissions/:id', (req, res) => {
  const { id } = req.params;
  const { permission } = req.body;

  if (!permission) {
    return res.status(400).json({
      success: false,
      message: 'Permission name is required'
    });
  }

  const query = 'UPDATE permissions SET permission = ?, updatedAt = NOW() WHERE id = ?';
  db.query(query, [permission, id], (err, result) => {
    if (err) {
      console.error('[DB Error - update permission]', err);
      return res.status(500).json({
        success: false,
        message: 'Database error while updating permission'
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Permission not found'
      });
    }

    res.json({
      success: true,
      message: 'Permission updated successfully'
    });
  });
});

// DELETE a permission
router.delete('/permissions/:id', (req, res) => {
  const { id } = req.params;

  const query = 'DELETE FROM permissions WHERE id = ?';
  db.query(query, [id], (err, result) => {
    if (err) {
      console.error('[DB Error - delete permission]', err);
      return res.status(500).json({
        success: false,
        message: 'Database error while deleting permission'
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Permission not found'
      });
    }

    res.json({
      success: true,
      message: 'Permission deleted successfully'
    });
  });
});

module.exports = router;