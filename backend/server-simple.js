// Simplified server for immediate functionality
// backend/server-simple.js
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import Imap from 'imap';
import { simpleParser } from 'mailparser';
import { createServer } from 'http';
import { Server } from 'socket.io';
import fetch from 'node-fetch';

dotenv.config();

const app = express();
const server = createServer(app);
const io = new Server(server, {
    cors: {
        origin: ["http://localhost:5173", "http://localhost:3000"],
        methods: ["GET", "POST"]
    }
});

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Global reference for Socket.IO
let socketIO;

// Create database connection
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'email_scraper_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Test database connection
pool.getConnection()
    .then(conn => {
        console.log('✓ Database connected successfully');
        conn.release();
    })
    .catch(err => {
        console.error('✗ Database connection failed:', err.message);
    });

// Helper function for queries
const query = async (sql, params = []) => {
    try {
        // Ensure params is always an array and filter out undefined values
        const cleanParams = Array.isArray(params) ? params.filter(p => p !== undefined) : [];
        console.log('Executing query:', sql, 'with params:', cleanParams);
        const [results] = await pool.execute(sql, cleanParams);
        return results;
    } catch (error) {
        console.error('Query error:', error.message);
        console.error('SQL:', sql);
        console.error('Params:', params);
        throw error;
    }
};

// Auth middleware
const auth = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        
        if (!authHeader) {
            return res.status(401).json({ 
                error: 'No authorization header',
                details: 'Authorization header is required'
            });
        }
        
        const token = authHeader.split(' ')[1];
        
        if (!token || token === 'null' || token === 'undefined') {
            return res.status(401).json({ 
                error: 'No token provided',
                details: 'Valid authentication token is required'
            });
        }
        
        const jwtSecret = process.env.JWT_SECRET || 'email_scraper_super_secret_jwt_key_2025_production_ready';
        const decoded = jwt.verify(token, jwtSecret);
        
        if (!decoded.userId) {
            return res.status(401).json({ 
                error: 'Invalid token payload',
                details: 'Token does not contain valid user information'
            });
        }
        
        req.userId = decoded.userId;
        next();
        
    } catch (error) {
        console.error('Auth middleware error:', error.message);
        
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ 
                error: 'Token expired',
                details: 'Your session has expired. Please login again.'
            });
        }
        
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ 
                error: 'Invalid token',
                details: 'The provided token is malformed or invalid'
            });
        }
        
        res.status(401).json({ 
            error: 'Authentication failed',
            details: 'Unable to authenticate the request'
        });
    }
};

// ============ AUTH ROUTES ============

// Register
app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        
        // Validate input
        if (!name || !email || !password) {
            return res.status(400).json({ 
                error: 'All fields are required',
                details: 'Name, email, and password must be provided'
            });
        }

        if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
            return res.status(400).json({ 
                error: 'Invalid input format',
                details: 'All fields must be strings'
            });
        }

        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ 
                error: 'Invalid email format',
                details: 'Please provide a valid email address'
            });
        }

        // Validate password strength
        if (password.length < 6) {
            return res.status(400).json({ 
                error: 'Weak password',
                details: 'Password must be at least 6 characters long'
            });
        }

        console.log(`Registration attempt for email: ${email}`);

        const existing = await query('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            console.log(`Registration failed: User already exists for email: ${email}`);
            return res.status(409).json({ 
                error: 'User already exists',
                details: 'An account with this email address already exists'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const result = await query(
            'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
            [name, email, hashedPassword]
        );

        const token = jwt.sign(
            { userId: result.insertId }, 
            process.env.JWT_SECRET || 'email_scraper_super_secret_jwt_key_2025_production_ready', 
            { expiresIn: '7d' }
        );

        console.log(`Registration successful for user: ${email}`);

        res.status(201).json({ 
            token, 
            user: { 
                id: result.insertId, 
                name, 
                email 
            },
            message: 'Registration successful'
        });
        
    } catch (error) {
        console.error('Register error:', error);
        console.error('Error details:', {
            message: error.message,
            code: error.code,
            errno: error.errno,
            sql: error.sql,
            sqlState: error.sqlState,
            sqlMessage: error.sqlMessage
        });
        
        // Handle specific database errors
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ 
                error: 'User already exists',
                details: 'An account with this email address already exists'
            });
        }
        
        if (error.code === 'ER_WRONG_ARGUMENTS') {
            return res.status(500).json({ 
                error: 'Database query error',
                details: 'Invalid parameters passed to database query'
            });
        }
        
        res.status(500).json({ 
            error: 'Internal server error',
            details: 'An unexpected error occurred during registration'
        });
    }
});

// Login
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        // Validate input
        if (!email || !password) {
            return res.status(400).json({ 
                error: 'Email and password are required',
                details: 'Both email and password fields must be provided'
            });
        }

        if (typeof email !== 'string' || typeof password !== 'string') {
            return res.status(400).json({ 
                error: 'Invalid input format',
                details: 'Email and password must be strings'
            });
        }

        console.log(`Login attempt for email: ${email}`);

        // Check if user exists
        const users = await query('SELECT id, name, email, password FROM users WHERE email = ?', [email]);
        
        if (users.length === 0) {
            console.log(`Login failed: User not found for email: ${email}`);
            return res.status(401).json({ 
                error: 'Invalid email or password',
                details: 'No account found with this email address'
            });
        }

        const user = users[0];
        console.log(`User found: ${user.email}, checking password...`);

        // Verify password
        const validPassword = await bcrypt.compare(password, user.password);
        
        if (!validPassword) {
            console.log(`Login failed: Invalid password for email: ${email}`);
            return res.status(401).json({ 
                error: 'Invalid email or password',
                details: 'The password you entered is incorrect'
            });
        }

        // Generate JWT token
        const token = jwt.sign(
            { userId: user.id }, 
            process.env.JWT_SECRET || 'email_scraper_super_secret_jwt_key_2025_production_ready', 
            { expiresIn: '7d' }
        );

        console.log(`Login successful for user: ${user.email}`);

        res.json({ 
            token, 
            user: { 
                id: user.id, 
                name: user.name, 
                email: user.email 
            },
            message: 'Login successful'
        });

    } catch (error) {
        console.error('Login error details:', {
            message: error.message,
            code: error.code,
            errno: error.errno,
            sql: error.sql,
            sqlState: error.sqlState,
            sqlMessage: error.sqlMessage,
            stack: error.stack
        });
        
        // Handle specific database errors
        if (error.code === 'ER_WRONG_ARGUMENTS') {
            return res.status(500).json({ 
                error: 'Database query error',
                details: 'Invalid parameters passed to database query'
            });
        }
        
        if (error.code === 'ECONNREFUSED') {
            return res.status(500).json({ 
                error: 'Database connection failed',
                details: 'Unable to connect to the database'
            });
        }

        res.status(500).json({ 
            error: 'Internal server error',
            details: 'An unexpected error occurred during login'
        });
    }
});

// ============ EMAIL ROUTES ============

// Get email accounts
app.get('/api/emails/accounts', auth, async (req, res) => {
    try {
        const accounts = await query(
            'SELECT id, email_address, imap_host, imap_port, is_active, last_sync FROM email_accounts WHERE user_id = ?',
            [req.userId]
        );
        res.json(accounts);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Add email account
app.post('/api/emails/accounts', auth, async (req, res) => {
    try {
        console.log('Add email account request:', req.body);
        const { email, password, imap_server, imap_port, smtp_server, smtp_port, use_ssl } = req.body;
        
        // Check if account already exists for this user
        const existing = await query(
            'SELECT id FROM email_accounts WHERE user_id = ? AND email_address = ?',
            [req.userId, email]
        );
        
        if (existing.length > 0) {
            return res.status(400).json({ error: 'Email account already added' });
        }
        
        // For now, we'll store a placeholder encrypted password
        // In production, you should properly encrypt the password
        const encryptedPassword = Buffer.from(password).toString('base64');
        
        const result = await query(
            `INSERT INTO email_accounts 
             (user_id, email_address, password_encrypted, imap_host, imap_port, smtp_host, smtp_port, is_active) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [req.userId, email, encryptedPassword, imap_server || 'imap.gmail.com', imap_port || 993, smtp_server || 'smtp.gmail.com', smtp_port || 587, true]
        );
        
        res.status(201).json({ 
            id: result.insertId, 
            message: 'Email account added successfully',
            account: {
                id: result.insertId,
                email: email,
                imap_server: imap_server || 'imap.gmail.com',
                imap_port: imap_port || 993,
                is_active: true
            }
        });
    } catch (error) {
        console.error('Add account error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Delete email account
app.delete('/api/emails/accounts/:id', auth, async (req, res) => {
    try {
        const { id } = req.params;
        
        // Verify account belongs to user
        const account = await query(
            'SELECT id FROM email_accounts WHERE id = ? AND user_id = ?',
            [id, req.userId]
        );
        
        if (account.length === 0) {
            return res.status(404).json({ error: 'Email account not found' });
        }
        
        // Delete all emails associated with this account
        await query('DELETE FROM email_attachments WHERE email_id IN (SELECT id FROM emails WHERE email_account_id = ?)', [id]);
        await query('DELETE FROM extracted_data WHERE email_id IN (SELECT id FROM emails WHERE email_account_id = ?)', [id]);
        await query('DELETE FROM emails WHERE email_account_id = ?', [id]);
        
        // Delete the email account
        await query('DELETE FROM email_accounts WHERE id = ?', [id]);
        
        res.json({ message: 'Email account deleted successfully' });
        
    } catch (error) {
        console.error('Delete email account error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Test email account connection
app.post('/api/emails/accounts/:id/test', auth, async (req, res) => {
    try {
        const { id } = req.params;
        
        // Get account details
        const accounts = await query(
            'SELECT * FROM email_accounts WHERE id = ? AND user_id = ?',
            [id, req.userId]
        );
        
        if (accounts.length === 0) {
            return res.status(404).json({ error: 'Email account not found' });
        }
        
        const account = accounts[0];
        const password = Buffer.from(account.password_encrypted, 'base64').toString();
        
        // Test IMAP connection
        const Imap = require('imap');
        const imap = new Imap({
            user: account.email_address,
            password: password,
            host: account.imap_host,
            port: account.imap_port,
            tls: true,
            tlsOptions: { rejectUnauthorized: false }
        });
        
        return new Promise((resolve, reject) => {
            let testResult = false;
            
            imap.once('ready', function() {
                console.log('IMAP connection test successful');
                testResult = true;
                imap.end();
            });
            
            imap.once('error', function(err) {
                console.log('IMAP connection test failed:', err);
                testResult = false;
                imap.end();
            });
            
            imap.once('end', function() {
                if (testResult) {
                    resolve(res.json({ message: 'Email connection test successful!' }));
                } else {
                    reject(res.status(400).json({ error: 'Failed to connect to email server. Please check your credentials and server settings.' }));
                }
            });
            
            imap.connect();
        });
        
    } catch (error) {
        console.error('Test email connection error:', error);
        res.status(500).json({ error: 'Connection test failed: ' + error.message });
    }
});



// Real Gmail IMAP email sync
const syncGmailAccount = async (account) => {
    return new Promise((resolve, reject) => {
        const password = Buffer.from(account.password_encrypted, 'base64').toString();
        
        const imap = new Imap({
            user: account.email_address,
            password: password,
            host: account.imap_host,
            port: account.imap_port,
            tls: true,
            tlsOptions: { rejectUnauthorized: false }
        });

        let newEmails = 0;

        imap.once('ready', function() {
            console.log(`Connected to ${account.email_address}`);
            
            imap.openBox('INBOX', false, function(err, box) {
                if (err) {
                    console.error('Error opening inbox:', err);
                    return reject(err);
                }

                // Fetch recent emails (last 10)
                const fetch = imap.seq.fetch(`${Math.max(1, box.messages.total - 9)}:*`, {
                    bodies: '',
                    struct: true
                });

                fetch.on('message', function(msg, seqno) {
                    let emailData = {};
                    
                    msg.on('body', function(stream, info) {
                        let buffer = '';
                        stream.on('data', function(chunk) {
                            buffer += chunk.toString('utf8');
                        });
                        stream.once('end', function() {
                            simpleParser(buffer, async (err, parsed) => {
                                if (err) {
                                    console.error('Error parsing email:', err);
                                    return;
                                }

                                const messageId = parsed.messageId || `imap-${account.id}-${seqno}-${Date.now()}`;
                                
                                try {
                                    // Check if email already exists
                                    const existing = await query(
                                        'SELECT id FROM emails WHERE message_id = ?',
                                        [messageId]
                                    );
                                    
                                    if (existing.length === 0) {
                                        const emailResult = await query(
                                            `INSERT INTO emails (email_account_id, message_id, from_email, from_name, to_email, subject, body_text, body_html, received_date, folder, is_read, is_processed, has_attachments) 
                                             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'INBOX', false, false, ?)`,
                                            [
                                                account.id,
                                                messageId,
                                                parsed.from?.value[0]?.address || 'unknown@sender.com',
                                                parsed.from?.value[0]?.name || 'Unknown Sender',
                                                account.email_address,
                                                parsed.subject || 'No Subject',
                                                parsed.text || 'No text content',
                                                parsed.html || '',
                                                parsed.date || new Date(),
                                                parsed.attachments?.length > 0
                                            ]
                                        );
                                        
                                        const emailId = emailResult.insertId;
                                        
                                        // Process attachments if any
                                        if (parsed.attachments && parsed.attachments.length > 0) {
                                            console.log(`Processing ${parsed.attachments.length} attachments for email ${emailId}`);
                                            
                                            for (const attachment of parsed.attachments) {
                                                try {
                                                    await query(
                                                        `INSERT INTO email_attachments (email_id, filename, mime_type, size, content_id, is_inline, file_data) 
                                                         VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                                        [
                                                            emailId,
                                                            attachment.filename || 'unnamed',
                                                            attachment.contentType || 'application/octet-stream',
                                                            attachment.size || 0,
                                                            attachment.cid || null,
                                                            attachment.disposition === 'inline',
                                                            attachment.content || null
                                                        ]
                                                    );
                                                    console.log(`Added attachment: ${attachment.filename}`);
                                                } catch (attachError) {
                                                    console.error('Error saving attachment:', attachError);
                                                }
                                            }
                                        }
                                        
                                        newEmails++;
                                        console.log(`Added email: ${parsed.subject} from ${parsed.from?.value[0]?.address}`);
                                        
                                        // Emit real-time notification to user
                                        const userAccounts = await query('SELECT user_id FROM email_accounts WHERE id = ?', [account.id]);
                                        if (userAccounts.length > 0) {
                                            const userId = userAccounts[0].user_id;
                                            socketIO.to(`user-${userId}`).emit('new-email', {
                                                id: emailId,
                                                subject: parsed.subject || 'No Subject',
                                                from_name: parsed.from?.value[0]?.name || 'Unknown Sender',
                                                from_email: parsed.from?.value[0]?.address || 'unknown@sender.com',
                                                received_date: parsed.date || new Date(),
                                                has_attachments: parsed.attachments?.length > 0
                                            });
                                        }
                                    }
                                } catch (dbError) {
                                    console.error('Database error:', dbError);
                                }
                            });
                        });
                    });
                });

                fetch.once('error', function(err) {
                    console.error('Fetch error:', err);
                    reject(err);
                });

                fetch.once('end', function() {
                    console.log(`Finished fetching emails for ${account.email_address}`);
                    imap.end();
                });
            });
        });

        imap.once('error', function(err) {
            console.error('IMAP connection error:', err);
            reject(err);
        });

        imap.once('end', function() {
            console.log(`Disconnected from ${account.email_address}`);
            resolve(newEmails);
        });

        imap.connect();
    });
};

// Sync emails from email account
app.post('/api/emails/sync', auth, async (req, res) => {
    try {
        const accounts = await query(
            'SELECT id, email_address, password_encrypted, imap_host, imap_port FROM email_accounts WHERE user_id = ?',
            [req.userId]
        );
        
        if (accounts.length === 0) {
            return res.status(400).json({ error: 'No email accounts found' });
        }
        
        let totalEmails = 0;
        const results = [];
        
        for (const account of accounts) {
            console.log(`Starting sync for: ${account.email_address}`);
            
            try {
                // Try real Gmail IMAP sync first
                const newEmails = await syncGmailAccount(account);
                totalEmails += newEmails;
                results.push({
                    email: account.email_address,
                    status: 'success',
                    newEmails: newEmails
                });
                
                // Update last sync time
                await query(
                    'UPDATE email_accounts SET last_sync = NOW() WHERE id = ?',
                    [account.id]
                );
                
            } catch (imapError) {
                console.error(`IMAP sync failed for ${account.email_address}:`, imapError.message);
                
                // Fallback to demo emails if IMAP fails
                console.log('Falling back to demo emails...');
                const currentTime = new Date();
                const fallbackEmails = [
                    {
                        message_id: `fallback-${account.id}-${Date.now()}-1`,
                        from_email: 'system@emailscraper.com',
                        from_name: 'Email Scraper System',
                        subject: `IMAP Connection Failed - Using Demo Mode`,
                        body_text: `Could not connect to ${account.email_address} via IMAP. Error: ${imapError.message}. Please check your email and password.`,
                        received_date: currentTime
                    }
                ];
                
                for (const email of fallbackEmails) {
                    const existing = await query(
                        'SELECT id FROM emails WHERE message_id = ?',
                        [email.message_id]
                    );
                    
                    if (existing.length === 0) {
                        await query(
                            `INSERT INTO emails (email_account_id, message_id, from_email, from_name, subject, body_text, received_date, folder, is_read, is_processed, has_attachments) 
                             VALUES (?, ?, ?, ?, ?, ?, ?, 'INBOX', false, false, false)`,
                            [account.id, email.message_id, email.from_email, email.from_name, email.subject, email.body_text, email.received_date]
                        );
                        totalEmails++;
                    }
                }
                
                results.push({
                    email: account.email_address,
                    status: 'failed',
                    error: imapError.message,
                    fallbackUsed: true
                });
            }
        }
        
        console.log(`Sync completed. Total new emails: ${totalEmails}`);
        
        // Check if we should auto-process new emails
        const aiSettings = await query('SELECT * FROM user_settings WHERE user_id = ?', [req.userId]);
        const hasAiKey = aiSettings.length > 0 && aiSettings[0].ai_api_key;
        
        // Get target companies
        const companies = await query('SELECT * FROM target_companies WHERE user_id = ? AND is_active = 1', [req.userId]);
        
        // If AI is configured and we have target companies, auto-process new emails
        if (hasAiKey && companies.length > 0 && totalEmails > 0) {
            console.log('Auto-processing new emails with AI...');
            // Process emails asynchronously in the background
            setTimeout(() => processNewEmailsInBackground(req.userId, companies), 1000);
        }
        
        res.json({ 
            message: `Sync completed for ${accounts.length} accounts${hasAiKey && companies.length > 0 ? '. Auto-processing started.' : ''}`, 
            newEmails: totalEmails,
            results: results,
            autoProcessing: hasAiKey && companies.length > 0
        });
        
    } catch (error) {
        console.error('Sync error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Background email processing function
async function processNewEmailsInBackground(userId, companies) {
    try {
        console.log('Starting background email processing for user:', userId);
        
        // Get AI settings
        const aiSettings = await query('SELECT * FROM user_settings WHERE user_id = ?', [userId]);
        
        if (aiSettings.length === 0 || !aiSettings[0].ai_api_key) {
            console.log('No AI key found for user:', userId);
            return;
        }
        
        const apiKey = aiSettings[0].ai_api_key;
        const model = aiSettings[0].ai_model || 'gpt-3.5-turbo';
        
        // Get unprocessed emails from target companies
        const companyDomains = companies.map(c => c.email_domain).join("', '");
        const unprocessedEmails = await query(
            `SELECT e.* FROM emails e 
             INNER JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE ea.user_id = ? AND e.is_processed = 0 
             AND (e.from_email LIKE '%${companyDomains}%' OR e.from_email IN ('${companyDomains}'))
             ORDER BY e.received_date DESC LIMIT 50`,
            [userId]
        );
        
        console.log(`Found ${unprocessedEmails.length} unprocessed emails for background processing`);
        
        // Process each email
        let processed = 0;
        for (const email of unprocessedEmails) {
            try {
                await extractDataWithAI(email, apiKey, model, userId);
                processed++;
                console.log(`Processed email ${processed}/${unprocessedEmails.length}: ${email.subject}`);
                
                // Small delay to avoid overwhelming the API
                await new Promise(resolve => setTimeout(resolve, 1000));
                
            } catch (error) {
                console.error(`Failed to process email ${email.id}:`, error);
            }
        }
        
        console.log(`Background processing completed. Processed ${processed} emails.`);
        
        // Notify user via WebSocket
        if (io && processed > 0) {
            io.to(`user_${userId}`).emit('processing-complete', {
                message: `AI processing completed! Extracted data from ${processed} emails.`,
                processed: processed,
                total: unprocessedEmails.length
            });
        }
        
    } catch (error) {
        console.error('Background email processing error:', error);
    }
}

// Get individual email by ID
app.get('/api/emails/:id', auth, async (req, res) => {
    try {
        const emailId = req.params.id;
        
        const emails = await query(
            `SELECT e.*, ea.email_address as account_email 
             FROM emails e 
             JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE ea.user_id = ? AND e.id = ?`,
            [req.userId, emailId]
        );
        
        if (emails.length === 0) {
            return res.status(404).json({ error: 'Email not found' });
        }
        
        const email = emails[0];
        
        // Mark as read when viewing
        await query(
            'UPDATE emails SET is_read = true WHERE id = ?',
            [emailId]
        );
        
        // Get extracted data if any
        const extractedData = await query(
            'SELECT * FROM extracted_data WHERE email_id = ?',
            [emailId]
        );
        
        // Get attachments if any
        const attachments = await query(
            'SELECT * FROM email_attachments WHERE email_id = ?',
            [emailId]
        );
        
        email.extractedData = extractedData;
        email.attachments = attachments;
        
        // Parse attachments from body_html for inline images
        if (email.body_html) {
            const imageRegex = /<img[^>]+src="([^">]+)"/g;
            const images = [];
            let match;
            while ((match = imageRegex.exec(email.body_html)) !== null) {
                images.push({
                    type: 'inline-image',
                    url: match[1],
                    name: 'Inline Image'
                });
            }
            email.inlineImages = images;
        }
        
        res.json(email);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get email attachments
app.get('/api/emails/:id/attachments/:attachmentId', auth, async (req, res) => {
    try {
        const { id, attachmentId } = req.params;
        
        // Verify email belongs to user
        const emails = await query(
            `SELECT e.id FROM emails e 
             JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE ea.user_id = ? AND e.id = ?`,
            [req.userId, id]
        );
        
        if (emails.length === 0) {
            return res.status(404).json({ error: 'Email not found' });
        }
        
        const attachments = await query(
            'SELECT * FROM email_attachments WHERE id = ? AND email_id = ?',
            [attachmentId, id]
        );
        
        if (attachments.length === 0) {
            return res.status(404).json({ error: 'Attachment not found' });
        }
        
        const attachment = attachments[0];
        
        // Set appropriate headers
        res.setHeader('Content-Type', attachment.mime_type || 'application/octet-stream');
        res.setHeader('Content-Disposition', `inline; filename="${attachment.filename}"`);
        
        // In a real implementation, you'd serve the file from storage
        // For demo, return a placeholder
        res.send(attachment.file_data || 'Attachment data not available');
        
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get emails
app.get('/api/emails', auth, async (req, res) => {
    try {
        const emails = await query(
            `SELECT e.* FROM emails e 
             JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE ea.user_id = ? 
             ORDER BY e.received_date DESC LIMIT 100`,
            [req.userId]
        );
        
        // Return in expected format with pagination
        res.json({
            emails: emails,
            totalPages: Math.ceil(emails.length / 20) || 1,
            currentPage: 1,
            totalCount: emails.length
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============ DATA ROUTES ============

// Get extracted data
app.get('/api/data/extracted', auth, async (req, res) => {
    try {
        const data = await query(
            `SELECT ed.* FROM extracted_data ed
             JOIN emails e ON ed.email_id = e.id
             JOIN email_accounts ea ON e.email_account_id = ea.id
             WHERE ea.user_id = ?
             ORDER BY ed.created_at DESC LIMIT 100`,
            [req.userId]
        );
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get contacts
app.get('/api/data/contacts', auth, async (req, res) => {
    try {
        let contacts = await query(
            'SELECT * FROM contacts WHERE user_id = ? ORDER BY created_at DESC',
            [req.userId]
        );
        
        // If no contacts exist, add some demo contacts
        if (contacts.length === 0) {
            const demoContacts = [
                {
                    name: 'John Smith',
                    email: 'john.smith@company.com',
                    phone: '+1 (555) 123-4567',
                    company: 'Tech Solutions Inc',
                    position: 'Software Engineer'
                },
                {
                    name: 'Sarah Johnson',
                    email: 'sarah.j@marketing.com',
                    phone: '+1 (555) 987-6543',
                    company: 'Digital Marketing Pro',
                    position: 'Marketing Manager'
                },
                {
                    name: 'Mike Chen',
                    email: 'mike.chen@startup.io',
                    phone: '+1 (555) 456-7890',
                    company: 'StartupHub',
                    position: 'CEO'
                }
            ];
            
            for (const contact of demoContacts) {
                await query(
                    `INSERT INTO contacts (user_id, name, email, phone, company, position, created_at) 
                     VALUES (?, ?, ?, ?, ?, ?, NOW())`,
                    [req.userId, contact.name, contact.email, contact.phone, contact.company, contact.position]
                );
            }
            
            // Fetch contacts again
            contacts = await query(
                'SELECT * FROM contacts WHERE user_id = ? ORDER BY created_at DESC',
                [req.userId]
            );
        }
        
        res.json({ 
            contacts: contacts,
            totalCount: contacts.length 
        });
    } catch (error) {
        console.error('Contacts error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get dashboard stats
app.get('/api/data/stats/dashboard', auth, async (req, res) => {
    try {
        const [emailCount] = await query(
            `SELECT COUNT(*) as count FROM emails e
             JOIN email_accounts ea ON e.email_account_id = ea.id
             WHERE ea.user_id = ?`,
            [req.userId]
        );

        const [contactCount] = await query(
            'SELECT COUNT(*) as count FROM contacts WHERE user_id = ?',
            [req.userId]
        );

        const [accountCount] = await query(
            'SELECT COUNT(*) as count FROM email_accounts WHERE user_id = ?',
            [req.userId]
        );

        res.json({
            totalEmails: emailCount[0].count,
            totalContacts: contactCount[0].count,
            emailAccounts: accountCount[0].count,
            extractedData: 0
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Manual add email endpoint for testing
app.post('/api/emails/manual', auth, async (req, res) => {
    try {
        const { from_email, from_name, subject, body_text } = req.body;
        
        // Get first email account for this user
        const accounts = await query(
            'SELECT id FROM email_accounts WHERE user_id = ? LIMIT 1',
            [req.userId]
        );
        
        if (accounts.length === 0) {
            return res.status(400).json({ error: 'No email accounts found' });
        }
        
        const messageId = `manual-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        
        await query(
            `INSERT INTO emails (email_account_id, message_id, from_email, from_name, subject, body_text, received_date, folder, is_read, is_processed) 
             VALUES (?, ?, ?, ?, ?, ?, NOW(), 'INBOX', false, false)`,
            [accounts[0].id, messageId, from_email || 'unknown@sender.com', from_name || 'Unknown Sender', subject || 'No Subject', body_text || 'No content']
        );
        
        res.json({ message: 'Email added successfully', messageId });
        
    } catch (error) {
        console.error('Manual email add error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Delete single email
app.delete('/api/emails/:id', auth, async (req, res) => {
    try {
        const { id } = req.params;
        
        // Verify email belongs to user
        const email = await query(
            `SELECT e.id FROM emails e 
             INNER JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE e.id = ? AND ea.user_id = ?`,
            [id, req.userId]
        );
        
        if (email.length === 0) {
            return res.status(404).json({ error: 'Email not found' });
        }
        
        // Delete email and related data
        await query('DELETE FROM email_attachments WHERE email_id = ?', [id]);
        await query('DELETE FROM extracted_data WHERE email_id = ?', [id]);
        await query('DELETE FROM emails WHERE id = ?', [id]);
        
        res.json({ message: 'Email deleted successfully' });
        
    } catch (error) {
        console.error('Delete email error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Delete multiple emails
app.delete('/api/emails', auth, async (req, res) => {
    try {
        const { ids } = req.body;
        
        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ error: 'Email IDs are required' });
        }
        
        // Verify all emails belong to user
        const placeholders = ids.map(() => '?').join(',');
        const emails = await query(
            `SELECT e.id FROM emails e 
             INNER JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE e.id IN (${placeholders}) AND ea.user_id = ?`,
            [...ids, req.userId]
        );
        
        if (emails.length !== ids.length) {
            return res.status(400).json({ error: 'Some emails not found or access denied' });
        }
        
        // Delete emails and related data
        await query(`DELETE FROM email_attachments WHERE email_id IN (${placeholders})`, ids);
        await query(`DELETE FROM extracted_data WHERE email_id IN (${placeholders})`, ids);
        await query(`DELETE FROM emails WHERE id IN (${placeholders})`, ids);
        
        res.json({ message: `${ids.length} emails deleted successfully` });
        
    } catch (error) {
        console.error('Delete emails error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Mark emails as read/unread
app.patch('/api/emails/mark-read', auth, async (req, res) => {
    try {
        const { ids, isRead = true } = req.body;
        
        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ error: 'Email IDs are required' });
        }
        
        // Verify all emails belong to user
        const placeholders = ids.map(() => '?').join(',');
        const emails = await query(
            `SELECT e.id FROM emails e 
             INNER JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE e.id IN (${placeholders}) AND ea.user_id = ?`,
            [...ids, req.userId]
        );
        
        if (emails.length !== ids.length) {
            return res.status(400).json({ error: 'Some emails not found or access denied' });
        }
        
        // Update read status
        await query(
            `UPDATE emails SET is_read = ? WHERE id IN (${placeholders})`,
            [isRead, ...ids]
        );
        
        res.json({ message: `${ids.length} emails marked as ${isRead ? 'read' : 'unread'}` });
        
    } catch (error) {
        console.error('Mark emails error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Archive emails
app.patch('/api/emails/archive', auth, async (req, res) => {
    try {
        const { ids } = req.body;
        
        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ error: 'Email IDs are required' });
        }
        
        // Verify all emails belong to user
        const placeholders = ids.map(() => '?').join(',');
        const emails = await query(
            `SELECT e.id FROM emails e 
             INNER JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE e.id IN (${placeholders}) AND ea.user_id = ?`,
            [...ids, req.userId]
        );
        
        if (emails.length !== ids.length) {
            return res.status(400).json({ error: 'Some emails not found or access denied' });
        }
        
        // Update folder to archived
        await query(
            `UPDATE emails SET folder = 'ARCHIVED' WHERE id IN (${placeholders})`,
            ids
        );
        
        res.json({ message: `${ids.length} emails archived successfully` });
        
    } catch (error) {
        console.error('Archive emails error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Dashboard stats endpoint
app.get('/api/data/stats', auth, async (req, res) => {
    try {
        // Get email counts
        const totalEmails = await query(
            `SELECT COUNT(*) as count FROM emails e 
             JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE ea.user_id = ?`,
            [req.userId]
        );
        
        const unreadEmails = await query(
            `SELECT COUNT(*) as count FROM emails e 
             JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE ea.user_id = ? AND e.is_read = false`,
            [req.userId]
        );
        
        const emailAccounts = await query(
            'SELECT COUNT(*) as count FROM email_accounts WHERE user_id = ?',
            [req.userId]
        );
        
        const contacts = await query(
            'SELECT COUNT(*) as count FROM contacts WHERE user_id = ?',
            [req.userId]
        );
        
        res.json({
            totalEmails: totalEmails[0].count,
            unreadEmails: unreadEmails[0].count,
            emailAccounts: emailAccounts[0].count,
            contacts: contacts[0].count
        });
    } catch (error) {
        console.error('Stats error:', error);
        res.status(500).json({ error: error.message });
    }
});

// AI Settings endpoints
app.get('/api/settings/ai', auth, async (req, res) => {
    try {
        const settings = await query(
            'SELECT ai_api_key, ai_model FROM user_settings WHERE user_id = ?',
            [req.userId]
        );
        
        if (settings.length === 0) {
            return res.json({ ai_api_key: '', ai_model: 'gpt-3.5-turbo' });
        }
        
        // Don't send the full API key for security
        const maskedKey = settings[0].ai_api_key ? 
            settings[0].ai_api_key.substring(0, 7) + '...' + settings[0].ai_api_key.slice(-4) : '';
        
        res.json({
            ai_api_key: maskedKey,
            ai_model: settings[0].ai_model || 'gpt-3.5-turbo',
            has_key: !!settings[0].ai_api_key
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/settings/ai', auth, async (req, res) => {
    try {
        const { ai_api_key, ai_model } = req.body;
        
        if (!ai_api_key) {
            return res.status(400).json({ error: 'AI API key is required' });
        }
        
        // Check if settings exist
        const existing = await query(
            'SELECT id FROM user_settings WHERE user_id = ?',
            [req.userId]
        );
        
        if (existing.length === 0) {
            await query(
                'INSERT INTO user_settings (user_id, ai_api_key, ai_model) VALUES (?, ?, ?)',
                [req.userId, ai_api_key, ai_model || 'gpt-3.5-turbo']
            );
        } else {
            await query(
                'UPDATE user_settings SET ai_api_key = ?, ai_model = ? WHERE user_id = ?',
                [ai_api_key, ai_model || 'gpt-3.5-turbo', req.userId]
            );
        }
        
        res.json({ message: 'AI settings saved successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Test AI API key endpoint
app.post('/api/settings/ai/test', auth, async (req, res) => {
    try {
        const { ai_api_key } = req.body;
        
        if (!ai_api_key) {
            return res.status(400).json({ error: 'API key is required' });
        }
        
        // Validate API key format
        if (!ai_api_key.startsWith('sk-')) {
            return res.status(400).json({ 
                error: 'Invalid API key format',
                details: 'OpenAI API keys should start with "sk-"'
            });
        }
        
        if (ai_api_key.length < 50) {
            return res.status(400).json({ 
                error: 'Invalid API key length',
                details: 'OpenAI API keys should be around 51 characters long'
            });
        }
        
        // Test the API key with a simple request
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${ai_api_key}`
            },
            body: JSON.stringify({
                model: 'gpt-3.5-turbo',
                messages: [{
                    role: 'user',
                    content: 'Say "API key is valid" if you can see this message.'
                }],
                max_tokens: 10
            })
        });
        
        if (!response.ok) {
            const errorData = await response.text();
            return res.status(400).json({ 
                error: 'Invalid API key',
                details: `OpenAI API returned: ${response.status} ${response.statusText}`
            });
        }
        
        const data = await response.json();
        res.json({ 
            message: 'API key is valid',
            model_used: 'gpt-3.5-turbo',
            test_response: data.choices[0].message.content
        });
        
    } catch (error) {
        res.status(500).json({ 
            error: 'API key test failed',
            details: error.message
        });
    }
});

// Company settings endpoints
app.get('/api/settings/companies', auth, async (req, res) => {
    try {
        const companies = await query(
            'SELECT * FROM target_companies WHERE user_id = ? ORDER BY company_name',
            [req.userId]
        );
        res.json(companies);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/settings/companies', auth, async (req, res) => {
    try {
        const { company_name, email_domain, keywords } = req.body;
        
        if (!company_name || !email_domain) {
            return res.status(400).json({ error: 'Company name and email domain are required' });
        }
        
        const result = await query(
            'INSERT INTO target_companies (user_id, company_name, email_domain, keywords, is_active) VALUES (?, ?, ?, ?, ?)',
            [req.userId, company_name, email_domain, keywords || '', true]
        );
        
        res.status(201).json({ 
            id: result.insertId, 
            message: 'Company added successfully' 
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/settings/companies/:id', auth, async (req, res) => {
    try {
        await query(
            'DELETE FROM target_companies WHERE id = ? AND user_id = ?',
            [req.params.id, req.userId]
        );
        res.json({ message: 'Company removed successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// AI Email Processing endpoint
app.post('/api/emails/:id/extract', auth, async (req, res) => {
    try {
        const emailId = req.params.id;
        
        // Get email details
        const emails = await query(
            `SELECT e.*, ea.email_address as account_email 
             FROM emails e 
             JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE ea.user_id = ? AND e.id = ?`,
            [req.userId, emailId]
        );
        
        if (emails.length === 0) {
            return res.status(404).json({ error: 'Email not found' });
        }
        
        const email = emails[0];
        
        // Check if sender is from target companies
        const targetCompanies = await query(
            'SELECT * FROM target_companies WHERE user_id = ? AND is_active = true',
            [req.userId]
        );
        
        const isTargetCompany = targetCompanies.some(company => 
            email.from_email.includes(company.email_domain)
        );
        
        if (!isTargetCompany) {
            return res.json({ 
                message: 'Email not from target company', 
                extracted: false 
            });
        }
        
        // Get AI settings
        const aiSettings = await query(
            'SELECT ai_api_key, ai_model FROM user_settings WHERE user_id = ?',
            [req.userId]
        );
        
        if (aiSettings.length === 0 || !aiSettings[0].ai_api_key) {
            return res.status(400).json({ error: 'AI API key not configured' });
        }
        
        console.log(`🔍 Starting AI extraction for email ID: ${emailId}`);
        console.log(`📧 Email details: From: ${email.from_email}, Subject: ${email.subject}`);
        
        // Call AI service to extract data
        const extractedData = await extractDataWithAI(
            email.body_text || email.body_html,
            email.subject,
            email.from_email,
            aiSettings[0].ai_api_key,
            aiSettings[0].ai_model
        );
        
        if (extractedData.length === 0) {
            console.log('⚠️ No data was extracted from the email');
            return res.json({ 
                message: 'No data extracted from email', 
                extracted: false,
                data: [],
                details: 'The AI could not find any meaningful business data in this email.'
            });
        }
        
        // Save extracted data
        for (const data of extractedData) {
            await query(
                'INSERT INTO extracted_data (email_id, data_type, field_name, field_value, confidence_score) VALUES (?, ?, ?, ?, ?)',
                [emailId, data.type, data.field, data.value, data.confidence]
            );
        }
        
        // Mark email as processed
        await query(
            'UPDATE emails SET is_processed = true WHERE id = ?',
            [emailId]
        );
        
        console.log(`✅ Successfully extracted ${extractedData.length} data points`);
        
        res.json({ 
            message: `Successfully extracted ${extractedData.length} data points`, 
            extracted: true,
            data: extractedData 
        });
        
    } catch (error) {
        console.error('❌ AI extraction endpoint error:', error);
        
        // Provide specific error messages based on error type
        let errorMessage = error.message;
        if (error.message.includes('Unauthorized')) {
            errorMessage = 'Invalid or expired OpenAI API key. Please check your API key in settings.';
        } else if (error.message.includes('API key format')) {
            errorMessage = 'Invalid API key format. OpenAI API keys should start with "sk-" and be about 51 characters long.';
        } else if (error.message.includes('API key is missing')) {
            errorMessage = 'OpenAI API key is not configured. Please set your API key in AI Settings.';
        }
        
        res.status(500).json({ 
            error: errorMessage,
            details: error.message
        });
    }
});

// CSV Export endpoint
app.get('/api/data/export/csv', auth, async (req, res) => {
    try {
        const { type, startDate, endDate } = req.query;
        
        let whereClause = 'WHERE e.email_account_id IN (SELECT id FROM email_accounts WHERE user_id = ?)';
        let params = [req.userId];
        
        if (type && type !== 'all') {
            whereClause += ' AND ed.data_type = ?';
            params.push(type);
        }
        
        if (startDate) {
            whereClause += ' AND e.received_date >= ?';
            params.push(startDate);
        }
        
        if (endDate) {
            whereClause += ' AND e.received_date <= ?';
            params.push(endDate);
        }
        
        const extractedData = await query(
            `SELECT 
                e.subject,
                e.from_email,
                e.from_name,
                e.received_date,
                ed.data_type,
                ed.field_name,
                ed.field_value,
                ed.confidence_score,
                tc.company_name
             FROM emails e
             JOIN extracted_data ed ON e.id = ed.email_id
             LEFT JOIN target_companies tc ON e.from_email LIKE CONCAT('%', tc.email_domain, '%')
             ${whereClause}
             ORDER BY e.received_date DESC`,
            params
        );
        
        // Generate CSV
        const csvHeader = 'Date,Company,Sender Name,Sender Email,Subject,Data Type,Field Name,Field Value,Confidence Score\n';
        const csvRows = extractedData.map(row => 
            `"${new Date(row.received_date).toLocaleDateString()}","${row.company_name || 'Unknown'}","${row.from_name}","${row.from_email}","${row.subject}","${row.data_type}","${row.field_name}","${row.field_value}","${row.confidence_score}"`
        ).join('\n');
        
        const csv = csvHeader + csvRows;
        
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="extracted_data_${new Date().toISOString().split('T')[0]}.csv"`);
        res.send(csv);
        
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Bulk AI processing endpoint
app.post('/api/emails/process-all', auth, async (req, res) => {
    try {
        // Get all unprocessed emails from target companies
        const targetCompanies = await query(
            'SELECT email_domain FROM target_companies WHERE user_id = ? AND is_active = true',
            [req.userId]
        );
        
        if (targetCompanies.length === 0) {
            return res.json({ message: 'No target companies configured' });
        }
        
        const domainConditions = targetCompanies.map(() => 'e.from_email LIKE ?').join(' OR ');
        const domainParams = targetCompanies.map(tc => `%${tc.email_domain}%`);
        
        const unprocessedEmails = await query(
            `SELECT e.*, ea.email_address as account_email 
             FROM emails e 
             JOIN email_accounts ea ON e.email_account_id = ea.id 
             WHERE ea.user_id = ? AND e.is_processed = false AND (${domainConditions})
             LIMIT 50`,
            [req.userId, ...domainParams]
        );
        
        if (unprocessedEmails.length === 0) {
            return res.json({ message: 'No unprocessed emails found' });
        }
        
        // Get AI settings
        const aiSettings = await query(
            'SELECT ai_api_key, ai_model FROM user_settings WHERE user_id = ?',
            [req.userId]
        );
        
        if (aiSettings.length === 0 || !aiSettings[0].ai_api_key) {
            return res.status(400).json({ error: 'AI API key not configured' });
        }
        
        let processedCount = 0;
        const errors = [];
        
        for (const email of unprocessedEmails) {
            try {
                const extractedData = await extractDataWithAI(
                    email.body_text || email.body_html,
                    email.subject,
                    email.from_email,
                    aiSettings[0].ai_api_key,
                    aiSettings[0].ai_model
                );
                
                // Save extracted data
                for (const data of extractedData) {
                    await query(
                        'INSERT INTO extracted_data (email_id, data_type, field_name, field_value, confidence_score) VALUES (?, ?, ?, ?, ?)',
                        [email.id, data.type, data.field, data.value, data.confidence]
                    );
                }
                
                // Mark as processed
                await query(
                    'UPDATE emails SET is_processed = true WHERE id = ?',
                    [email.id]
                );
                
                processedCount++;
                
            } catch (error) {
                errors.push({ emailId: email.id, error: error.message });
            }
        }
        
        res.json({ 
            message: `Processed ${processedCount} emails successfully`,
            processedCount,
            totalEmails: unprocessedEmails.length,
            errors
        });
        
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Backend is running' });
});

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    
    // Join user-specific room for targeted notifications
    socket.on('join-user', (userId) => {
        socket.join(`user-${userId}`);
        console.log(`User ${userId} joined their notification room`);
    });
    
    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});

// Set global reference
socketIO = io;

const PORT = 5001;
// AI Data Extraction Function
async function extractDataWithAI(emailBody, subject, senderEmail, apiKey, model = 'gpt-3.5-turbo') {
    try {
        // Validate API key format
        if (!apiKey) {
            throw new Error('API key is missing');
        }
        
        if (!apiKey.startsWith('sk-')) {
            throw new Error('Invalid API key format. OpenAI API keys should start with "sk-"');
        }
        
        if (apiKey.length < 50) {
            throw new Error('Invalid API key length. OpenAI API keys should be around 51 characters long');
        }
        
        console.log(`🤖 AI Extraction Request:`);
        console.log(`- Email Subject: ${subject}`);
        console.log(`- Sender: ${senderEmail}`);
        console.log(`- API Key: ${apiKey.substring(0, 7)}...${apiKey.slice(-4)} (${apiKey.length} chars)`);
        console.log(`- Model: ${model}`);
        console.log(`- Email Body Length: ${emailBody ? emailBody.length : 0} chars`);

        const prompt = `
Analyze the following email and extract structured business data. Return ONLY a JSON array with objects containing:
- type: (contact/company/financial/product/event/other)
- field: (name of the data field)
- value: (extracted value)
- confidence: (confidence score 0-100)

Email Subject: ${subject}
Sender: ${senderEmail}
Email Content:
${emailBody}

Extract data like:
- Contact information (names, phones, emails)
- Company details (name, address, website)
- Financial data (prices, costs, revenue)
- Product information
- Meeting/event details
- Any other business-relevant data

Return only valid JSON array, no explanations:`;

        const response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: model,
                messages: [{
                    role: 'user',
                    content: prompt
                }],
                max_tokens: 1000,
                temperature: 0.3
            })
        });

        console.log(`📡 OpenAI Response Status: ${response.status} ${response.statusText}`);

        if (!response.ok) {
            const errorBody = await response.text();
            console.error(`❌ OpenAI API Error Details: ${errorBody}`);
            throw new Error(`OpenAI API error: ${response.status} ${response.statusText} - ${errorBody}`);
        }

        const data = await response.json();
        const aiResponse = data.choices[0].message.content.trim();
        
        console.log(`✅ AI Response received: ${aiResponse.substring(0, 200)}...`);
        
        // Parse JSON response
        let extractedData;
        try {
            extractedData = JSON.parse(aiResponse);
        } catch (parseError) {
            // Fallback: try to extract JSON from response
            const jsonMatch = aiResponse.match(/\[.*\]/s);
            if (jsonMatch) {
                extractedData = JSON.parse(jsonMatch[0]);
            } else {
                console.error('❌ Failed to parse AI response as JSON:', aiResponse);
                throw new Error('Invalid JSON response from AI');
            }
        }

        // Validate and clean data
        const validData = extractedData.filter(item => 
            item.type && item.field && item.value
        ).map(item => ({
            type: item.type,
            field: item.field,
            value: String(item.value),
            confidence: Math.min(100, Math.max(0, item.confidence || 85))
        }));
        
        console.log(`🎯 Extracted ${validData.length} data points`);
        return validData;

    } catch (error) {
        console.error('❌ AI extraction error:', error.message);
        return [];
    }
}

server.listen(PORT, () => {
    console.log(`\n✓ Server running on port ${PORT}`);
    console.log(`✓ API: http://localhost:${PORT}/api/health`);
    console.log(`✓ WebSocket: ws://localhost:${PORT}\n`);
});
