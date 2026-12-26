import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { logger } from './middleware/logger.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import mangaRoutes from './routes/manga.routes.js';

const app = express();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientPath = path.resolve(__dirname, '../../client');

app.use(logger);
app.use(express.json());

app.get('/api/health', (req, res) => {
    res.json({ message: 'MangaShelf API is running' });
});

app.use('/api/manga', mangaRoutes);

app.use(express.static(clientPath));

app.use(notFound);
app.use(errorHandler);

export default app;
