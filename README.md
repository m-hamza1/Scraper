# 📧 AI Email Scraper

A comprehensive email scraping and data extraction system powered by OpenAI that automatically processes emails and extracts valuable business data.

## 🚀 Features

### 📨 Email Management
- **Multi-Provider Support**: Gmail, Outlook, Yahoo, and custom IMAP servers
- **Real-time Sync**: Automatic email synchronization using IMAP
- **Email Operations**: Mark as read/unread, archive, delete emails
- **Email Accounts**: Add and manage multiple email accounts

### 🤖 AI-Powered Data Extraction
- **OpenAI Integration**: Uses GPT models for intelligent data extraction
- **Business Data Focus**: Extracts contacts, companies, financial data, products, events
- **Confidence Scoring**: Each extracted data point includes confidence level
- **Background Processing**: Automatic processing of emails from target companies

### 🎯 Smart Filtering
- **Target Companies**: Define specific companies to monitor
- **Domain-based Filtering**: Filter emails by company domains
- **Keyword Matching**: Advanced keyword-based email filtering

### 📊 Data Management
- **Structured Storage**: All extracted data stored in MySQL database
- **Export Options**: CSV export with date range and type filtering
- **Real-time Updates**: WebSocket notifications for processing completion

### 🛠️ Advanced Features
- **API Key Testing**: Validate OpenAI API keys before use
- **Error Handling**: Comprehensive error messages and debugging
- **Settings Management**: Centralized configuration for AI and email settings
- **Responsive UI**: Modern Material-UI interface

## 🏗️ Architecture

### Backend (Node.js/Express)
- **Database**: MySQL with connection pooling
- **Authentication**: JWT-based user authentication
- **Email Service**: IMAP integration for email synchronization
- **AI Service**: OpenAI API integration for data extraction
- **WebSocket**: Real-time notifications
- **API Endpoints**: RESTful API for all operations

### Frontend (React/Vite)
- **Material-UI**: Modern component library
- **Context API**: State management
- **Real-time Updates**: WebSocket integration
- **Responsive Design**: Mobile-friendly interface
- **Toast Notifications**: User feedback system

### Database Schema
- **users**: User accounts and authentication
- **email_accounts**: Email account configurations
- **emails**: Email storage and metadata
- **target_companies**: Companies to monitor
- **extracted_data**: AI-extracted business data
- **user_settings**: AI and application settings

## 📋 Prerequisites

- **Node.js** (v16 or higher)
- **MySQL** (v8.0 or higher)
- **XAMPP** (for local MySQL server)
- **OpenAI API Key** (for data extraction)

## 🛠️ Installation

### 1. Clone Repository
```bash
git clone https://github.com/m-hamza1/Scraper.git
cd Scraper
```

### 2. Database Setup
```bash
# Start XAMPP MySQL service
# Import the database schema
mysql -u root -p < database/schema.sql
```

### 3. Backend Setup
```bash
cd backend
npm install
```

### 4. Frontend Setup
```bash
cd frontend
npm install
```

### 5. Environment Configuration
Create `.env` file in backend directory:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=email_scraper_db
JWT_SECRET=your_jwt_secret_here
PORT=5001
```

## 🚀 Running the Application

### Development Mode

#### Option 1: Using Batch Files
```bash
# Start database
setup-database.bat

# Start backend
start-backend.bat

# Start frontend
start-frontend.bat
```

#### Option 2: Manual Start
```bash
# Terminal 1: Start Backend
cd backend
node server-simple.js

# Terminal 2: Start Frontend
cd frontend
npm run dev
```

### Access Points
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5001/api
- **Health Check**: http://localhost:5001/api/health

## 📖 Usage Guide

### 1. Initial Setup
1. Register a new account or login
2. Go to **AI Settings** tab
3. Enter your OpenAI API key
4. Click **Test API Key** to verify
5. Save the settings

### 2. Email Account Configuration
1. Navigate to **Email Accounts** tab
2. Click **Add Email Account**
3. Enter email credentials
4. Select provider (auto-configures settings)
5. Test connection and save

### 3. Target Company Setup
1. Go to **Target Companies** section
2. Add companies you want to monitor
3. Specify email domains and keywords
4. Enable/disable companies as needed

### 4. Email Processing
1. View emails in **Inbox**
2. Click on any email to view details
3. Use **Extract Data** button for manual extraction
4. View extracted data in **Extracted Data** tab
5. Export data using **Export CSV** option

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login

### Email Management
- `GET /api/emails` - Get user emails
- `GET /api/emails/:id` - Get specific email
- `POST /api/emails/:id/extract` - Extract data from email
- `PUT /api/emails/:id/read` - Mark email as read
- `DELETE /api/emails/:id` - Delete email

### Settings
- `GET /api/settings/ai` - Get AI settings
- `POST /api/settings/ai` - Save AI settings
- `POST /api/settings/ai/test` - Test API key
- `GET /api/settings/companies` - Get target companies
- `POST /api/settings/companies` - Add target company

### Data Export
- `GET /api/data/export/csv` - Export data as CSV

## 🛡️ Security Features

- **JWT Authentication**: Secure user sessions
- **Password Hashing**: bcrypt for password security
- **SQL Injection Protection**: Parameterized queries
- **CORS Configuration**: Cross-origin request handling
- **Input Validation**: Server-side validation for all inputs

## 🐛 Troubleshooting

### Common Issues

#### 1. Database Connection Failed
- Ensure MySQL is running (XAMPP)
- Check database credentials in environment variables
- Verify database schema is imported

#### 2. OpenAI API Errors
- Verify API key format (starts with `sk-`)
- Check API key validity using test function
- Ensure sufficient credits in OpenAI account

#### 3. Email Sync Issues
- Verify email credentials
- Check IMAP server settings
- Enable "Less Secure Apps" for Gmail (or use App Passwords)

#### 4. Frontend Build Errors
- Clear node_modules and reinstall
- Check Node.js version compatibility
- Verify all dependencies are installed

### Debug Mode
Enable detailed logging by setting environment variable:
```bash
DEBUG=true node server-simple.js
```

## 📊 Performance Optimization

- **Database Indexing**: Optimized queries with proper indexes
- **Connection Pooling**: Efficient database connections
- **Caching**: Smart caching for frequently accessed data
- **Batch Processing**: Efficient bulk operations
- **Background Jobs**: Non-blocking email processing

## 🔄 Data Flow

1. **Email Sync**: IMAP service fetches new emails
2. **Filtering**: System checks against target companies
3. **AI Processing**: OpenAI extracts business data
4. **Storage**: Data saved to MySQL database
5. **Notification**: WebSocket notifies frontend
6. **Display**: Real-time updates in user interface

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 👨‍💻 Author

**Hamza**
- GitHub: [@m-hamza1](https://github.com/m-hamza1)

## 🙏 Acknowledgments

- OpenAI for powerful AI capabilities
- Material-UI for beautiful components
- MySQL for robust data storage
- Node.js community for excellent packages

---

## 📞 Support

For support, please open an issue in the GitHub repository or contact the development team.

**Happy Email Scraping! 🚀**