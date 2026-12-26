const $ = id => document.getElementById(id);
const api = '/api/manga';
const types = ['Manga', 'Manhwa', 'Manhua'];
const statuses = ['Reading', 'Planned', 'Dropped', 'Completed'];
const preview = location.protocol === 'file:';
let library = [], recommendations = false, tab = 'All', editingId, deletingId;
let requestNumber = 0;
let reader = 'Anel';
const normalize = value => value.trim().toLowerCase().replaceAll('’', "'");

function options(select, values) {
    const old = select.value;
    select.replaceChildren(...values.map(value => new Option(value, value)));
    if (values.includes(old)) select.value = old;
}
options($('types'), ['All types', ...types]);
options($('kind'), types);
options($('status'), statuses);

async function request(path = '', method = 'GET', body) {
    const response = await fetch(api + path, {
        method,
        headers: body ? {'Content-Type': 'application/json'} : {},
        body: body ? JSON.stringify(body) : undefined
    });
    if (response.status === 204) return null;
    const data = await response.json().catch(() => null);
    if (!response.ok) {
        throw new Error(response.status + ' — ' + (data?.error || data?.message || response.statusText));
    }
    if (!data) throw new Error('Expected JSON from the MangaShelf server.');
    return data;
}

function message(id, text = '') {
    $(id).textContent = text;
    $(id).hidden = !text;
}

function button(text, handler, css = '') {
    const b = document.createElement('button');
    b.textContent = text;
    b.className = css;
    b.onclick = handler;
    return b;
}

function line(left, right, css) {
    const row = document.createElement('div');
    row.className = 'meta';
    const span = document.createElement('span');
    span.className = css;
    span.textContent = right;
    row.append(left, span);
    return row;
}

// Resolve old built-in paths by title. Keep custom URLs and uploaded paths.
function coverFor(item) {
    const path = item.cover || '';
    if (path && !/^\/images\/(?:\d+|gothic)\.(?:webp|jpg|png)$/i.test(path)) return path;
    const match = catalog.find(x => normalize(x.title) === normalize(item.title || ''));
    return match?.cover || path;
}

function makeCard(item) {
    const card = document.createElement('article');
    const saved = recommendations ? library.find(x => normalize(x.title) === normalize(item.title)) : item;
    const open = () => edit(saved || item);
    const book = button('', open, 'book');
    const img = new Image();
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    const name = document.createElement('span');
    name.textContent = item.title;
    name.className = 'name';
    book.append(img, name);
    const placeholder = () => {
        const block = document.createElement('span');
        block.className = 'fallback';
        block.textContent = item.title;
        img.replaceWith(block);
    };
    const cover = coverFor(item);
    img.onerror = placeholder;
    if (cover && /^\/images\/[\w.-]+$/.test(cover)) img.src = '.' + cover;
    else if (cover && /^https?:\/\//i.test(cover)) img.src = cover;
    else placeholder();
    card.append(book, line(item.type + ' · ' + item.genre, saved?.rating ? '★ ' + saved.rating + '/10' : '', 'score'));
    const actions = document.createElement('div');
    actions.className = 'actions';
    if (recommendations) {
        actions.append(button(saved ? '✓ In library' : '＋ Add to library', open, 'status'));
    } else {
        card.append(line('Ch. ' + item.chapter, item.status, 'status'));
        const remove = button('Delete', () => {
            deletingId = item.id;
            $('question').textContent = 'Remove “' + item.title + '” and its reading progress?';
            message('deleteError');
            $('confirm').showModal();
        }, 'remove');
        remove.setAttribute('aria-label', 'Delete ' + item.title);
        actions.append(button('Edit', open), remove);
    }
    card.append(actions);
    return card;
}

function draw(results) {
    const source = recommendations ? catalog : library;
    const key = recommendations ? 'type' : 'status';
    const count = t => source.filter(x => t === 'All' || x[key] === t).length;
    $('stats').textContent = recommendations
        ? catalog.length + ' titles  ·  ' + types.map(t => count(t) + ' ' + t).join('  ·  ')
        : reader + '  /  ' + library.length + ' titles  ·  ' + count('Reading') + ' reading' + (preview ? '  ·  Preview' : '');
    $('tabs').replaceChildren();
    for (const t of ['All', ...(recommendations ? types : statuses)]) {
        const b = button(t, () => { tab = t; refresh(); }, tab === t ? 'active' : '');
        const n = document.createElement('small');
        n.textContent = count(t);
        b.append(n);
        $('tabs').append(b);
    }
    const genres = [...new Set(source.map(x => x.genre))].sort();
    options($('genres'), ['All genres', ...genres]);
    options($('choices'), [...new Set([...catalog, ...library].map(x => x.genre))].sort());
    const visible = results.filter(x =>
        (tab === 'All' || x[key] === tab) &&
        (recommendations || $('types').value === 'All types' || x.type === $('types').value) &&
        ($('genres').value === 'All genres' || x.genre === $('genres').value));
    $('grid').replaceChildren(...visible.map(makeCard));
    $('empty').hidden = visible.length > 0;
    const firstVisit = !recommendations && !library.length;
    $('empty').querySelector('p').textContent = firstVisit ? 'Your library is empty.' : 'No matching titles.';
    $('reset').textContent = firstVisit ? 'Browse recommendations' : 'Clear filters';
    $('reset').onclick = () => navigate(firstVisit || recommendations);
}

async function refresh(reload = false) {
    const serial = ++requestNumber;
    const query = $('search').value.trim();
    message('error');
    try {
        if (reload && !preview) {
            const data = await request();
            if (serial !== requestNumber) return;
            library = data;
        }
        let results = recommendations ? catalog : library;
        if (query) {
            results = !recommendations && !preview
                ? await request('?search=' + encodeURIComponent(query))
                : results.filter(x => normalize(x.title).includes(normalize(query)));
        }
        if (serial === requestNumber) draw(results);
    } catch (err) {
        if (serial === requestNumber) message('error', err.message);
    }
}

function navigate(discover, reload = false) {
    recommendations = discover;
    tab = 'All';
    $('search').value = '';
    $('types').selectedIndex = $('genres').selectedIndex = 0;
    $('types').hidden = discover;
    $('mine').classList.toggle('active', !discover);
    $('recs').classList.toggle('active', discover);
    const title = discover ? 'Recommendations' : 'My Library';
    document.querySelector('h1').textContent = title;
    document.title = 'MangaShelf · ' + title;
    refresh(reload);
}

async function edit(item = {}) {
    message('formError');
    editingId = item.id;
    if (editingId && !preview) {
        try { item = await request('/' + editingId); }
        catch (err) { await refresh(true); message('error', err.message); return; }
    }
    $('heading').textContent = editingId ? 'Edit title' : 'Add to my library';
    $('title').value = item.title || '';
    $('kind').value = item.type || 'Manga';
    $('genre').value = item.genre || '';
    $('status').value = item.status || 'Planned';
    $('chapter').value = item.chapter ?? 0;
    $('rating').value = item.rating ?? '';
    $('cover').value = coverFor(item);
    $('editor').showModal();
}

$('form').onsubmit = async event => {
    event.preventDefault();
    const item = {
        title: $('title').value.trim(), type: $('kind').value,
        genre: $('genre').value.trim(), status: $('status').value,
        chapter: Number($('chapter').value), rating: Number($('rating').value),
        cover: $('cover').value.trim()
    };
    if (library.some(x => x.id !== editingId && normalize(x.title) === normalize(item.title))) {
        return message('formError', 'This title is already in your library.');
    }
    $('save').disabled = true;
    try {
        if (preview) {
            if (editingId) Object.assign(library.find(x => x.id === editingId), item);
            else library.push({...item, id: Date.now()});
            savePreview();
        } else if (editingId) await request('/' + editingId, 'PUT', item);
        else await request('', 'POST', item);
        $('editor').close();
        navigate(false, true);
    } catch (err) { message('formError', err.message); }
    finally { $('save').disabled = false; }
};

$('delete').onclick = async () => {
    $('delete').disabled = true;
    try {
        if (preview) {
            library = library.filter(x => x.id !== deletingId);
            savePreview();
        } else await request('/' + deletingId, 'DELETE');
        $('confirm').close();
        await refresh(true);
    } catch (err) { message('deleteError', err.message); }
    finally { $('delete').disabled = false; }
};

function savePreview() {
    try { localStorage.setItem('MangaShelf-preview-v3-' + reader, JSON.stringify(library)); } catch {}
}
function loadPreview() {
    const picks = reader === 'Anel' ? [10, 3, 11, 9, 12] : [12, 13, 14, 16, 20];
    library = picks.map((i, j) => ({
        ...catalog[i], id: j + 1, chapter: [74,92,18,46,0][j],
        status: ['Reading','Completed','Reading','Dropped','Planned'][j],
        rating: [9,10,8,7,0][j]
    }));
    try { library = JSON.parse(localStorage.getItem('MangaShelf-preview-v3-' + reader)) || library; } catch {}
}
if (preview) {
    const profiles = document.createElement('select');
    profiles.setAttribute('aria-label', 'Preview reader');
    options(profiles, ['Anel', 'Reader 2']);
    $('profile').replaceWith(profiles);
    profiles.id = 'profile';
    profiles.onchange = () => {
        reader = profiles.value;
        loadPreview();
        navigate(recommendations);
    };
    loadPreview();
}
$('mine').onclick = () => navigate(false, true);
$('recs').onclick = () => navigate(true, true);
$('add').onclick = () => edit();
$('search').oninput = $('genres').onchange = $('types').onchange = () => refresh();
document.querySelectorAll('.cancel').forEach(b => b.onclick = () => b.closest('dialog').close());
navigate(false, true);
