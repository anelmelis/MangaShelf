import pool from "../db.js";

const libraryFields = `
    l.id,
    l.user_id,
    l.manga_id,
    l.chapter,
    l.status,
    l.rating,
    l.updated_at,
    m.title,
    m.type,
    m.genre,
    m.cover,
    m.author,
    m.description,
    m.source,
    m.external_id,
    m.total_chapters,
    m.release_year,
    m.publication_status,
    m.external_rating
`;

export async function listLibrary(userId = null) {
    const result = await pool.query(
        `SELECT ${libraryFields}
         FROM library l
         JOIN manga m ON l.manga_id = m.id
         WHERE ($1::INTEGER IS NULL OR l.user_id = $1)
         ORDER BY l.id`,
        [userId]
    );

    return result.rows;
}

export async function findEntryById(id) {
    const result = await pool.query(
        `SELECT ${libraryFields}
         FROM library l
         JOIN manga m ON l.manga_id = m.id
         WHERE l.id = $1`,
        [id]
    );

    return result.rows[0] ?? null;
}

export async function createEntry(data) {
    const result = await pool.query(
        `INSERT INTO library (
            user_id,
            manga_id,
            chapter,
            status,
            rating
         )
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [
            data.user_id,
            data.manga_id,
            data.chapter,
            data.status,
            data.rating
        ]
    );

    return result.rows[0];
}

export async function updateEntry(id, data) {
    const result = await pool.query(
        `UPDATE library
         SET chapter = $1,
             status = $2,
             rating = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $4
         RETURNING *`,
        [
            data.chapter,
            data.status,
            data.rating,
            id
        ]
    );

    return result.rows[0] ?? null;
}

export async function deleteEntry(id) {
    const result = await pool.query(
        `DELETE FROM library
         WHERE id = $1`,
        [id]
    );

    return result.rowCount > 0;
}