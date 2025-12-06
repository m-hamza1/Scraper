// frontend/src/pages/EmailView.jsx
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box, Card, CardContent, Typography, Chip, Avatar, IconButton,
    Divider, Grid, LinearProgress, Paper, Button, Dialog, DialogTitle, 
    DialogContent, DialogActions, CardActions
} from '@mui/material';
import {
    ArrowBack, Star, Reply, Forward, Delete, Person, Business,
    Phone, Email as EmailIcon, Link, LocationOn, Attachment as AttachmentIcon,
    PictureAsPdf, Image as ImageIcon, Download, Visibility, Close, Psychology
} from '@mui/icons-material';
import { format } from 'date-fns';
import api from '../services/api';
import toast from 'react-hot-toast';

export default function EmailView() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [email, setEmail] = useState(null);
    const [loading, setLoading] = useState(true);
    const [extracting, setExtracting] = useState(false);
    const [previewDialog, setPreviewDialog] = useState({ open: false, attachment: null, type: null });

    useEffect(() => {
        const fetchEmail = async () => {
            try {
                const response = await api.get(`/emails/${id}`);
                setEmail(response.data);
            } catch (error) {
                console.error('Error:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchEmail();
    }, [id]);

    if (loading) return <LinearProgress />;
    if (!email) return <Typography>Email not found</Typography>;

    // Group extracted data by type
    const groupedData = email.extractedData?.reduce((acc, item) => {
        if (!acc[item.data_type]) acc[item.data_type] = [];
        acc[item.data_type].push(item);
        return acc;
    }, {}) || {};

    const getIcon = (type) => {
        switch (type) {
            case 'contact': return <Person />;
            case 'company': return <Business />;
            case 'financial': return <EmailIcon />;
            case 'location': return <LocationOn />;
            case 'social': return <Link />;
            default: return <EmailIcon />;
        }
    };

    const handleAttachmentView = (attachment) => {
        const isPDF = attachment.mime_type?.includes('pdf');
        const isImage = attachment.mime_type?.startsWith('image/');
        
        if (isPDF || isImage) {
            setPreviewDialog({
                open: true,
                attachment,
                type: isPDF ? 'pdf' : 'image'
            });
        } else {
            handleAttachmentDownload(attachment);
        }
    };

    const handleAttachmentDownload = async (attachment) => {
        try {
            const response = await api.get(`/emails/${id}/attachments/${attachment.id}`, {
                responseType: 'blob'
            });
            
            const blob = new Blob([response.data], { type: attachment.mime_type });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = attachment.filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            console.error('Error downloading attachment:', err);
        }
    };

    const getAttachmentIcon = (mimeType) => {
        if (mimeType?.includes('pdf')) return <PictureAsPdf color="error" />;
        if (mimeType?.startsWith('image/')) return <ImageIcon color="primary" />;
        return <AttachmentIcon />;
    };

    const formatFileSize = (bytes) => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    const extractEmailData = async () => {
        try {
            setExtracting(true);
            const response = await api.post(`/emails/${id}/extract`);
            
            if (response.data.extracted) {
                toast.success('Email data extracted successfully!');
                // Refresh email data to show new extracted data
                fetchEmail();
            } else {
                toast.info(response.data.message || 'No data extracted from this email');
            }
        } catch (error) {
            console.error('Extract error:', error);
            toast.error(error.response?.data?.details || 'Failed to extract data');
        } finally {
            setExtracting(false);
        }
    };

    return (
        <Box>
            {/* Header */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
                <IconButton onClick={() => navigate(-1)}>
                    <ArrowBack />
                </IconButton>
                <Typography variant="h5" sx={{ flex: 1 }}>
                    {email.subject}
                </Typography>
                <Button
                    variant="contained"
                    startIcon={<Psychology />}
                    onClick={extractEmailData}
                    disabled={extracting}
                    color="secondary"
                    sx={{ mr: 1 }}
                >
                    {extracting ? 'Extracting...' : 'Extract Data'}
                </Button>
                <IconButton><Star /></IconButton>
                <IconButton><Reply /></IconButton>
                <IconButton><Forward /></IconButton>
                <IconButton color="error"><Delete /></IconButton>
            </Box>

            <Grid container spacing={3}>
                {/* Email Content */}
                <Grid item xs={12} md={8}>
                    <Card>
                        <CardContent>
                            {/* Sender Info */}
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
                                <Avatar sx={{ width: 48, height: 48, bgcolor: 'primary.main' }}>
                                    {(email.from_name || email.from_email)?.charAt(0).toUpperCase()}
                                </Avatar>
                                <Box sx={{ flex: 1 }}>
                                    <Typography variant="subtitle1" fontWeight={600}>
                                        {email.from_name || 'Unknown Sender'}
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                        {email.from_email}
                                    </Typography>
                                </Box>
                                <Typography variant="caption" color="text.secondary">
                                    {format(new Date(email.received_date), 'PPpp')}
                                </Typography>
                            </Box>

                            <Divider sx={{ my: 2 }} />

                            {/* Email Body */}
                            <Paper 
                                variant="outlined" 
                                sx={{ 
                                    p: 3, 
                                    minHeight: 300,
                                    backgroundColor: '#fafafa',
                                    '& a': { color: 'primary.main', textDecoration: 'underline' },
                                    '& img': { maxWidth: '100%', height: 'auto' },
                                    '& p': { marginBottom: 2 }
                                }}
                            >
                                {email.body_html ? (
                                    <div 
                                        dangerouslySetInnerHTML={{ __html: email.body_html }}
                                        style={{ lineHeight: 1.6 }}
                                    />
                                ) : (
                                    <Typography
                                        variant="body1"
                                        sx={{ 
                                            whiteSpace: 'pre-wrap',
                                            lineHeight: 1.8,
                                            fontSize: '1rem'
                                        }}
                                    >
                                        {email.body_text || 'No email content available.'}
                                    </Typography>
                                )}
                            </Paper>

                            {/* Attachments Section */}
                            {email.attachments && email.attachments.length > 0 && (
                                <Box sx={{ mt: 3 }}>
                                    <Typography variant="h6" gutterBottom>
                                        Attachments ({email.attachments.length})
                                    </Typography>
                                    <Grid container spacing={2}>
                                        {email.attachments.map((attachment, index) => (
                                            <Grid item xs={12} sm={6} md={4} key={index}>
                                                <Card variant="outlined" sx={{ height: '100%' }}>
                                                    <CardContent>
                                                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                                            {getAttachmentIcon(attachment.mime_type)}
                                                            <Typography variant="body2" sx={{ ml: 1, flexGrow: 1 }} noWrap>
                                                                {attachment.filename}
                                                            </Typography>
                                                        </Box>
                                                        <Typography variant="caption" color="text.secondary">
                                                            {attachment.mime_type}
                                                        </Typography>
                                                        <br />
                                                        <Typography variant="caption" color="text.secondary">
                                                            {formatFileSize(attachment.size)}
                                                        </Typography>
                                                    </CardContent>
                                                    <CardActions>
                                                        <Button
                                                            size="small"
                                                            startIcon={<Visibility />}
                                                            onClick={() => handleAttachmentView(attachment)}
                                                        >
                                                            View
                                                        </Button>
                                                        <Button
                                                            size="small"
                                                            startIcon={<Download />}
                                                            onClick={() => handleAttachmentDownload(attachment)}
                                                        >
                                                            Download
                                                        </Button>
                                                    </CardActions>
                                                </Card>
                                            </Grid>
                                        ))}
                                    </Grid>
                                </Box>
                            )}
                            
                            {/* Email Metadata */}
                            <Box sx={{ mt: 3, p: 2, backgroundColor: '#f5f5f5', borderRadius: 1 }}>
                                <Typography variant="subtitle2" gutterBottom>
                                    Email Details
                                </Typography>
                                <Grid container spacing={2}>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" color="text.secondary">
                                            Message ID:
                                        </Typography>
                                        <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
                                            {email.message_id}
                                        </Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" color="text.secondary">
                                            Folder:
                                        </Typography>
                                        <Typography variant="body2">
                                            {email.folder || 'INBOX'}
                                        </Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" color="text.secondary">
                                            Status:
                                        </Typography>
                                        <Typography variant="body2">
                                            {email.is_read ? 'Read' : 'Unread'}
                                        </Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                        <Typography variant="caption" color="text.secondary">
                                            Attachments:
                                        </Typography>
                                        <Typography variant="body2">
                                            {email.has_attachments ? 'Yes' : 'None'}
                                        </Typography>
                                    </Grid>
                                </Grid>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Extracted Data Panel */}
                <Grid item xs={12} md={4}>
                    <Card sx={{ position: 'sticky', top: 80 }}>
                        <CardContent>
                            <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                📊 Extracted Data
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                                Automatically scraped from this email
                            </Typography>

                            {Object.keys(groupedData).length === 0 ? (
                                <Typography color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                                    No data extracted
                                </Typography>
                            ) : (
                                Object.entries(groupedData).map(([type, items]) => (
                                    <Paper
                                        key={type}
                                        variant="outlined"
                                        sx={{ p: 2, mb: 2, bgcolor: 'action.hover' }}
                                    >
                                        <Typography
                                            variant="subtitle2"
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 1,
                                                mb: 1,
                                                textTransform: 'capitalize'
                                            }}
                                        >
                                            {getIcon(type)}
                                            {type}
                                        </Typography>
                                        {items.map((item, idx) => (
                                            <Box key={idx} sx={{ mb: 1 }}>
                                                <Typography variant="caption" color="text.secondary">
                                                    {item.field_name.replace(/_/g, ' ')}
                                                </Typography>
                                                <Typography variant="body2" fontWeight={500}>
                                                    {item.field_value}
                                                </Typography>
                                                <Chip
                                                    label={`${item.confidence_score}% confidence`}
                                                    size="small"
                                                    color={item.confidence_score >= 90 ? 'success' : 'warning'}
                                                    sx={{ mt: 0.5 }}
                                                />
                                            </Box>
                                        ))}
                                    </Paper>
                                ))
                            )}
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* Attachment Preview Dialog */}
            <Dialog
                open={previewDialog.open}
                onClose={() => setPreviewDialog({ open: false, attachment: null, type: null })}
                maxWidth="md"
                fullWidth
            >
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    {previewDialog.attachment?.filename}
                    <IconButton onClick={() => setPreviewDialog({ open: false, attachment: null, type: null })}>
                        <Close />
                    </IconButton>
                </DialogTitle>
                <DialogContent>
                    {previewDialog.type === 'pdf' && (
                        <Box sx={{ height: '600px', width: '100%' }}>
                            <Typography variant="body1" color="text.secondary" textAlign="center" sx={{ py: 4 }}>
                                PDF Preview - Click Download to view the full document
                            </Typography>
                            <Box sx={{ textAlign: 'center' }}>
                                <PictureAsPdf sx={{ fontSize: 120, color: 'text.secondary' }} />
                            </Box>
                        </Box>
                    )}
                    {previewDialog.type === 'image' && previewDialog.attachment && (
                        <Box sx={{ textAlign: 'center' }}>
                            <img
                                src={`${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5001'}/api/emails/${id}/attachments/${previewDialog.attachment.id}`}
                                alt={previewDialog.attachment.filename}
                                style={{
                                    maxWidth: '100%',
                                    maxHeight: '600px',
                                    objectFit: 'contain'
                                }}
                                onError={(e) => {
                                    e.target.style.display = 'none';
                                    e.target.nextSibling.style.display = 'block';
                                }}
                            />
                            <Box sx={{ display: 'none', py: 4 }}>
                                <Typography variant="body1" color="text.secondary">
                                    Could not load image preview
                                </Typography>
                            </Box>
                        </Box>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => handleAttachmentDownload(previewDialog.attachment)}>
                        Download
                    </Button>
                    <Button onClick={() => setPreviewDialog({ open: false, attachment: null, type: null })}>
                        Close
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}