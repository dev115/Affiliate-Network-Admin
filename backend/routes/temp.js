// routes/payments.js

const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET /payments → list all non-removed payments (with optional userId filter)
router.get('/', (req, res) => {
  const { userId } = req.query;

  let query = `
    SELECT
      p.id,
      p.userId,
      TRIM(CONCAT(u.prefix, '', u.fullName)) AS userName,
      u.email AS userEmail,
      u.phone,
      p.totalAmount,
      p.paidAmount,
      p.remainingAmount,
      p.transactionId,  
      p.status,
      p.paymentDate
    FROM payments p
    LEFT JOIN users u ON p.userId = u.id
    WHERE u.removedByEmployeeId IS NULL
  `;

  const params = [];

  if (userId) {
    query += ' AND p.userId = ?';
    params.push(userId);
  }

  db.query(query, params, (err, results) => {
    if (err) {
      console.error('[DB Error - list payments]', err);
      return res.status(500).json({
        success: false,
        message: 'Database error while fetching payments'
      });
    }

    return res.json({
      success: true,
      count: results.length,
      payments: results
    });
  });
});

// GET /payments/:id → single payment
router.get('/:id', (req, res) => {
  const { id } = req.params;

  const query = `
    SELECT
      p.id,
      p.userId,
      TRIM(CONCAT(u.prefix, ' ', u.fullName)) AS userName,
      u.email AS userEmail,
      u.phone,
      p.totalAmount,
      p.paidAmount,
      p.remainingAmount,
      p.transactionId,
      p.status,
      p.paymentDate,
      p.createdAt,
      p.updatedAt
    FROM payments p
    LEFT JOIN users u ON p.userId = u.id
    WHERE p.id = ?
  `;

  db.query(query, [id], (err, results) => {
    if (err) {
      console.error('[DB Error - get payment]', err);
      return res.status(500).json({ success: false, message: 'Database error' });
    }

    if (results.length === 0) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    res.json({
      success: true,
      payment: results[0]
    });
  });
});

// PUT /payments/:id → update payment
router.put('/:id', (req, res) => {
  const { id } = req.params;
  let {
    paidAmount,
    remainingAmount,
    transactionId,
    status,
    paymentDate
  } = req.body;

  if (Object.keys(req.body).length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No fields provided to update'
    });
  }

  // Fetch totalAmount from DB if needed
  db.query('SELECT totalAmount, paidAmount, remainingAmount FROM payments WHERE id = ?', [id], (err, rows) => {
    if (err) {
      console.error('[DB Error - fetch payment]', err);
      return res.status(500).json({ success: false, message: 'Failed to fetch payment', error: err.message });
    }

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    const totalAmount = rows[0].totalAmount;

    // Calculate missing amounts
    if (paidAmount === undefined && remainingAmount !== undefined) {
      paidAmount = totalAmount - remainingAmount;
    } else if (remainingAmount === undefined && paidAmount !== undefined) {
      remainingAmount = totalAmount - paidAmount;
    }

    // Build update query
    let query = 'UPDATE payments SET updatedAt = NOW()';
    const values = [];

    if (paidAmount !== undefined) {
      query += ', paidAmount = ?';
      values.push(paidAmount);
    }
    if (remainingAmount !== undefined) {
      query += ', remainingAmount = ?';
      values.push(remainingAmount);
    }
    if (transactionId !== undefined) {
      query += ', transactionId = ?';
      values.push(transactionId);
    }
    if (status !== undefined) {
      query += ', status = ?';
      values.push(status);
    }
    if (paymentDate !== undefined) {
      query += ', paymentDate = ?';
      values.push(paymentDate);
    }

    query += ' WHERE id = ?';
    values.push(id);

    db.query(query, values, (err, result) => {
      if (err) {
        console.error('[DB Error - update payment]', err);
        return res.status(500).json({
          success: false,
          message: 'Failed to update payment',
          error: err.message
        });
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Payment not found or already removed' });
      }

      res.json({ success: true, message: 'Payment updated successfully', paidAmount, remainingAmount });
    });
  });
});

// DELETE /payments/:id → soft delete
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  const { removedByEmployeeId } = req.body;

  if (!removedByEmployeeId) {
    return res.status(400).json({
      success: false,
      message: 'removedByEmployeeId is required (from authenticated employee)'
    });
  }

  const query = `
    UPDATE payments 
    SET removedByEmployeeId = ?, updatedAt = NOW()
    WHERE id = ? AND removedByEmployeeId IS NULL
  `;

  db.query(query, [removedByEmployeeId, id], (err, result) => {
    if (err) {
      console.error('[DB Error - soft delete payment]', err);
      return res.status(500).json({ success: false, message: 'Failed to remove payment' });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Payment not found or already removed' });
    }

    res.json({ success: true, message: 'Payment removed successfully' });
  });
});

module.exports = router;
