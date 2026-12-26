import express from 'express';
import { logger } from './middleware/logger.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

const app = express();

app.use(logger);
app.use(express.json());

app.get('/api/health', (req, res) => {
    res.json({ message: 'MangaShelf API is running' });
});

app.use(notFound);
app.use(errorHandler);

export default app;
