// frontend/src/pages/Inbox.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Card, Typography, Checkbox, IconButton, Chip, Avatar,
    TextField, InputAdornment, LinearProgress, Pagination, Tooltip,
    Snackbar, Alert, Dialog, DialogTitle, DialogContent, DialogActions, Button
} from '@mui/material';
import {
    Search, Refresh, Archive, Delete, MarkEmailRead, Star, StarBorder, Add, Notifications
} from '@mui/icons-material';
import { format } from 'date-fns';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';

export default function Inbox() {
    const [emails, setEmails] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [notification, setNotification] = useState({ open: false, message: '', type: 'info' });
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState([]);
    const [confirmDialog, setConfirmDialog] = useState({ open: false, title: '', message: '', onConfirm: null });
    const [operationLoading, setOperationLoading] = useState(false);
    const navigate = useNavigate();
    const { socket } = useAuth();

    const fetchEmails = async () => {
        setLoading(true);
        try {
            const response = await api.get(`/emails?page=${page}&search=${search}`);
            setEmails(response.data.emails);
            setTotalPages(response.data.totalPages);
        } catch (error) {
            toast.error('Failed to fetch emails');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEmails();
        
        // Set up auto-refresh every 30 seconds
        const refreshInterval = setInterval(() => {
            console.log('Auto-refreshing emails...');
            fetchEmails();
        }, 30000); // 30 seconds

        return () => clearInterval(refreshInterval);
    }, [page, search]);

    useEffect(() => {
        if (socket) {
            socket.on('new-email', (email) => {
                setEmails(prev => [email, ...prev]);
                setNotification({
                    open: true,
                    message: `New email from ${email.from_name || email.from_email}: ${email.subject}`,
                    type: 'success'
                });
                toast.success('📧 New email received!');
            });
            
            socket.on('connect', () => {
                console.log('✅ Real-time notifications connected');
            });
            
            socket.on('disconnect', () => {
                console.log('❌ Real-time notifications disconnected');
            });
        }
        return () => {
            if (socket) socket.off('new-email');
        };
    }, [socket]);

    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelected(emails.map(email => email.id));
        } else {
            setSelected([]);
        }
    };

    const handleSelect = (id) => {
        setSelected(prev =>
            prev.includes(id)
                ? prev.filter(i => i !== id)
                : [...prev, id]
        );
    };

    const syncEmails = async () => {
        setLoading(true);
        try {
            const response = await api.post('/emails/sync');
            await fetchEmails();
            toast.success(`Synced! Added ${response.data.newEmails || 0} new emails`);
        } catch (error) {
            toast.error('Sync failed: ' + (error.response?.data?.error || 'Unknown error'));
        } finally {
            setLoading(false);
        }
    };

    const addTestEmail = async () => {
        try {
            await api.post('/emails/manual', {
                from_email: 'test@emailsender.com',
                from_name: 'Email Tester',
                subject: `Test Email - ${new Date().toLocaleTimeString()}`,
                body_text: `This is a test email sent at ${new Date().toLocaleString()}. Your Email Scraper is working perfectly!`
            });
            await fetchEmails();
            toast.success('Test email added successfully!');
        } catch (error) {
            toast.error('Failed to add test email');
        }
    };

    const deleteEmails = () => {
        if (selected.length === 0) return;
        
        setConfirmDialog({
            open: true,
            title: 'Delete Emails',
            message: `Are you sure you want to delete ${selected.length} email(s)? This action cannot be undone.`,
            onConfirm: async () => {
                setOperationLoading(true);
                try {
                    await api.delete('/emails', { data: { ids: selected } });
                    toast.success(`${selected.length} email(s) deleted successfully!`);
                    setSelected([]);
                    await fetchEmails();
                } catch (error) {
                    toast.error('Failed to delete emails: ' + (error.response?.data?.error || 'Unknown error'));
                } finally {
                    setOperationLoading(false);
                }
                setConfirmDialog({ open: false, title: '', message: '', onConfirm: null });
            }
        });
    };

    const archiveEmails = async () => {
        if (selected.length === 0) return;
        
        setOperationLoading(true);
        try {
            await api.patch('/emails/archive', { ids: selected });
            toast.success(`${selected.length} email(s) archived successfully!`);
            setSelected([]);
            await fetchEmails();
        } catch (error) {
            toast.error('Failed to archive emails: ' + (error.response?.data?.error || 'Unknown error'));
        } finally {
            setOperationLoading(false);
        }
    };

    const markAsRead = async (isRead = true) => {
        if (selected.length === 0) return;
        
        setOperationLoading(true);
        try {
            await api.patch('/emails/mark-read', { ids: selected, isRead });
            toast.success(`${selected.length} email(s) marked as ${isRead ? 'read' : 'unread'}!`);
            setSelected([]);
            await fetchEmails();
        } catch (error) {
            toast.error('Failed to update emails: ' + (error.response?.data?.error || 'Unknown error'));
        } finally {
            setOperationLoading(false);
        }
    };

    const deleteSingleEmail = (emailId, event) => {
        event.stopPropagation();
        
        setConfirmDialog({
            open: true,
            title: 'Delete Email',
            message: 'Are you sure you want to delete this email? This action cannot be undone.',
            onConfirm: async () => {
                setOperationLoading(true);
                try {
                    await api.delete(`/emails/${emailId}`);
                    toast.success('Email deleted successfully!');
                    await fetchEmails();
                } catch (error) {
                    toast.error('Failed to delete email: ' + (error.response?.data?.error || 'Unknown error'));
                } finally {
                    setOperationLoading(false);
                }
                setConfirmDialog({ open: false, title: '', message: '', onConfirm: null });
            }
        });
    };

    return (
        <Box>
            {/* Toolbar */}
            <Box sx={{ display: 'flex', gap: 2, mb: 2, alignItems: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Checkbox
                        checked={selected.length === emails.length && emails.length > 0}
                        indeterminate={selected.length > 0 && selected.length < emails.length}
                        onChange={handleSelectAll}
                    />
                    {selected.length > 0 && (
                        <Typography variant="body2" color="primary" sx={{ fontWeight: 500 }}>
                            {selected.length} selected
                        </Typography>
                    )}
                </Box>

                <Tooltip title="Refresh / Sync Emails">
                    <IconButton onClick={syncEmails} disabled={loading}>
                        <Refresh />
                    </IconButton>
                </Tooltip>
                
                <Tooltip title="Add Test Email">
                    <IconButton onClick={addTestEmail} color="primary">
                        <Add />
                    </IconButton>
                </Tooltip>

                {selected.length > 0 && (
                    <>
                        <Tooltip title={`Archive ${selected.length} email(s)`}>
                            <IconButton 
                                onClick={archiveEmails} 
                                color="primary"
                                disabled={operationLoading || loading}
                            >
                                <Archive />
                            </IconButton>
                        </Tooltip>
                        <Tooltip title={`Delete ${selected.length} email(s)`}>
                            <IconButton 
                                onClick={deleteEmails} 
                                color="error"
                                disabled={operationLoading || loading}
                            >
                                <Delete />
                            </IconButton>
                        </Tooltip>
                        <Tooltip title={`Mark ${selected.length} email(s) as read`}>
                            <IconButton 
                                onClick={() => markAsRead(true)} 
                                color="success"
                                disabled={operationLoading || loading}
                            >
                                <MarkEmailRead />
                            </IconButton>
                        </Tooltip>
                        <Tooltip title={`Mark ${selected.length} email(s) as unread`}>
                            <IconButton 
                                onClick={() => markAsRead(false)} 
                                color="warning"
                                disabled={operationLoading || loading}
                            >
                                <Notifications />
                            </IconButton>
                        </Tooltip>
                    </>
                )}

                <Box sx={{ flex: 1 }} />

                <TextField
                    size="small"
                    placeholder="Search emails..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start">
                                <Search />
                            </InputAdornment>
                        ),
                    }}
                    sx={{ width: 300 }}
                />
            </Box>

            {loading && <LinearProgress sx={{ mb: 2 }} />}

            {/* Email List */}
            <Card>
                {emails.length === 0 ? (
                    <Box sx={{ p: 8, textAlign: 'center' }}>
                        <Typography variant="h6" color="text.secondary">
                            No emails found
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            Add an email account in settings to start receiving emails
                        </Typography>
                    </Box>
                ) : (
                    emails.map((email) => (
                        <Box
                            key={email.id}
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                p: 1.5,
                                borderBottom: '1px solid',
                                borderColor: 'divider',
                                bgcolor: email.is_read ? 'transparent' : 'action.hover',
                                cursor: 'pointer',
                                '&:hover': { bgcolor: 'action.selected' },
                            }}
                        >
                            <Checkbox
                                checked={selected.includes(email.id)}
                                onChange={() => handleSelect(email.id)}
                                onClick={(e) => e.stopPropagation()}
                            />

                            <IconButton size="small" sx={{ mr: 1 }}>
                                <StarBorder fontSize="small" />
                            </IconButton>

                            <Box
                                sx={{ flex: 1, display: 'flex', gap: 2, alignItems: 'center' }}
                                onClick={() => navigate(`/email/${email.id}`)}
                            >
                                <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}>
                                    {(email.from_name || email.from_email)?.charAt(0).toUpperCase()}
                                </Avatar>

                                <Box sx={{ width: 200 }}>
                                    <Typography
                                        variant="body2"
                                        fontWeight={email.is_read ? 400 : 600}
                                        noWrap
                                    >
                                        {email.from_name || email.from_email}
                                    </Typography>
                                </Box>

                                <Box sx={{ flex: 1 }}>
                                    <Typography
                                        variant="body2"
                                        fontWeight={email.is_read ? 400 : 600}
                                        noWrap
                                        sx={{ mb: 0.5 }}
                                    >
                                        {email.subject || 'No Subject'}
                                    </Typography>
                                    <Typography
                                        variant="body2"
                                        color="text.secondary"
                                        sx={{ 
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            display: '-webkit-box',
                                            WebkitLineClamp: 2,
                                            WebkitBoxOrient: 'vertical',
                                            lineHeight: 1.4
                                        }}
                                    >
                                        {email.body_text?.substring(0, 150) || 'No content preview available'}...
                                    </Typography>
                                </Box>

                                {email.is_processed && (
                                    <Chip
                                        label="Scraped"
                                        size="small"
                                        color="success"
                                        variant="outlined"
                                    />
                                )}

                                <Typography variant="caption" color="text.secondary" sx={{ width: 80, textAlign: 'right' }}>
                                    {format(new Date(email.received_date), 'MMM d')}
                                </Typography>
                                
                                <Tooltip title="Delete email">
                                    <IconButton 
                                        size="small" 
                                        onClick={(e) => deleteSingleEmail(email.id, e)}
                                        sx={{ 
                                            opacity: 0.6, 
                                            '&:hover': { 
                                                opacity: 1, 
                                                color: 'error.main' 
                                            } 
                                        }}
                                    >
                                        <Delete fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            </Box>
                        </Box>
                    ))
                )}
            </Card>

            {/* Pagination */}
            {totalPages > 1 && (
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                    <Pagination
                        count={totalPages}
                        page={page}
                        onChange={(e, p) => setPage(p)}
                        color="primary"
                    />
                </Box>
            )}

            {/* Real-time Notification Snackbar */}
            <Snackbar
                open={notification.open}
                autoHideDuration={6000}
                onClose={() => setNotification(prev => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setNotification(prev => ({ ...prev, open: false }))}
                    severity={notification.type}
                    icon={<Notifications />}
                    sx={{ width: '100%' }}
                >
                    {notification.message}
                </Alert>
            </Snackbar>

            {/* Confirmation Dialog */}
            <Dialog
                open={confirmDialog.open}
                onClose={() => setConfirmDialog({ open: false, title: '', message: '', onConfirm: null })}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>{confirmDialog.title}</DialogTitle>
                <DialogContent>
                    <Typography>{confirmDialog.message}</Typography>
                </DialogContent>
                <DialogActions>
                    <Button 
                        onClick={() => setConfirmDialog({ open: false, title: '', message: '', onConfirm: null })}
                        color="inherit"
                        disabled={operationLoading}
                    >
                        Cancel
                    </Button>
                    <Button 
                        onClick={confirmDialog.onConfirm}
                        color="error"
                        variant="contained"
                        autoFocus
                        disabled={operationLoading}
                    >
                        {operationLoading ? 'Deleting...' : 'Delete'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}