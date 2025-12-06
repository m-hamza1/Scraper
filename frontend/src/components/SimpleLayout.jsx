// Simple layout test without complex navigation
import React from 'react';
import { Outlet } from 'react-router-dom';
import { Box, AppBar, Toolbar, Typography } from '@mui/material';

const SimpleLayout = () => {
    console.log('SimpleLayout rendering...');
    
    return (
        <Box>
            <AppBar position="static">
                <Toolbar>
                    <Typography variant="h6">
                        Email Scraper - Debug Mode
                    </Typography>
                </Toolbar>
            </AppBar>
            
            <Box sx={{ p: 3 }}>
                <Outlet />
            </Box>
        </Box>
    );
};

export default SimpleLayout;