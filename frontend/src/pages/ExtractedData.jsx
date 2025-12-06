// Extracted Data page
// frontend/src/pages/ExtractedData.jsx
import React, { useState, useEffect } from 'react';
import {
    Box,
    Paper,
    Typography,
    Tabs,
    Tab,
    CircularProgress
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { dataAPI } from '../services/api';
import toast from 'react-hot-toast';

export default function ExtractedData() {
    const [tabValue, setTabValue] = useState(0);
    const [loading, setLoading] = useState(false);
    const [extractedData, setExtractedData] = useState([]);

    const columns = [
        { field: 'id', headerName: 'ID', width: 70 },
        { field: 'data_type', headerName: 'Type', width: 130 },
        { field: 'field_name', headerName: 'Field', width: 200 },
        { field: 'field_value', headerName: 'Value', width: 300, flex: 1 },
        { field: 'confidence_score', headerName: 'Confidence', width: 120 },
        { field: 'created_at', headerName: 'Extracted At', width: 180 }
    ];

    useEffect(() => {
        fetchData();
    }, [tabValue]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const response = await dataAPI.getExtractedData();
            setExtractedData(response.data);
        } catch (error) {
            toast.error('Failed to load extracted data');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Box>
            <Typography variant="h4" gutterBottom>
                Extracted Data
            </Typography>

            <Paper sx={{ mt: 3 }}>
                <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)}>
                    <Tab label="All Data" />
                    <Tab label="Names" />
                    <Tab label="Emails" />
                    <Tab label="Phones" />
                    <Tab label="Addresses" />
                </Tabs>

                <Box sx={{ p: 2, height: 600 }}>
                    {loading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                            <CircularProgress />
                        </Box>
                    ) : (
                        <DataGrid
                            rows={extractedData}
                            columns={columns}
                            pageSize={10}
                            rowsPerPageOptions={[10, 25, 50]}
                            checkboxSelection
                            disableSelectionOnClick
                        />
                    )}
                </Box>
            </Paper>
        </Box>
    );
}
