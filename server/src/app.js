import express from 'express';
import { logger } from './middleware/logger.js';

const app = express();

app.use(logger);
app.use(express.json());

app.get('/api/health', (req, res) => {
    res.json({ message: 'MangaShelf API is running' });
});

export default app;
