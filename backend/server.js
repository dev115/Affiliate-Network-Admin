const express = require('express');
const cors = require('cors');
const app = express();
const paymentRoutes = require('./routes/payments');
const employeeRouter = require('./routes/employees');
const rolesRouter = require('./routes/roles');   
const rolepermissionRouter = require('./routes/rolepermissions');      
const leadRouter = require('./routes/leads');   
const rateLimitMiddleware = require('./middleware/rateLimitMiddleware');
require('dotenv').config();


app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(rateLimitMiddleware);


app.get('/api/test', (req, res) => {
    res.json({ ok: true, message: 'Server is alive' });
});


app.use('/api/send-otp',  require('./routes/send-otp'));
app.use('/api/verify-otp',  require('./routes/verify-otp'));
app.use('/api/services',  require('./routes/services'));
app.use('/api/permissions',  require('./routes/permissions'));
app.use('/api/logout',  require('./routes/logout'));
app.use("/profile", require("./routes/profile")); 
app.use("/users", require("./routes/users")); 
app.use("/support", require("./routes/support")); 
app.use('/payments', paymentRoutes);; 
app.use('/employees', employeeRouter);
app.use('/roles', rolesRouter);   
app.use('/rolepermissions', rolepermissionRouter);  
app.use('/api/leads', leadRouter);  
  
const permissionsRouter = require('./routes/permissions');



app.use('/permissions', permissionsRouter);


app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Cannot ${req.method} ${req.originalUrl}`
    });
});

const PORT = process.env.PORT || 5002;

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});