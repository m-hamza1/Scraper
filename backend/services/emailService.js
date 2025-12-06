const decrypt = (encrypted) => {
    const bytes = CryptoJS.AES.decrypt(encrypted, process.env.ENCRYPTION_KEY);
    return bytes.toString(CryptoJS.enc.Utf8);
};

const encrypt = (text) => {
    return CryptoJS.AES.encrypt(text, process.env.ENCRYPTION_KEY).toString();
};

// Connect to email account
export const connectToEmailAccount = (account) => {
    return new Promise((resolve, reject) => {
        const imap = new Imap({
            user: account.email_address,
            password: decrypt(account.password_encrypted),
            host: account.imap_host,
            port: account.imap_port,
            tls: true,
            tlsOptions: { rejectUnauthorized: false }
        });

        imap.once('ready', () => resolve(imap));
        imap.once('error', (err) => reject(err));
        imap.connect();
    });
};

// Fetch emails from account
export const fetchEmails = async (accountId, io) => {
    try {
        const accounts = await query(
            'SELECT * FROM email_accounts WHERE id = ? AND is_active = TRUE',
            [accountId]
        );

        if (accounts.length === 0) {
            throw new Error('Email account not found or inactive');
        }

        const account = accounts[0];
        const imap = await connectToEmailAccount(account);

        return new Promise((resolve, reject) => {
            imap.openBox('INBOX', false, (err, box) => {
                if (err) {
                    imap.end();
                    return reject(err);
                }

                // Get last sync date or 30 days ago
                const sinceDate = account.last_sync
                    ? new Date(account.last_sync)
                    : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

                const searchCriteria = [['SINCE', sinceDate]];
                const fetchOptions = {
                    bodies: '',
                    struct: true,
                    markSeen: false
                };

                imap.search(searchCriteria, (err, results) => {
                    if (err || !results.length) {
                        imap.end();
                        return resolve([]);
                    }

                    const fetch = imap.fetch(results, fetchOptions);
                    const emails = [];

                    fetch.on('message', (msg, seqno) => {
                        let buffer = '';

                        msg.on('body', (stream) => {
                            stream.on('data', (chunk) => {
                                buffer += chunk.toString('utf8');
                            });
                        });

                        msg.once('end', async () => {
                            try {
                                const parsed = await simpleParser(buffer);
                                const emailData = {
                                    messageId: parsed.messageId,
                                    from: parsed.from?.value[0],
                                    to: parsed.to?.value[0],
                                    subject: parsed.subject,
                                    textBody: parsed.text,
                                    htmlBody: parsed.html,
                                    date: parsed.date,
                                    attachments: parsed.attachments,
                                    headers: parsed.headers
                                };
                                emails.push(emailData);
                            } catch (parseErr) {
                                console.error('Parse error:', parseErr);
                            }
                        });
                    });

                    fetch.once('error', (err) => {
                        imap.end();
                        reject(err);
                    });

                    fetch.once('end', async () => {
                        imap.end();

                        // Save emails to database
                        for (const email of emails) {
                            await saveEmailToDatabase(account.id, account.user_id, email, io);
                        }

                        // Update last sync
                        await query(
                            'UPDATE email_accounts SET last_sync = NOW() WHERE id = ?',
                            [accountId]
                        );

                        resolve(emails);
                    });
                });
            });
        });
    } catch (error) {
        console.error('Fetch emails error:', error);
        throw error;
    }
};

// Save email to database
const saveEmailToDatabase = async (accountId, userId, emailData, io) => {
    try {
        // Check if email already exists
        const existing = await query(
            'SELECT id FROM emails WHERE message_id = ?',
            [emailData.messageId]
        );

        if (existing.length > 0) {
            return existing[0].id;
        }

        // Insert email
        const result = await query(
            `INSERT INTO emails 
            (email_account_id, message_id, from_email, from_name, to_email, 
             subject, body_text, body_html, received_date, has_attachments) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                accountId,
                emailData.messageId,
                emailData.from?.address,
                emailData.from?.name,
                emailData.to?.address,
                emailData.subject,
                emailData.textBody,
                emailData.htmlBody,
                emailData.date,
                emailData.attachments?.length > 0
            ]
        );

        const emailId = result.insertId;

        // Extract data from email
        await extractDataFromEmail(emailId, userId, emailData);

        // Mark as processed
        await query(
            'UPDATE emails SET is_processed = TRUE WHERE id = ?',
            [emailId]
        );

        // Emit real-time update
        if (io) {
            io.to(`user-${userId}`).emit('new-email', {
                id: emailId,
                from: emailData.from,
                subject: emailData.subject,
                date: emailData.date
            });
        }

        return emailId;
    } catch (error) {
        console.error('Save email error:', error);
        throw error;
    }
};

// Add email account
export const addEmailAccount = async (userId, accountData) => {
    const encryptedPassword = encrypt(accountData.password);

    const result = await query(
        `INSERT INTO email_accounts 
        (user_id, email_address, password_encrypted, imap_host, imap_port, smtp_host, smtp_port) 
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            userId,
            accountData.email,
            encryptedPassword,
            accountData.imapHost,
            accountData.imapPort || 993,
            accountData.smtpHost,
            accountData.smtpPort || 587
        ]
    );

    return result.insertId;
};

// Sync all active accounts
export const syncAllAccounts = async (io) => {
    try {
        const accounts = await query(
            'SELECT id FROM email_accounts WHERE is_active = TRUE'
        );

        for (const account of accounts) {
            try {
                await fetchEmails(account.id, io);
            } catch (error) {
                console.error(`Sync failed for account ${account.id}:`, error);
            }
        }
    } catch (error) {
        console.error('Sync all accounts error:', error);
    }
};

export { encrypt, decrypt };