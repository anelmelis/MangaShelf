import * as model from "../models/manga.model.js";

function validateData(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        return "Invalid request body";
    }

    if (typeof data.title !== "string" ||
        !data.title.trim() ||
        data.title.trim().length > 255) {
        return "Invalid title";
    }

    if (!["Manga", "Manhwa", "Manhua"].includes(data.type)) {
        return "Invalid manga type";
    }

    if (typeof data.genre !== "string" || !data.genre.trim()) {
        return "Genre is required";
    }

    if (data.cover !== undefined && typeof data.cover !== "string") {
        return "Cover must be a string";
    }

    return null;
}

function prepareData(body) {
    return {
        title: body.title.trim(),
        type: body.type,
        genre: body.genre.trim(),
        cover: body.cover ?? ""
    };
}

export async function list(req, res) {
    const {
        search = "",
        type = "",
        genre = "",
        sort = "id"
    } = req.query;

    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 12);

    if (!Number.isSafeInteger(page) || page < 1 ||
        page > 2147483647 ||
        !Number.isSafeInteger(limit) || limit < 1 || limit > 100 ||
        Array.isArray(req.query.page) ||
        Array.isArray(req.query.limit)) {
        return res.status(400).json({
            error: "Invalid pagination parameters"
        });
    }

    if ([search, type, genre].some(value => typeof value !== "string")) {
        return res.status(400).json({
            error: "Invalid search parameters"
        });
    }

    if (type && !["Manga", "Manhwa", "Manhua"].includes(type)) {
        return res.status(400).json({
            error: "Invalid manga type"
        });
    }

    if (!["id", "title", "newest"].includes(sort)) {
        return res.status(400).json({
            error: "Invalid sorting parameter"
        });
    }

    const result = await model.findAll({
        search, type, genre, page, limit, sort
    });

    res.status(200).json(result);
}

export async function getOne(req, res) {
    const item = await model.findById(req.mangaId);

    if (!item) {
        return res.status(404).json({
            error: "Manga not found"
        });
    }

    res.status(200).json(item);
}




export async function create(req, res) {
    const error = validateData(req.body);

    if (error) {
        return res.status(400).json({ error });
    }

    const body = req.body;
    const source = body.source ?? "local";
    const externalId = body.external_id ?? null;

    const validUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (
        !["local", "mangadex"].includes(source) ||
        (source === "mangadex" &&
            (typeof externalId !== "string" || !validUuid.test(externalId))) ||
        (source === "local" && externalId !== null)
    ) {
        return res.status(400).json({
            error: "Invalid external source"
        });
    }

    for (const field of ["author", "description", "publication_status"]) {
        if (body[field] != null && typeof body[field] !== "string") {
            return res.status(400).json({
                error: `Invalid ${field}`
            });
        }
    }

    if (body.publication_status?.length > 30) {
        return res.status(400).json({
            error: "Invalid publication status"
        });
    }

    if (body.release_year != null &&
        (!Number.isInteger(body.release_year) ||
         body.release_year < 1 || body.release_year > 9999)) {
        return res.status(400).json({
            error: "Invalid release year"
        });
    }

    const item = await model.createManga({
        ...prepareData(body),
        source,
        external_id: externalId,
        author: body.author,
        description: body.description,
        release_year: body.release_year,
        publication_status: body.publication_status
    });

    res.location(`/api/manga/${item.id}`);
    res.status(201).json(item);
}



export async function update(req, res) {
    const error = validateData(req.body);

    if (error) {
        return res.status(400).json({ error });
    }

    const item = await model.updateManga(
        req.mangaId,
        prepareData(req.body)
    );

    if (!item) {
        return res.status(404).json({
            error: "Manga not found"
        });
    }

    res.status(200).json(item);
}

export async function remove(req, res) {
    const deleted = await model.deleteManga(req.mangaId);

    if (!deleted) {
        return res.status(404).json({
            error: "Manga not found"
        });
    }

    res.status(204).end();
}

