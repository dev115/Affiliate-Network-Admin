// routes/support.js
const express = require("express");
const router = express.Router();
const db = require("../config/db");

// routes/support.js
router.get("/", (req, res) => {
  const supportQuery = `
    SELECT 
      COALESCE(m.reqId, m.id) AS reqId,          
      m.id AS main_id,
      CONCAT(u.prefix, ' ', u.fullName) AS client_name,
      u.phone,
      u.email,
      m.relatedUserId,

      m.description AS main_issue,
      m.status,
      m.createdAt AS main_created_at,

      f.id AS followup_id,
      f.description AS followup_message,
      f.createdAt AS followup_created_at,

      e.name AS raised_by_employee_name

    FROM supportsystems m

    LEFT JOIN supportsystems f 
        ON f.reqId = m.id 
        AND f.reqType = 'Followup'

    LEFT JOIN users u 
        ON u.id = m.relatedUserId

    LEFT JOIN employees e
        ON e.id = m.raisedByEmployeeId

    WHERE m.reqType = 'Main'

    ORDER BY m.createdAt DESC, f.createdAt ASC;
  `;

  db.query(supportQuery, (err, results) => {
    if (err) {
      console.error("[DB Error - get all support tickets]", err);
      return res.status(500).json({ 
        success: false, 
        message: "Database error",
        error: err.message 
      });
    }

    console.log(`[DEBUG] Fetched ${results.length} raw rows from DB`);

    const tickets = results.map(row => ({
      reqId: row.reqId,
      mainId: row.main_id,
      client_name: row.client_name || "Unknown Client",
      phone: row.phone,
      email: row.email,
      relatedUserId: row.relatedUserId,
      Main: row.main_issue,
      Issue: row.followup_message,
      status: row.status,
      id: row.followup_id,
      raised_by_employee: row.raised_by_employee_name || "Support Team",
      MaincreatedAt: row.main_created_at,
      FollowcreatedAt: row.followup_created_at,
    }));

    const summary = {
      totalTickets: tickets.length,
      pending: tickets.filter(t => ["pending", "in progress"].includes((t.status || "").toLowerCase())).length,
      resolved: tickets.filter(t => (t.status || "").toLowerCase() === "success").length,
      other: tickets.length - tickets.filter(t => ["pending", "in progress", "success"].includes((t.status || "").toLowerCase())).length,
    };

    res.json({
      success: true,
      count: tickets.length,
      summary,
      tickets,
    });
  });
});


// routes/support.js (only updated /user/:userId route shown)
router.get("/user/:userId", (req, res) => {
  const { userId } = req.params;

  if (!userId || isNaN(parseInt(userId, 10))) {
    return res.status(400).json({
      success: false,
      message: "Valid numeric userId is required in the URL path",
    });
  }

  const query = `
    SELECT 
      CONCAT(u.prefix, ' ', u.fullName) AS client_name,
      u.phone,
      u.email,

      m.id AS main_id,
      m.reqId AS main_reqId,
      m.description AS main_issue,
      m.status AS main_status,
      m.createdAt AS main_created_at,
      m.raisedByEmployeeId AS main_raisedByEmployeeId,

      f.id AS followup_id,
      f.description AS followup_message,
      f.status AS followup_status,
      f.createdAt AS followup_created_at,
      f.raisedByEmployeeId AS followup_raisedByEmployeeId,

      e_main.name AS main_raised_by_employee_name,
      e_followup.name AS followup_raised_by_employee_name

    FROM supportsystems m

    LEFT JOIN supportsystems f 
      ON f.reqId = m.id 
      AND f.reqType = 'Followup'

    LEFT JOIN users u 
      ON u.id = m.relatedUserId

    LEFT JOIN employees e_main
      ON e_main.id = m.raisedByEmployeeId

    LEFT JOIN employees e_followup
      ON e_followup.id = f.raisedByEmployeeId

    WHERE m.reqType = 'Main'
      AND m.relatedUserId = ?

    ORDER BY m.createdAt DESC, f.createdAt ASC;
  `;

  db.query(query, [userId], (err, results) => {
    if (err) {
      console.error("[DB Error - get support tickets by user]", err);
      return res.status(500).json({
        success: false,
        message: "Database error while fetching support tickets for user",
      });
    }

    if (results.length === 0) {
      return res.json({
        success: true,
        message: "No support tickets found for this user",
        userId: Number(userId),
        count: 0,
        summary: { totalTickets: 0, totalMainTickets: 0, totalFollowups: 0, pending: 0, resolved: 0 },
        tickets: [],
      });
    }

    // Group tickets by main_reqId (unique main ticket ID)
    const grouped = {};

    results.forEach(row => {
      const reqId = row.main_reqId;

      if (!grouped[reqId]) {
        grouped[reqId] = {
          reqId,
          client_name: row.client_name || "Unknown Client",
          phone: row.phone || null,
          email: row.email || null,
          relatedUserId: Number(userId),
          mainTicket: {
            id: row.main_id,
            reqId,
            description: row.main_issue,
            status: row.main_status,
            createdAt: row.main_created_at,
            raisedByEmployeeId: row.main_raisedByEmployeeId,
            raised_by_employee_name: row.main_raised_by_employee_name || "Unknown",
          },
          followups: [],
        };
      }

      // Add followup if exists
      if (row.followup_id) {
        grouped[reqId].followups.push({
          id: row.followup_id,
          reqId,
          description: row.followup_message,
          status: row.followup_status,
          createdAt: row.followup_created_at,
          raisedByEmployeeId: row.followup_raisedByEmployeeId,
          raised_by_employee_name: row.followup_raised_by_employee_name || "Unknown",
        });
      }
    });

    const tickets = Object.values(grouped);

    const summary = {
      totalTickets: tickets.length,
      totalMainTickets: tickets.length,
      totalFollowups: results.filter(r => r.followup_id).length,
      pending: tickets.filter(t => 
        ["pending", "in progress"].includes((t.mainTicket?.status || "").toLowerCase())
      ).length,
      resolved: tickets.filter(t => 
        (t.mainTicket?.status || "").toLowerCase() === "success"
      ).length,
    };

    res.json({
      success: true,
      userId: Number(userId),
      count: tickets.length,  
      summary,
      tickets,  // grouped structure with mainTicket + followups
    });
  });
});

// POST - Create main ticket
router.post("/main", (req, res) => {
  const { raisedByEmployeeId, relatedUserId, description, status = "Pending" } = req.body;

  if (!raisedByEmployeeId || !relatedUserId || !description?.trim()) {
    return res.status(400).json({
      success: false,
      message: "Missing required fields: raisedByEmployeeId, relatedUserId, description",
    });
  }

  const getMaxReqId = `SELECT MAX(reqId) AS maxReqId FROM supportsystems;`;

  db.query(getMaxReqId, (err, result) => {
    if (err) {
      console.error("[DB Error - get max reqId]", err);
      return res.status(500).json({ success: false, message: "Database error" });
    }

    const reqId = (result[0]?.maxReqId || 0) + 1;

    const insertQuery = `
      INSERT INTO supportsystems 
      (raisedByEmployeeId, relatedUserId, reqType, reqId, description, status, createdAt, updatedAt)
      VALUES (?, ?, 'Main', ?, ?, ?, NOW(), NOW())
    `;

    db.query(insertQuery, [raisedByEmployeeId, relatedUserId, reqId, description.trim(), status], (err, insertResult) => {
      if (err) {
        console.error("[DB Error - create main ticket]", err);
        return res.status(500).json({ success: false, message: "Database error" });
      }

      res.json({
        success: true,
        message: "Main ticket created",
        id: insertResult.insertId,
        reqId,
      });
    });
  });
});

// POST - Add follow-up
router.post("/followup/:reqId", (req, res) => {
  const { reqId } = req.params;
  const { raisedByEmployeeId, relatedUserId, description, status } = req.body;

  if (!raisedByEmployeeId || !relatedUserId || !description?.trim()) {
    return res.status(400).json({
      success: false,
      message: "Missing required fields: raisedByEmployeeId, relatedUserId, description",
    });
  }

  const insertQuery = `
    INSERT INTO supportsystems 
    (raisedByEmployeeId, relatedUserId, reqType, reqId, description, status, createdAt, updatedAt)
    VALUES (?, ?, 'Followup', ?, ?, ?, NOW(), NOW())
  `;

  db.query(
    insertQuery,
    [raisedByEmployeeId, relatedUserId, reqId, description.trim(), status || null],
    (err, result) => {
      if (err) {
        console.error("[DB Error - create followup]", err);
        return res.status(500).json({ success: false, message: "Database error" });
      }

      res.json({
        success: true,
        message: "Follow-up added",
        id: result.insertId,
      });
    }
  );
});

// PUT - Update ticket (main or followup)
router.put("/:id", (req, res) => {
  const { id } = req.params;
  const { description, status } = req.body;

  if (description === undefined && status === undefined) {
    return res.status(400).json({
      success: false,
      message: "Provide at least description or status to update",
    });
  }

  let updateQuery = `UPDATE supportsystems SET updatedAt = NOW()`;
  const params = [];

  if (description !== undefined) {
    updateQuery += `, description = ?`;
    params.push(description);
  }
  if (status !== undefined) {
    updateQuery += `, status = ?`;
    params.push(status);
  }

  updateQuery += ` WHERE id = ?`;
  params.push(id);

  db.query(updateQuery, params, (err, result) => {
    if (err) {
      console.error("[DB Error - update ticket]", err);
      return res.status(500).json({ success: false, message: "Database error" });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Ticket not found" });
    }

    res.json({ success: true, message: "Ticket updated" });
  });
});

// DELETE - Remove ticket
router.delete("/:id", (req, res) => {
  const { id } = req.params;

  db.query(`DELETE FROM supportsystems WHERE id = ?`, [id], (err, result) => {
    if (err) {
      console.error("[DB Error - delete ticket]", err);
      return res.status(500).json({ success: false, message: "Database error" });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Ticket not found" });
    }

    res.json({ success: true, message: "Ticket deleted" });
  });
});

module.exports = router;