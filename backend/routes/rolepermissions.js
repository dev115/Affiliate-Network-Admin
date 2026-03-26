
const express = require('express');
const router = express.Router();
const db = require('../config/db');

// 1. POST /rolepermissions → CREATE new role permission

router.post('/', (req, res) => {
  const { roleId, permissionId } = req.body;

  // Basic validation
  if (!roleId || !permissionId) {
    return res.status(400).json({
      success: false,
      message: 'roleId and permissionId are required'
    });
  }

  const query = `
    INSERT INTO rolepermissions (roleId, permissionId, createdAt, updatedAt)
    VALUES (?, ?, NOW(), NOW())
  `;

  const values = [
    roleId,
    permissionId
  ];

  db.query(query, values, (err, result) => {
    if (err) {
      console.error('[DB Error - create role permission]', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to create role permission',
        error: err.message
      });
    }

    res.status(201).json({
      success: true,
      message: 'Role permission created successfully',
      id: result.insertId
    });
  });
});

// 2. GET /rolepermissions → list all role permissions

router.get('/', (req, res) => {
  const query = `
    SELECT
      rp.id,
      rp.roleId,
      r.name AS role,
      rp.permissionId,
      p.permission AS permission,
      rp.createdAt AS created,
      rp.updatedAt AS updated
    FROM rolepermissions rp
    LEFT JOIN roles r ON rp.roleId = r.id
    LEFT JOIN permissions p ON rp.permissionId = p.id;
  `;

  db.query(query, (err, results) => {
    if (err) {
      console.error('[DB Error - list role permissions]', err);
      return res.status(500).json({
        success: false,
        message: 'Database error while fetching role permissions'
      });
    }

    return res.json({
      success: true,
      count: results.length,
      rolePermissions: results
    });
  });
});

// 3. GET /rolepermissions/:id → get single role permission

router.get('/:id', (req, res) => {
  const { id } = req.params;

  const query = `
    SELECT
      id, roleId, permissionId, createdAt, updatedAt
    FROM rolepermissions
    WHERE id = ?
  `;

  db.query(query, [id], (err, results) => {
    if (err) {
      console.error('[DB Error - get role permission]', err);
      return res.status(500).json({ success: false, message: 'Database error' });
    }

    if (results.length === 0) {
      return res.status(404).json({ success: false, message: 'Role permission not found' });
    }

    res.json({
      success: true,
      rolePermission: results[0]
    });
  });
});

// 4. PUT /rolepermissions/:id → update role permission

  router.put('/', (req, res) => {
    const { roleId, permissionIds } = req.body;

    console.log('Request body:', req.body); // Debug log

    // Validate input
    if (typeof roleId !== 'number') {
      return res.status(400).json({
        success: false,
        message: '"roleId" must be a number'
      });
    }

    if (!Array.isArray(permissionIds)) {
      return res.status(400).json({
        success: false,
        message: '"permissionIds" must be an array'
      });
    }

    if (!permissionIds.every(pid => typeof pid === 'number')) {
      return res.status(400).json({
        success: false,
        message: '"permissionIds" array must only contain numbers'
      });
    }

    // Step 1: Get currently assigned permissions
    const selectQuery = 'SELECT permissionId FROM rolepermissions WHERE roleId = ?';
    db.query(selectQuery, [roleId], (err, rows) => {
      if (err) {
        console.error('[DB Error - select current permissions]', err);
        return res.status(500).json({
          success: false,
          message: 'Failed to fetch existing permissions',
          error: err.message
        });
      }

      const existingPermissions = rows.map(r => r.permissionId);

      // Step 2: Determine permissions to add and remove
      const newPermissions = permissionIds.filter(pid => !existingPermissions.includes(pid));
      const removedPermissions = existingPermissions.filter(pid => !permissionIds.includes(pid));

      const now = new Date();

      // Step 3: Build queries for insert and delete
      const queries = [];

      if (newPermissions.length > 0) {
        const insertValues = newPermissions.map(pid => [roleId, pid, now]);
        const insertQuery = 'INSERT INTO rolepermissions (roleId, permissionId, createdAt) VALUES ?';
        queries.push({
          sql: insertQuery,
          values: [insertValues]
        });
      }

      if (removedPermissions.length > 0) {
        const deleteQuery = 'DELETE FROM rolepermissions WHERE roleId = ? AND permissionId IN (?)';
        queries.push({
          sql: deleteQuery,
          values: [roleId, removedPermissions]
        });
      }

      // Step 4: Execute queries sequentially
      const executeNext = (index = 0) => {
        if (index >= queries.length) {
          return res.json({
            success: true,
            message: `Permissions updated. Added: ${newPermissions.length}, Removed: ${removedPermissions.length}`
          });
        }

        const q = queries[index];
        db.query(q.sql, q.values, (err) => {
          if (err) {
            console.error('[DB Error - updating permissions]', err);
            return res.status(500).json({
              success: false,
              message: 'Failed to update permissions',
              error: err.message
            });
          }

          executeNext(index + 1);
        });
      };

      executeNext();
    });
  });


// 5. DELETE /rolepermissions/:id → delete role permission

router.delete('/:id', (req, res) => {
  const { id } = req.params;

  const query = `DELETE FROM rolepermissions WHERE id = ?`;

  db.query(query, [id], (err, result) => {
    if (err) {
      console.error('[DB Error - delete role permission]', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete role permission',
        error: err.message
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Role permission not found'
      });
    }

    res.json({
      success: true,
      message: 'Role permission deleted successfully'
    });
  });
});

//6. permission

// Get all permissions
router.get('/permissions', (req, res) => {
  db.query('SELECT permission FROM permissions', (err, results) => {
    if (err) {
      console.error('[DB Error]', err);
      return res.status(500).json({ success: false, message: 'Database error' });
    }

    const permissions = results.map(row => row.permission);
    res.json({ success: true, permissions });
  });
});

module.exports = router;