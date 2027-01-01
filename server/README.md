# MangaShelf server

The Express server serves the website and REST API on the same port. PostgreSQL stores the catalog, user profiles and reading progress, so data survives server restarts.

## Requirements

- Node.js 22 or newer (developed with v26.15.1) and npm
- PostgreSQL (tested with PostgreSQL 18)
- psql or pgAdmin for database setup
- Internet access for the MangaDex search feature

## Database setup

For a new installation, connect to PostgreSQL as an administrator, such as `postgres`. In pgAdmin, open the Query Tool for the existing `postgres` database and execute these statements individually. Replace the example password with a password of your choice.

```sql
CREATE ROLE mangashelf_user WITH LOGIN PASSWORD 'replace_me';
```

```sql
CREATE DATABASE mangashelf OWNER mangashelf_user;
```

If the role and database already exist, reuse them. Do not run the CREATE statements again.

From the repository root, move to the server folder:

```sh
cd server
```

Create the tables and load the initial data as the new database user:

```sh
psql -h localhost -p 5432 -U mangashelf_user -d mangashelf -v ON_ERROR_STOP=1 -f db/schema.sql
psql -h localhost -p 5432 -U mangashelf_user -d mangashelf -v ON_ERROR_STOP=1 -f db/seed.sql
```

If psql is not on PATH in Windows, use the installed executable, for example in PowerShell:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -h localhost -p 5432 -U mangashelf_user -d mangashelf -v ON_ERROR_STOP=1 -f db/schema.sql
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -h localhost -p 5432 -U mangashelf_user -d mangashelf -v ON_ERROR_STOP=1 -f db/seed.sql
```

Run the schema only when creating a new database. The seed creates two profiles (Anel and Aziza), 31 catalog titles and 10 initial library entries. Each profile has its own reading progress.

## Environment and startup

Copy `.env.example` to `.env` in the server folder:

```powershell
Copy-Item .env.example .env
```

Fill in the connection variables:

```env
PORT=3000
DATABASE_URL=postgresql://mangashelf_user:replace_me@localhost:5432/mangashelf
```

Use the actual password for your local database role, and URL-encode special characters in the password if necessary. Keep `.env` private and out of Git. MangaDex public search does not require an API key.

Install dependencies and start the server when you are in the `server` folder:

```sh
npm ci
npm run dev
```

On Windows, use `npm.cmd` if PowerShell blocks npm scripts. For a normal start, use `npm start`.

Open [MangaShelf](http://localhost:3000/) or [the health endpoint](http://localhost:3000/api/health). If you change `PORT`, use the corresponding port in your browser and in Postman.

## Database structure

| Table | Purpose | Keys |
| --- | --- | --- |
| `users` | Stores local reading profiles | Primary key `id`, unique `username` and `email` |
| `manga` | Stores the catalog and optional external metadata | Primary key `id`, unique pair `(source, external_id)` |
| `library` | Stores a user's chapter, status and rating for a title | Primary key `id`, foreign keys `user_id` and `manga_id`, unique pair `(user_id, manga_id)` |

The library table creates a many-to-many relationship between users and manga. Each user can save many titles, and each title can appear in more than one library. Deleting a user or catalog title also deletes its associated library entries through the foreign key cascade rules.

## REST API

The base URL is `http://localhost:3000`. All API responses use JSON except for successful deletions, which return HTTP 204 with no response body. Requests with a JSON body must include `Content-Type: application/json`.

| Method | Path | Parameters or body | Success | Common errors |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | — | 200 | 500 |
| GET | `/api/users` | — | 200 | 500 |
| GET | `/api/users/:id` | User ID | 200 | 400, 404, 500 |
| GET | `/api/manga` | Optional `search`, `type`, `genre`, `sort`, `page`, `limit` | 200 | 400, 500 |
| GET | `/api/manga/:id` | Manga ID | 200 | 400, 404, 500 |
| POST | `/api/manga` | Title object | 201 | 400, 409, 500 |
| PUT | `/api/manga/:id` | Manga ID and title object | 200 | 400, 404, 500 |
| DELETE | `/api/manga/:id` | Manga ID | 204 | 400, 404, 500 |
| GET | `/api/library` | Optional `user_id` | 200 | 400, 500 |
| GET | `/api/library/:id` | Library entry ID | 200 | 400, 404, 500 |
| POST | `/api/library` | User ID, manga ID and reading progress | 201 | 400, 409, 500 |
| PUT | `/api/library/:id` | Library entry ID and reading progress | 200 | 400, 404, 500 |
| DELETE | `/api/library/:id` | Library entry ID | 204 | 400, 404, 500 |
| GET | `/api/external/search` | Required `q`, optional `type` | 200 | 400, 502 |

The API uses status 400 for invalid data, including missing foreign key references, 404 for missing resources, 409 for duplicate entries, 500 for unexpected server errors and 502 if the external service fails or times out. Errors have the format `{"error":"message"}`. Successful POST requests include a `Location` header for the new resource.

### Catalog search and pagination

Examples:

```text
GET /api/manga?search=piece
GET /api/manga?type=Manhwa&sort=title
GET /api/manga?page=2&limit=5
```

Search is case-insensitive. The default page is 1, the default limit is 12 and the maximum limit is 100. The available sort values are `id`, `title` and `newest`.

The catalog list returns an object with `data`, `page`, `limit` and `total`. The total is the number of matching titles before pagination.

### Create or update a catalog title

Example request body for POST or PUT:

```json
{
  "title": "Example Manga",
  "type": "Manga",
  "genre": "Adventure",
  "cover": ""
}
```

The required fields are title, type and genre. Allowed types are Manga, Manhwa and Manhua. Cover is optional. POST can also accept source, external_id, author, description, release_year and publication_status. Local titles have source `local` by default. MangaDex titles use source `mangadex` and a UUID external ID. PUT updates the title, type, genre and cover.

### Personal library

The two profiles use the same catalog and keep separate entries. Profile switching is intended for the local application and does not implement login or authentication.

`GET /api/library?user_id=1` returns the entries for user 1, including title information joined from the manga table. Without a user ID, the endpoint returns all library entries.

Example POST body:

```json
{
  "user_id": 1,
  "manga_id": 21,
  "chapter": 100,
  "status": "Reading",
  "rating": 9.5
}
```

Use actual IDs from the users and manga endpoints. User and manga IDs must be positive integers. Chapter is a non-negative integer. Allowed statuses are Reading, Planned, Completed and Dropped. Rating is optional, can be null and ranges from 0 to 10 with up to one decimal place.

Example PUT body to update progress:

```json
{
  "chapter": 105,
  "status": "Reading",
  "rating": 10
}
```

Use the library entry's ID after `/api/library/` for GET, PUT and DELETE. The user and manga references of an existing entry cannot be changed through PUT. Removing a library entry leaves the catalog title intact.

### External manga search

```text
GET /api/external/search?q=spy
GET /api/external/search?q=solo&type=Manhwa
```

The server uses native fetch to call the public MangaDex API. The query must contain at least two characters. The response contains the normalized title data and total result count, with up to 20 results returned per request. The request has a five-second timeout. If MangaDex is unavailable, the server returns 502.

Online catalog data is provided by [MangaDex](https://mangadex.org/). The application uses its metadata and cover URLs for discovery and does not host manga chapters.

## API testing

Import [MangaShelf.postman_collection.json](postman/MangaShelf.postman_collection.json) into Postman. The collection uses the baseUrl variable and covers the routes, successful requests, invalid data, missing resources and duplicate library entries. Run it in order while the development server is running. The collection creates temporary records and deletes them at the end of a successful run.

## Server files

| Path | Purpose |
| --- | --- |
| `db/schema.sql` | Table definitions and constraints |
| `db/seed.sql` | Initial profiles, titles and reading progress |
| `src/db.js` | Shared PostgreSQL connection pool |
| `src/app.js` | Middleware, API routers and static frontend |
| `src/server.js` | Starts the HTTP server |
| `src/routes/` | HTTP methods and route paths |
| `src/controllers/` | Request validation and response handling |
| `src/models/` | Parameterized SQL queries |
| `src/middleware/` | Request logging, ID validation and error handling |
| `postman/` | API testing collection |
