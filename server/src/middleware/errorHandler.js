export function notFound(req, res) {
    res.status(404).json({
        error: "Route not found"
    });
}

export function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }

    console.error(err);

    if (err.type === "entity.parse.failed") {
        return res.status(400).json({
            error: "Invalid JSON"
        });
    }

    if (err.code === "23503") {
        return res.status(400).json({
            error: "Referenced record does not exist"
        });
    }

    if (err.code === "23505") {
        return res.status(409).json({
            error: "Record already exists"
        });
    }

    if (["23514", "22001", "22003", "22P02"].includes(err.code)) {
        return res.status(400).json({
            error: "Invalid data"
        });
    }

    res.status(500).json({
        error: "Internal server error"
    });
}
