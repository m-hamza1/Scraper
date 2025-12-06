// AI Settings and Email Scraping Configuration
import React, { useState, useEffect } from 'react';
import {
    Box, Card, CardContent, Typography, TextField, Button, 
    Switch, FormControlLabel, Divider, Alert, CircularProgress,
    Grid, Chip, IconButton, Dialog, DialogTitle, DialogContent,
    DialogActions, Select, MenuItem, FormControl, InputLabel,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow, 
    Paper, Tab, Tabs, Badge, Tooltip
} from '@mui/material';
import { 
    Save, Add, Delete, Psychology, Business, Download, 
    Settings as SettingsIcon, CloudDownload,
    AutoFixHigh, DataArray, Email, Visibility, VisibilityOff
} from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';

function TabPanel({ children, value, index, ...other }) {
    return (
        <div
            role="tabpanel"
            hidden={value !== index}
            {...other}
        >
            {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
        </div>
    );
}

export default function AISettings() {
    const [tabValue, setTabValue] = useState(0);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [processingStatus, setProcessingStatus] = useState(null);
    
    // AI Settings State
    const [aiSettings, setAiSettings] = useState({
        ai_api_key: '',
        ai_model: 'gpt-3.5-turbo',
        has_key: false
    });
    
    // Company Settings State
    const [companies, setCompanies] = useState([]);
    const [companyDialog, setCompanyDialog] = useState(false);
    const [newCompany, setNewCompany] = useState({
        company_name: '',
        email_domain: '',
        keywords: ''
    });
    
    // Export Settings State
    const [exportSettings, setExportSettings] = useState({
        type: 'all',
        startDate: '',
        endDate: ''
    });
    
    // Email Accounts State
    const [emailAccounts, setEmailAccounts] = useState([]);
    const [emailDialog, setEmailDialog] = useState(false);
    const [newEmailAccount, setNewEmailAccount] = useState({
        email: '',
        password: '',
        imap_server: '',
        imap_port: 993,
        smtp_server: '',
        smtp_port: 587,
        use_ssl: true
    });
    const [showPassword, setShowPassword] = useState(false);

    const { socket } = useAuth();

    useEffect(() => {
        loadSettings();
        
        // Listen for processing completion notifications
        if (socket) {
            socket.on('processing-complete', (data) => {
                console.log('Processing completed:', data);
                setProcessingStatus(data);
                setProcessing(false);
                toast.success(data.message);
            });
        }
        
        return () => {
            if (socket) {
                socket.off('processing-complete');
            }
        };
    }, [socket]);

    const loadSettings = async () => {
        try {
            setLoading(true);
            const [aiRes, companiesRes, emailAccountsRes] = await Promise.all([
                api.get('/settings/ai'),
                api.get('/settings/companies'),
                api.get('/emails/accounts')
            ]);
            
            setAiSettings(aiRes.data);
            setCompanies(companiesRes.data);
            setEmailAccounts(emailAccountsRes.data);
        } catch (error) {
            toast.error('Failed to load settings');
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const saveAiSettings = async () => {
        try {
            setSaving(true);
            await api.post('/settings/ai', aiSettings);
            toast.success('AI settings saved successfully');
            setAiSettings(prev => ({ ...prev, has_key: !!prev.ai_api_key }));
        } catch (error) {
            toast.error('Failed to save AI settings');
            console.error(error);
        } finally {
            setSaving(false);
        }
    };

    const [testingApiKey, setTestingApiKey] = useState(false);

    const testApiKey = async () => {
        if (!aiSettings.ai_api_key) {
            toast.error('Please enter an API key first');
            return;
        }

        try {
            setTestingApiKey(true);
            const response = await api.post('/settings/ai/test', {
                ai_api_key: aiSettings.ai_api_key
            });
            
            if (response.data) {
                toast.success(`API key is valid! Test response: ${response.data.test_response}`);
            }
        } catch (error) {
            const errorMsg = error.response?.data?.error || error.message;
            const details = error.response?.data?.details || '';
            toast.error(`API key test failed: ${errorMsg}${details ? ` (${details})` : ''}`);
        } finally {
            setTestingApiKey(false);
        }
    };

    const addCompany = async () => {
        try {
            if (!newCompany.company_name || !newCompany.email_domain) {
                toast.error('Company name and email domain are required');
                return;
            }
            
            await api.post('/settings/companies', newCompany);
            toast.success('Company added successfully');
            loadSettings();
            setCompanyDialog(false);
            setNewCompany({ company_name: '', email_domain: '', keywords: '' });
        } catch (error) {
            toast.error('Failed to add company');
            console.error(error);
        }
    };

    const deleteCompany = async (id) => {
        try {
            await api.delete(`/settings/companies/${id}`);
            toast.success('Company removed');
            loadSettings();
        } catch (error) {
            toast.error('Failed to remove company');
            console.error(error);
        }
    };

    const processAllEmails = async () => {
        if (!aiSettings.has_key) {
            toast.error('Please configure your AI API key first');
            return;
        }
        
        if (companies.length === 0) {
            toast.error('Please add target companies first');
            return;
        }
        
        try {
            setProcessing(true);
            const response = await api.post('/emails/process-all');
            toast.success(response.data.message);
        } catch (error) {
            toast.error('Failed to process emails');
            console.error(error);
        } finally {
            setProcessing(false);
        }
    };

    const exportToCsv = async () => {
        try {
            const params = new URLSearchParams(exportSettings);
            const response = await api.get(`/data/export/csv?${params}`, {
                responseType: 'blob'
            });
            
            const blob = new Blob([response.data], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `extracted_data_${new Date().toISOString().split('T')[0]}.csv`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            
            toast.success('CSV file downloaded successfully');
        } catch (error) {
            toast.error('Failed to export data');
            console.error(error);
        }
    };
    
    const addEmailAccount = async () => {
        try {
            if (!newEmailAccount.email || !newEmailAccount.password) {
                toast.error('Email and password are required');
                return;
            }
            
            await api.post('/emails/accounts', newEmailAccount);
            toast.success('Email account added successfully');
            loadSettings();
            setEmailDialog(false);
            setNewEmailAccount({
                email: '',
                password: '',
                imap_server: '',
                imap_port: 993,
                smtp_server: '',
                smtp_port: 587,
                use_ssl: true
            });
        } catch (error) {
            toast.error('Failed to add email account: ' + (error.response?.data?.error || 'Unknown error'));
            console.error(error);
        }
    };
    
    const deleteEmailAccount = async (id) => {
        try {
            const confirmDelete = window.confirm('Are you sure you want to remove this email account? This will also delete all associated emails.');
            if (!confirmDelete) return;
            
            await api.delete(`/emails/accounts/${id}`);
            toast.success('Email account removed successfully');
            loadSettings();
        } catch (error) {
            toast.error('Failed to remove email account');
            console.error(error);
        }
    };
    
    const testEmailConnection = async (accountId) => {
        try {
            await api.post(`/emails/accounts/${accountId}/test`);
            toast.success('Email connection test successful!');
        } catch (error) {
            toast.error('Email connection failed: ' + (error.response?.data?.error || 'Unknown error'));
        }
    };
    
    const autoFillEmailSettings = (email) => {
        const domain = email.split('@')[1]?.toLowerCase();
        let settings = { ...newEmailAccount, email };
        
        // Auto-fill common email providers
        switch (domain) {
            case 'gmail.com':
                settings.imap_server = 'imap.gmail.com';
                settings.imap_port = 993;
                settings.smtp_server = 'smtp.gmail.com';
                settings.smtp_port = 587;
                break;
            case 'outlook.com':
            case 'hotmail.com':
            case 'live.com':
                settings.imap_server = 'outlook.office365.com';
                settings.imap_port = 993;
                settings.smtp_server = 'smtp-mail.outlook.com';
                settings.smtp_port = 587;
                break;
            case 'yahoo.com':
                settings.imap_server = 'imap.mail.yahoo.com';
                settings.imap_port = 993;
                settings.smtp_server = 'smtp.mail.yahoo.com';
                settings.smtp_port = 587;
                break;
        }
        
        setNewEmailAccount(settings);
    };

    if (loading) {
        return (
            <Box display="flex" justifyContent="center" alignItems="center" height="400px">
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box>
            <Typography variant="h4" gutterBottom>
                <Psychology sx={{ mr: 1, verticalAlign: 'middle' }} />
                AI Email Scraper Settings
            </Typography>
            
            <Paper sx={{ mb: 3 }}>
                <Tabs 
                    value={tabValue} 
                    onChange={(e, newValue) => setTabValue(newValue)}
                    indicatorColor="primary"
                    textColor="primary"
                >
                    <Tab 
                        label={
                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                <Psychology sx={{ mr: 1 }} />
                                AI Configuration
                                {!aiSettings.has_key && (
                                    <Badge color="error" variant="dot" sx={{ ml: 1 }} />
                                )}
                            </Box>
                        }
                    />
                    <Tab 
                        label={
                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                <Business sx={{ mr: 1 }} />
                                Target Companies
                                <Chip 
                                    size="small" 
                                    label={companies.length} 
                                    color="primary" 
                                    sx={{ ml: 1, minWidth: '24px' }}
                                />
                            </Box>
                        }
                    />
                    <Tab 
                        label={
                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                <Email sx={{ mr: 1 }} />
                                Email Accounts
                                <Chip 
                                    size="small" 
                                    label={emailAccounts.length} 
                                    color="secondary" 
                                    sx={{ ml: 1, minWidth: '24px' }}
                                />
                            </Box>
                        }
                    />
                    <Tab 
                        label={
                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                <CloudDownload sx={{ mr: 1 }} />
                                Data Export
                            </Box>
                        }
                    />
                </Tabs>
            </Paper>

            {/* AI Configuration Tab */}
            <TabPanel value={tabValue} index={0}>
                <Card>
                    <CardContent>
                        <Typography variant="h6" gutterBottom>
                            OpenAI Configuration
                        </Typography>
                        
                        {!aiSettings.has_key && (
                            <Alert severity="warning" sx={{ mb: 3 }}>
                                AI API key is required for automatic email data extraction
                            </Alert>
                        )}
                        
                        <Grid container spacing={3}>
                            <Grid item xs={12} md={8}>
                                <TextField
                                    fullWidth
                                    label="OpenAI API Key"
                                    type="password"
                                    value={aiSettings.ai_api_key}
                                    onChange={(e) => setAiSettings({
                                        ...aiSettings,
                                        ai_api_key: e.target.value
                                    })}
                                    placeholder="sk-..."
                                    helperText="Get your API key from https://platform.openai.com"
                                />
                            </Grid>
                            <Grid item xs={12} md={4}>
                                <FormControl fullWidth>
                                    <InputLabel>AI Model</InputLabel>
                                    <Select
                                        value={aiSettings.ai_model}
                                        label="AI Model"
                                        onChange={(e) => setAiSettings({
                                            ...aiSettings,
                                            ai_model: e.target.value
                                        })}
                                    >
                                        <MenuItem value="gpt-3.5-turbo">GPT-3.5 Turbo (Faster)</MenuItem>
                                        <MenuItem value="gpt-4">GPT-4 (Better Quality)</MenuItem>
                                        <MenuItem value="gpt-4-turbo">GPT-4 Turbo</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                        </Grid>
                        
                        <Box sx={{ mt: 3 }}>
                            <Button
                                variant="contained"
                                startIcon={<Save />}
                                onClick={saveAiSettings}
                                disabled={saving}
                                sx={{ mr: 2 }}
                            >
                                {saving ? 'Saving...' : 'Save AI Settings'}
                            </Button>
                            
                            <Button
                                variant="outlined"
                                startIcon={<AutoFixHigh />}
                                onClick={testApiKey}
                                disabled={testingApiKey || !aiSettings.ai_api_key}
                                sx={{ mr: 2 }}
                            >
                                {testingApiKey ? 'Testing...' : 'Test API Key'}
                            </Button>
                            
                            <Button
                                variant="outlined"
                                startIcon={<AutoFixHigh />}
                                onClick={processAllEmails}
                                disabled={processing || !aiSettings.has_key}
                            >
                                {processing ? 'Processing...' : 'Process All Emails'}
                            </Button>
                        </Box>
                    </CardContent>
                </Card>
            </TabPanel>

            {/* Target Companies Tab */}
            <TabPanel value={tabValue} index={1}>
                <Card>
                    <CardContent>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                            <Typography variant="h6">
                                Target Companies
                            </Typography>
                            <Button
                                variant="contained"
                                startIcon={<Add />}
                                onClick={() => setCompanyDialog(true)}
                            >
                                Add Company
                            </Button>
                        </Box>
                        
                        <Alert severity="info" sx={{ mb: 3 }}>
                            Only emails from these companies will be processed for data extraction
                        </Alert>
                        
                        {companies.length === 0 ? (
                            <Typography color="text.secondary" align="center" sx={{ py: 4 }}>
                                No target companies configured. Add companies to start extracting data.
                            </Typography>
                        ) : (
                            <TableContainer>
                                <Table>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Company Name</TableCell>
                                            <TableCell>Email Domain</TableCell>
                                            <TableCell>Keywords</TableCell>
                                            <TableCell>Status</TableCell>
                                            <TableCell>Actions</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {companies.map((company) => (
                                            <TableRow key={company.id}>
                                                <TableCell>{company.company_name}</TableCell>
                                                <TableCell>{company.email_domain}</TableCell>
                                                <TableCell>
                                                    {company.keywords ? (
                                                        company.keywords.split(',').map((keyword, idx) => (
                                                            <Chip 
                                                                key={idx} 
                                                                label={keyword.trim()} 
                                                                size="small" 
                                                                sx={{ mr: 0.5, mb: 0.5 }}
                                                            />
                                                        ))
                                                    ) : (
                                                        <Typography variant="body2" color="text.secondary">
                                                            No keywords
                                                        </Typography>
                                                    )}
                                                </TableCell>
                                                <TableCell>
                                                    <Chip 
                                                        label={company.is_active ? 'Active' : 'Inactive'}
                                                        color={company.is_active ? 'success' : 'default'}
                                                        size="small"
                                                    />
                                                </TableCell>
                                                <TableCell>
                                                    <IconButton 
                                                        onClick={() => deleteCompany(company.id)}
                                                        color="error"
                                                    >
                                                        <Delete />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        )}
                    </CardContent>
                </Card>
            </TabPanel>

            {/* Email Accounts Tab */}
            <TabPanel value={tabValue} index={2}>
                <Card>
                    <CardContent>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                            <Typography variant="h6">
                                Email Accounts
                            </Typography>
                            <Button
                                variant="contained"
                                startIcon={<Add />}
                                onClick={() => setEmailDialog(true)}
                                color="secondary"
                            >
                                Add Email Account
                            </Button>
                        </Box>
                        
                        <Alert severity="info" sx={{ mb: 3 }}>
                            Configure email accounts to automatically scrape and extract data from incoming emails
                        </Alert>
                        
                        {emailAccounts.length === 0 ? (
                            <Typography color="text.secondary" align="center" sx={{ py: 4 }}>
                                No email accounts configured. Add an email account to start receiving and processing emails.
                            </Typography>
                        ) : (
                            <TableContainer>
                                <Table>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Email Address</TableCell>
                                            <TableCell>IMAP Server</TableCell>
                                            <TableCell>Status</TableCell>
                                            <TableCell>Last Sync</TableCell>
                                            <TableCell>Actions</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {emailAccounts.map((account) => (
                                            <TableRow key={account.id}>
                                                <TableCell>
                                                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                        <Email sx={{ mr: 1, color: 'action.active' }} />
                                                        {account.email}
                                                    </Box>
                                                </TableCell>
                                                <TableCell>
                                                    {account.imap_server}:{account.imap_port}
                                                </TableCell>
                                                <TableCell>
                                                    <Chip 
                                                        label={account.is_active ? 'Active' : 'Inactive'}
                                                        color={account.is_active ? 'success' : 'default'}
                                                        size="small"
                                                    />
                                                </TableCell>
                                                <TableCell>
                                                    <Typography variant="body2" color="text.secondary">
                                                        {account.last_sync_at 
                                                            ? new Date(account.last_sync_at).toLocaleString()
                                                            : 'Never'
                                                        }
                                                    </Typography>
                                                </TableCell>
                                                <TableCell>
                                                    <Tooltip title="Test Connection">
                                                        <IconButton 
                                                            onClick={() => testEmailConnection(account.id)}
                                                            color="primary"
                                                            size="small"
                                                        >
                                                            <SettingsIcon />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Delete Account">
                                                        <IconButton 
                                                            onClick={() => deleteEmailAccount(account.id)}
                                                            color="error"
                                                            size="small"
                                                        >
                                                            <Delete />
                                                        </IconButton>
                                                    </Tooltip>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        )}
                    </CardContent>
                </Card>
            </TabPanel>

            {/* Data Export Tab */}
            <TabPanel value={tabValue} index={3}>
                <Card>
                    <CardContent>
                        <Typography variant="h6" gutterBottom>
                            Export Extracted Data
                        </Typography>
                        
                        <Grid container spacing={3}>
                            <Grid item xs={12} md={4}>
                                <FormControl fullWidth>
                                    <InputLabel>Data Type</InputLabel>
                                    <Select
                                        value={exportSettings.type}
                                        label="Data Type"
                                        onChange={(e) => setExportSettings({
                                            ...exportSettings,
                                            type: e.target.value
                                        })}
                                    >
                                        <MenuItem value="all">All Data</MenuItem>
                                        <MenuItem value="contact">Contact Info</MenuItem>
                                        <MenuItem value="company">Company Data</MenuItem>
                                        <MenuItem value="financial">Financial Data</MenuItem>
                                        <MenuItem value="product">Product Info</MenuItem>
                                        <MenuItem value="event">Events/Meetings</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={12} md={4}>
                                <TextField
                                    fullWidth
                                    label="Start Date"
                                    type="date"
                                    value={exportSettings.startDate}
                                    onChange={(e) => setExportSettings({
                                        ...exportSettings,
                                        startDate: e.target.value
                                    })}
                                    InputLabelProps={{ shrink: true }}
                                />
                            </Grid>
                            <Grid item xs={12} md={4}>
                                <TextField
                                    fullWidth
                                    label="End Date"
                                    type="date"
                                    value={exportSettings.endDate}
                                    onChange={(e) => setExportSettings({
                                        ...exportSettings,
                                        endDate: e.target.value
                                    })}
                                    InputLabelProps={{ shrink: true }}
                                />
                            </Grid>
                        </Grid>
                        
                        <Box sx={{ mt: 3 }}>
                            <Button
                                variant="contained"
                                startIcon={<Download />}
                                onClick={exportToCsv}
                                size="large"
                            >
                                Download CSV
                            </Button>
                        </Box>
                        
                        <Alert severity="info" sx={{ mt: 3 }}>
                            CSV will include: Date, Company, Sender, Subject, Data Type, Field Name, Field Value, and Confidence Score
                        </Alert>
                    </CardContent>
                </Card>
            </TabPanel>

            {/* Add Company Dialog */}
            <Dialog 
                open={companyDialog} 
                onClose={() => setCompanyDialog(false)}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>Add Target Company</DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ mt: 1 }}>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Company Name"
                                value={newCompany.company_name}
                                onChange={(e) => setNewCompany({
                                    ...newCompany,
                                    company_name: e.target.value
                                })}
                                placeholder="e.g., Microsoft"
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Email Domain"
                                value={newCompany.email_domain}
                                onChange={(e) => setNewCompany({
                                    ...newCompany,
                                    email_domain: e.target.value
                                })}
                                placeholder="e.g., microsoft.com"
                                helperText="System will extract data from emails containing this domain"
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Keywords (Optional)"
                                value={newCompany.keywords}
                                onChange={(e) => setNewCompany({
                                    ...newCompany,
                                    keywords: e.target.value
                                })}
                                placeholder="e.g., invoice, payment, order"
                                helperText="Comma-separated keywords to improve extraction accuracy"
                            />
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setCompanyDialog(false)}>
                        Cancel
                    </Button>
                    <Button 
                        onClick={addCompany}
                        variant="contained"
                    >
                        Add Company
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Add Email Account Dialog */}
            <Dialog 
                open={emailDialog} 
                onClose={() => setEmailDialog(false)}
                maxWidth="md"
                fullWidth
            >
                <DialogTitle>Add Email Account</DialogTitle>
                <DialogContent>
                    <Alert severity="info" sx={{ mb: 3 }}>
                        <Typography variant="body2">
                            <strong>Security Note:</strong> Your email credentials are encrypted and stored securely. 
                            For Gmail/Outlook, use App Passwords instead of your main password.
                        </Typography>
                    </Alert>
                    
                    <Grid container spacing={3} sx={{ mt: 1 }}>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Email Address"
                                type="email"
                                value={newEmailAccount.email}
                                onChange={(e) => {
                                    const email = e.target.value;
                                    autoFillEmailSettings(email);
                                }}
                                placeholder="your-email@gmail.com"
                                helperText="We'll auto-configure settings for Gmail, Outlook, and Yahoo"
                            />
                        </Grid>
                        
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Password / App Password"
                                type={showPassword ? 'text' : 'password'}
                                value={newEmailAccount.password}
                                onChange={(e) => setNewEmailAccount({
                                    ...newEmailAccount,
                                    password: e.target.value
                                })}
                                helperText="For Gmail/Outlook, use App Password. For other providers, use your email password."
                                InputProps={{
                                    endAdornment: (
                                        <IconButton
                                            onClick={() => setShowPassword(!showPassword)}
                                            edge="end"
                                        >
                                            {showPassword ? <VisibilityOff /> : <Visibility />}
                                        </IconButton>
                                    )
                                }}
                            />
                        </Grid>
                        
                        <Grid item xs={12} md={6}>
                            <TextField
                                fullWidth
                                label="IMAP Server"
                                value={newEmailAccount.imap_server}
                                onChange={(e) => setNewEmailAccount({
                                    ...newEmailAccount,
                                    imap_server: e.target.value
                                })}
                                placeholder="imap.gmail.com"
                                helperText="Server for receiving emails"
                            />
                        </Grid>
                        
                        <Grid item xs={12} md={6}>
                            <TextField
                                fullWidth
                                label="IMAP Port"
                                type="number"
                                value={newEmailAccount.imap_port}
                                onChange={(e) => setNewEmailAccount({
                                    ...newEmailAccount,
                                    imap_port: parseInt(e.target.value) || 993
                                })}
                                helperText="Usually 993 for SSL"
                            />
                        </Grid>
                        
                        <Grid item xs={12} md={6}>
                            <TextField
                                fullWidth
                                label="SMTP Server (Optional)"
                                value={newEmailAccount.smtp_server}
                                onChange={(e) => setNewEmailAccount({
                                    ...newEmailAccount,
                                    smtp_server: e.target.value
                                })}
                                placeholder="smtp.gmail.com"
                                helperText="For sending emails (optional)"
                            />
                        </Grid>
                        
                        <Grid item xs={12} md={6}>
                            <TextField
                                fullWidth
                                label="SMTP Port"
                                type="number"
                                value={newEmailAccount.smtp_port}
                                onChange={(e) => setNewEmailAccount({
                                    ...newEmailAccount,
                                    smtp_port: parseInt(e.target.value) || 587
                                })}
                                helperText="Usually 587 for TLS"
                            />
                        </Grid>
                        
                        <Grid item xs={12}>
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={newEmailAccount.use_ssl}
                                        onChange={(e) => setNewEmailAccount({
                                            ...newEmailAccount,
                                            use_ssl: e.target.checked
                                        })}
                                    />
                                }
                                label="Use SSL/TLS Encryption (Recommended)"
                            />
                        </Grid>
                        
                        <Grid item xs={12}>
                            <Alert severity="warning">
                                <Typography variant="body2">
                                    <strong>Setup Instructions:</strong><br/>
                                    • <strong>Gmail:</strong> Enable 2FA and create an App Password<br/>
                                    • <strong>Outlook:</strong> Enable 2FA and create an App Password<br/>
                                    • <strong>Yahoo:</strong> Enable 2FA and create an App Password<br/>
                                    • <strong>Custom:</strong> Ensure IMAP is enabled in your email settings
                                </Typography>
                            </Alert>
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setEmailDialog(false)}>
                        Cancel
                    </Button>
                    <Button 
                        onClick={addEmailAccount}
                        variant="contained"
                        color="secondary"
                    >
                        Add Email Account
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}