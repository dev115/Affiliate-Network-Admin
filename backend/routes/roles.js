// roles.js  (or routes/roles.js)

const express = require('express');
const router = express.Router();
const db = require('../config/db');

    
// 1. POST /roles → CREATE new role

router.post('/', (req, res) => {
  const { name, description } = req.body;

  // Basic validation
  if (!name || name.trim() === '') {
    return res.status(400).json({
      success: false,
      message: 'Role name is required'
    });
  }

  const query = `
    INSERT INTO roles (name, description, createdAt, updatedAt)
    VALUES (?, ?, NOW(), NOW())
  `;

  const values = [
    name.trim(),
    description ? description.trim() : null
  ];

  db.query(query, values, (err, result) => {
    if (err) {
      console.error('[DB Error - create role]', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to create role',
        error: err.message
      });
    }

    res.status(201).json({
      success: true,
      message: 'Role created successfully',
      roleId: result.insertId
    });
  });
});

// 2. GET /roles → list all roles

router.get('/', (req, res) => {
  const query = `
    SELECT
      id,
      name,
      description,
      createdAt AS created,
      updatedAt AS updated
    FROM roles
  `;

  db.query(query, (err, results) => {
    if (err) {
      console.error('[DB Error - list roles]', err);
      return res.status(500).json({
        success: false,
        message: 'Database error while fetching roles'
      });
    }

    return res.json({
      success: true,
      count: results.length,
      roles: results
    });
  });
});


// 3. GET /roles/:id → get single role

router.get('/:id', (req, res) => {
  const { id } = req.params;

  const query = `
    SELECT
      id, name, description, createdAt, updatedAt
    FROM roles
    WHERE id = ?
  `;

  db.query(query, [id], (err, results) => {
    if (err) {
      console.error('[DB Error - get role]', err);
      return res.status(500).json({ success: false, message: 'Database error' });
    }

    if (results.length === 0) {
      return res.status(404).json({ success: false, message: 'Role not found' });
    }

    res.json({
      success: true,
      role: results[0]
    });
  });
});


// 4. PUT /roles/:id → update role

router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { name, description } = req.body;

  const query = `
    UPDATE roles
    SET
      name        = ?,
      description = ?,
      updatedAt   = NOW()
    WHERE id = ?
  `;

  const values = [
    name,
    description || null,
    id
  ];

  db.query(query, values, (err, result) => {
    if (err) {
      console.error('[DB Error - update role]', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to update role',
        error: err.message
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Role not found'
      });
    }

    res.json({
      success: true,
      message: 'Role updated successfully'
    });
  });
});

// 5. DELETE /roles/:id → delete role

router.delete('/:id', (req, res) => {
  const { id } = req.params;

  const query = `DELETE FROM roles WHERE id = ?`;

  db.query(query, [id], (err, result) => {
    if (err) {
      console.error('[DB Error - delete role]', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete role',
        error: err.message
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Role not found'
      });
    }

    res.json({
      success: true,
      message: 'Role deleted successfully'
    });
  });
});


// 6. GET /roles/:id/permissions → Get all permissions of a role
// router.get('/:id/permissions', (req, res) => {
//   const { id } = req.params;

//   const query = `
//     SELECT permission 
//     FROM permissions
//     WHERE id = ?
//   `;

//   db.query(query, [id], (err, results) => {
//     if (err) {
//       console.error('[DB Error - get role permissions]', err);
//       return res.status(500).json({
//         success: false,
//         message: 'Database error'
//       });
//     }

//     const permissions = results.map(row => row.permission);

//     res.json({
//       success: true,
//       permissions: permissions
//     });
//   });
// });

// // 7. PUT /roles/:id/permissions → Set/Update permissions for a role

// router.put('/:id/permissions', (req, res) => {
//   const { id } = req.params;
//   let { permissions } = req.body;  

//   // Validation
//   if (!Array.isArray(permissions)) {
//     return res.status(400).json({
//       success: false, 
//       message: 'permissions must be an array'
//     });
//   }

//   // Clean the array
//   permissions = permissions
//     .map(p => String(p).trim())
//     .filter(p => p.length > 0);

//   const roleId = parseInt(id);
//   if (isNaN(roleId)) {
//     return res.status(400).json({ success: false, message: 'Invalid role ID' });
//   }

//     // Step 1: Insert new selected permissions
//     const values = permissions.map(perm => [roleId, perm]);

//     const insertQuery = `
//       INSERT INTO permissions (id, permission)
//       VALUES ?
//     `;

//     db.query(insertQuery, [values], (insertErr, result) => {
//       if (insertErr) {
//         console.error('[DB Error - insert permissions]', insertErr);
//         return res.status(500).json({
//           success: false,
//           message: 'Failed to update permissions',
//           error: insertErr.message
//         });
//       }

//       res.json({
//         success: true,
//         message: 'Permissions updated successfully',
//         count: result.affectedRows
//       });
//     });
//   });

module.exports = router;