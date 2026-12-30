const mangayomiSources = [
    {
        "name": "SocialMediaGirls",
        "lang": "en",
        "baseUrl": "https://forums.socialmediagirls.com",
        "apiUrl": "",
        "iconUrl": "https://forums.socialmediagirls.com/data/assets/logo/favicon1.png",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.0.0",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/socialmediagirls.js",
    },
];

const FORUM = mangayomiSources[0].baseUrl;
const LOGO = mangayomiSources[0].iconUrl;
const LOGIN_HELP = "Per i contenuti riservati tocca «Accedi» nelle impostazioni di SocialMediaGirls.";
const LATEST = "/whats-new/posts/";
const TRENDING = "/trending-threads/";
const ORDER = "smg_forum_order";

// Le richieste dell'estensione rimangono sul forum. Un link nel testo di un
// messaggio non è un indirizzo da caricare con la sessione dell'utente.
function localPath(value) {
    let path = String(value || "").trim();
    if (path.startsWith(FORUM + "/")) path = path.slice(FORUM.length);
    if (!/^\/(?!\/)/.test(path) || /[\\\s\x00-\x1f]|(?:^|\/)(?:\.|%2e){1,2}(?:[/?#]|$)/i.test(path)) return "";
    return path.split("#")[0];
}

function threadPath(value) {
    const match = /^\/threads\/((?:[^/?#]+\.)?[1-9]\d*)(?:[/?]|$)/.exec(localPath(value));
    return match ? "/threads/" + match[1] + "/" : "";
}

function threadId(path) {
    const match = /([0-9]+)\/$/.exec(threadPath(path));
    return match ? match[1] : "";
}

function pageNumber(value) {
    if (value == null) return 1;
    if (!/^[1-9]\d{0,6}$/.test(String(value))) throw new Error("Numero di pagina non valido.");
    return Number(value);
}

function header(response, name) {
    const headers = response && response.headers || {};
    const key = Object.keys(headers).find(item => item.toLowerCase() === name);
    return key ? String(headers[key]) : "";
}

function element(root, selector) {
    // Il ponte mobile può restituire un elemento vuoto invece di null.
    const found = root && root.selectFirst(selector);
    return found && found.localName ? found : null;
}

function label(node) {
    return node ? String(node.text || "").replace(/\s+/g, " ").trim() : "";
}

function portrait(node) {
    const path = localPath(node && node.attr("src")).split("?")[0];
    return /^\/data\/avatars\/[a-z0-9\/_-]+\.(?:jpe?g|png|webp)$/i.test(path) ? FORUM + path : "";
}

function publicLink(value) {
    const path = localPath(value);
    const url = path ? FORUM + path : String(value || "").trim();
    if (!/^https:\/\/[a-z0-9.-]+(?:\/[^\s\\]*)?$/i.test(url)) return "";
    if (/[?&](?:_xfToken|tfa|access_token|auth_token)=/i.test(url)) return "";
    if (/^\/(?:login|register|logout|account)(?:[/?]|$)/i.test(path)) return "";
    return url;
}

function inlineVideo(value) {
    const path = localPath(value);
    return /^\/(?:attachments|data|media)\/[^?#]+\.(?:mp4|webm|m4v)$/i.test(path) ? FORUM + path : "";
}

function photo(value) {
    const path = localPath(value);
    return /^\/(?:attachments|data|media|proxy)\/[^?#]+\.(?:png|webp|jpe?g|gif)$/i.test(path) ? FORUM + path : "";
}

function forumDate(ms) {
    if (!ms) return "";
    const date = new Date(Number(ms));
    const months = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
    return date.getDate() + " " + months[date.getMonth()] + " " + date.getFullYear();
}

// Il motore dell'app raggruppa i risultati per selettore, non per posizione
// nel documento. Ripristina l'ordine prima di scartare i nodi annidati.
function orderedBlocks(body, selector, markup) {
    const offsets = new Map();
    const matches = [];
    for (const node of body.select(selector)) {
        const html = node.outerHtml;
        const at = html ? markup.indexOf(html, offsets.get(html) || 0) : -1;
        if (at < 0) continue;
        const end = at + html.length;
        offsets.set(html, end);
        matches.push({ at, end, node });
    }
    matches.sort((a, b) => a.at - b.at || b.end - a.end);
    return matches;
}

function shortTitle(url, title) {
    const host = url.split("/")[2];
    const name = String(title || "").trim();
    if (name && !/^https?:\/\//i.test(name) && !/^login\b/i.test(name)) return name.slice(0, 76);
    if (threadPath(url)) return threadPath(url).split("/")[2].replace(/\.\d+$/, "").replace(/-/g, " ").slice(0, 76);
    return (host + url.split(/[?#]/)[0].slice(8 + host.length)).slice(0, 72);
}

function episodeState(id, cursor) {
    if (!cursor) return { id, last: 1, ranges: [] };
    const invalid = new Error("Punto di ripresa della discussione non valido.");
    let state;
    try {
        state = JSON.parse(cursor);
    } catch (_) {
        throw invalid;
    }
    if (!state || state.id !== id || !Number.isInteger(state.last) || state.last < 1 ||
        state.last > 9999999 || !Array.isArray(state.ranges)) throw invalid;
    let previous = 0;
    for (const range of state.ranges) {
        if (!Array.isArray(range) || range.length !== 2 || !range.every(Number.isInteger) ||
            range[0] <= previous || range[0] > range[1] || range[1] > state.last) throw invalid;
        previous = range[1];
    }
    return { id, last: state.last, ranges: state.ranges };
}

function rememberPage(state, number) {
    const ranges = state.ranges.concat([[number, number]]).sort((a, b) => a[0] - b[0]);
    state.ranges = [];
    for (const range of ranges) {
        const previous = state.ranges[state.ranges.length - 1];
        if (previous && range[0] <= previous[1] + 1) previous[1] = Math.max(previous[1], range[1]);
        else state.ranges.push(range);
    }
}

function missingPage(state, oldest) {
    const ranges = state.ranges;
    if (!ranges.length) return oldest ? 1 : state.last;
    const first = ranges[0];
    const last = ranges[ranges.length - 1];
    if (oldest) return first[0] > 1 ? 1 : first[1] === state.last ? 0 : first[1] + 1;
    return last[1] < state.last ? state.last : last[0] - 1;
}

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client({ followRedirects: false, verifyCertificates: true });
        this.pending = new Map();
    }

    get supportsLatest() {
        return true;
    }

    hasApi(feature) {
        return typeof mangayomi !== "undefined" && mangayomi && typeof mangayomi.has === "function" &&
            mangayomi.has(feature) && !(typeof Mly !== "undefined" && Mly && Mly.runtime);
    }

    getHeaders() {
        return { Referer: FORUM + "/" };
    }

    getFilterList() {
        return [];
    }

    getSourcePreferences() {
        return [{
            key: ORDER,
            listPreference: {
                title: "Ordine di video e discussioni",
                summary: "La stessa scelta vale per i messaggi e per i video della discussione.",
                entries: ["Più recenti prima", "Più vecchi prima"],
                entryValues: ["newest", "oldest"],
                valueIndex: 0,
            },
        }];
    }

    oldestFirst() {
        try {
            const value = new SharedPreferences().get(ORDER);
            return value === "oldest" || String(value) === "1";
        } catch (_) {
            return false;
        }
    }

    get cache() {
        return this.hasApi("cache") && mangayomi.cache || null;
    }

    get progressive() {
        return this.hasApi("episodesAutoContinue") && this.hasApi("partialEpisodes") &&
            this.hasApi("episodeResume") && typeof mangayomi.episodeResume === "function";
    }

    supportsLogin() {
        return this.hasApi("login") && this.hasApi("webview");
    }

    getLoginFields() {
        // Nessun campo nativo per le credenziali, neanche sulle build 138–140.
        return [];
    }

    verification(path) {
        if (!this.supportsLogin()) return new Error("Completa l’accesso sul sito del forum e riprova.");
        return new Error("NEEDS_USER_VERIFICATION " + FORUM + path + " Completa il controllo sul forum e chiudi la pagina.");
    }

    async login() {
        // Chiamato solo da Accedi e una volta al ritorno dalla pagina ufficiale.
        // Il browser e Client condividono già la sessione: niente copie di cookie,
        // invio di password o controllo periodico in background.
        const home = await this.page("/", null, true);
        if (!home.signedIn || home.template !== "forum_list") throw this.verification("/login/");
        return { browserSession: true };
    }

    async logout() {
        this.pending.clear();
        if (this.cache) this.cache.clear();
    }

    async page(path, form, signingIn) {
        if (!form && this.pending.has(path)) return this.pending.get(path);
        const task = this.request(path, form, signingIn);
        if (form) return task;
        this.pending.set(path, task);
        try {
            return await task;
        } finally {
            this.pending.delete(path);
        }
    }

    async request(path, form, signingIn) {
        const cache = this.cache;
        const wait = "Il forum ha limitato le richieste. Riprova più tardi.";
        if (cache && cache.get("pause")) throw new Error(wait);
        const access = () => signingIn ? this.verification("/login/") : new Error(LOGIN_HELP);
        for (let hop = 0; hop <= 2; hop++) {
            const local = localPath(path);
            if (!local || !/^\/(?:$|threads\/|whats-new\/posts\/|trending-threads\/|search\/)/.test(local)) {
                throw new Error("Destinazione non valida per SocialMediaGirls.");
            }
            const headers = { Accept: "text/html,application/xhtml+xml", Referer: FORUM + "/" };
            let response;
            try {
                if (form && hop === 0 && /^\/search\/[a-z0-9_-]*\/?$/i.test(local)) {
                    headers["Content-Type"] = "application/x-www-form-urlencoded; charset=UTF-8";
                    headers.Origin = FORUM;
                    headers.Referer = FORUM + "/search/";
                    response = await this.client.post(FORUM + local, headers, form, 15000, { retry: false });
                } else {
                    response = await this.client.get(FORUM + local, headers, 15000, { retry: false });
                }
            } catch (error) {
                if (/NEEDS_USER_VERIFICATION/.test(String(error))) throw this.verification(signingIn ? "/login/" : "/");
                if (Number(error && (error.statusCode || error.status)) !== 429) {
                    throw new Error("Connessione a SocialMediaGirls non riuscita. Riprova.");
                }
                response = error.response || error;
            }
            const status = Number(response.statusCode || response.status);
            if (status === 429) {
                const retry = header(response, "retry-after");
                const ms = /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now();
                if (cache) cache.set("pause", "1", ms > 0 ? ms : 60000);
                throw new Error(wait);
            }
            if (status >= 300 && status < 400) {
                const target = localPath(header(response, "location"));
                if (/^\/login(?:[/?]|$)/.test(target)) throw access();
                if (/^\/captcha(?:[/?]|$)/.test(target)) throw this.verification("/captcha/");
                if (!target || target === local || hop === 2) throw new Error("Il forum non ha restituito una pagina valida.");
                path = target;
                continue;
            }
            if (!status || status >= 500) throw new Error("SocialMediaGirls non è disponibile. Riprova più tardi.");
            if (status === 404) throw new Error("La pagina non esiste più su SocialMediaGirls.");
            const root = new Document(String(response.body || "")).documentElement;
            const template = root.attr("data-template");
            const state = root.attr("data-logged-in");
            if (template === "captcha") throw this.verification("/captcha/");
            if (template === "login" || template === "login_two_step" || status === 401) throw access();
            if (status === 403) throw new Error("Il forum non consente di aprire questa pagina.");
            if (status >= 400 || template === "error") throw new Error("Il forum non ha accettato la richiesta.");
            if (!template || (state !== "true" && state !== "false") || (signingIn && template !== "forum_list")) {
                throw new Error("Pagina del forum non riconosciuta. Riprova più tardi.");
            }
            // Il selettore di Mangayomi richiede un elemento con un genitore.
            // Leggi i metadati su <html>, poi cerca dentro <body> senza riparsare la pagina.
            const body = root.children.find(child => child.localName === "body");
            if (!body) throw new Error("Pagina incompleta di SocialMediaGirls.");
            body.template = template;
            body.signedIn = state === "true";
            body.contentKey = root.attr("data-content-key");
            return body;
        }
    }

    // Le copertine non devono provocare un'apertura per ogni discussione.
    async getCover() {
        return null;
    }

    cards(root, home) {
        const list = [];
        const seen = new Set();
        const rows = home ? ".node--forum" : ".structItem--thread, .contentRow";
        const titles = home ? "a.node-extra-title" : '.structItem-title a[href*="/threads/"], .contentRow-title a[href*="/threads/"]';
        for (const row of root.select(rows)) {
            const title = element(row, titles);
            const link = threadPath(title && title.attr("href"));
            const id = threadId(link);
            if (!id || seen.has(id)) continue;
            const name = (home && title.attr("title")) || label(title);
            if (!name) continue;
            seen.add(id);
            const section = home && label(element(row, ".node-title a"));
            const avatar = element(row, ".structItem-iconContainer img, .node-extra-icon img, .contentRow-figure img");
            list.push({ name: section ? section + " · " + name : name, link, imageUrl: portrait(avatar) || LOGO });
        }
        return list;
    }

    nextPage(root, prefix) {
        const next = element(root, "a.pageNav-jump--next");
        const path = localPath(next && next.attr("href"));
        return path.startsWith(prefix) ? path : "";
    }

    async getPopular(page) {
        const n = pageNumber(page);
        const root = await this.page(TRENDING + (n === 1 ? "" : "?prefix_id=0&page=" + n));
        const list = this.cards(root, false);
        // Per gli ospiti le tendenze possono contenere il solo annuncio fissato.
        if (n === 1 && list.length <= 1 && !root.signedIn) return this.home();
        return { list, hasNextPage: !!list.length && !!this.nextPage(root, TRENDING) };
    }

    async home() {
        return { list: this.cards(await this.page("/"), true), hasNextPage: false };
    }

    async getLatestUpdates(page) {
        const n = pageNumber(page);
        const cache = this.cache;
        let first = n > 1 && cache && cache.get("latest");
        let root;
        if (!first || !/^\/whats-new\/posts\/\d+\/$/.test(first)) {
            root = await this.page(LATEST);
            const match = /^(\/whats-new\/posts\/\d+\/)page-2$/.exec(this.nextPage(root, LATEST));
            first = match && match[1];
            if (cache && first) cache.set("latest", first, 120000);
        }
        if (n > 1) {
            if (!first) return { list: [], hasNextPage: false };
            root = await this.page(first + "page-" + n);
        }
        const list = this.cards(root, false);
        return { list, hasNextPage: !!list.length && !!this.nextPage(root, LATEST) };
    }

    async search(query, page) {
        const q = String(query || "").trim();
        const n = pageNumber(page);
        const empty = { list: [], hasNextPage: false };
        if (!q) return n === 1 ? this.home() : empty;
        const link = threadPath(q);
        if (link) {
            if (n !== 1) return empty;
            const name = link.split("/")[2].replace(/\.\d+$/, "").replace(/-/g, " ");
            return { list: [{ name, link, imageUrl: LOGO }], hasNextPage: false };
        }
        if (/^(?:\w+:|\/)/.test(q)) throw new Error("Incolla il link di una discussione di SocialMediaGirls.");
        const pageForm = await this.page("/search/");
        if (!pageForm.signedIn) throw new Error(LOGIN_HELP);
        // Usa esclusivamente il modulo di ricerca restituito dal forum.
        // Non riprodurre campi di accesso né inviare il modulo su altri domini.
        let results = null;
        for (const form of pageForm.select("form")) {
            const target = localPath(form.attr("action"));
            if (!/^\/search\/[a-z0-9_-]*\/?$/i.test(target) || String(form.attr("method")).toLowerCase() !== "post") continue;
            const fields = Array.from(form.select("input"));
            if (!fields.some(field => field.attr("name") === "keywords")) continue;
            if (fields.some(field => field.attr("type") === "password")) continue;
            const body = ["keywords=" + encodeURIComponent(q)];
            for (const field of fields) {
                const key = field.attr("name");
                if (field.attr("type") !== "hidden" || (key !== "_xfToken" && key !== "search_type")) continue;
                body.push(encodeURIComponent(key) + "=" + encodeURIComponent(field.attr("value") || ""));
            }
            results = await this.page(target, body.join("&"));
            break;
        }
        if (!results) throw new Error("Il forum non ha mostrato un modulo di ricerca utilizzabile.");
        if (n > 1) {
            const next = this.nextPage(results, "/search/");
            if (!/^\/search\/\d+\//.test(next)) return empty;
            const path = next.replace(/(\/page-|[?&]page=)2(?=\?|&|$)/, (_, prefix) => prefix + n);
            if (path === next && n !== 2) return empty;
            results = await this.page(path);
        }
        const list = this.cards(results, false);
        return { list, hasNextPage: !!list.length && !!this.nextPage(results, "/search/") };
    }

    async thread(url, number) {
        const link = threadPath(url);
        if (!link) throw new Error("Indirizzo della discussione non valido.");
        const root = await this.page(link + (number === 1 ? "" : "page-" + number));
        if (root.template !== "thread_view") throw new Error("Discussione non disponibile.");
        const current = Number(label(element(root, ".pageNav-page--current")));
        if ((current && current !== number) || (root.contentKey && root.contentKey !== "thread-" + threadId(link))) {
            throw new Error("Il forum ha restituito una pagina diversa. Aggiorna la discussione.");
        }
        const posts = [];
        const seen = new Set();
        const episodes = new Map();
        for (const article of root.select("article.message--post")) {
            const id = /^(?:js-)?post-([1-9]\d*)$/.exec(article.attr("id") || article.attr("data-content"));
            const body = element(article, "article.message-body .bbWrapper");
            if (!id || seen.has(id[1]) || !body) continue;
            seen.add(id[1]);
            const time = element(article, "time.u-dt");
            const stamp = time && time.attr("data-timestamp");
            const dateUpload = /^\d{9,10}$/.test(stamp) ? String(Number(stamp) * 1000) : "";
            const blocks = this.blocks(body, episodes, dateUpload, number);
            if (!blocks.length) continue;
            posts.push({
                id: id[1], author: article.attr("data-author") || label(element(article, ".message-name .username")),
                avatar: portrait(element(article, ".message-avatar img")), date: forumDate(dateUpload), dateUpload,
                url: FORUM + "/posts/" + id[1] + "/", blocks,
                text: blocks.filter(b => b.type === "text").map(b => b.text).join("\n"),
            });
        }
        let last = number;
        for (const a of root.select("a.pageNavSimple-el--last, li.pageNav-page a, a.pageNav-jump--next")) {
            const path = localPath(a.attr("href"));
            const match = /\/page-([1-9]\d{0,6})(?:\?|$)/.exec(path);
            if (match && threadId(path) === threadId(link)) last = Math.max(last, Number(match[1]));
        }
        return {
            link, number, last, posts, signedIn: root.signedIn,
            name: label(element(root, "h1.p-title-value")) || "SocialMediaGirls",
            episodes: Array.from(episodes.values()),
        };
    }

    // Usa solo i blocchi mostrati dal forum. Nessuna richiesta per link,
    // contenuti nascosti, citazioni, lettori incorporati o allegati esterni.
    blocks(body, episodes, dateUpload, page) {
        const hidden = 'script, style, template, [hidden], [aria-hidden="true"], .is-hidden, .u-hidden, ' +
            ".bbCodeBlock--hide, .bbCodeBlock--hidden, .bbCodeSpoiler, .bbCodeInlineSpoiler, .bbCodeBlock--spoiler";
        const restricted = ".hlfg-hidden-content, .hlfg-login-link";
        const elements = hidden + ", " + restricted + ", .bbCodeBlock--quote, .bbCodeBlock--unfurl, a, video, audio, iframe, img.bbImage";
        const blocks = [];
        const markup = body.innerHtml;
        const native = this.hasApi("forumMedia");
        let end = 0;
        let hint = false;
        let inline = "";
        function flush() {
            const fragment = inline;
            inline = "";
            const html = fragment.replace(/<br\b[^>]*>|<\/(?:p|div|li|h[1-6])>/gi, "\n").replace(/<[^>]*>/g, "");
            const raw = html.includes("&") ? new Document("<div>" + html + "</div>").body.text : html;
            const value = raw.replace(/Click here to load [\w.-]+ media\.?/gi, "")
                .replace(/[ \t\u00a0]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
            if (value) blocks.push({ type: "text", text: value });
        }
        function add(block) {
            flush();
            blocks.push(block);
        }
        function video(url, title, preview) {
            let episode = episodes.get(url);
            if (!episode) {
                const position = Array.from(episodes.values()).filter(e => e.kind === "video").length + 1;
                const name = "Video " + position + " · Pagina " + page + " · " + (title || "SocialMediaGirls");
                episode = { id: url, name, url, dateUpload, kind: "video" };
                if (preview) episode.thumbnailUrl = preview;
                episodes.set(url, episode);
            }
            add({ type: "video", episodeId: episode.id, title: episode.name, url, thumbnailUrl: episode.thumbnailUrl });
        }
        for (const item of orderedBlocks(body, elements, markup)) {
            if (item.at < end) continue;
            inline += markup.slice(end, item.at);
            end = item.end;
            const node = item.node;
            const classes = node.className.split(/\s+/);
            if (node.hasAttr("hidden") || node.attr("aria-hidden") === "true" ||
                classes.some(c => /^(?:is-hidden|u-hidden|bbCode(?:Inline)?Spoiler|bbCodeBlock--(?:hidden|hide|spoiler))$/.test(c))) continue;
            if (classes.includes("hlfg-hidden-content") || classes.includes("hlfg-login-link") ||
                /^\/login(?:[/?]|$)/.test(localPath(node.attr("href")))) {
                if (!hint) add({ type: "text", text: LOGIN_HELP });
                hint = true;
                continue;
            }
            if (element(node, hidden + ", " + restricted)) continue;
            if (classes.includes("bbCodeBlock--quote")) {
                const quote = label(element(node, ".bbCodeBlock-expandContent") || node).replace(/Click to expand(?:\.{3}|…)\s*$/i, "").trim();
                if (quote) add({ type: "quote", text: quote, author: node.attr("data-quote") || "" });
            } else if (node.localName === "video") {
                const source = element(node, "source");
                const url = inlineVideo(node.attr("src") || (source && source.attr("src")));
                if (url) video(url, node.attr("title"), photo(node.attr("poster")));
            } else {
                const unfurl = classes.includes("bbCodeBlock--unfurl");
                const anchor = unfurl ? element(node, "a[href]") : node;
                if (!anchor || !["a", "img"].includes(anchor.localName)) continue;
                const url = publicLink(anchor.attr(anchor.localName === "a" ? "href" : "src"));
                if (!url) continue;
                const image = anchor.localName === "img" ? anchor : element(node, "img.bbImage");
                const preview = photo(image && image.attr("src"));
                const folder = /^https:\/\/gofile\.io\/d\/[A-Za-z0-9][A-Za-z0-9_-]{0,127}\/?$/.test(url);
                if (folder && native && this.hasApi("forumFolders")) {
                    const link = url.replace(/\/$/, "");
                    const name = "Apri cartella Gofile";
                    if (!episodes.has(link)) episodes.set(link, { id: link, name, url: link, kind: "folder", dateUpload });
                    add({ type: "folder", url: link, title: name });
                } else if (inlineVideo(url)) {
                    video(url, "SocialMediaGirls", preview);
                } else if (preview && native && this.hasApi("forumPreviews")) {
                    add({ type: "photo", url, thumbnailUrl: preview, title: "Apri foto" });
                } else {
                    const title = folder ? "Cartella Gofile" : shortTitle(url, label(anchor));
                    const inSentence = !unfurl && !folder && !image &&
                        /[^\s<>]/.test(inline.split(/<br\b[^>]*>|<\/p>/i).pop().replace(/<[^>]*>/g, "")) &&
                        /^\s*[^<\s]/.test(markup.slice(end));
                    if (inSentence) inline += title.replace(/&/g, "&amp;").replace(/</g, "&lt;");
                    else add({ type: "link", url, title });
                }
            }
        }
        inline += markup.slice(end);
        flush();
        return blocks;
    }

    // La cache resta in memoria, è separata per sorgente e viene svuotata
    // dall'app all'accesso. I post pubblici si riusano una volta sola.
    handOff(result) {
        const cache = this.cache;
        if (!cache) return;
        const id = threadId(result.link);
        cache.set("last:" + id, String(result.last), 15000);
        const key = "posts:" + id + ":" + result.number;
        cache.remove(key);
        if (result.signedIn) return;
        const data = JSON.stringify({ number: result.number, last: result.last, posts: result.posts });
        if (data.length < 100000) cache.set(key, data, 15000);
    }

    async discussionPage(link, number) {
        const key = "posts:" + threadId(link) + ":" + number;
        const value = this.cache && this.cache.get(key);
        if (value) {
            this.cache.remove(key);
            return JSON.parse(value);
        }
        return this.thread(link, number);
    }

    async getForumPosts(url, page, cursor) {
        if (!this.hasApi("forumPosts")) return null;
        const link = threadPath(url);
        if (!link) throw new Error("Indirizzo della discussione non valido.");
        const requested = pageNumber(page);
        const modern = this.hasApi("forumCursor");
        const newest = !this.oldestFirst();
        let current = requested;
        let last = 0;
        let result;
        if (cursor) {
            // La 138 incrementa sempre il numero richiesto, anche all'indietro.
            const legacy = !modern && /^smg:(\d{1,7}):(\d{1,7}):(\d{1,7})$/.exec(String(cursor));
            if (legacy) {
                if (Number(legacy[1]) === requested) {
                    current = pageNumber(legacy[2]);
                    last = pageNumber(legacy[3]);
                    if (current > last) throw new Error("Pagina della discussione non valida.");
                }
            } else if (cursor !== "goto") {
                const target = pageNumber(cursor);
                if (modern) current = target;
            }
        } else if (newest && requested === 1) {
            const known = this.cache && this.cache.get("last:" + threadId(link));
            if (known) last = pageNumber(known);
            else {
                result = await this.discussionPage(link, 1);
                last = result.last;
            }
            current = last;
        }
        let next;
        for (let attempt = 0; attempt < 3; attempt++) {
            if (!result || result.number !== current) result = await this.discussionPage(link, current);
            last = Math.max(last, result.last);
            next = newest ? current - 1 : current + 1;
            if (next > last || next < 1) next = 0;
            // Dalla 139 i salti sulle pagine vuote sono già gestiti dall'app.
            if (modern || !next || result.posts.length || attempt === 2) break;
            current = next;
        }
        const continuation = !next ? null : modern ? String(next) : "smg:" + (requested + 1) + ":" + next + ":" + last;
        return {
            posts: newest ? result.posts.slice().reverse() : result.posts,
            page: modern ? current : requested, totalPages: last, hasNextPage: !!next, cursor: continuation,
        };
    }

    detailInfo(result) {
        const first = result.posts[0];
        const hasDiscussion = !!this.hasApi("forumPosts");
        return {
            name: result.name, link: result.link, imageUrl: (first && first.avatar) || LOGO,
            author: result.number === 1 && first ? first.author : "",
            description: hasDiscussion ? "Apri Discussione per leggere i messaggi." : (first && first.text || ""),
            hasDiscussion,
        };
    }

    // Solo per i video, indipendente dal cursore di lettura dei messaggi.
    // L'app conserva gli intervalli letti: un'ora fuori libreria, senza
    // scadenza in libreria. Il cursore non contiene URL, cookie o testi.
    async episodeBatch(link, opening, cursor) {
        const oldestFirst = this.oldestFirst();
        const state = episodeState(threadId(link), cursor);
        const target = opening ? state.last : missingPage(state, oldestFirst);
        const pages = [];
        if (target) {
            const first = await this.thread(link, target);
            if (!first.signedIn) {
                // Le pagine riservate non vengono contate come lette se la
                // sessione del forum scade durante il caricamento dei video.
                if (!opening) throw new Error(LOGIN_HELP);
                this.handOff(first);
                return { info: this.detailInfo(first), guest: true, episodes: first.episodes };
            }
            state.last = Math.max(state.last, first.last);
            pages.push(first);
            if (opening && target < state.last) {
                const latest = await this.thread(link, state.last);
                if (!latest.signedIn) throw new Error(LOGIN_HELP);
                pages.push(latest);
            }
        }
        const unique = new Map();
        for (const result of pages) {
            rememberPage(state, result.number);
            this.handOff(result);
            for (const item of result.episodes) unique.set(item.id, item);
        }
        const episodes = Array.from(unique.values());
        if (!oldestFirst) episodes.reverse();
        const pagesDone = state.ranges.reduce((done, range) => done + range[1] - range[0] + 1, 0);
        const more = pagesDone < state.last;
        const batch = {
            episodes, pagesDone, pagesTotal: state.last, hasNextPage: more, partial: more,
            autoContinue: true, oldestFirst, nextDelayMs: pagesDone >= 40 ? 6000 : 5000,
            cursor: JSON.stringify(state),
        };
        if (opening && cursor) batch.resumeCursor = batch.cursor;
        return { info: opening ? this.detailInfo(pages[0]) : null, batch };
    }

    async getDetail(url) {
        const link = threadPath(url);
        if (!link) throw new Error("Indirizzo della discussione non valido.");
        if (!this.progressive) {
            const result = await this.thread(link, 1);
            this.handOff(result);
            const episodes = this.oldestFirst() ? result.episodes : result.episodes.slice().reverse();
            return Object.assign(this.detailInfo(result), { episodes });
        }
        const key = "refresh:" + threadId(link);
        if (this.cache) this.cache.remove(key);
        const resume = mangayomi.episodeResume(url);
        const result = await this.episodeBatch(link, true, resume);
        if (result.guest) {
            // Niente scansione automatica di un forum consultato da ospite.
            // Fornisci un primo gruppo finito, evitando una seconda chiamata.
            const episodes = this.oldestFirst() ? result.episodes : result.episodes.slice().reverse();
            result.info.episodePage = { episodes, hasNextPage: false };
        } else {
            result.info.episodePage = result.batch;
            // Aggiorna può chiedere di nuovo il gruppo appena consegnato.
            if (resume && this.cache) {
                const data = JSON.stringify(result.batch);
                if (data.length < 100000) this.cache.set(key, data, 3500);
            }
        }
        return result.info;
    }

    async getEpisodes(url, page, cursor) {
        if (!this.progressive) return null;
        const link = threadPath(url);
        if (!link) throw new Error("Indirizzo della discussione non valido.");
        const opening = pageNumber(page) === 1;
        if (!opening && !cursor) throw new Error("Aggiorna la discussione per riprendere il caricamento.");
        const key = "refresh:" + threadId(link);
        const pending = opening && !cursor && this.cache && this.cache.get(key);
        if (pending) {
            this.cache.remove(key);
            return JSON.parse(pending);
        }
        const result = await this.episodeBatch(link, opening, cursor);
        return result.guest ? { episodes: result.episodes, hasNextPage: false } : result.batch;
    }

    async getVideoList(url) {
        const direct = inlineVideo(url);
        if (!direct) throw new Error("Questo collegamento non è un video diretto del forum.");
        return [{ url: direct, originalUrl: direct, quality: "Originale", headers: this.getHeaders() }];
    }
}
