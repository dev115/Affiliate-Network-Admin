const express = require("express");
const router = express.Router();
const db = require("../config/db");

router.get("/", (req, res) => {

  const query = `
    SELECT 
        IFNULL(reportDate, 'TOTAL') AS reportDate,
        SUM(approvedLeads) AS approvedLeads,
        SUM(convertedClients) AS convertedClients,
        SUM(duplicateLeads) AS duplicateLeads,
        SUM(newLeads) AS newLeads,
        SUM(approvedLeads + duplicateLeads + newLeads) AS totalLeads,
        SUM(totalPaid) AS totalPaidAmount
    FROM (

        -- Users
        SELECT 
            DATE(u.createdAt) AS reportDate,
            COUNT(*) AS approvedLeads,
            SUM(CASE WHEN u.status = 'client' THEN 1 ELSE 0 END) AS convertedClients,
            0 AS duplicateLeads,
            0 AS newLeads,
            SUM(CASE WHEN u.status = 'client' THEN IFNULL(p.paidAmount,0) ELSE 0 END) AS totalPaid
        FROM users u
        LEFT JOIN payments p
            ON u.id = p.userId
        GROUP BY DATE(u.createdAt)

        UNION ALL

        -- Temporary Leads
        SELECT 
            DATE(t.createdAt) AS reportDate,
            0 AS approvedLeads,
            0 AS convertedClients,
            COUNT(DISTINCT CASE WHEN u.id IS NOT NULL THEN t.id END) AS duplicateLeads,
            COUNT(DISTINCT CASE WHEN u.id IS NULL THEN t.id END) AS newLeads,
            0 AS totalPaid
        FROM temporaryleads t
        LEFT JOIN users u
            ON u.phone = t.phone
            OR u.email = t.email
        GROUP BY DATE(t.createdAt)

    ) AS daily_report

    GROUP BY reportDate WITH ROLLUP
    ORDER BY reportDate DESC;
  `;

  db.query(query, (err, results) => {
    if (err) {
      console.error("Lead & Payment Summary Error:", err);
      return res.status(500).json({
        success: false,
        message: "Database error"
      });
    }

    // Separate total row and daily rows
    const totalRow = results.find(row => row.reportDate === "TOTAL");
    const dailyRows = results.filter(row => row.reportDate !== "TOTAL");

    // Convert string numbers to real numbers
    const convertNumbers = (row) => ({
      reportDate: row.reportDate,
      approvedLeads: Number(row.approvedLeads),
      convertedClients: Number(row.convertedClients),
      duplicateLeads: Number(row.duplicateLeads),
      newLeads: Number(row.newLeads),
      totalLeads: Number(row.totalLeads),
      totalPaidAmount: Number(row.totalPaidAmount)  
    });

    res.json({
      success: true,
      daily: dailyRows.map(convertNumbers),
      total: totalRow ? convertNumbers(totalRow) : null
    });

  });

});

module.exports = router;