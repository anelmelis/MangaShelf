# MangaShelf

MangaShelf helps readers organize manga, manhwa and manhua, track the last chapter they read and rate each title.

## Team

- Anel Melis ([@anelmelis](https://github.com/anelmelis)) — team lead, frontend and Express integration
- Aziza Kenzhegali ([@Aziza-SE2527](https://github.com/Aziza-SE2527)) — manga model, controllers and ID validation

## Run locally

This project was developed using Node.js v26.15.1 and npm.

Check your installed versions:

```bash
node -v
npm -v
```

From the repository root, run these commands in a terminal.

```sh
cd server
npm ci
npm run dev
```

Open [MangaShelf](http://localhost:3000/) in your browser. Express serves the website and the API on the same port. The default port is `3000`. Set the `PORT` environment variable to use a different port.

For a normal start without automatic restarts, run `npm start` from the server folder.

The server keeps one shared reading list in memory. Refreshing the browser keeps your changes. Restarting the server restores the two initial titles, Solo Leveling and One Piece. In development mode, saving a server file can trigger a restart.

## API

All API responses use JSON except for a successful deletion, which has no response body.

| Method | Path | Request body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | None | 200 | 500 |
| GET | `/api/manga` | None | 200 | 400, 500 |
| GET | `/api/manga/:id` | None | 200 | 400, 404, 500 |
| POST | `/api/manga` | Title object | 201 | 400, 500 |
| PUT | `/api/manga/:id` | Title object | 200 | 400, 404, 500 |
| DELETE | `/api/manga/:id` | None | 204 | 400, 404, 500 |

Use the optional `search` query parameter to find titles containing a word or part of a word. The search ignores case. An empty result returns `200` and `[]`.

### Title object

Send `Content-Type: application/json` for POST and PUT. The server assigns the ID. Both methods require all five required fields. On PUT, omitted optional fields return to their defaults.

| Field | Required | Accepted values |
| --- | --- | --- |
| `title` | Yes | Non-empty string |
| `type` | Yes | Manga, Manhwa or Manhua |
| `genre` | Yes | Non-empty string |
| `chapter` | Yes | Integer greater than or equal to 0 |
| `status` | Yes | Reading, Planned, Completed or Dropped |
| `rating` | No | Number from 0 to 10, default 0 |
| `cover` | No | String with an image path or URL, default empty string |

### Example request

With the server running, open a second terminal and search the initial library. In Windows PowerShell, use `curl.exe` in place of `curl`.

```sh
curl "http://localhost:3000/api/manga?search=piece"
```

Expected response (200 OK)

```json
[
  {
    "id": 2,
    "title": "One Piece",
    "type": "Manga",
    "genre": "Adventure",
    "chapter": 100,
    "status": "Reading",
    "rating": 10,
    "cover": ""
  }
]
```



### Errors

- **400 Bad Request** — invalid JSON, invalid fields, a non-string search value or an ID that is not a positive integer. For example, `GET /api/manga/abc` returns `{"error":"ID must be a positive integer"}`.
- **404 Not Found** — a missing title or unknown API route. In the initial library, `GET /api/manga/9999` returns `{"error":"Manga not found"}`.
- **500 Internal Server Error** — an unexpected server error. The client receives a generic message.





## Project structure

| Folder / File | Description |
|---------------|-------------|
| `client/` | Frontend files |
| `client/images/` | Covers and banners |
| `server/` | Backend and dependencies |
| `server/src/` | Server source code |
| `src/app.js` | Express configuration |
| `src/server.js` | Server startup |
| `src/routes/` | API routes |
| `src/controllers/` | Request handling and validation |
| `src/models/` | Data storage and CRUD operations |
| `src/middleware/` | Logging and error handling |


