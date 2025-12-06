// Scraper service
// backend/services/scraperService.js
import cheerio from 'cheerio';
import { query } from '../config/database.js';
import { cleanData } from './cleanerService.js';

// Regex patterns for extraction
const patterns = {
    email: /[\w.-]+@[\w.-]+\.\w+/gi,
    phone: /(?:\+?(\d{1,3}))?[-.\s]?\(?(\d{2,4})\)?[-.\s]?(\d{3,4})[-.\s]?(\d{3,4})/gi,
    website: /(?:https?:\/\/)?(?:www\.)?([a-zA-Z0-9-]+(?:\.[a-zA-Z]{2,})+)/gi,
    name: /(?:^|\n)([A-Z][a-z]+ [A-Z][a-z]+)/g,
    company: /(?:company|organization|corp|inc|ltd|llc|pvt)[\s:]+([A-Za-z0-9\s&]+)/gi,
    address: /(\d+\s+[\w\s]+(?:street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr)[\w\s,]*)/gi,
    date: /(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4})/g,
    money: /(?:\$|USD|EUR|PKR|Rs\.?)\s*[\d,]+(?:\.\d{2})?/gi,
    linkedin: /(?:linkedin\.com\/in\/)([\w-]+)/gi,
    orderNumber: /(?:order|invoice|ref|reference)[\s#:]*([A-Z0-9-]+)/gi,
    trackingNumber: /(?:tracking|shipment)[\s#:]*([A-Z0-9]+)/gi
};

// Extract data from email
export const extractDataFromEmail = async (emailId, userId, emailData) => {
    try {
        const extractedItems = [];

        // Get text content
        let textContent = emailData.textBody || '';

        // If HTML, parse it
        if (emailData.htmlBody) {
            const $ = cheerio.load(emailData.htmlBody);
            textContent += ' ' + $.text();
        }

        // Clean text
        textContent = textContent.replace(/\s+/g, ' ').trim();

        // Extract from sender
        if (emailData.from) {
            extractedItems.push({
                type: 'contact',
                field: 'sender_email',
                value: emailData.from.address,
                confidence: 100
            });

            if (emailData.from.name) {
                extractedItems.push({
                    type: 'contact',
                    field: 'sender_name',
                    value: cleanData(emailData.from.name, 'name'),
                    confidence: 100
                });
            }
        }

        // Extract emails
        const emails = textContent.match(patterns.email) || [];
        [...new Set(emails)].forEach(email => {
            if (email !== emailData.from?.address) {
                extractedItems.push({
                    type: 'contact',
                    field: 'email',
                    value: email.toLowerCase(),
                    confidence: 95
                });
            }
        });

        // Extract phone numbers
        const phones = textContent.match(patterns.phone) || [];
        [...new Set(phones)].forEach(phone => {
            const cleaned = cleanData(phone, 'phone');
            if (cleaned) {
                extractedItems.push({
                    type: 'contact',
                    field: 'phone',
                    value: cleaned,
                    confidence: 85
                });
            }
        });

        // Extract websites
        const websites = textContent.match(patterns.website) || [];
        [...new Set(websites)].forEach(website => {
            extractedItems.push({
                type: 'company',
                field: 'website',
                value: website,
                confidence: 90
            });
        });

        // Extract company names
        const companies = textContent.match(patterns.company) || [];
        companies.forEach(company => {
            const cleaned = cleanData(company, 'company');
            if (cleaned && cleaned.length > 2) {
                extractedItems.push({
                    type: 'company',
                    field: 'company_name',
                    value: cleaned,
                    confidence: 75
                });
            }
        });

        // Extract addresses
        const addresses = textContent.match(patterns.address) || [];
        addresses.forEach(address => {
            extractedItems.push({
                type: 'location',
                field: 'address',
                value: cleanData(address, 'address'),
                confidence: 70
            });
        });

        // Extract money/amounts
        const amounts = textContent.match(patterns.money) || [];
        amounts.forEach(amount => {
            extractedItems.push({
                type: 'financial',
                field: 'amount',
                value: amount,
                confidence: 90
            });
        });

        // Extract LinkedIn profiles
        const linkedins = textContent.match(patterns.linkedin) || [];
        linkedins.forEach(linkedin => {
            extractedItems.push({
                type: 'social',
                field: 'linkedin',
                value: `linkedin.com/in/${linkedin}`,
                confidence: 95
            });
        });

        // Extract order/reference numbers
        const orders = textContent.match(patterns.orderNumber) || [];
        orders.forEach(order => {
            extractedItems.push({
                type: 'reference',
                field: 'order_number',
                value: order.replace(/order|invoice|ref|reference|[\s#:]/gi, '').trim(),
                confidence: 85
            });
        });

        // Extract from email signature
        const signatureData = extractFromSignature(textContent);
        Object.entries(signatureData).forEach(([field, value]) => {
            if (value) {
                extractedItems.push({
                    type: 'contact',
                    field: field,
                    value: value,
                    confidence: 80
                });
            }
        });

        // Save extracted data
        for (const item of extractedItems) {
            await query(
                `INSERT INTO extracted_data 
                (email_id, data_type, field_name, field_value, confidence_score) 
                VALUES (?, ?, ?, ?, ?)`,
                [emailId, item.type, item.field, item.value, item.confidence]
            );
        }

        // Create/update contact
        await createOrUpdateContact(userId, emailId, extractedItems);

        return extractedItems;
    } catch (error) {
        console.error('Extract data error:', error);
        throw error;
    }
};

// Extract from email signature
const extractFromSignature = (text) => {
    const lines = text.split('\n');
    const signatureStart = lines.findIndex(line =>
        line.includes('--') ||
        line.includes('Best regards') ||
        line.includes('Regards') ||
        line.includes('Thanks') ||
        line.includes('Sincerely')
    );

    const signatureData = {
        name: null,
        position: null,
        company: null,
        phone: null
    };

    if (signatureStart !== -1) {
        const signatureLines = lines.slice(signatureStart, signatureStart + 10);

        // First line after signature start is usually the name
        for (let i = 1; i < signatureLines.length; i++) {
            const line = signatureLines[i].trim();
            if (line && !signatureData.name && /^[A-Z][a-z]+ [A-Z][a-z]+/.test(line)) {
                signatureData.name = line.split('|')[0].trim();
            }
            if (line && !signatureData.position && /manager|director|ceo|cto|developer|engineer|lead|head/i.test(line)) {
                signatureData.position = line;
            }
        }
    }

    return signatureData;
};

// Create or update contact from extracted data
const createOrUpdateContact = async (userId, emailId, extractedItems) => {
    try {
        const contactData = {
            email: null,
            name: null,
            company: null,
            phone: null,
            position: null,
            linkedin: null
        };

        // Aggregate data from extracted items
        extractedItems.forEach(item => {
            if (item.field === 'sender_email' || item.field === 'email') {
                contactData.email = contactData.email || item.value;
            }
            if (item.field === 'sender_name' || item.field === 'name') {
                contactData.name = contactData.name || item.value;
            }
            if (item.field === 'company_name') {
                contactData.company = contactData.company || item.value;
            }
            if (item.field === 'phone') {
                contactData.phone = contactData.phone || item.value;
            }
            if (item.field === 'position') {
                contactData.position = contactData.position || item.value;
            }
            if (item.field === 'linkedin') {
                contactData.linkedin = contactData.linkedin || item.value;
            }
        });

        if (contactData.email) {
            // Check if contact exists
            const existing = await query(
                'SELECT id FROM contacts WHERE user_id = ? AND email = ?',
                [userId, contactData.email]
            );

            if (existing.length > 0) {
                // Update existing
                await query(
                    `UPDATE contacts SET 
                    name = COALESCE(?, name),
                    company = COALESCE(?, company),
                    phone = COALESCE(?, phone),
                    position = COALESCE(?, position),
                    linkedin = COALESCE(?, linkedin),
                    updated_at = NOW()
                    WHERE id = ?`,
                    [
                        contactData.name,
                        contactData.company,
                        contactData.phone,
                        contactData.position,
                        contactData.linkedin,
                        existing[0].id
                    ]
                );
            } else {
                // Create new
                await query(
                    `INSERT INTO contacts 
                    (user_id, email, name, company, phone, position, linkedin, source_email_id) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        userId,
                        contactData.email,
                        contactData.name,
                        contactData.company,
                        contactData.phone,
                        contactData.position,
                        contactData.linkedin,
                        emailId
                    ]
                );
            }
        }
    } catch (error) {
        console.error('Create contact error:', error);
    }
};