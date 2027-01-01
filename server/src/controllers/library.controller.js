import * as model from "../models/library.model.js";

function validId(value) {
    return Number.isInteger(value) &&
        value > 0 &&
        value <= 2147483647;
}

function validateProgress(data) {
    if (!data ||
        typeof data !== "object" ||
        Array.isArray(data)) {
        return "Invalid request body";
    }

    if (!Number.isInteger(data.chapter) ||
        data.chapter < 0 ||
        data.chapter > 2147483647) {
        return "Chapter must be a non-negative integer";
    }

    const statuses = [
        "Reading",
        "Planned",
        "Completed",
        "Dropped"
    ];

    if (!statuses.includes(data.status)) {
        return "Invalid reading status";
    }

    if (data.rating !== undefined && data.rating !== null) {
        if (typeof data.rating !== "number" ||
            !Number.isFinite(data.rating) ||
            data.rating < 0 ||
            data.rating > 10 ||
            Math.abs(
                data.rating * 10 - Math.round(data.rating * 10)
            ) > 0.00000001) {
            return "Rating must be between 0 and 10 with at most one decimal place";
        }
    }

    return null;
}

export async function getLibrary(req, res) {
    let userId = null;

    if (req.query.user_id !== undefined) {
        if (typeof req.query.user_id !== "string" ||
            !/^\\d+$/.test(req.query.user_id)) {
            return res.status(400).json({
                error: "Invalid user ID"
            });
        }

        userId = Number(req.query.user_id);

        if (!validId(userId)) {
            return res.status(400).json({
                error: "Invalid user ID"
            });
        }
    }

    const library = await model.listLibrary(userId);

    res.status(200).json(library);
}

export async function getEntry(req, res) {
    const entry = await model.findEntryById(req.mangaId);

    if (!entry) {
        return res.status(404).json({
            error: "Library entry not found"
        });
    }

    res.status(200).json(entry);
}

export async function addEntry(req, res) {
    const error = validateProgress(req.body);

    if (error) {
        return res.status(400).json({ error });
    }

    const { user_id, manga_id, chapter, status, rating } = req.body;

    if (!validId(user_id) || !validId(manga_id)) {
        return res.status(400).json({
            error: "User ID and manga ID must be positive integers"
        });
    }

    const entry = await model.createEntry({
        user_id,
        manga_id,
        chapter,
        status,
        rating: rating ?? null
    });

    res.location(`/api/library/${entry.id}`);

    res.status(201).json(entry);
}

export async function editEntry(req, res) {
    const error = validateProgress(req.body);

    if (error) {
        return res.status(400).json({ error });
    }

    if ("user_id" in req.body || "manga_id" in req.body) {
        return res.status(400).json({
            error: "User ID and manga ID cannot be changed"
        });
    }

    const entry = await model.updateEntry(req.mangaId, {
        chapter: req.body.chapter,
        status: req.body.status,
        rating: req.body.rating ?? null
    });

    if (!entry) {
        return res.status(404).json({
            error: "Library entry not found"
        });
    }

    res.status(200).json(entry);
}

export async function removeEntry(req, res) {
    const deleted = await model.deleteEntry(req.mangaId);

    if (!deleted) {
        return res.status(404).json({
            error: "Library entry not found"
        });
    }

    res.status(204).end();
}