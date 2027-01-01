import pool from "../db.js";

export async function findAll({
    search = "",
    type = "",
    genre = "",
    page = 1,
    limit = 12,
    sort = "id"
} = {}) {
    const offset = (page - 1) * limit;

    const orderBy =
        sort === "title" ? "title ASC, id ASC" :
        sort === "newest" ? "created_at DESC, id DESC" :
        "id ASC";

    const filters = `
        WHERE title ILIKE $1
        AND ($2 = '' OR type = $2)
        AND ($3 = '' OR genre = $3)
    `;

    const params = [`%${search}%`, type, genre];

    const result = await pool.query(
        `SELECT * FROM manga
         ${filters}
         ORDER BY ${orderBy}
         LIMIT $4 OFFSET $5`,
        [...params, limit, offset]
    );

    const count = await pool.query(
        `SELECT COUNT(*) FROM manga ${filters}`,
        params
    );

    return {
        data: result.rows,
        page,
        limit,
        total: Number(count.rows[0].count)
    };
}

export async function findById(id) {
    const result = await pool.query(
        "SELECT * FROM manga WHERE id = $1",
        [id]
    );

    return result.rows[0] ?? null;
}


export async function createManga(data) {
    const result = await pool.query(
        `INSERT INTO manga (
            title, type, genre, cover,
            source, external_id, author,
            description, release_year, publication_status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [
            data.title,
            data.type,
            data.genre,
            data.cover,
            data.source ?? "local",
            data.external_id ?? null,
            data.author ?? null,
            data.description ?? null,
            data.release_year ?? null,
            data.publication_status ?? null
        ]
    );

    return result.rows[0];
}



export async function updateManga(id, data) {
    const result = await pool.query(
        `UPDATE manga
         SET title = $1, type = $2, genre = $3, cover = $4
         WHERE id = $5
         RETURNING *`,
        [data.title, data.type, data.genre, data.cover, id]
    );

    return result.rows[0] ?? null;
}

export async function deleteManga(id) {
    const result = await pool.query(
        "DELETE FROM manga WHERE id = $1",
        [id]
    );

    return result.rowCount > 0;
}

