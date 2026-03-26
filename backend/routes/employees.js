const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET /employees

router.get('/', (req, res) => {

  const query = `
    SELECT 
        e.id,
        e.rmId,
        TRIM(CONCAT(e.prefix, ' ', e.name)) AS Name,
        e.email,
        e.phone,
        e.dateOfBirth,
        e.role,
        e.commissionPercentage,
        e.commissionAmount,
        e.status,
        e.createdAt,
        e.updatedAt,   
        
        -- Relationship Manager (RM) Info
        TRIM(CONCAT(rm.prefix, ' ', rm.name)) AS rmName,
        rm.phone AS rmPhone,
        
        -- RM Commission Details
        rm.commissionPercentage AS rmCommissionPercentage,
        rm.commissionAmount AS rmCommissionAmount

    FROM employees e
    LEFT JOIN employees rm ON e.rmId = rm.id
    WHERE e.removedByEmployeeId IS NULL
    ORDER BY e.id ASC;
  `;

  db.query(query, (err, results) => {
    if (err) {
      console.error('[DB Error - list employees]', err);
      return res.status(500).json({
        success: false,
        message: 'Database error while fetching employees'
      });
    }

    return res.json({
      success: true,
      count: results.length,
      employees: results
    });
  });
});

// GET /employees/:id

router.get('/:id', (req, res) => {
  const { id } = req.params;

  const query = `
    SELECT 
        e.id,
        e.rmId,
        TRIM(CONCAT(e.prefix, ' ', e.name)) AS displayName,
        e.email,
        e.phone,
        e.role,
        e.commissionPercentage,
        e.commissionAmount,
        e.status,
        e.createdAt,
        e.updatedAt,
        e.rolePermissionId
    FROM employees e
    WHERE e.id = ?
  `;

  db.query(query, [id], (err, results) => {
    if (err) {
      console.error('[DB Error - get employee]', err);
      return res.status(500).json({ success: false, message: 'Database error' });
    }

    if (results.length === 0) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    res.json({
      success: true,
      employee: results[0]
    });
  });
});

// POST /employees

router.post('/', (req, res) => {

  const {
    prefix = '',
    name,
    email,
    phone,
    role = 'Employee',
    rolePermissionId,
    commissionPercentage = 0,
    commissionAmount = 0,
    status = 'Active',
    rmId = null
  } = req.body;

  if (!name || !email) {
    return res.status(400).json({
      success: false,
      message: 'name and email are required'
    });
  }

  // Prevent assigning self as RM (only if rmId provided)
  if (rmId && rmId === req.body.id) {
    return res.status(400).json({
      success: false,
      message: 'Employee cannot assign themselves as RM'
    });
  }

  const getDefaultRoleQuery = `
    SELECT id FROM roles WHERE name = ? LIMIT 1
  `;

  db.query(getDefaultRoleQuery, [role], (err, roleResult) => {
    if (err) {
      console.error('[DB Error - fetch rolePermissionId]', err);
      return res.status(500).json({ success: false, message: 'Database error' });
    }

    if (!roleResult || roleResult.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Role "${role}" not found in roles table`
      });
    }

    const finalRolePermissionId = rolePermissionId || roleResult[0].id;

    const insertQuery = `
      INSERT INTO employees (
        prefix, name, email, phone,
        role, rolePermissionId,
        commissionPercentage, commissionAmount,
        status, rmId,
        createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `;

    const values = [
      prefix,
      name,
      email,
      phone || null,
      role,
      finalRolePermissionId,
      commissionPercentage,
      commissionAmount,
      status,
      rmId
    ];

    db.query(insertQuery, values, (err2, result) => {
      if (err2) {
        console.error('[DB Error - create employee]', err2);
        return res.status(500).json({
          success: false,
          message: 'Failed to create employee',
          error: err2.message
        });
      }

      res.status(201).json({
        success: true,
        message: 'Employee created successfully',
        employeeId: result.insertId
      });
    });
  });
});

// PUT /employees/:id

router.put('/:id', (req, res) => {

  const { id } = req.params;

  if (Object.keys(req.body).length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No fields provided to update'
    });
  }

  const allowedFields = [
    'prefix',
    'name',
    'email',
    '	dateOfBirth',
    'phone',
    'role',
    'commissionPercentage',
    'commissionAmount',
    'status',
    'rmId'
  ];

  // Prevent self RM
  if (req.body.rmId && parseInt(req.body.rmId) === parseInt(id)) {
    return res.status(400).json({
      success: false,
      message: 'Employee cannot assign themselves as RM'
    });
  }

  // Validate RM exists
  if (req.body.rmId) {
    db.query('SELECT id FROM employees WHERE id = ?', [req.body.rmId], (err, rmResult) => {
      if (err) {
        return res.status(500).json({ success: false, message: 'Database error' });
      }

      if (!rmResult.length) {
        return res.status(400).json({
          success: false,
          message: 'Invalid rmId. Relationship Manager not found.'
        });
      }

      performUpdate();
    });
  } else {
    performUpdate();
  }

  function performUpdate() {
    let query = 'UPDATE employees SET updatedAt = NOW()';
    const values = [];

    for (const [key, value] of Object.entries(req.body)) {
      if (allowedFields.includes(key)) {
        query += `, ${key} = ?`;
        values.push(value);
      }
    }

    if (values.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields provided to update'
      });
    }

    query += ' WHERE id = ? AND removedByEmployeeId IS NULL';
    values.push(id);

    db.query(query, values, (err, result) => {
      if (err) {
        console.error('[DB Error - update employee]', err);
        return res.status(500).json({
          success: false,
          message: 'Failed to update employee'
        });
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({
          success: false,
          message: 'Employee not found or already removed'
        });
      }

      res.json({
        success: true,
        message: 'Employee updated successfully'
      });
    });
  }
});

// DELETE 
router.delete('/:id', (req, res) => {

  const { id } = req.params;
  const { removedByEmployeeId } = req.body;

  if (!removedByEmployeeId) {
    return res.status(400).json({
      success: false,
      message: 'removedByEmployeeId is required'
    });
  }

  const query = `
    UPDATE employees 
    SET removedByEmployeeId = ?, updatedAt = NOW()
    WHERE id = ? AND removedByEmployeeId IS NULL
  `;

  db.query(query, [removedByEmployeeId, id], (err, result) => {

    if (err) {
      console.error('[DB Error - soft delete employee]', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to remove employee'
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Employee not found or already removed'
      });
    }

    const getRemoverQuery = `
      SELECT TRIM(CONCAT(prefix, ' ', name)) AS removedByName
      FROM employees
      WHERE id = ?
    `;

    db.query(getRemoverQuery, [removedByEmployeeId], (err2, removerResult) => {

      const removedByName =
        removerResult && removerResult[0]
          ? removerResult[0].removedByName
          : null;

      res.json({
        success: true,
        message: 'Employee removed successfully',
        removedByName
      });
    });
  });
});


module.exports = router;
