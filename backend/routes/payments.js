// routes/payments.js

const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET /payments → list all non-removed payments (with optional userId filter)
  router.get('/', (req, res) => {
    const { userId } = req.query;

    let whereClauses = ['u.removedByEmployeeId IS NULL'];
    const params = [];

    if (userId) {
      whereClauses.push('p.userId = ?');
      params.push(userId);
    }

    const baseWhere = whereClauses.join(' AND ');

    const query = `
      SELECT
        p.id,
        p.userId,
        TRIM(CONCAT(COALESCE(u.prefix, ''), ' ', COALESCE(u.fullName, ''))) AS userName,
        u.email AS userEmail,
        u.phone,
        p.totalAmount,
        p.paidAmount,
        p.remainingAmount,
        p.transactionId,
        p.paymentMethod,
        p.status,
        p.paymentDate,
        s.name AS serviceName
      FROM payments p
      LEFT JOIN users u ON p.userId = u.id
      LEFT JOIN services s ON p.serviceId = s.id
      WHERE ${baseWhere}
    `;

    const sumQuery = `
      SELECT SUM(p.paidAmount) AS totalPaidAmount
      FROM payments p
      LEFT JOIN users u ON p.userId = u.id
      WHERE ${baseWhere} AND u.status = 'client'
    `;

    db.query(query, params, (err, results) => {
      if (err) {
        console.error('[DB Error - list payments]', err);
        return res.status(500).json({
          success: false,
          message: 'Database error while fetching payments',
        });
      }

      db.query(sumQuery, params, (sumErr, sumResult) => {
        if (sumErr) {
          console.error('[DB Error - sum payments]', sumErr);
          return res.status(500).json({
            success: false,
            message: 'Database error while calculating total paid amount',
          });
        }

        return res.json({
          success: true,
          count: results.length,
          totalAmount: sumResult[0].totalPaidAmount || 0,
          payments: results
        });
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
      TRIM(CONCAT(COALESCE(u.prefix, ''), ' ', COALESCE(u.fullName, ''))) AS userName,
      u.email AS userEmail,
      u.phone,
      p.totalAmount,
      p.paidAmount,
      p.remainingAmount,
      p.transactionId,
      p.paymentMethod,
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
    paymentDate,
    paymentMethod   // ← added support if you want to allow updating method too
  } = req.body;

  if (Object.keys(req.body).length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No fields provided to update'
    });
  }

  // Fetch current values to calculate missing amounts
  db.query(
    'SELECT totalAmount, paidAmount, remainingAmount FROM payments WHERE id = ?',
    [id],
    (err, rows) => {
      if (err) {
        console.error('[DB Error - fetch payment]', err);
        return res.status(500).json({ success: false, message: 'Failed to fetch payment' });
      }

      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Payment not found' });
      }

      const totalAmount = rows[0].totalAmount;

      // Auto-calculate if only one of paid/remaining is provided
      if (paidAmount === undefined && remainingAmount !== undefined) {
        paidAmount = totalAmount - remainingAmount;
      } else if (remainingAmount === undefined && paidAmount !== undefined) {
        remainingAmount = totalAmount - paidAmount;
      }

      // Build dynamic update
      let query = 'UPDATE payments SET updatedAt = NOW()';
      const values = [];

      if (paidAmount !== undefined) {
        query += ', paidAmount = ?';
        values.push(Number(paidAmount));
      }
      if (remainingAmount !== undefined) {
        query += ', remainingAmount = ?';
        values.push(Number(remainingAmount));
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
      if (paymentMethod !== undefined) {
        query += ', paymentMethod = ?';
        values.push(paymentMethod);
      }

      query += ' WHERE id = ?';
      values.push(id);

      db.query(query, values, (err, result) => {
        if (err) {
          console.error('[DB Error - update payment]', err);
          return res.status(500).json({
            success: false,
            message: 'Failed to update payment'
          });
        }

        if (result.affectedRows === 0) {
          return res.status(404).json({ success: false, message: 'Payment not found or already removed' });
        }

        res.json({
          success: true,
          message: 'Payment updated successfully',
          paidAmount,
          remainingAmount
        });
      });
    }
  );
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