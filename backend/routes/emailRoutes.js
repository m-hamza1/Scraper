// Email routes
// backend/routes/emailRoutes.js
import express from 'express';
import { query } from '../config/database.js';
import { auth } from '../middleware/auth.js';
import { addEmailAccount, fetchEmails } from '../services/emailService.js';

const router = express.Router();

// Get email accounts
router.get('/accounts', auth, async (req, res) => {
    try {
        const accounts = await query(
            `SELECT id, email_address, imap_host, is_active, last_sync, created_at 
             FROM email_accounts WHERE user_id = ?`,
            [req.userId]
        );
        res.json(accounts);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Add email account
router.post('/accounts', auth, async (req, res) => {
    try {
        const accountId = await addEmailAccount(req.userId, req.body);
        res.status(201).json({ id: accountId, message: 'Account added successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete email account
router.delete('/accounts/:id', auth, async (req, res) => {
    try {
        await query(
            'DELETE FROM email_accounts WHERE id = ? AND user_id = ?',
            [req.params.id, req.userId]
        );
        res.json({ message: 'Account deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all emails
router.get('/', auth, async (req, res) => {
    try {
        const { page = 1, limit = 50, search, unread } = req.query;
        const offset = (page - 1) * limit;

        let sql = `
            SELECT e.*, ea.email_address as account_email 
            FROM emails e 
            JOIN email_accounts ea ON e.email_account_id = ea.id 
            WHERE ea.user_id = ?
        `;
        const params = [req.userId];

        if (search) {
            sql += ` AND (e.subject LIKE ? OR e.from_email LIKE ? OR e.from_name LIKE ?)`;
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        if (unread === 'true') {
            sql += ` AND e.is_read = FALSE`;
        }

        sql += ` ORDER BY e.received_date DESC LIMIT ? OFFSET ?`;
        params.push(parseInt(limit), offset);

        const emails = await query(sql, params);

        // Get total count
        const countResult = await query(
            `SELECT COUNT(*) as total FROM emails e 
             JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE ea.user_id = ?`,
            [req.userId]
        );

        res.json({
            emails,
            total: countResult[0].total,
            page: parseInt(page),
            totalPages: Math.ceil(countResult[0].total / limit)
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get single email with extracted data
router.get('/:id', auth, async (req, res) => {
    try {
        const emails = await query(
            `SELECT e.*, ea.email_address as account_email 
             FROM emails e 
             JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE e.id = ? AND ea.user_id = ?`,
            [req.params.id, req.userId]
        );

        if (emails.length === 0) {
            return res.status(404).json({ error: 'Email not found' });
        }

        // Get extracted data
        const extractedData = await query(
            'SELECT * FROM extracted_data WHERE email_id = ? ORDER BY confidence_score DESC',
            [req.params.id]
        );

        // Mark as read
        await query('UPDATE emails SET is_read = TRUE WHERE id = ?', [req.params.id]);

        res.json({ ...emails[0], extractedData });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Sync emails manually
router.post('/sync/:accountId', auth, async (req, res) => {
    try {
        const io = req.app.get('io');
        await fetchEmails(req.params.accountId, io);
        res.json({ message: 'Sync completed' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;