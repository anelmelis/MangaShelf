export function validateId(req, res, next) {
    const id = Number(req.params.id);

    if (!/^[0-9]+$/.test(req.params.id) ||
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        id > 2147483647) {
        return res.status(400).json({
            error: "ID must be a positive integer"
        });
    }

    req.mangaId = id;
    next();
}
