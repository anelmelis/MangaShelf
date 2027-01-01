import pool from "../db.js";

export async function listUsers() {
    const result = await pool.query(
        `SELECT id, username, avatar, created_at
         FROM users
         ORDER BY id`
    );

    return result.rows;
}

export async function findUserById(id) {
    const result = await pool.query(
        `SELECT id, username, avatar, created_at
         FROM users
         WHERE id = $1`,
        [id]
    );

    return result.rows[0] ?? null;
}