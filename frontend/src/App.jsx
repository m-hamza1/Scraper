// App component
// frontend/src/App.jsx
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { Toaster } from 'react-hot-toast';
import { theme } from './theme/theme';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import SimpleDashboard from './pages/SimpleDashboard';
import Inbox from './pages/Inbox';
import EmailView from './pages/EmailView';
import Contacts from './pages/Contacts';
import ExtractedData from './pages/ExtractedData';
import Settings from './pages/Settings';
import AISettings from './pages/AISettings';
import Layout from './components/Layout';
import SimpleLayout from './components/SimpleLayout';
import ErrorBoundary from './components/ErrorBoundary';
import TestPage from './pages/TestPage';

const ProtectedRoute = ({ children }) => {
    const { user, loading } = useAuth();

    if (loading) return null;
    if (!user) return <Navigate to="/login" />;

    return children;
};

function App() {
    return (
        <ErrorBoundary>
            <ThemeProvider theme={theme}>
                <CssBaseline />
                <Toaster position="top-right" />
                <AuthProvider>
                    <BrowserRouter>
                    <Routes>
                        <Route path="/test" element={<TestPage />} />
                        <Route path="/test-dashboard" element={<Dashboard />} />
                        <Route path="/login" element={<Login />} />
                        <Route path="/register" element={<Register />} />
                        <Route path="/" element={
                            <ProtectedRoute>
                                <Layout />
                            </ProtectedRoute>
                        }>
                            <Route index element={<Dashboard />} />
                            <Route path="inbox" element={<Inbox />} />
                            <Route path="email/:id" element={<EmailView />} />
                            <Route path="contacts" element={<Contacts />} />
                            <Route path="extracted" element={<ExtractedData />} />
                            <Route path="settings" element={<Settings />} />
                            <Route path="ai-settings" element={<AISettings />} />
                        </Route>
                    </Routes>
                </BrowserRouter>
            </AuthProvider>
        </ThemeProvider>
        </ErrorBoundary>
    );
}

export default App;