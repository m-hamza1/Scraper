-- database/schema.sql

CREATE DATABASE IF NOT EXISTS email_scraper_db;
USE email_scraper_db;

-- Users table
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Email accounts (connected email accounts for scraping)
CREATE TABLE email_accounts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    email_address VARCHAR(255) NOT NULL,
    password_encrypted TEXT NOT NULL,
    imap_host VARCHAR(255) NOT NULL,
    imap_port INT DEFAULT 993,
    smtp_host VARCHAR(255),
    smtp_port INT DEFAULT 587,
    is_active BOOLEAN DEFAULT TRUE,
    last_sync TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_email_per_user (user_id, email_address)
);

-- Emails received
CREATE TABLE emails (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email_account_id INT NOT NULL,
    message_id VARCHAR(255) UNIQUE,
    from_email VARCHAR(255),
    from_name VARCHAR(255),
    to_email VARCHAR(255),
    subject TEXT,
    body_text LONGTEXT,
    body_html LONGTEXT,
    received_date TIMESTAMP,
    is_read BOOLEAN DEFAULT FALSE,
    is_processed BOOLEAN DEFAULT FALSE,
    has_attachments BOOLEAN DEFAULT FALSE,
    folder VARCHAR(100) DEFAULT 'INBOX',
    raw_headers LONGTEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (email_account_id) REFERENCES email_accounts(id) ON DELETE CASCADE,
    INDEX idx_received_date (received_date),
    INDEX idx_from_email (from_email),
    INDEX idx_is_processed (is_processed)
);

-- Extracted/Scraped data from emails
CREATE TABLE extracted_data (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email_id INT NOT NULL,
    data_type VARCHAR(100) NOT NULL,
    field_name VARCHAR(255) NOT NULL,
    field_value TEXT,
    confidence_score DECIMAL(5,2) DEFAULT 100.00,
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (email_id) REFERENCES emails(id) ON DELETE CASCADE,
    INDEX idx_data_type (data_type),
    INDEX idx_field_name (field_name)
);

-- Contacts extracted from emails
CREATE TABLE contacts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    email VARCHAR(255),
    name VARCHAR(255),
    company VARCHAR(255),
    phone VARCHAR(50),
    position VARCHAR(255),
    website VARCHAR(255),
    linkedin VARCHAR(255),
    address TEXT,
    city VARCHAR(100),
    country VARCHAR(100),
    notes TEXT,
    source_email_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (source_email_id) REFERENCES emails(id) ON DELETE SET NULL,
    INDEX idx_company (company),
    INDEX idx_email (email)
);

-- Companies extracted
CREATE TABLE companies (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    domain VARCHAR(255),
    industry VARCHAR(255),
    size VARCHAR(100),
    phone VARCHAR(50),
    email VARCHAR(255),
    website VARCHAR(255),
    address TEXT,
    city VARCHAR(100),
    country VARCHAR(100),
    description TEXT,
    source_email_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (source_email_id) REFERENCES emails(id) ON DELETE SET NULL
);

-- Attachments
CREATE TABLE attachments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email_id INT NOT NULL,
    filename VARCHAR(255),
    content_type VARCHAR(100),
    size INT,
    file_path TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (email_id) REFERENCES emails(id) ON DELETE CASCADE
);

-- Email attachments (enhanced with proper support for PDFs and images)
CREATE TABLE email_attachments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email_id INT NOT NULL,
    filename VARCHAR(500) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    size BIGINT DEFAULT 0,
    content_id VARCHAR(255),
    is_inline BOOLEAN DEFAULT FALSE,
    file_data LONGBLOB,
    file_path TEXT,
    checksum VARCHAR(64),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (email_id) REFERENCES emails(id) ON DELETE CASCADE,
    INDEX idx_mime_type (mime_type),
    INDEX idx_content_id (content_id)
);

-- Extraction rules (custom rules for data extraction)
CREATE TABLE extraction_rules (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    rule_name VARCHAR(255) NOT NULL,
    rule_type ENUM('regex', 'keyword', 'ai') DEFAULT 'regex',
    pattern TEXT,
    field_to_extract VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    priority INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Sync logs
CREATE TABLE sync_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email_account_id INT NOT NULL,
    status ENUM('started', 'completed', 'failed') NOT NULL,
    emails_fetched INT DEFAULT 0,
    emails_processed INT DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    FOREIGN KEY (email_account_id) REFERENCES email_accounts(id) ON DELETE CASCADE
);

-- User settings for AI and preferences
CREATE TABLE user_settings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    ai_api_key VARCHAR(500),
    ai_model VARCHAR(100) DEFAULT 'gpt-3.5-turbo',
    extraction_enabled BOOLEAN DEFAULT TRUE,
    auto_process BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Target companies for data extraction
CREATE TABLE target_companies (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    company_name VARCHAR(255) NOT NULL,
    email_domain VARCHAR(255) NOT NULL,
    keywords TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_domain (user_id, email_domain),
    INDEX idx_active (is_active)
);