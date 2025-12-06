// frontend/src/theme/theme.js
import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
    palette: {
        mode: 'light',
        primary: {
            main: '#1a73e8',
            light: '#4285f4',
            dark: '#1557b0',
            contrastText: '#ffffff',
        },
        secondary: {
            main: '#5f6368',
            light: '#80868b',
            dark: '#3c4043',
        },
        error: {
            main: '#d93025',
        },
        warning: {
            main: '#f9ab00',
        },
        success: {
            main: '#1e8e3e',
        },
        background: {
            default: '#ffffff',
            paper: '#ffffff',
        },
        text: {
            primary: '#202124',
            secondary: '#5f6368',
        },
        divider: '#e0e0e0',
    },
    typography: {
        fontFamily: '"Google Sans", "Roboto", "Arial", sans-serif',
        h1: {
            fontSize: '2rem',
            fontWeight: 400,
        },
        h2: {
            fontSize: '1.5rem',
            fontWeight: 400,
        },
        h3: {
            fontSize: '1.25rem',
            fontWeight: 500,
        },
        h6: {
            fontSize: '1rem',
            fontWeight: 500,
        },
        body1: {
            fontSize: '0.875rem',
        },
        body2: {
            fontSize: '0.75rem',
        },
    },
    shape: {
        borderRadius: 8,
    },
    components: {
        MuiButton: {
            styleOverrides: {
                root: {
                    textTransform: 'none',
                    borderRadius: 20,
                    padding: '8px 24px',
                    fontWeight: 500,
                },
                contained: {
                    boxShadow: 'none',
                    '&:hover': {
                        boxShadow: '0 1px 2px 0 rgba(60,64,67,0.3), 0 1px 3px 1px rgba(60,64,67,0.15)',
                    },
                },
            },
        },
        MuiCard: {
            styleOverrides: {
                root: {
                    boxShadow: '0 1px 2px 0 rgba(60,64,67,0.3), 0 1px 3px 1px rgba(60,64,67,0.15)',
                    border: '1px solid #e0e0e0',
                },
            },
        },
        MuiTextField: {
            styleOverrides: {
                root: {
                    '& .MuiOutlinedInput-root': {
                        borderRadius: 8,
                    },
                },
            },
        },
        MuiListItemButton: {
            styleOverrides: {
                root: {
                    borderRadius: '0 25px 25px 0',
                    marginRight: 12,
                    '&.Mui-selected': {
                        backgroundColor: '#c2e7ff',
                        '&:hover': {
                            backgroundColor: '#c2e7ff',
                        },
                    },
                },
            },
        },
    },
});