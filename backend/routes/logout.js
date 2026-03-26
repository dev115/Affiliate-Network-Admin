const express = require('express');
const router = express.Router();
const db = require('../config/db');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'change-this-in-production-very-important';

// Middleware to get token and optionally decode
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

    console.log('[LOGOUT] Auth header:', authHeader ? 'Present' : 'Missing');

    if (!token) {
        console.log('[LOGOUT] No token provided');
        return res.status(401).json({ success: false, message: 'No token provided' });
    }

    // Try verifying token
    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) {
            console.warn('[LOGOUT] JWT verify failed (possibly expired):', err.message);
            // Still pass token for DB match even if expired
            req.user = {}; 
            req.token = token;
            return next();
        }

        console.log('[LOGOUT] Token verified, decoded ID:', decoded.id);
        req.user = decoded; // { id, phone }
        req.token = token; // store token for DB match
        next();
    });
}

router.post('/', authenticateToken, (req, res) => {
    const clientToken = req.token;


    // Get current token and id from DB
    db.query('SELECT id, token FROM employees WHERE token = ?', [clientToken], (err, results) => {
        if (err) {
            console.error('[LOGOUT] DB SELECT error:', err);
            return res.status(500).json({ success: false, message: 'Database error' });
        }

        if (!results.length) {
            console.log('[LOGOUT] Token not found in DB - already logged out or invalid');
            return res.status(403).json({ success: false, message: 'Invalid or already logged out' });
        }

        const employeeId = results[0].id;

        // Clear token in DB
        db.query('UPDATE employees SET token = NULL WHERE id = ?', [employeeId], (updateErr) => {
            if (updateErr) {
                console.error('[LOGOUT] DB UPDATE error:', updateErr);
                return res.status(500).json({ success: false, message: 'Failed to logout' });
            }

            console.log('[LOGOUT] Logout successful for ID:', employeeId);
            return res.json({ success: true, message: 'Logged out successfully' });
        });
    });
});

module.exports = router;