const $ = id => document.getElementById(id);
const TYPES = ["Manga", "Manhwa", "Manhua"];
const STATUSES = ["Reading", "Planned", "Completed", "Dropped"];
const genres = new Set(["Action", "Adventure", "Comedy", "Drama", "Fantasy", "Horror", "Mystery", "Romance", "Sports", "Supernatural", "Thriller"]);
const PAGE_SIZE = 15;

const state = {
    view: "library", source: "local", profiles: [], profile: null,
    library: [], libraryReady: false, libraryError: "", profileError: "",
    tab: "All", type: "", genre: "", sort: "id", query: "", page: 1,
    total: 0, items: [], loading: false, catalogError: ""
};
let requestNumber = 0, libraryNumber = 0, detailNumber = 0, searchTimer, catalogRequest, editing, deleting;

function el(tag, css = "", text = "") {
    const node = document.createElement(tag);
    if (css) node.className = css;
    if (text !== "") node.textContent = String(text);
    return node;
}
function action(text, handler, css = "") {
    const b = el("button", css, text);
    b.type = "button";
    b.addEventListener("click", handler);
    return b;
}
function message(id, text = "") {
    $(id).textContent = text;
    $(id).hidden = !text;
}
function array(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.data)) return data.data;
    throw new Error("Unexpected API response.");
}
function normalize(value) {
    return String(value ?? "").trim().toLowerCase().replaceAll("’", "'");
}
function sameTitle(a, b) {
    return normalize(a.title) === normalize(b.title) && a.type === b.type;
}
function mangaId(item) {
    return Number(item.manga_id ?? item.id);
}
function activeProfile() {
    return state.profiles.find(p => Number(p.id) === state.profile);
}
function savedEntry(item) {
    return state.library.find(entry =>
        (item.id != null && mangaId(entry) === Number(item.id)) ||
        (item.external_id && entry.external_id === item.external_id && entry.source === item.source) ||
        sameTitle(entry, item)
    );
}
function params(values) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
        if (value !== "" && value != null) query.set(key, value);
    }
    const search = query.toString();
    return search ? "?" + search : "";
}
async function request(path, method = "GET", body, signal) {
    const response = await fetch(path, {
        method, signal,
        headers: body === undefined ? {} : {"Content-Type": "application/json"},
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    if (response.status === 204) return null;
    const data = await response.json().catch(() => null);
    if (!response.ok) {
        const error = new Error(data?.error || data?.message || "Request failed (" + response.status + ").");
        error.status = response.status;
        throw error;
    }
    if (data == null) throw new Error("Expected JSON from the server.");
    return data;
}
function options(select, values, selected) {
    select.replaceChildren(...values.map(([value, label]) => new Option(label, value)));
    if (values.some(([value]) => String(value) === String(selected))) {
        select.value = selected;
    }
}
function rememberGenres(items) {
    for (const item of items) if (item.genre) genres.add(item.genre);
}
function coverFrame(item) {
    const frame = el("span", "cover-frame");
    const fallback = el("span", "fallback", item.title || "Untitled");
    const cover = String(item.cover || "");
    if (/^\/images\/[\w.-]+$/i.test(cover) || /^https?:\/\//i.test(cover)) {
        const img = new Image();
        img.alt = item.title || "Title cover";
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        img.addEventListener("error", () => img.replaceWith(fallback), {once:true});
        img.src = cover;
        frame.append(img);
    } else {
        frame.append(fallback);
    }
    return frame;
}
function statusBadge(value) {
    return el("span", "state " + String(value || "").toLowerCase(), value || "Planned");
}
function detailButton(item, entry) {
    return () => openDetails(item, entry);
}
function makeCard(item) {
    const entry = state.view === "library" ? item : savedEntry(item);
    const card = el("article");
    const book = action("", detailButton(item, entry), "book");
    book.setAttribute("aria-label", "View " + item.title);
    const frame = coverFrame(item);
    frame.append(el("span", "cover-label", item.type || "Title"));
    book.append(frame);
    const body = el("div", "card-body");
    body.append(action(item.title, detailButton(item, entry), "name"));
    const meta = el("div", "meta");
    const genre = el("span", "genre", item.genre || "Other");
    genre.title = item.genre || "Other";
    meta.append(genre);
    if (entry?.rating != null && entry.rating !== "") {
        meta.append(el("span", "score", "★ " + Number(entry.rating).toFixed(1).replace(/\.0$/, "") + "/10"));
    }
    body.append(meta);
    if (entry) {
        const progress = el("div", "progress");
        progress.append(el("span", "", "Ch. " + (entry.chapter ?? 0)), statusBadge(entry.status));
        body.append(progress);
        const total = Number(item.total_chapters);
        if (total > 0) {
            const meter = el("div", "progressbar");
            const bar = el("span");
            bar.style.width = Math.max(0, Math.min(100, Number(entry.chapter) / total * 100)) + "%";
            meter.append(bar);
            body.append(meter);
        }
    }
    const actions = el("div", "actions");
    if (state.view === "library") {
        actions.append(action("Edit progress", () => openEditor(item, entry)),
            action("Remove", () => confirmRemove(entry), "remove"));
    } else {
        const add = action(entry ? "✓ In library" : "＋ Add to library",
            () => openEditor(item, entry), entry ? "saved" : "save-book");
        add.disabled = !state.profile || !state.libraryReady;
        actions.append(add);
    }
    body.append(actions);
    card.append(book, body);
    return card;
}
function clearFilters() {
    state.tab = "All";
    state.type = "";
    state.genre = "";
    state.sort = "id";
    state.page = 1;
    state.query = "";
    $("search").value = "";
}
function libraryVisible() {
    return state.library.filter(item =>
        (state.tab === "All" || item.status === state.tab) &&
        (!state.type || item.type === state.type) &&
        (!state.genre || item.genre === state.genre));
}
function renderShell() {
    const catalog = state.view === "catalog";
    const online = catalog && state.source === "online";
    const profile = activeProfile();
    $("mine").classList.toggle("active", !catalog);
    $("recs").classList.toggle("active", catalog);
    $("mine").setAttribute("aria-pressed", String(!catalog));
    $("recs").setAttribute("aria-pressed", String(catalog));
    $("local").classList.toggle("active", !online);
    $("online").classList.toggle("active", online);
    $("local").setAttribute("aria-pressed", String(!online));
    $("online").setAttribute("aria-pressed", String(online));
    $("catalog-source").hidden = !catalog;
    $("source-note").textContent = online ? "Search across MangaDex" : "Titles saved in MangaShelf";
    $("page-title").textContent = catalog ? "Recommendations" : "My Library";
    document.title = "MangaShelf · " + $("page-title").textContent;
    $("stats").textContent = catalog
        ? online ? "Manga, manhwa and manhua from MangaDex" : "Find your next story in the MangaShelf catalog"
        : profile ? profile.username + "  /  " + (state.libraryReady ? state.library.length + " titles" : "Personal library") : "Choose a reading profile";
    $("avatar").textContent = profile?.username?.[0]?.toUpperCase() || "?";
    $("profile").disabled = !state.profiles.length;
    $("add").disabled = !state.profile || !state.libraryReady;
    $("tabs").replaceChildren();
    for (const tab of ["All", ...(catalog ? TYPES : STATUSES)]) {
        const selected = catalog ? (state.type || "All") === tab : state.tab === tab;
        const b = action(tab, () => {
            if (catalog) state.type = tab === "All" ? "" : tab;
            else state.tab = tab;
            state.page = 1;
            refresh();
        }, selected ? "active" : "");
        b.setAttribute("aria-pressed", String(selected));
        if (!catalog && state.libraryReady) {
            b.append(el("small", "", state.library.filter(item => tab === "All" || item.status === tab).length));
        }
        $("tabs").append(b);
    }
    $("types").hidden = catalog;
    $("genres").hidden = online;
    $("sort").hidden = !catalog || online;
    options($("types"), [["", "All types"], ...TYPES.map(t => [t,t])], state.type);
    const availableGenres = [...genres].sort();
    options($("genres"), [["", "All genres"], ...availableGenres.map(g => [g,g])], state.genre);
    options($("choices"), availableGenres.map(g => [g,g]), "");
    $("sort").value = state.sort;
    const warning = state.profileError || state.libraryError;
    message("notice", catalog && warning ? warning + " You can still browse the catalog." : "");
}
function render() {
    renderShell();
    const catalog = state.view === "catalog";
    const online = catalog && state.source === "online";
    const visible = catalog ? state.items : libraryVisible();
    const problem = catalog ? state.catalogError : state.profileError || state.libraryError;
    message("error", problem);
    $("grid").setAttribute("aria-busy", String(state.loading));
    $("grid").replaceChildren(...visible.map(makeCard));
    const browse = !catalog && !visible.length && !problem;
    const needsSearch = online && state.query.length < 2;
    $("empty").hidden = state.loading || !!problem || visible.length > 0;
    $("empty-title").textContent = needsSearch ? "Search the online catalog"
        : browse && !state.library.length ? "Your shelf is empty" : "No matching titles";
    $("empty-text").textContent = needsSearch ? "Enter at least two characters to find a title on MangaDex."
        : browse && !state.library.length ? "Discover a story and add it to your collection."
        : "Try another search or clear the selected filters.";
    $("reset").textContent = needsSearch ? "Search titles" : browse && !state.library.length ? "Browse recommendations" : "Clear filters";
    $("reset").onclick = () => {
        if (needsSearch) $("search").focus();
        else if (browse && !state.library.length) navigate("catalog");
        else { clearFilters(); refresh(); }
    };
    $("result-count").textContent = state.loading ? "Loading titles…" : problem ? ""
        : catalog ? needsSearch ? "" : visible.length + " shown · " + state.total + " found"
        : visible.length + (visible.length === 1 ? " title" : " titles");
    const pages = Math.max(1, Math.ceil(state.total / PAGE_SIZE));
    $("pagination").hidden = !catalog || online || pages <= 1 || !!problem;
    $("page-number").textContent = "Page " + state.page + " of " + pages;
    $("prev").disabled = state.loading || state.page <= 1;
    $("next").disabled = state.loading || state.page >= pages;
}
async function loadLibrary() {
    const serial = ++libraryNumber;
    const id = state.profile;
    state.library = [];
    state.libraryReady = false;
    state.libraryError = "";
    if (!id) { render(); return; }
    if (state.view === "library") state.loading = true;
    render();
    try {
        const data = await request("/api/library" + params({user_id:id}));
        if (serial !== libraryNumber) return;
        state.library = array(data);
        rememberGenres(state.library);
        state.libraryReady = true;
    } catch (error) {
        if (serial !== libraryNumber) return;
        state.libraryError = "Library API: " + error.message;
    } finally {
        if (serial === libraryNumber) {
            if (state.view === "library") state.loading = false;
            render();
        }
    }
}
async function loadProfiles() {
    state.profileError = "";
    try {
        const data = await request("/api/users");
        state.profiles = array(data).filter(p => Number.isSafeInteger(Number(p.id)) && p.username);
        if (!state.profiles.length) throw new Error("No profiles found. Run the database seed first.");
        let remembered;
        try { remembered = Number(localStorage.getItem("mangashelf-profile")); } catch {}
        const profile = state.profiles.find(p => Number(p.id) === remembered) ||
            state.profiles.find(p => p.username.toLowerCase() === "anel") || state.profiles[0];
        state.profile = Number(profile.id);
        options($("profile"), state.profiles.map(p => [String(p.id), p.username]), String(state.profile));
        await loadLibrary();
    } catch (error) {
        state.profile = null;
        state.profileError = "Profiles API: " + error.message;
        state.library = [];
        state.libraryReady = false;
        options($("profile"), [["", "Profiles"]], "");
        navigate("catalog");
    }
}
async function refresh() {
    clearTimeout(searchTimer);
    const serial = ++requestNumber;
    catalogRequest?.abort();
    catalogRequest = null;
    state.catalogError = "";
    if (state.view === "library") {
        state.loading = false;
        render();
        return;
    }
    if (state.source === "online" && state.query.length < 2) {
        state.items = []; state.total = 0; state.loading = false;
        render();
        return;
    }
    const controller = new AbortController();
    catalogRequest = controller;
    state.loading = true;
    render();
    try {
        const online = state.source === "online";
        const url = online
            ? "/api/external/search" + params({q:state.query, type:state.type})
            : "/api/manga" + params({search:state.query,type:state.type,genre:state.genre,sort:state.sort,page:state.page,limit:PAGE_SIZE});
        const result = await request(url, "GET", undefined, controller.signal);
        if (serial !== requestNumber) return;
        state.items = array(result);
        state.total = Number(result.total ?? state.items.length);
        if (!online) rememberGenres(state.items);
    } catch (error) {
        if (serial !== requestNumber || error.name === "AbortError") return;
        state.items = [];
        state.total = 0;
        state.catalogError = (state.source === "online" ? "Online search: " : "Catalog API: ") + error.message;
    } finally {
        if (serial === requestNumber) {
            state.loading = false;
            render();
        }
    }
}
function navigate(view, keepSearch = false) {
    clearTimeout(searchTimer);
    state.view = view;
    state.source = "local";
    state.items = [];
    state.total = 0;
    state.catalogError = "";
    const query = keepSearch ? $("search").value.trim() : "";
    clearFilters();
    state.query = query;
    $("search").value = query;
    refresh();
}
async function openDetails(item, entry) {
    const serial = ++detailNumber;
    const panel = $("detail-content");
    panel.replaceChildren(el("p", "detail-kicker", "Loading title…"));
    const dialog = $("details");
    if (!dialog.open) dialog.showModal();
    let detail = item;
    const id = entry ? mangaId(entry) : Number(item.id);
    if (Number.isSafeInteger(id) && id > 0) {
        try { detail = {...item, ...await request("/api/manga/" + id)}; }
        catch { /* Keep the title already returned by the list API. */ }
    }
    if (!dialog.open || serial !== detailNumber) return;
    const layout = el("div", "detail-layout");
    layout.append(coverFrame(detail));
    const info = el("div", "detail-info");
    info.append(el("p", "detail-kicker", (detail.type || "Title") + " · " + (detail.genre || "Other")),
        el("h2", "", detail.title));
    const metadata = el("div", "detail-meta");
    for (const [label,value] of [
        ["Author",detail.author],
        ["First published",detail.release_year],
        ["Publication",detail.publication_status ? detail.publication_status[0].toUpperCase()+detail.publication_status.slice(1) : ""],
        ["Chapters",detail.total_chapters]
    ]) if (value != null && value !== "") metadata.append(el("div", "", label + ": " + value));
    if (entry) metadata.append(el("div", "", "Your progress: Chapter " + (entry.chapter ?? 0) + " · " + entry.status));
    info.append(metadata, el("p", "detail-description", detail.description || "No synopsis available for this title yet."));
    if (detail.source === "mangadex") {
        const credit = el("p", "detail-credit", "Catalog data from ");
        const link = el("a", "", "MangaDex");
        link.href = /^[0-9a-f-]{36}$/i.test(detail.external_id || "")
            ? "https://mangadex.org/title/" + detail.external_id : "https://mangadex.org/";
        link.target = "_blank"; link.rel = "noopener noreferrer";
        credit.append(link); info.append(credit);
    }
    const buttons = el("div", "detail-actions");
    const edit = action(entry ? "Edit progress" : "＋ Add to my library", () => {
        dialog.close();
        openEditor(detail, entry);
    }, "primary");
    edit.disabled = !state.profile || !state.libraryReady;
    buttons.append(edit);
    if (entry) buttons.append(action("Remove", () => { dialog.close(); confirmRemove(entry); }, "secondary"));
    info.append(buttons);
    layout.append(info);
    panel.replaceChildren(layout);
}
function openEditor(item = {}, entry = null) {
    if (!state.profile || !state.libraryReady) {
        message("error", "Select a working reading profile first.");
        return;
    }
    if ($("details").open) $("details").close();
    editing = {item,entry,userId:state.profile};
    const existing = !!item.title;
    $("heading").textContent = entry ? "Edit reading progress" : existing ? "Add to my library" : "Add title";
    $("editor-profile").textContent = "Saving to " + activeProfile().username + "’s library";
    $("title").value = item.title || "";
    $("kind").value = TYPES.includes(item.type) ? item.type : "Manga";
    $("genre").value = item.genre || "";
    $("cover").value = item.cover || "";
    $("title").readOnly = existing;
    $("kind").disabled = existing;
    $("genre").readOnly = existing;
    $("cover").readOnly = existing;
    $("cover-field").hidden = existing;
    $("status").value = entry?.status || "Planned";
    $("chapter").value = entry?.chapter ?? 0;
    $("rating").value = entry?.rating ?? "";
    message("formError");
    $("editor").showModal();
}
async function findExisting(item) {
    const data = await request("/api/manga" + params({search:item.title,limit:100,page:1,type:item.type}));
    return array(data).find(row =>
        (item.external_id && row.external_id === item.external_id && row.source === item.source) || sameTitle(row,item));
}
async function ensureManga(item) {
    if (Number.isSafeInteger(Number(item.id)) && Number(item.id) > 0) return Number(item.id);
    const existing = await findExisting(item);
    if (existing) return Number(existing.id);
    const body = {
        title:item.title, type:item.type, genre:item.genre, cover:item.cover || "",
        source:item.source === "mangadex" ? "mangadex" : "local",
        external_id:item.external_id ?? null, author:item.author ?? null,
        description:item.description ?? null, release_year:item.release_year ?? null,
        publication_status:item.publication_status ?? null
    };
    try {
        const newTitle = await request("/api/manga", "POST", body);
        return Number(newTitle.id);
    } catch (error) {
        if (error.status === 409) {
            const existing = await findExisting(item);
            if (existing) return Number(existing.id);
        }
        throw error;
    }
}
function confirmRemove(entry) {
    deleting = {entry, userId:state.profile};
    $("question").textContent = 'Remove “' + entry.title + '” and its reading progress from your library?';
    message("deleteError");
    $("confirm").showModal();
}
function setDialogBusy(dialog, busy) {
    dialog.querySelectorAll(".cancel").forEach(button => {button.disabled = busy;});
    dialog.dataset.busy = busy ? "true" : "false";
}
$("form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!editing || $("save").disabled) return;
    if (editing.userId !== state.profile) return message("formError", "The profile has changed. Open the form again.");
    const chapter = Number($("chapter").value);
    const rating = $("rating").value === "" ? null : Number($("rating").value);
    const progress = {chapter, status:$("status").value, rating};
    if (!Number.isInteger(chapter) || chapter < 0 || chapter > 2147483647 ||
        !STATUSES.includes(progress.status) ||
        (rating != null && (!Number.isFinite(rating) || rating < 0 || rating > 10))) {
        return message("formError", "Check the chapter, status and rating.");
    }
    const item = {...editing.item,
        title:$("title").value.trim(),type:$("kind").value,
        genre:$("genre").value.trim(),cover:$("cover").value.trim()
    };
    if (!item.title || !item.genre) return message("formError", "Title and genre are required.");
    $("save").disabled = true;
    setDialogBusy($("editor"), true);
    try {
        if (editing.entry) {
            await request("/api/library/" + editing.entry.id, "PUT", progress);
        } else {
            const manga_id = await ensureManga(item);
            if (state.library.some(entry => mangaId(entry) === manga_id)) {
                throw new Error("This title is already in your library.");
            }
            await request("/api/library", "POST", {user_id:editing.userId, manga_id, ...progress});
        }
        $("editor").close();
        navigate("library");
        await loadLibrary();
    } catch (error) {
        message("formError", error.status === 409 ? "This title is already saved. Refresh your library and try again." : error.message);
    } finally {
        $("save").disabled = false;
        setDialogBusy($("editor"), false);
    }
});
$("delete").onclick = async () => {
    if (!deleting || deleting.userId !== state.profile) return;
    $("delete").disabled = true;
    setDialogBusy($("confirm"), true);
    try {
        await request("/api/library/" + deleting.entry.id, "DELETE");
        $("confirm").close();
        await loadLibrary();
    } catch (error) { message("deleteError", error.message); }
    finally {
        $("delete").disabled = false;
        setDialogBusy($("confirm"), false);
    }
};
$("brand").onclick = $("mine").onclick = () => { navigate("library"); if (!state.libraryReady) loadProfiles(); };
$("recs").onclick = () => navigate("catalog");
$("local").onclick = () => { clearTimeout(searchTimer); state.source = "local"; state.genre = ""; state.page = 1; refresh(); };
$("online").onclick = () => { clearTimeout(searchTimer); state.source = "online"; state.genre = ""; state.page = 1; refresh(); if (!state.query) $("search").focus(); };
$("add").onclick = () => openEditor();
$("search").oninput = () => {
    clearTimeout(searchTimer);
    ++requestNumber;
    catalogRequest?.abort();
    state.query = $("search").value.trim();
    state.page = 1;
    if (state.view === "library") {
        state.view = "catalog";
        state.source = "local";
        state.tab = "All"; state.type = ""; state.genre = ""; state.sort = "id";
        state.items = []; state.total = 0;
    }
    state.loading = true;
    state.catalogError = "";
    render();
    searchTimer = setTimeout(refresh, 500);
};
$("types").onchange = () => { state.type = $("types").value; state.page = 1; refresh(); };
$("genres").onchange = () => { state.genre = $("genres").value; state.page = 1; refresh(); };
$("sort").onchange = () => { state.sort = $("sort").value; state.page = 1; refresh(); };
$("prev").onclick = () => { if (state.page > 1) { state.page--; refresh(); } };
$("next").onclick = () => { if (state.page < Math.ceil(state.total / PAGE_SIZE)) { state.page++; refresh(); } };
$("profile").onchange = () => {
    state.profile = Number($("profile").value);
    try { localStorage.setItem("mangashelf-profile", String(state.profile)); } catch {}
    navigate("library");
    loadLibrary();
};
document.querySelectorAll(".cancel").forEach(button => button.onclick = () => button.closest("dialog").close());
document.querySelectorAll("dialog").forEach(dialog => {
    dialog.addEventListener("cancel", event => { if (dialog.dataset.busy === "true") event.preventDefault(); });
});
options($("kind"), TYPES.map(v => [v,v]), "Manga");
options($("status"), STATUSES.map(v => [v,v]), "Planned");
state.loading = true;
render();
loadProfiles();
