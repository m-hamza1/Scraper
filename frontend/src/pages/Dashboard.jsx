// frontend/src/pages/Dashboard.jsx
import React, { useState, useEffect } from 'react';
import {
    Box, Grid, Card, CardContent, Typography, LinearProgress,
    IconButton, Chip
} from '@mui/material';
import {
    Email, Contacts, Business, DataObject, TrendingUp, Refresh
} from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const StatCard = ({ title, value, icon, color, subtitle }) => (
    <Card sx={{ height: '100%' }}>
        <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                    <Typography color="text.secondary" variant="body2" gutterBottom>
                        {title}
                    </Typography>
                    <Typography variant="h4" component="div" sx={{ fontWeight: 500, mb: 1 }}>
                        {value}
                    </Typography>
                    {subtitle && (
                        <Typography variant="body2" color="text.secondary">
                            {subtitle}
                        </Typography>
                    )}
                </Box>
                <Box
                    sx={{
                        width: 48,
                        height: 48,
                        borderRadius: 2,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: `${color}.light`,
                        color: `${color}.main`,
                    }}
                >
                    {icon}
                </Box>
            </Box>
        </CardContent>
    </Card>
);

export default function Dashboard() {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [recentEmails, setRecentEmails] = useState([]);
    const { socket } = useAuth();

    const fetchStats = async () => {
        try {
            const response = await api.get('/data/stats');
            setStats(response.data);
        } catch (error) {
            console.error('Error fetching stats:', error);
            // Set default stats if API fails
            setStats({
                totalEmails: 0,
                unreadEmails: 0,
                emailAccounts: 0,
                contacts: 0
            });
        }
    };

    const fetchRecentEmails = async () => {
        try {
            const response = await api.get('/emails?limit=5');
            setRecentEmails(response.data.emails || []);
        } catch (error) {
            console.error('Error fetching emails:', error);
            setRecentEmails([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchStats();
        fetchRecentEmails();

        // Listen for new emails
        if (socket) {
            socket.on('new-email', (email) => {
                setRecentEmails(prev => [email, ...prev.slice(0, 4)]);
                fetchStats();
            });
        }

        return () => {
            if (socket) socket.off('new-email');
        };
    }, [socket]);

    if (loading) {
        return <LinearProgress />;
    }

    // Fallback stats if null
    const safeStats = stats || {
        totalEmails: 0,
        unreadEmails: 0,
        emailAccounts: 0,
        contacts: 0
    };

    return (
        <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Typography variant="h5" sx={{ fontWeight: 500 }}>
                    Dashboard
                </Typography>
                <IconButton onClick={() => { fetchStats(); fetchRecentEmails(); }}>
                    <Refresh />
                </IconButton>
            </Box>

            {/* Stats Cards */}
            <Grid container spacing={3} sx={{ mb: 4 }}>
                <Grid item xs={6} md={3}>
                    <StatCard
                        title="Total Emails"
                        value={safeStats.totalEmails}
                        icon={<Email />}
                        color="primary"
                        subtitle={`${stats?.unread_emails || 0} unread`}
                    />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <StatCard
                        title="Contacts"
                        value={stats?.total_contacts || 0}
                        icon={<Contacts />}
                        color="success"
                    />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <StatCard
                        title="Companies"
                        value={stats?.total_companies || 0}
                        icon={<Business />}
                        color="warning"
                    />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <StatCard
                        title="Extracted Data"
                        value={stats?.total_extracted || 0}
                        icon={<DataObject />}
                        color="info"
                    />
                </Grid>
            </Grid>

            {/* Recent Emails */}
            <Card>
                <CardContent>
                    <Typography variant="h6" gutterBottom>
                        Recent Emails
                    </Typography>
                    {recentEmails.length === 0 ? (
                        <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                            No emails yet. Add an email account to start scraping!
                        </Typography>
                    ) : (
                        <Box>
                            {recentEmails.map((email) => (
                                <Box
                                    key={email.id}
                                    sx={{
                                        p: 2,
                                        borderBottom: '1px solid',
                                        borderColor: 'divider',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 2,
                                        cursor: 'pointer',
                                        '&:hover': { bgcolor: 'action.hover' },
                                        '&:last-child': { borderBottom: 'none' }
                                    }}
                                >
                                    <Box sx={{ flex: 1 }}>
                                        <Typography variant="body1" fontWeight={email.is_read ? 400 : 600}>
                                            {email.from_name || email.from_email}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary" noWrap>
                                            {email.subject}
                                        </Typography>
                                    </Box>
                                    {!email.is_read && (
                                        <Chip label="New" size="small" color="primary" />
                                    )}
                                    <Typography variant="caption" color="text.secondary">
                                        {new Date(email.received_date).toLocaleDateString()}
                                    </Typography>
                                </Box>
                            ))}
                        </Box>
                    )}
                </CardContent>
            </Card>
        </Box>
    );
}