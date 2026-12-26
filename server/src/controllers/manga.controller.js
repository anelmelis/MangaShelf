import * as model from '../models/manga.model.js';

function validateData(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        return 'Invalid request body';
    }

    if (typeof data.title !== 'string' || !data.title.trim()) {
        return 'Title is required';
    }

    if (!['Manga', 'Manhwa', 'Manhua'].includes(data.type)) {
        return 'Invalid manga type';
    }

    if (typeof data.genre !== 'string' || !data.genre.trim()) {
        return 'Genre is required';
    }

    if (!Number.isInteger(data.chapter) || data.chapter < 0) {
        return 'Chapter must be a non-negative integer';
    }

    if (!['Reading', 'Completed', 'Planned','Dropped'].includes(data.status)) {
        return 'Invalid reading status';
    }

    if (data.rating !== undefined &&
        (typeof data.rating !== 'number' ||
         !Number.isFinite(data.rating) ||
         data.rating < 0 || data.rating > 10)) {
        return 'Rating must be between 0 and 10';
    }

    if (data.cover !== undefined && typeof data.cover !== 'string') {
        return 'Cover must be a string';
    }

    return null;
}

function prepareData(body) {
    return {
        title: body.title.trim(),
        type: body.type,
        genre: body.genre.trim(),
        chapter: body.chapter,
        status: body.status,
        rating: body.rating ?? 0,
        cover: body.cover ?? ''
    };
}

export function list(req, res) {
    const search = req.query.search ?? '';

    if (typeof search !== 'string') {
        return res.status(400).json({
            error: 'Search must be a string'
        });
    }

    res.status(200).json(model.findAll(search));
}

export function getOne(req, res) {
    const item = model.findById(req.mangaId);

    if (!item) {
        return res.status(404).json({
            error: 'Manga not found'
        });
    }

    res.status(200).json(item);
}

export function create(req, res) {
    const error = validateData(req.body);

    if (error) {
        return res.status(400).json({ error });
    }

    const item = model.createManga(prepareData(req.body));

    res.status(201).json(item);
}

export function update(req, res) {
    const error = validateData(req.body);

    if (error) {
        return res.status(400).json({ error });
    }

    const item = model.updateManga(
        req.mangaId,
        prepareData(req.body)
    );

    if (!item) {
        return res.status(404).json({
            error: 'Manga not found'
        });
    }

    res.status(200).json(item);
}

export function remove(req, res) {
    const deleted = model.deleteManga(req.mangaId);

    if (!deleted) {
        return res.status(404).json({
            error: 'Manga not found'
        });
    }

    res.status(204).end();
}