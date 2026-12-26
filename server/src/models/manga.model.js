const manga = [
    {
        id: 1,
        title: "Solo Leveling",
        type: "Manhwa",
        genre: "Action",
        chapter: 50,
        status: "Reading",
        rating: 9,
        cover: ""
    },
    {
        id: 2,
        title: "One Piece",
        type: "Manga",
        genre: "Adventure",
        chapter: 100,
        status: "Reading",
        rating: 10,
        cover: ""
    }
];

let nextId = 3;

export function findAll(search = "") {
    return manga.filter(item =>
        item.title.toLowerCase().includes(search.toLowerCase())
    );
}

export function findById(id) {
    return manga.find(item => item.id === id);
}

export function createManga(data) {
    const newManga = {
        ...data,
        id: nextId++
    };

    manga.push(newManga);

    return newManga;
}

export function updateManga(id, data) {
    const item = findById(id);

    if (!item) {
        return null;
    }

    Object.assign(item, data);

    return item;
}

export function deleteManga(id) {
    const index = manga.findIndex(item => item.id === id);

    if (index === -1) {
        return false;
    }

    manga.splice(index, 1);

    return true;
}