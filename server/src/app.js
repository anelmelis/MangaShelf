import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { logger } from './middleware/logger.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import mangaRoutes from './routes/manga.routes.js';
import externalRoutes from "./routes/external.routes.js";
import userRoutes from "./routes/user.routes.js";
import libraryRoutes from "./routes/library.routes.js";

const app = express();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientPath = path.resolve(__dirname, '../../client');

app.use(logger);
app.use(express.json());

app.get('/api/health', (req, res) => {
    res.json({ message: 'MangaShelf API is running' });
});

app.use('/api/manga', mangaRoutes);
app.use("/api/external", externalRoutes);
app.use("/api/users", userRoutes);
app.use("/api/library", libraryRoutes);

app.use(express.static(clientPath));

app.use((req, res, next) => {
    if (
        /^\/api(\/|$)/i.test(req.path) ||
        !['GET', 'HEAD'].includes(req.method) ||
        !req.get('accept')?.includes('text/html')
    ) {
        return next();
    }

    res.status(404).sendFile(
        path.join(clientPath, '404.html')
    );
});

app.use(notFound);
app.use(errorHandler);

export default app;
