// Data routes
// backend/routes/dataRoutes.js
import express from 'express';
import { query } from '../config/database.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

// Get all contacts
router.get('/contacts', auth, async (req, res) => {
    try {
        const { page = 1, limit = 50, search } = req.query;
        const offset = (page - 1) * limit;

        let sql = 'SELECT * FROM contacts WHERE user_id = ?';
        const params = [req.userId];

        if (search) {
            sql += ` AND (name LIKE ? OR email LIKE ? OR company LIKE ?)`;
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        sql += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
        params.push(parseInt(limit), offset);

        const contacts = await query(sql, params);

        const countResult = await query(
            'SELECT COUNT(*) as total FROM contacts WHERE user_id = ?',
            [req.userId]
        );

        res.json({
            contacts,
            total: countResult[0].total,
            page: parseInt(page)
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get companies
router.get('/companies', auth, async (req, res) => {
    try {
        const companies = await query(
            'SELECT * FROM companies WHERE user_id = ? ORDER BY created_at DESC',
            [req.userId]
        );
        res.json(companies);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get extracted data stats
router.get('/stats', auth, async (req, res) => {
    try {
        const stats = await query(`
            SELECT 
                (SELECT COUNT(*) FROM emails e 
                 JOIN email_accounts ea ON e.email_account_id = ea.id 
                 WHERE ea.user_id = ?) as total_emails,
                (SELECT COUNT(*) FROM emails e 
                 JOIN email_accounts ea ON e.email_account_id = ea.id 
                 WHERE ea.user_id = ? AND e.is_read = FALSE) as unread_emails,
                (SELECT COUNT(*) FROM contacts WHERE user_id = ?) as total_contacts,
                (SELECT COUNT(*) FROM companies WHERE user_id = ?) as total_companies,
                (SELECT COUNT(*) FROM extracted_data ed 
                 JOIN emails e ON ed.email_id = e.id 
                 JOIN email_accounts ea ON e.email_account_id = ea.id 
                 WHERE ea.user_id = ?) as total_extracted
        `, [req.userId, req.userId, req.userId, req.userId, req.userId]);

        res.json(stats[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Export data
router.get('/export', auth, async (req, res) => {
    try {
        const { type = 'contacts', format = 'json' } = req.query;

        let data;
        if (type === 'contacts') {
            data = await query('SELECT * FROM contacts WHERE user_id = ?', [req.userId]);
        } else if (type === 'companies') {
            data = await query('SELECT * FROM companies WHERE user_id = ?', [req.userId]);
        } else if (type === 'extracted') {
            data = await query(`
                SELECT ed.*, e.subject, e.from_email 
                FROM extracted_data ed 
                JOIN emails e ON ed.email_id = e.id 
                JOIN email_accounts ea ON e.email_account_id = ea.id 
                WHERE ea.user_id = ?
            `, [req.userId]);
        }

        if (format === 'csv') {
            const fields = Object.keys(data[0] || {});
            const csv = [
                fields.join(','),
                ...data.map(row => fields.map(f => `"${row[f] || ''}"`).join(','))
            ].join('\n');

            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename=${type}.csv`);
            return res.send(csv);
        }

        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update contact
router.put('/contacts/:id', auth, async (req, res) => {
    try {
        const { name, email, company, phone, position } = req.body;

        await query(
            `UPDATE contacts SET 
             name = ?, email = ?, company = ?, phone = ?, position = ?, updated_at = NOW()
             WHERE id = ? AND user_id = ?`,
            [name, email, company, phone, position, req.params.id, req.userId]
        );

        res.json({ message: 'Contact updated successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete contact
router.delete('/contacts/:id', auth, async (req, res) => {
    try {
        await query(
            'DELETE FROM contacts WHERE id = ? AND user_id = ?',
            [req.params.id, req.userId]
        );
        res.json({ message: 'Contact deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;