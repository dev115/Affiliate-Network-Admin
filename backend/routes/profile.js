const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateToken } = require('../middleware/auth'); 

router.get('/:phone', (req, res) => {
  const { phone } = req.params;

  if (!phone || phone.trim() === '') {
    return res.status(400).json({
      success: false,
      message: 'Phone number is required'
    });
  }
  const profileQuery = `
    SELECT 
    -- Personal Info with prefix merged
    CONCAT(
        COALESCE(e.prefix, ''), 
        CASE 
            WHEN e.prefix IS NOT NULL AND e.prefix != '' THEN ' '
            ELSE ''
        END,
        e.name
    ) AS personalFullName,
    e.prefix AS personalPrefix,
    e.name AS personalNameOnly,
    e.email AS personalEmail,
    e.phone AS personalPhone,
    e.updatedAt,

    -- Relationship Manager (RM) Info
    rm.name AS rmName,
    rm.phone AS rmPhone,
    -- Show commissionPercentage, but if NULL show commissionAmount
    COALESCE(rm.commissionPercentage , rm.commissionAmount) AS rmCommission,

    -- Organization Info
    e.orgName AS orgFullName,
    e.orgName AS orgNameOnly,
    e.orgEmail AS orgEmail,
    e.orgPhone AS orgPhone,
    e.orgAddress AS orgAddress,

    -- Additional employee fields
    e.id AS employeeId,
    e.rmId
FROM employees e
LEFT JOIN employees rm ON e.rmId = rm.id
WHERE e.phone = ?
LIMIT 100;


  `;

  db.query(profileQuery, [phone], (err, profileResult) => {
    if (err) {
      console.error('[DB Error - find profile]', err);
      return res.status(500).json({
        success: false,
        message: 'Database error while fetching profile'
      });
    }

    if (profileResult.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No employee profile found with this phone number'
      });
    }

    const profile = profileResult[0];

 
    return res.json({
      success: true,
      profile: profile
    });
  });
});

module.exports = router;