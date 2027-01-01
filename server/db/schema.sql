CREATE TABLE users (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(150) NOT NULL UNIQUE,
    avatar TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE manga (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    external_id INTEGER,
    source VARCHAR(30) NOT NULL DEFAULT 'local',
    title VARCHAR(255) NOT NULL,
    type VARCHAR(20) NOT NULL,
    genre TEXT NOT NULL,
    author TEXT,
    description TEXT,
    cover TEXT,
    total_chapters INTEGER,
    release_year INTEGER,
    publication_status VARCHAR(30),
    external_rating DECIMAL(4,2),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CHECK (type IN ('Manga', 'Manhwa', 'Manhua')),
    CHECK (total_chapters >= 0),
    CHECK (external_rating BETWEEN 0 AND 10),

    UNIQUE (source, external_id)
);

CREATE TABLE library (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL,
    manga_id INTEGER NOT NULL,
    chapter INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'Planned',
    rating DECIMAL(3,1),
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    FOREIGN KEY (manga_id)
        REFERENCES manga(id)
        ON DELETE CASCADE,

    CHECK (chapter >= 0),
    CHECK (rating BETWEEN 0 AND 10),
    CHECK (status IN ('Reading', 'Planned', 'Dropped', 'Completed')),

    UNIQUE (user_id, manga_id)
);

