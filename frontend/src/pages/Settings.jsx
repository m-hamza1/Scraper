// frontend/src/pages/Settings.jsx
import React, { useState, useEffect } from 'react';
import {
    Box, Card, CardContent, Typography, TextField, Button, Grid,
    IconButton, Chip, Dialog, DialogTitle, DialogContent, DialogActions,
    FormControl, InputLabel, Select, MenuItem, Alert, LinearProgress
} from '@mui/material';
import { Add, Delete, Sync, Check, Error } from '@mui/icons-material';
import api from '../services/api';
import toast from 'react-hot-toast';

const emailProviders = [
    { name: 'Gmail', imap: 'imap.gmail.com', smtp: 'smtp.gmail.com' },
    { name: 'Outlook', imap: 'outlook.office365.com', smtp: 'smtp.office365.com' },
    { name: 'Yahoo', imap: 'imap.mail.yahoo.com', smtp: 'smtp.mail.yahoo.com' },
    { name: 'Custom', imap: '', smtp: '' },
];

export default function Settings() {
    const [accounts, setAccounts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [syncing, setSyncing] = useState(null);
    const [formData, setFormData] = useState({
        email: '',
        password: '',
        provider: 'Gmail',
        imapHost: 'imap.gmail.com',
        imapPort: 993,
        smtpHost: 'smtp.gmail.com',
        smtpPort: 587
    });

    const fetchAccounts = async () => {
        try {
            const response = await api.get('/emails/accounts');
            setAccounts(response.data);
        } catch (error) {
            toast.error('Failed to fetch accounts');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAccounts();
    }, []);

    const handleProviderChange = (provider) => {
        const selected = emailProviders.find(p => p.name === provider);
        setFormData({
            ...formData,
            provider,
            imapHost: selected.imap,
            smtpHost: selected.smtp
        });
    };

    const handleAddAccount = async () => {
        try {
            await api.post('/emails/accounts', formData);
            toast.success('Email account added successfully!');
            setDialogOpen(false);
            fetchAccounts();
            setFormData({
                email: '',
                password: '',
                provider: 'Gmail',
                imapHost: 'imap.gmail.com',
                imapPort: 993,
                smtpHost: 'smtp.gmail.com',
                smtpPort: 587
            });
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to add account');
        }
    };

    const handleSync = async (accountId) => {
        setSyncing(accountId);
        try {
            await api.post(`/emails/sync/${accountId}`);
            toast.success('Sync completed!');
            fetchAccounts();
        } catch (error) {
            toast.error('Sync failed');
        } finally {
            setSyncing(null);
        }
    };

    const handleDelete = async (accountId) => {
        if (window.confirm('Delete this email account? All emails will be removed.')) {
            try {
                await api.delete(`/emails/accounts/${accountId}`);
                toast.success('Account deleted');
                fetchAccounts();
            } catch (error) {
                toast.error('Delete failed');
            }
        }
    };

    if (loading) return <LinearProgress />;

    return (
        <Box>
            <Typography variant="h5" sx={{ fontWeight: 500, mb: 3 }}>
                Settings
            </Typography>

            {/* Email Accounts Section */}
            <Card sx={{ mb: 3 }}>
                <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                        <Typography variant="h6">
                            Connected Email Accounts
                        </Typography>
                        <Button
                            variant="contained"
                            startIcon={<Add />}
                            onClick={() => setDialogOpen(true)}
                        >
                            Add Account
                        </Button>
                    </Box>

                    <Alert severity="info" sx={{ mb: 3 }}>
                        For Gmail, you need to enable "Less secure app access" or use an App Password.
                        Go to Google Account → Security → App Passwords
                    </Alert>

                    {accounts.length === 0 ? (
                        <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                            No email accounts connected. Add one to start scraping emails!
                        </Typography>
                    ) : (
                        accounts.map((account) => (
                            <Card key={account.id} variant="outlined" sx={{ p: 2, mb: 2 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                    <Box sx={{ flex: 1 }}>
                                        <Typography variant="subtitle1" fontWeight={600}>
                                            {account.email_address}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            {account.imap_host}
                                        </Typography>
                                        {account.last_sync && (
                                            <Typography variant="caption" color="text.secondary">
                                                Last sync: {new Date(account.last_sync).toLocaleString()}
                                            </Typography>
                                        )}
                                    </Box>

                                    <Chip
                                        icon={account.is_active ? <Check /> : <Error />}
                                        label={account.is_active ? 'Active' : 'Inactive'}
                                        color={account.is_active ? 'success' : 'error'}
                                        size="small"
                                    />

                                    <Button
                                        variant="outlined"
                                        startIcon={<Sync />}
                                        onClick={() => handleSync(account.id)}
                                        disabled={syncing === account.id}
                                    >
                                        {syncing === account.id ? 'Syncing...' : 'Sync Now'}
                                    </Button>

                                    <IconButton
                                        color="error"
                                        onClick={() => handleDelete(account.id)}
                                    >
                                        <Delete />
                                    </IconButton>
                                </Box>
                            </Card>
                        ))
                    )}
                </CardContent>
            </Card>

            {/* Add Account Dialog */}
            <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Add Email Account</DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ mt: 1 }}>
                        <Grid item xs={12}>
                            <FormControl fullWidth>
                                <InputLabel>Email Provider</InputLabel>
                                <Select
                                    value={formData.provider}
                                    label="Email Provider"
                                    onChange={(e) => handleProviderChange(e.target.value)}
                                >
                                    {emailProviders.map((p) => (
                                        <MenuItem key={p.name} value={p.name}>{p.name}</MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Email Address"
                                type="email"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Password / App Password"
                                type="password"
                                value={formData.password}
                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                helperText="For Gmail, use an App Password"
                            />
                        </Grid>
                        {formData.provider === 'Custom' && (
                            <>
                                <Grid item xs={12} sm={8}>
                                    <TextField
                                        fullWidth
                                        label="IMAP Host"
                                        value={formData.imapHost}
                                        onChange={(e) => setFormData({ ...formData, imapHost: e.target.value })}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={4}>
                                    <TextField
                                        fullWidth
                                        label="IMAP Port"
                                        type="number"
                                        value={formData.imapPort}
                                        onChange={(e) => setFormData({ ...formData, imapPort: parseInt(e.target.value) })}
                                    />
                                </Grid>
                            </>
                        )}
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        onClick={handleAddAccount}
                        disabled={!formData.email || !formData.password}
                    >
                        Add Account
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
