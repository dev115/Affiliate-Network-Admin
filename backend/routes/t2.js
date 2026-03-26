// verify-otp.js
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const jwt = require('jsonwebtoken');

// ⚠️ MUST be in .env in production
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-key-change-this';

router.post('/', (req, res) => {
    const { phone, otp } = req.body;

    // ── Input validation ───────────────────────────────────────
    if (!phone || !otp) {
        return res.status(400).json({
            success: false,
            message: 'phone and otp are required'
        });
    }

    // Normalize phone number
    const normalizedPhone = String(phone)
        .trim()
        .replace(/\D/g, '');

    let finalPhone = normalizedPhone;

    if (finalPhone.startsWith('91') && finalPhone.length === 12) {
        finalPhone = finalPhone.slice(2);
    } else if (finalPhone.startsWith('0') && finalPhone.length === 11) {
        finalPhone = finalPhone.slice(1);
    }

    if (finalPhone.length !== 10) {
        return res.status(400).json({
            success: false,
            message: 'Must be a valid 10-digit Indian mobile number'
        });
    }

    if (!/^\d{6}$/.test(otp)) {
        return res.status(400).json({
            success: false,
            message: 'OTP must be 6 digits'
        });
    }

    // ── Verify OTP ─────────────────────────────────────────────
    db.query(
        `SELECT id, name, phone, rolePermissionId, email, status, orgName
         FROM employees 
         WHERE phone = ? AND otp = ?`,
        [finalPhone, otp],
        (err, results) => {
            if (err) {
                console.error('DB error [verify-otp]:', err);
                return res.status(500).json({
                    success: false,
                    message: 'Database error'
                });
            }

            if (results.length === 0) {
                return res.status(401).json({
                    success: false,
                    message: 'Invalid OTP or phone number'
                });
            }

            const employee = results[0];

            // ── Account Status Check ─────────────────────────────
            if (employee.status !== 'Active') {
                return res.status(403).json({
                    success: false,
                    message: `Account is ${employee.status.toLowerCase()}`
                });
            }

            // ── Admin Check ──────────────────────────────────────
            if (!isAdmin(employee)) {
                return res.status(403).json({
                    success: false,
                    message: 'Only admins can login'
                });
            }

            // ── Generate JWT Token ───────────────────────────────
            const payload = {
                id: employee.id,
                phone: employee.phone,
                name: employee.name,
                rolePermissionId: employee.rolePermissionId,
                org: employee.orgName || null
            };

            const token = jwt.sign(payload, JWT_SECRET, {
                expiresIn: '8h'
            });

            // ── Save Token + Clear OTP ───────────────────────────
            db.query(
                `UPDATE employees 
                 SET token = ?, otp = NULL, updatedAt = NOW() 
                 WHERE id = ?`,
                [token, employee.id],
                (updateErr) => {
                    if (updateErr) {
                        console.error('Failed to update token:', updateErr);
                        return res.status(500).json({
                            success: false,
                            message: 'Login failed'
                        });
                    }

                    return res.json({
                        success: true,
                        message: 'Login successful',
                        token,
                        user: {
                            id: employee.id,
                            name: employee.name,
                            phone: employee.phone,
                            email: employee.email || null,
                            rolePermissionId: employee.rolePermissionId,
                            orgName: employee.orgName || null
                        }
                    });
                }
            );
        }
    );
});

// ── Role Check Function ───────────────────────────────────────
function isAdmin(employee) {
    return employee.rolePermissionId === 1;
}

module.exports = router;
