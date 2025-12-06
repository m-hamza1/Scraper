// Simple test dashboard without API calls
import React from 'react';
import { Box, Typography, Grid, Card, CardContent } from '@mui/material';

const SimpleDashboard = () => {
    console.log('SimpleDashboard rendering...');
    
    return (
        <Box sx={{ p: 3 }}>
            <Typography variant="h4" gutterBottom>
                Simple Dashboard Test
            </Typography>
            
            <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6">Test Card 1</Typography>
                            <Typography variant="body2" color="text.secondary">
                                This is a simple test card
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                
                <Grid item xs={12} md={6}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6">Test Card 2</Typography>
                            <Typography variant="body2" color="text.secondary">
                                Another test card
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>
            
            <Box sx={{ mt: 3, p: 2, bgcolor: 'success.light', borderRadius: 1 }}>
                <Typography variant="body1" color="success.dark">
                    ✅ Dashboard is rendering correctly!
                </Typography>
            </Box>
        </Box>
    );
};

export default SimpleDashboard;