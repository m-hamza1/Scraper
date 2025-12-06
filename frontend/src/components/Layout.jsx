// frontend/src/components/Layout.jsx
import React, { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
    Box, Drawer, List, ListItemButton, ListItemIcon, ListItemText,
    AppBar, Toolbar, IconButton, Typography, Avatar, Menu, MenuItem,
    InputBase, Badge, Fab, Tooltip
} from '@mui/material';
import {
    Menu as MenuIcon, Search, Inbox, Dashboard, Contacts, Analytics,
    Settings, Logout, Add, Refresh, Mail, Psychology
} from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';

const drawerWidth = 256;

const menuItems = [
    { text: 'Dashboard', icon: <Dashboard />, path: '/' },
    { text: 'Inbox', icon: <Inbox />, path: '/inbox' },
    { text: 'Contacts', icon: <Contacts />, path: '/contacts' },
    { text: 'Extracted Data', icon: <Analytics />, path: '/extracted' },
    { text: 'Email Settings', icon: <Settings />, path: '/settings' },
    { text: 'AI Scraper', icon: <Psychology />, path: '/ai-settings' },
];

export default function Layout() {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [anchorEl, setAnchorEl] = useState(null);
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const drawer = (
        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            {/* Logo */}
            <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Mail sx={{ color: 'primary.main', fontSize: 32 }} />
                <Typography variant="h6" sx={{ fontWeight: 500, color: 'text.primary' }}>
                    Email Scraper
                </Typography>
            </Box>

            {/* Compose Button */}
            <Box sx={{ p: 2 }}>
                <Fab
                    variant="extended"
                    color="primary"
                    sx={{
                        boxShadow: '0 1px 2px 0 rgba(60,64,67,0.3), 0 1px 3px 1px rgba(60,64,67,0.15)',
                        backgroundColor: '#c2e7ff',
                        color: '#001d35',
                        '&:hover': { backgroundColor: '#a8d4f0' }
                    }}
                    onClick={() => navigate('/settings')}
                >
                    <Add sx={{ mr: 1 }} />
                    Add Account
                </Fab>
            </Box>

            {/* Navigation */}
            <List sx={{ flex: 1, px: 1 }}>
                {menuItems.map((item) => (
                    <ListItemButton
                        key={item.text}
                        selected={location.pathname === item.path}
                        onClick={() => navigate(item.path)}
                        sx={{ mb: 0.5 }}
                    >
                        <ListItemIcon sx={{ minWidth: 40, color: 'inherit' }}>
                            {item.icon}
                        </ListItemIcon>
                        <ListItemText
                            primary={item.text}
                            primaryTypographyProps={{ fontWeight: 500 }}
                        />
                    </ListItemButton>
                ))}
            </List>
        </Box>
    );

    return (
        <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
            {/* App Bar */}
            <AppBar
                position="fixed"
                elevation={0}
                sx={{
                    bgcolor: '#f6f8fc',
                    borderBottom: '1px solid #e0e0e0',
                    zIndex: (theme) => theme.zIndex.drawer + 1,
                }}
            >
                <Toolbar>
                    <IconButton
                        edge="start"
                        onClick={() => setMobileOpen(!mobileOpen)}
                        sx={{ mr: 2, display: { sm: 'none' } }}
                    >
                        <MenuIcon />
                    </IconButton>

                    {/* Search Bar */}
                    <Box
                        sx={{
                            flex: 1,
                            maxWidth: 720,
                            mx: 2,
                            bgcolor: '#eaf1fb',
                            borderRadius: 10,
                            display: 'flex',
                            alignItems: 'center',
                            px: 2,
                            py: 0.5,
                            '&:focus-within': {
                                bgcolor: '#fff',
                                boxShadow: '0 1px 1px 0 rgba(65,69,73,0.3), 0 1px 3px 1px rgba(65,69,73,0.15)',
                            }
                        }}
                    >
                        <Search sx={{ color: 'text.secondary', mr: 1 }} />
                        <InputBase
                            placeholder="Search in emails"
                            fullWidth
                            sx={{ fontSize: 16 }}
                        />
                    </Box>

                    <Box sx={{ flexGrow: 1 }} />

                    {/* User Menu */}
                    <Tooltip title={user?.name}>
                        <IconButton onClick={(e) => setAnchorEl(e.currentTarget)}>
                            <Avatar sx={{ bgcolor: 'primary.main', width: 32, height: 32 }}>
                                {user?.name?.charAt(0).toUpperCase()}
                            </Avatar>
                        </IconButton>
                    </Tooltip>
                    <Menu
                        anchorEl={anchorEl}
                        open={Boolean(anchorEl)}
                        onClose={() => setAnchorEl(null)}
                    >
                        <MenuItem onClick={() => { setAnchorEl(null); navigate('/settings'); }}>
                            <Settings sx={{ mr: 1 }} /> Settings
                        </MenuItem>
                        <MenuItem onClick={() => { logout(); navigate('/login'); }}>
                            <Logout sx={{ mr: 1 }} /> Logout
                        </MenuItem>
                    </Menu>
                </Toolbar>
            </AppBar>

            {/* Drawer */}
            <Box component="nav" sx={{ width: { sm: drawerWidth }, flexShrink: { sm: 0 } }}>
                <Drawer
                    variant="temporary"
                    open={mobileOpen}
                    onClose={() => setMobileOpen(false)}
                    ModalProps={{ keepMounted: true }}
                    sx={{
                        display: { xs: 'block', sm: 'none' },
                        '& .MuiDrawer-paper': { width: drawerWidth },
                    }}
                >
                    {drawer}
                </Drawer>
                <Drawer
                    variant="permanent"
                    sx={{
                        display: { xs: 'none', sm: 'block' },
                        '& .MuiDrawer-paper': {
                            width: drawerWidth,
                            border: 'none',
                            bgcolor: '#f6f8fc'
                        },
                    }}
                    open
                >
                    <Toolbar />
                    {drawer}
                </Drawer>
            </Box>

            {/* Main Content */}
            <Box
                component="main"
                sx={{
                    flexGrow: 1,
                    p: 3,
                    width: { sm: `calc(100% - ${drawerWidth}px)` },
                    bgcolor: '#f6f8fc',
                    minHeight: '100vh',
                }}
            >
                <Toolbar />
                <Outlet />
            </Box>
        </Box>
    );
}