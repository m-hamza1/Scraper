// frontend/src/pages/Contacts.jsx
import React, { useState, useEffect } from 'react';
import {
    Box, Card, Typography, TextField, InputAdornment, IconButton,
    Avatar, Chip, Button, Dialog, DialogTitle, DialogContent,
    DialogActions, Grid, LinearProgress
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import {
    Search, Add, Edit, Delete, Download, Person, Email, Phone, Business
} from '@mui/icons-material';
import api from '../services/api';
import toast from 'react-hot-toast';

export default function Contacts() {
    const [contacts, setContacts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [editDialog, setEditDialog] = useState(false);
    const [selectedContact, setSelectedContact] = useState(null);

    const fetchContacts = async () => {
        setLoading(true);
        try {
            const response = await api.get(`/data/contacts?search=${search}`);
            console.log('Contacts response:', response.data);
            setContacts(response.data.contacts || response.data || []);
        } catch (error) {
            console.error('Contacts error:', error);
            toast.error('Failed to fetch contacts: ' + (error.response?.data?.error || error.message));
            setContacts([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchContacts();
    }, [search]);

    const handleExport = async () => {
        try {
            const response = await api.get('/data/export?type=contacts&format=csv', {
                responseType: 'blob'
            });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'contacts.csv');
            document.body.appendChild(link);
            link.click();
            link.remove();
            toast.success('Contacts exported!');
        } catch (error) {
            toast.error('Export failed');
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('Delete this contact?')) {
            try {
                await api.delete(`/data/contacts/${id}`);
                fetchContacts();
                toast.success('Contact deleted');
            } catch (error) {
                toast.error('Delete failed');
            }
        }
    };

    const handleSave = async () => {
        try {
            await api.put(`/data/contacts/${selectedContact.id}`, selectedContact);
            setEditDialog(false);
            fetchContacts();
            toast.success('Contact updated');
        } catch (error) {
            toast.error('Update failed');
        }
    };

    const columns = [
        {
            field: 'name',
            headerName: 'Name',
            flex: 1,
            renderCell: (params) => (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}>
                        {params.value?.charAt(0) || '?'}
                    </Avatar>
                    {params.value || 'Unknown'}
                </Box>
            )
        },
        { field: 'email', headerName: 'Email', flex: 1 },
        { field: 'company', headerName: 'Company', flex: 1 },
        { field: 'phone', headerName: 'Phone', width: 150 },
        { field: 'position', headerName: 'Position', flex: 1 },
        {
            field: 'actions',
            headerName: 'Actions',
            width: 120,
            renderCell: (params) => (
                <Box>
                    <IconButton
                        size="small"
                        onClick={() => { setSelectedContact(params.row); setEditDialog(true); }}
                    >
                        <Edit fontSize="small" />
                    </IconButton>
                    <IconButton
                        size="small"
                        color="error"
                        onClick={() => handleDelete(params.row.id)}
                    >
                        <Delete fontSize="small" />
                    </IconButton>
                </Box>
            )
        }
    ];

    if (loading) return <LinearProgress />;

    return (
        <Box>
            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Typography variant="h5" sx={{ fontWeight: 500 }}>
                    Contacts ({contacts.length})
                </Typography>
                <Button
                    variant="outlined"
                    startIcon={<Download />}
                    onClick={handleExport}
                >
                    Export CSV
                </Button>
            </Box>

            {/* Search */}
            <TextField
                fullWidth
                placeholder="Search contacts..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ mb: 3 }}
                InputProps={{
                    startAdornment: (
                        <InputAdornment position="start">
                            <Search />
                        </InputAdornment>
                    ),
                }}
            />

            {/* Loading */}
            {loading && <LinearProgress sx={{ mb: 2 }} />}

            {/* Data Grid */}
            <Card sx={{ height: 600 }}>
                {!loading && contacts.length === 0 ? (
                    <Box sx={{ p: 4, textAlign: 'center' }}>
                        <Person sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
                        <Typography variant="h6" color="text.secondary" gutterBottom>
                            No contacts found
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            Contacts will be automatically extracted from your emails when you sync them.
                        </Typography>
                    </Box>
                ) : (
                    <DataGrid
                        rows={contacts}
                        columns={columns}
                        pageSize={10}
                        rowsPerPageOptions={[10, 25, 50]}
                        disableSelectionOnClick
                        loading={loading}
                        sx={{
                            border: 'none',
                            '& .MuiDataGrid-cell': { borderBottom: '1px solid #f0f0f0' }
                        }}
                    />
                )}
            </Card>

            {/* Edit Dialog */}
            <Dialog open={editDialog} onClose={() => setEditDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Edit Contact</DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ mt: 1 }}>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Name"
                                value={selectedContact?.name || ''}
                                onChange={(e) => setSelectedContact({ ...selectedContact, name: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Email"
                                value={selectedContact?.email || ''}
                                onChange={(e) => setSelectedContact({ ...selectedContact, email: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                fullWidth
                                label="Company"
                                value={selectedContact?.company || ''}
                                onChange={(e) => setSelectedContact({ ...selectedContact, company: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                fullWidth
                                label="Phone"
                                value={selectedContact?.phone || ''}
                                onChange={(e) => setSelectedContact({ ...selectedContact, phone: e.target.value })}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Position"
                                value={selectedContact?.position || ''}
                                onChange={(e) => setSelectedContact({ ...selectedContact, position: e.target.value })}
                            />
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setEditDialog(false)}>Cancel</Button>
                    <Button variant="contained" onClick={handleSave}>Save</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}