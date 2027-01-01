BEGIN;

INSERT INTO users (username, email)
VALUES ('Anel', 'anel@example.com'), ('Aziza', 'aziza@example.com')
ON CONFLICT (username) DO NOTHING;


WITH catalog (title, type, genre, cover) AS (
    VALUES
    ('Heaven Official’s Blessing', 'Manhua', 'Fantasy', '/images/6.webp'),
    ('Moriarty the Patriot', 'Manga', 'Mystery', '/images/8.webp'),
    ('Lesson of the Evil', 'Manga', 'Thriller', '/images/9.webp'),
    ('Unholy Blood', 'Manhwa', 'Supernatural', '/images/0.webp'),
    ('JoJo’s Bizarre Adventure', 'Manga', 'Adventure', '/images/16.png'),
    ('Horimiya', 'Manga', 'Romance', '/images/17.png'),
    ('Wind Breaker', 'Manhwa', 'Sports', '/images/21.png'),
    ('I Am the Fated Villain', 'Manhua', 'Fantasy', '/images/27.png'),
    ('Bastard', 'Manhwa', 'Thriller', '/images/12.webp'),
    ('Jujutsu Kaisen', 'Manga', 'Action', '/images/2.webp'),
    ('Bungo Stray Dogs', 'Manga', 'Mystery', '/images/gothic.webp'),
    ('Link Click', 'Manhua', 'Mystery', '/images/1.jpg'),
    ('Berserk', 'Manga', 'Fantasy', '/images/3.png'),
    ('Omniscient Reader’s Viewpoint', 'Manhwa', 'Fantasy', '/images/4.webp'),
    ('The Apothecary Diaries', 'Manga', 'Mystery', '/images/5.webp'),
    ('Sweet Home', 'Manhwa', 'Horror', '/images/7.webp'),
    ('Grandmaster of Demonic Cultivation', 'Manhua', 'Fantasy', '/images/10.webp'),
    ('Devilman', 'Manga', 'Horror', '/images/11.webp'),
    ('The Cross of Six', 'Manga', 'Thriller', '/images/13.webp'),
    ('Demon Slayer: Kimetsu no Yaiba', 'Manga', 'Action', '/images/14.jpg'),
    ('One Piece', 'Manga', 'Adventure', '/images/15.webp'),
    ('Chainsaw Man', 'Manga', 'Action', '/images/18.png'),
    ('Oshi no Ko', 'Manga', 'Drama', '/images/19.png'),
    ('Killing Stalking', 'Manhwa', 'Thriller', '/images/20.png'),
    ('Pigpen', 'Manhwa', 'Horror', '/images/22.png'),
    ('Operation: True Love', 'Manhwa', 'Romance', '/images/23.png'),
    ('Sketch', 'Manhwa', 'Romance', '/images/24.png'),
    ('The Scum Villain’s Self-Saving System', 'Manhua', 'Fantasy', '/images/25.png'),
    ('Rise from the Rubble', 'Manhua', 'Action', '/images/26.png'),
    ('God’s Grace (Shen Ze)', 'Manhua', 'Drama', '/images/28.png'),
    ('Nan Hao & Shang Feng', 'Manhua', 'Comedy', '/images/29.png')
)

INSERT INTO manga (title, type, genre, cover, source)
SELECT c.title, c.type, c.genre, c.cover, 'local'
FROM catalog AS c
WHERE NOT EXISTS (
    SELECT 1 FROM manga AS m
    WHERE m.source = 'local' AND (m.cover = c.cover OR m.title = c.title)
);


WITH progress (username, title, chapter, status, rating) AS (
    VALUES
    ('Anel', 'Bungo Stray Dogs', 105, 'Reading', 10),
    ('Anel', 'Link Click', 12, 'Reading', 10),
    ('Anel', 'Heaven Official’s Blessing', 101, 'Completed', 10),
    ('Anel', 'Jujutsu Kaisen', 0, 'Planned', NULL),
    ('Anel', 'The Apothecary Diaries', 42, 'Reading', 9),
    ('Aziza', 'Berserk', 250, 'Reading', 10),
    ('Aziza', 'Sweet Home', 140, 'Completed', 9),
    ('Aziza', 'Bastard', 94, 'Completed', 10),
    ('Aziza', 'Devilman', 8, 'Dropped', 7),
    ('Aziza', 'Unholy Blood', 0, 'Planned', NULL)
)

INSERT INTO library (user_id, manga_id, chapter, status, rating)
SELECT u.id, m.id, p.chapter, p.status, p.rating
FROM progress AS p
JOIN users AS u ON u.username = p.username
JOIN manga AS m ON m.title = p.title AND m.source = 'local'
ON CONFLICT (user_id, manga_id) DO NOTHING;

COMMIT;

SELECT (SELECT COUNT(*) FROM users) AS users,
       (SELECT COUNT(*) FROM manga) AS manga,
       (SELECT COUNT(*) FROM library) AS library;





