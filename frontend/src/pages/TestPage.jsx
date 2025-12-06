// Test component to debug blank page
import React from 'react';
import { Box, Typography, Button } from '@mui/material';

const TestPage = () => {
    console.log('TestPage rendering...');
    
    const handleClick = () => {
        console.log('Button clicked!');
        alert('App is working!');
    };
    
    return (
        <Box sx={{ 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            justifyContent: 'center', 
            height: '100vh',
            gap: 2,
            p: 3 
        }}>
            <Typography variant="h3" color="primary" gutterBottom>
                Email Scraper - Test Page
            </Typography>
            <Typography variant="h6" color="text.secondary">
                If you can see this, React is working!
            </Typography>
            <Button 
                variant="contained" 
                size="large"
                onClick={handleClick}
            >
                Test Click
            </Button>
            <Typography variant="body2" color="text.secondary">
                Check browser console for debug logs
            </Typography>
        </Box>
    );
};

export default TestPage;