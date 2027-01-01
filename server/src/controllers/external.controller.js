export async function searchManga(req, res) {
    const { q, type = "" } = req.query;

    if (typeof q !== "string" || q.trim().length < 2) {
        return res.status(400).json({
            error: "Search must contain at least 2 characters"
        });
    }

    const languages = {
        Manga: ["ja"],
        Manhwa: ["ko"],
        Manhua: ["zh", "zh-hk"]
    };

    if (type !== "" && !Object.keys(languages).includes(type)) {
        return res.status(400).json({
            error: "Invalid manga type"
        });
    }

    try {
        const url = new URL("https://api.mangadex.org/manga");

        url.searchParams.set("title", q.trim());
        url.searchParams.set("limit", "20");
        url.searchParams.append("includes[]", "cover_art");
        url.searchParams.append("includes[]", "author");
        url.searchParams.append("contentRating[]", "safe");
        url.searchParams.append("contentRating[]", "suggestive");

        const selected = type
            ? languages[type]
            : ["ja", "ko", "zh", "zh-hk"];

        selected.forEach(language => {
            url.searchParams.append("originalLanguage[]", language);
        });

        const response = await fetch(url, {
            signal: AbortSignal.timeout(5000),
            headers: {
                "User-Agent": "MangaShelf/1.0"
            }
        });

        if (!response.ok) {
            throw new Error("External API failed");
        }

        const result = await response.json();

        const data = result.data.map(item => {
            const attributes = item.attributes;

            const cover = item.relationships.find(
                relation => relation.type === "cover_art"
            )?.attributes?.fileName;

            const author = item.relationships.find(
                relation => relation.type === "author"
            )?.attributes?.name;

            const genre = attributes.tags.find(
                tag => tag.attributes.group === "genre"
            )?.attributes?.name?.en;

            return {
                external_id: item.id,
                source: "mangadex",
                title: attributes.title.en ||
                    Object.values(attributes.title)[0],
                type: attributes.originalLanguage === "ko"
                    ? "Manhwa"
                    : attributes.originalLanguage === "ja"
                        ? "Manga"
                        : "Manhua",
                genre: genre || "Other",
                author: author || "",
                description: attributes.description.en || "",
                cover: cover
                    ? `https://uploads.mangadex.org/covers/${item.id}/${cover}.256.jpg`
                    : "",
                release_year: attributes.year,
                publication_status: attributes.status,
                source_url: `https://mangadex.org/title/${item.id}`
            };
        });

        res.status(200).json({
            data,
            total: result.total
        });

    } catch (error) {
        res.status(502).json({
            error: "External manga service is unavailable"
        });
    }
}
