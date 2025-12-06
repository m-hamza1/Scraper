// Minimal server without routes
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Simple test route
app.get('/api/test', (req, res) => {
    res.json({ message: 'Backend is running!' });
});

// Auth routes without database
app.post('/api/auth/register', async (req, res) => {
    res.status(500).json({ error: 'Database connection required' });
});

app.post('/api/auth/login', async (req, res) => {
    res.status(500).json({ error: 'Database connection required' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Test: http://localhost:${PORT}/api/test`);
});
