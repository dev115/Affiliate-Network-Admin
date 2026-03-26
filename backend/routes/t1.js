// send-otp.js (updated & cleaner)
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const otpGenerator = require('otp-generator');

router.post('/', (req, res) => {
    let { phone } = req.body;

    if (!phone) {
        return res.status(400).json({ 
            success: false,
            message: 'phone is required in request body' 
        });
    }

    // Normalize phone number (Indian 10-digit)
    phone = String(phone).trim().replace(/\D/g, '');

    if (phone.startsWith('91') && phone.length === 12) {
        phone = phone.slice(2);
    } else if (phone.startsWith('0') && phone.length === 11) {
        phone = phone.slice(1);
    }

    if (phone.length !== 10) {
        return res.status(400).json({
            success: false,
            message: 'Must be a valid 10-digit Indian mobile number'
        });
    }

    // Check if user exists
    db.query(
        'SELECT id, phone, name, rolePermissionId FROM employees WHERE phone = ?',
        [phone],
        (err, results) => {
            if (err) {
                console.error('DB error [send-otp]:', err);
                return res.status(500).json({ success: false, message: 'Database error' });
            }

            if (results.length === 0) {
                return res.status(403).json({
                    success: false,
                    message: 'Only admins can login , this number is not registered.'
                });
            }

            const employee = results[0];

            if (!isAdmin(employee)) {
                return res.status(403).json({
                    success: false,
                    message: 'Only admins can login'
                });
            }

            // Admin confirmed → generate OTP
            generateAndSaveOTP(phone, res, false);
        }
    );
});

function isAdmin(employee) {

    return employee.rolePermissionId === 1;          
}

function generateAndSaveOTP(phone, res, isNew = false) {
    const otp = otpGenerator.generate(6, {  
        digits: true,
        upperCaseAlphabets: false,
        lowerCaseAlphabets: false,
        specialChars: false
    });

    db.query(
        'UPDATE employees SET otp = ? WHERE phone = ?',
        [otp, phone],
        (err) => {
            if (err) {
                console.error('Failed to save OTP:', err);
                return res.status(500).json({ success: false, message: 'Failed to save OTP' });
            }

            console.log(`OTP generated → ${phone}: ${otp} ${isNew ? '[new]' : ''}`);

            return res.json({
                success: true,
                message: 'OTP sent successfully',
                isNewUser: isNew   // optional – can be useful in frontend
            });
        }
    );
}

module.exports = router;