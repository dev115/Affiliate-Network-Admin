const jwt = require('jsonwebtoken');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'change-this-in-production-very-important!!!';

function authenticateToken(req, res, next) {
    let token = null;

    // 1. Try Authorization header first (Bearer <token>)
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
    }
    // 2. Fallback to httpOnly cookie
    else if (req.cookies?.auth_token) {
        token = req.cookies.auth_token;
    }

    if (!token) {
        console.log('[AUTH] No token provided');
        return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) {
            console.log('[AUTH] Token verification failed:', err.message);
            const status = err.name === 'TokenExpiredError' ? 401 : 403;
            const msg = err.name === 'TokenExpiredError' ? 'Token has expired' : 'Invalid token';
            return res.status(status).json({ success: false, message: msg });
        }

        req.user = decoded; // { id, phone, ... }
        next();
    });
}

module.exports = { authenticateToken };