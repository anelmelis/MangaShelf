export function notFound(req, res) {
    res.status(404).json({
        error: 'Route not found'
    });
}

export function errorHandler(err, req, res, next) {
    console.error(err);

    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({
            error: 'Invalid JSON'
        });
    }

    res.status(500).json({
        error: 'Internal server error'
    });
}
