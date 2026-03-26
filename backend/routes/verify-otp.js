// verify-otp.js
const express = require("express");
const router = express.Router();
const db = require("../config/db");
const jwt = require("jsonwebtoken");

const JWT_SECRET =
  process.env.JWT_SECRET || "your-super-secret-key-change-this";

router.post("/", (req, res) => {
  const { phone, otp } = req.body;

  if (!phone || !otp) {
    return res
      .status(400)
      .json({ success: false, message: "phone and otp are required" });
  }

  // Normalize phone
  let finalPhone = String(phone).trim().replace(/\D/g, "");
  if (finalPhone.startsWith("91") && finalPhone.length === 12)
    finalPhone = finalPhone.slice(2);
  else if (finalPhone.startsWith("0") && finalPhone.length === 11)
    finalPhone = finalPhone.slice(1);

  if (finalPhone.length !== 10) {
    return res
      .status(400)
      .json({
        success: false,
        message: "Must be a valid 10-digit Indian mobile number",
      });
  }
  if (!/^\d{6}$/.test(otp)) {
    return res
      .status(400)
      .json({ success: false, message: "OTP must be 6 digits" });
  }

  db.query(
    `SELECT id, name, phone, rolePermissionId, email, status, orgName
         FROM employees 
         WHERE phone = ? AND otp = ?`,
    [finalPhone, otp],
    (err, results) => {
      if (err) {
        console.error("DB error [verify-otp]:", err);
        return res
          .status(500)
          .json({ success: false, message: "Database error" });
      }

      if (results.length === 0) {
        return res
          .status(401)
          .json({ success: false, message: "Invalid OTP or phone number" });
      }

      const employee = results[0];

      if (employee.status !== "Active") {
        return res
          .status(403)
          .json({
            success: false,
            message: `Account is ${employee.status.toLowerCase()}`,
          });
      }

      // ====================== FETCH ALL PERMISSIONS ======================
      const roleId = employee.rolePermissionId;

      if (!roleId) {
        return proceedWithLogin(employee, [], res);
      }

      db.query(
        `SELECT p.permission
FROM permissions p
JOIN rolepermissions rp ON p.id = rp.permissionId
WHERE rp.roleId = ?;`,
        [roleId],
        (permErr, permResults) => {
          if (permErr) {
            console.error("❌ Permission fetch error:", permErr);
            return proceedWithLogin(employee, [], res);
          }

          console.log(
            `✅ Fetched ${permResults.length} permissions for role ${roleId}:`,
            permResults,
          );

          const permissionsArray = permResults.map((row) => ({
            permission: row.permission,
          }));

          proceedWithLogin(employee, permissionsArray, res);
        },
      );
    },
  );
});

// Helper to avoid callback hell
function proceedWithLogin(employee, permissionsArray, res) {
  const payload = {
    id: employee.id,
    phone: employee.phone,
    name: employee.name,
    rolePermissionId: employee.rolePermissionId,
    org: employee.orgName || null,
  };

  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "8h" });

  db.query(
    `UPDATE employees 
         SET token = ?, otp = NULL, updatedAt = NOW() 
         WHERE id = ?`,
    [token, employee.id],
    (updateErr) => {
      if (updateErr) {
        console.error("Failed to update token:", updateErr);
        return res
          .status(500)
          .json({ success: false, message: "Login failed" });
      }

      res.json({
        success: true,
        message: "Login successful",
        token,
        user: {
          id: employee.id,
          name: employee.name,
          phone: employee.phone,
          email: employee.email || null,
          rolePermissionId: employee.rolePermissionId,
          orgName: employee.orgName || null,
        },
        permissions: permissionsArray,
      });
    },
  );
}

module.exports = router;
