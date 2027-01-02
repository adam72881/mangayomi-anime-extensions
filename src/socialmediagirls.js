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
        "version": "1.0.8",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/socialmediagirls.js",
    },
];

const FORUM = mangayomiSources[0].baseUrl;
const LOGO = mangayomiSources[0].iconUrl;
const UA =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const LOGIN_HELP = "Per i contenuti riservati tocca «Accedi» nelle impostazioni di SocialMediaGirls.";
const LATEST = "/whats-new/posts/";
const TRENDING = "/trending-threads/";
const ORDER = "smg_forum_order";

// Sezioni della home del 30 dicembre. Anche la TV può aprire subito i filtri.
// Il menu viene aggiornato con le categorie realmente presenti sul forum.
const SECTION_MENU = [
    ["/categories/announcements.12/", "Annunci", [
        ["/forums/forum-guides-updates.13/", "Guide e aggiornamenti", "13"]
    ]],
    ["/categories/self-promotion.57/", "Autopromozione", [
        ["/forums/self-promotion.50/", "Autopromozione", "50"]
    ]],
    ["/categories/requests.86/", "Richieste", [
        ["/requests-suggestions/", "Richieste", "10"]
    ]],
    ["/categories/social-media.85/", "Social media", [
        ["/youtubers/", "Youtubers", "2"],
        ["/twitch-streamers/", "Dirette Twitch", "3"],
        ["/forums/kick.147/", "Kick", "147"],
        ["/instagram-models/", "Modelli Instagram", "4"],
        ["/forums/video-sharing-streaming-apps.78/", "App video e dirette", "78"],
        ["/forums/more-social-media-sites.153/", "Altri social", "153"]
    ]],
    ["/categories/premium-sites.83/", "Siti premium", [
        ["/forums/onlyfans.138/", "Onlyfans", "138"]
    ]],
    ["/categories/more-categories.141/", "Altre categorie", [
        ["/forums/celebrities.20/", "Celebrità", "20"],
        ["/forums/foot-fetish.73/", "Feticismo dei piedi", "73"],
        ["/memberme/", "MemberMe", "31"],
        ["/forums/transgender-non-binary.76/", "Transgender / non binario", "76"],
        ["/forums/online-marketplaces.90/", "Mercati online", "90"],
        ["/adult-comics-animations/", "Fumetti e animazioni per adulti", "120"],
        ["/forums/deviantart.154/", "DeviantArt", "154"],
        ["/forums/camwhores-tv.156/", "CamWhores.tv", "156"],
        ["/forums/megathreads.155/", "Megathreads", "155"],
        ["/forums/male-gay.157/", "Uomini / Gay", "157"]
    ]],
    ["/categories/worldwide.131/", "Paesi e lingue", [
        ["/forums/brazilian-portuguese.135/", "Brasiliano e portoghese", "135"],
        ["/forums/french.132/", "Francese", "132"],
        ["/forums/hungarian.134/", "Ungherese", "134"],
        ["/forums/spanish.133/", "Spagnolo", "133"],
        ["/forums/balkan.164/", "Balcani", "164"],
        ["/forums/other-countries-regions.168/", "Altri paesi e regioni", "168"]
    ]],
    ["/categories/discussion.9/", "Discussioni", [
        ["/off-topic/", "Fuori tema", "11"],
        ["/forums/model-reviews.159/", "Recensioni", "159"],
        ["/forums/premium-link-downloads.33/", "Download premium", "33"]
    ]]
];
const SECTION_VERSION = "smg-sezioni-v2";
const NO_RESULTS = () => ({ list: [], hasNextPage: false });

function sectionPath(path) {
    return /^\/(?:forums\/)?[a-z0-9][a-z0-9.-]*\/$/i.test(path) &&
        !/^\/(?:login|logout|account|register|search|admin|captcha|members|threads|posts)\//i.test(path);
}

function sectionNames(menu) {
    return new Map(menu.flatMap(group => group[2].map(item => [item[0], item])));
}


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

function imageCandidates(node) {
    const candidates = String(node.attr("srcset") || "").split(",").map(part => {
        const bits = part.trim().split(/\s+/);
        return { url: bits[0], size: parseFloat(bits[1]) || 1 };
    }).sort((a, b) => b.size - a.size);
    candidates.push({ url: node.attr("src") });
    return candidates;
}

function portrait(node) {
    if (!node) return "";
    for (const item of imageCandidates(node)) {
        const path = localPath(item.url);
        if (/^\/data\/avatars\/[a-z0-9\/_-]+\.(?:jpe?g|png|webp)(?:\?\d+)?$/i.test(path)) return FORUM + path;
    }
    return "";
}

function forumImage(raw) {
    const url = publicLink(String(raw || "").replace(/^\/\//, "https://").replace(/&amp;/g, "&"));
    if (!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\/[^\s\\]+$/i.test(url)) return "";
    if (/^https:\/\/(?:[^/]+\.)?(?:local|localhost|internal|home|lan)\//i.test(url)) return "";
    return /\.(?:jpe?g|png|gif|avif|webp)(?:[?#]|$)/i.test(url) ? url : "";
}

function thumbnail(node) {
    if (!node || /\bsmilie\b/.test(node.className || "")) return "";
    for (const item of imageCandidates(node)) {
        const value = forumImage(item.url);
        if (value) return value;
    }
    return "";
}

// Usa esclusivamente gli indirizzi pubblici di Bunkr già supportati.
// Il prefisso www e la porta HTTPS di default non cambiano l'id del file.
// Mai leggere una destinazione dal testo, da un redirect o da una query.
function canonicalBunkr(value) {
    const match = /^https:\/\/(?:www\.)?(bunkr\.(?:by|si|fi|cr|pk|ws|site|sx|black|ac|ci|ps|ph|ru))(?::443)?(\/(?:[afv]\/[\w.%-]{1,512}\/?)?)?$/i.exec(value);
    if (!match || /%(?![\da-f]{2})|%(?:00|0a|0d|2f|5c)/i.test(value)) return "";
    return "https://" + match[1].toLowerCase() + (match[2] || "");
}

// Le raccolte rimangono riconoscibili anche nelle schede con logo e
// indirizzo su forme diverse dello stesso host. Solo collegamenti pubblici.
function collectionAddress(value) {
    const match = /^https:\/\/(?:www\.)?(gofile\.io|pixeldrain\.com)(?::443)?(\/(?:[dul]\/[a-z0-9_-]{1,128}\/?)?)?$/i.exec(value);
    if (!match) return "";
    return "https://" + match[1].toLowerCase() + (match[2] || "");
}

function publicLink(value) {
    const raw = String(value || "").trim().replace(/^\/\//, "https://");
    const path = localPath(raw);
    const url = path ? FORUM + path : canonicalBunkr(raw) || collectionAddress(raw) || raw;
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
    // Un messaggio di solo testo non richiede una selezione del DOM.
    if (!markup.includes("<")) return [];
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

const COLLECTION_VIDEO = /\.(mp4|webm|mkv|m4v|mov|avi|ts|m3u8)$/i;
const GOFILE_EPISODE = /^https:\/\/gofile\.io\/d\/([A-Za-z0-9][\w-]{0,127})#smg-video=([A-Za-z0-9_-]{1,128})&page=([1-9]\d{0,6})$/;

function collectionJob(url) {
    const link = collectionAddress(url) || canonicalBunkr(url);
    return /^(?:https:\/\/gofile\.io\/d\/|https:\/\/bunkr\.[a-z]+\/a\/)[A-Za-z0-9][\w-]{0,127}$/.test(link) ? link : "";
}

// Usa la normale sessione del sito come fa Gofile. La pagina fornisce il
// proprio token: niente credenziali del forum e nessun tentativo su contenuti riservati.
function gofileListingScript(code, page, requestedId) {
    return `(${async function (code, page, requestedId) {
        const send = data => window.flutter_inappwebview.callHandler('setResponse', JSON.stringify(data));
        try {
            if (location.origin !== 'https://gofile.io') return send({ error: 'access' });
            function session() {
                try {
                    const state = JSON.parse(localStorage.getItem('gofile.accounts') || '{}');
                    const account = state.accounts && state.accounts[state.activeId];
                    if (account && account.token) return account.token;
                } catch (_) {}
                return (document.cookie.match(/(?:^|;\s*)accountToken=([^;]+)/) || [])[1] || '';
            }
            let token = session();
            for (let i = 0; i < 20 && (!token || typeof globalThis.generateWT !== 'function'); i++) {
                await new Promise(resolve => setTimeout(resolve, 250));
                token = session();
            }
            if (typeof globalThis.generateWT !== 'function') return send({ error: 'access' });
            if (!token) {
                // Sessione ospite prevista dall'API di Gofile, non un accesso
                // ai file privati. Il token resta nella WebView durante l'elenco.
                const visitor = await fetch('https://api.gofile.io/accounts', { method: 'POST' });
                if (!visitor.ok) return send({ error: visitor.status });
                const sessionData = await visitor.json();
                token = sessionData.data && sessionData.data.token;
                if (!token) return send({ error: 'access' });
            }
            const websiteToken = await globalThis.generateWT(token);
            const endpoint = 'https://api.gofile.io/contents/' + encodeURIComponent(code) +
                '?page=' + page + '&pageSize=100&sortField=name&sortDirection=1';
            const response = await fetch(endpoint, { headers: {
                Authorization: 'Bearer ' + token, 'X-Website-Token': websiteToken, 'X-BL': navigator.language || '',
            }});
            if (!response.ok) return send({ error: response.status });
            const result = await response.json();
            if (result.status === 'error-rateLimit') return send({ error: 429 });
            const data = result.data;
            if (!data || data.canAccess === false || data.public === false ||
                (data.type !== 'folder' && data.type !== 'file')) return send({ error: 'access' });
            const children = data.type === 'file' ? [data] : Object.values(data.children || {});
            const rows = [];
            for (const item of children) {
                if (!item || item.type !== 'file' || item.canAccess === false) continue;
                const name = String(item.name || '');
                if (!/\.(mp4|webm|mkv|m4v|mov|avi|ts|m3u8)$/i.test(name)) continue;
                const file = /^https:\/\/(?:[a-z0-9-]+\.)+gofile\.io\/download\/(?:web|direct)\/([A-Za-z0-9_-]{1,128})\/[^?#\s\\]+(?:\?[^#\s\\]+)?$/.exec(item.link || '');
                if (!file) continue;
                if (requestedId) {
                    if (file[1] === requestedId) return send({ file: file[0], token });
                } else {
                    rows.push({ id: file[1], name, preview: item.thumbnail || item.thumbnailUrl || '' });
                }
            }
            const total = Number(data.childrenCount);
            const meta = result.metadata || {};
            const more = data.type === 'folder' && children.length > 0 && (meta.hasNextPage === true ||
                (meta.hasNextPage !== false && (page * 100 < total || (!Number.isFinite(total) && children.length === 100))));
            return send({ rows, more });
        } catch (_) {
            return send({ error: 'network' });
        }
    }})(${JSON.stringify(code)}, ${page}, ${JSON.stringify(requestedId || '')});`;
}

function episodeState(id, cursor) {
    if (!cursor) return { id, rev: 3, last: 1, ranges: [], guest: false, collections: [], seen: [] };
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
    // Riesamina le pagine delle vecchie versioni: potevano contenere raccolte
    // già segnate come lette, ma non ancora trasformate in filmati.
    const upgraded = state.rev === 3;
    const collections = upgraded && Array.isArray(state.collections) ? state.collections : [];
    const seen = upgraded && Array.isArray(state.seen) ? state.seen : [];
    if (collections.some(row => !row || collectionJob(row.url) !== row.url ||
        !/^[1-9]\d{0,6}$/.test(String(row.page)) || !/^\d{0,13}$/.test(row.date || "")) ||
        seen.some(url => typeof url !== "string" || collectionJob(url) !== url)) throw invalid;
    return { id, rev: 3, last: state.last, ranges: upgraded ? state.ranges : [],
        guest: state.guest === true, collections, seen };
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
        this.threadPending = new Map();
        this.menu = null;
        this._sizes = {};
        this._posters = {};
        this._attachments = {};
        this._previews = new Map();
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

    savedMenu() {
        if (this.menu) return this.menu;
        const raw = this.cache && this.cache.get(SECTION_VERSION);
        if (raw) {
            try {
                const menu = JSON.parse(raw);
                if (Array.isArray(menu) && menu.length) this.menu = menu;
            } catch (_) {}
        }
        return this.menu || SECTION_MENU;
    }

    rememberMenu(root) {
        const groups = [];
        const byUrl = sectionNames(SECTION_MENU);
        for (const category of root.select(".block--category")) {
            const heading = element(category, ".block-header a");
            const path = localPath(heading && heading.attr("href"));
            if (!/^\/categories\/[a-z0-9.-]+\/$/i.test(path)) continue;
            const entries = [];
            for (const node of category.select(".node--forum")) {
                const a = element(node, ".node-title a");
                const link = localPath(a && a.attr("href"));
                const id = /\bnode--id(\d+)\b/.exec(node.className || "");
                if (!sectionPath(link) || !label(a) || !id) continue;
                const known = byUrl.get(link);
                entries.push([link, known ? known[1] : label(a), id[1]]);
            }
            const known = SECTION_MENU.find(group => group[0] === path);
            if (entries.length) groups.push([path, known ? known[1] : label(heading), entries]);
        }
        if (!groups.length) return;
        this.menu = groups;
        if (this.cache) this.cache.set(SECTION_VERSION, JSON.stringify(groups), 10 * 60000);
    }

    getFilterList(context) {
        // I filtri non devono aspettare una richiesta HTTP. La home aggiorna
        // le sezioni alla lettura e le selezioni sono associate al valore.
        return this.filters(context && context.filters);
    }

    value(filters, name) {
        const item = Array.isArray(filters) && filters.find(f => f && f.name === name);
        if (!item) return "";
        const selected = item.values && item.values[Number(item.state)];
        return selected && selected.value != null ? String(selected.value) : "";
    }

    filters(previous) {
        const groups = this.savedMenu();
        const select = (name, options) => {
            const saved = this.value(previous, name);
            const state = Math.max(0, options.findIndex(row => row[0] === saved));
            return { type_name: "SelectFilter", name, state,
                values: options.map(row => ({ type_name: "SelectOption", name: row[1], value: row[0] })) };
        };
        const category = this.value(previous, "Categoria");
        const options = [["", "Tutte le sezioni"]];
        for (const group of groups) {
            if (category && category !== group[0]) continue;
            for (const entry of group[2]) options.push([entry[0], entry[1]]);
        }
        return [
            select("Navigazione", [["", "Automatica"], ["home", "Home"], ["trending", "In tendenza"], ["latest", "Nuovi messaggi"]]),
            select("Categoria", [["", "Tutto il forum"]].concat(groups.map(group => [group[0], group[1]]))),
            select("Sezione", options),
            select("Ordine sezione", [["", "Come sul sito"], ["last_post_date", "Ultimo messaggio"],
                ["post_date", "Data di apertura"], ["reply_count", "Più risposte"], ["view_count", "Più visualizzate"], ["title", "Titolo A–Z"]]),
            select("Periodo sezione", [["", "Come sul sito"], ["7", "Ultima settimana"], ["14", "Ultime due settimane"],
                ["30", "Ultimi 30 giorni"], ["60", "Ultimi 60 giorni"], ["90", "Ultimi 90 giorni"], ["182", "Ultimi 6 mesi"], ["365", "Ultimo anno"]]),
            select("Cerca in", [["", "Titoli e messaggi"], ["title", "Solo titoli"]]),
            select("Ordine ricerca", [["", "Come sul sito"], ["date", "Più recenti"], ["relevance", "Pertinenza"]]),
        ];
    }

    selection(filters) {
        const groups = this.savedMenu();
        const group = groups.find(g => g[0] === this.value(filters, "Categoria"));
        const section = this.value(filters, "Sezione");
        const item = section && sectionNames(group ? [group] : groups).get(section);
        return { group, item, nav: this.value(filters, "Navigazione"),
            order: this.value(filters, "Ordine sezione"), days: this.value(filters, "Periodo sezione") };
    }

    sectionTarget(path) {
        for (const base of sectionNames(this.savedMenu()).keys()) {
            if (!sectionPath(base) || !path.startsWith(base)) continue;
            if (/^(?:filters|page-[1-9][0-9]{0,6})?(?:\?[^#\s]*)?$/.test(path.slice(base.length))) return base;
        }
        return "";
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
        this.threadPending.clear();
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
            const section = this.sectionTarget(local);
            if (!local || (!section && !/^\/(?:$|threads\/|whats-new\/posts\/|trending-threads\/|search\/)/.test(local))) {
                throw new Error("Destinazione non valida per SocialMediaGirls.");
            }
            const headers = { Accept: "text/html,application/xhtml+xml", Referer: FORUM + "/" };
            let response;
            try {
                if (form && hop === 0 && (/^\/search\/[a-z0-9_-]*\/?$/i.test(local) || (section && local === section + "filters"))) {
                    headers["Content-Type"] = "application/x-www-form-urlencoded; charset=UTF-8";
                    headers.Origin = FORUM;
                    headers.Referer = FORUM + (section || "/search/");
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
            if (status === 401) throw access();
            const root = new Document(String(response.body || "")).documentElement;
            const template = root.attr("data-template");
            const state = root.attr("data-logged-in");
            if (template === "captcha") throw this.verification("/captcha/");
            if (template === "login" || template === "login_two_step") throw access();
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

    rememberCover(link, value) {
        if (value && this.cache && !/[?#]/.test(value)) this.cache.set("cover:" + threadId(link), value, 300000);
        return value;
    }

    knownCover(url) {
        return this.cache && this.cache.get("cover:" + threadId(url)) || "";
    }

    async getCover(url) {
        // Non scaricare una discussione per ogni tessera.
        return this.knownCover(url) || null;
    }

    getImageHeaders(url) {
        return localPath(url) ? this.getHeaders() : {};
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
            const dtt = element(row, "a.dtt-thread-thumbnail img");
            const cover = thumbnail(dtt) || this.knownCover(link);
            if (cover) this.rememberCover(link, cover);
            list.push({ name: section ? section + " · " + name : name, link, imageUrl: cover || portrait(avatar) });
        }
        return list;
    }

    nextPage(root, prefix) {
        const next = element(root, "a.pageNav-jump--next");
        const path = localPath(next && next.attr("href"));
        return path.startsWith(prefix) ? path : "";
    }

    async getPopular(page, filters) {
        return this.browse(pageNumber(page), filters, "trending");
    }

    async getLatestUpdates(page, filters) {
        return this.browse(pageNumber(page), filters, "latest");
    }

    async browse(n, filters, defaultNav) {
        const selection = this.selection(filters);
        if (selection.item) return this.sectionList(selection, n);
        if (selection.group) return n === 1 ? this.home(selection.group[0]) : NO_RESULTS();
        if (selection.order || selection.days) throw new Error("Per ordinare o limitare il periodo scegli una sezione.");
        const nav = selection.nav || defaultNav;
        if (nav === "home") return n === 1 ? this.home() : NO_RESULTS();
        if (nav === "latest") return this.latest(n);
        const root = await this.page(TRENDING + (n === 1 ? "" : "?prefix_id=0&page=" + n));
        const list = this.cards(root, false);
        // Le tendenze riservate mostrano agli ospiti soltanto un annuncio.
        if (n === 1 && list.length <= 1 && !root.signedIn) return this.home();
        return { list, hasNextPage: !!list.length && !!this.nextPage(root, TRENDING) };
    }

    async home(category) {
        const root = await this.page("/");
        this.rememberMenu(root);
        let target = root;
        if (category) {
            target = Array.from(root.select(".block--category")).find(group => {
                const a = element(group, ".block-header a");
                return a && localPath(a.attr("href")) === category;
            });
            if (!target) throw new Error("Categoria non più presente. Riapri i filtri.");
        }
        return { list: this.cards(target, true), hasNextPage: false };
    }

    async sectionList(selection, n) {
        const base = selection.item[0];
        const key = "nav:" + base + "|" + selection.order + "|" + selection.days + "|";
        let path = n > 1 && this.cache && this.cache.get(key + n);
        let root;
        if (path && this.sectionTarget(path) === base) {
            root = await this.page(path);
        } else {
            root = await this.page(base);
            if (selection.order || selection.days) {
                const menu = Array.from(root.select("div.menu--wide")).find(m => localPath(m.attr("data-href")) === base + "filters");
                if (!menu) throw new Error("Il forum non consente di ordinare questa sezione.");
                const action = localPath(menu.attr("data-href"));
                const page = await this.page(action);
                const form = Array.from(page.select("form")).find(f => localPath(f.attr("action")) === action &&
                    String(f.attr("method")).toLowerCase() === "post");
                if (!form) throw new Error("Il forum non ha mostrato i filtri della sezione.");
                const params = [];
                for (const input of form.select("input")) {
                    const name = input.attr("name");
                    if (input.attr("type") === "hidden" && (name === "_xfToken" || name === "apply")) {
                        params.push(name + "=" + encodeURIComponent(input.attr("value") || ""));
                    }
                }
                const options = {order: selection.order, last_days: selection.days,
                    direction: selection.order === "title" ? "asc" : "desc"};
                for (const name of Object.keys(options)) {
                    const value = options[name];
                    if (!value) continue;
                    const select = element(form, 'select[name="' + name + '"]');
                    if (!select || !Array.from(select.select("option")).some(o => o.attr("value") === value)) {
                        throw new Error("Questa sezione non offre il filtro scelto.");
                    }
                    params.push(name + "=" + encodeURIComponent(value));
                }
                root = await this.page(action, params.join("&"));
            }
            if (n > 1) {
                path = this.nextPage(root, base);
                if (!path || !/\/page-2(?:\?|$)/.test(path)) return NO_RESULTS();
                root = await this.page(path.replace(/\/page-2(?=\?|$)/, "/page-" + n));
            }
        }
        const list = this.cards(root, false);
        const next = this.nextPage(root, base);
        const more = !!list.length && !!next && this.sectionTarget(next) === base &&
            next.split("?")[0] === base + "page-" + (n + 1);
        if (more && this.cache) this.cache.set(key + (n + 1), next, 180000);
        return {list, hasNextPage: more};
    }

    async latest(page) {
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

    async search(query, page, filters) {
        const q = String(query || "").trim();
        const n = pageNumber(page);
        const empty = { list: [], hasNextPage: false };
        if (!q) return this.browse(n, filters, "home");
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
            if (this.value(filters, "Cerca in") === "title") {
                const field = fields.find(f => f.attr("name") === "c[title_only]");
                if (!field) throw new Error("Il forum non offre la ricerca per titolo in questo modulo.");
                body.push("c%5Btitle_only%5D=" + encodeURIComponent(field.attr("value") || "1"));
            }
            const order = this.value(filters, "Ordine ricerca");
            if (order) {
                const choices = Array.from(form.select('select[name="order"] option, input[name="order"]'));
                if (!choices.some(o => o.attr("value") === order)) throw new Error("Ordine di ricerca non disponibile sul forum.");
                body.push("order=" + encodeURIComponent(order));
            }
            const where = this.selection(filters);
            if (where.item || where.group) {
                const allowed = Array.from(form.select('select option')).map(o => o.attr("value"));
                const select = Array.from(form.select("select")).find(s => s.attr("name") === "c[nodes][]");
                const ids = (where.item ? [where.item] : where.group[2]).map(item => item[2]);
                if (!select || !ids.every(value => allowed.includes(value))) throw new Error("Ricerca nella sezione non disponibile su questa pagina.");
                for (const id of ids) body.push("c%5Bnodes%5D%5B%5D=" + encodeURIComponent(id));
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
        const key = threadId(link) + ":" + number;
        if (this.threadPending.has(key)) return this.threadPending.get(key);
        const task = this.readThread(link, number);
        this.threadPending.set(key, task);
        try {
            return await task;
        } finally {
            if (this.threadPending.get(key) === task) this.threadPending.delete(key);
        }
    }

    async readThread(link, number) {
        const root = await this.page(link + (number === 1 ? "" : "page-" + number));
        if (root.template !== "thread_view") throw new Error("Discussione non disponibile.");
        const current = Number(label(element(root, ".pageNav-page--current")));
        if ((current && current !== number) || (root.contentKey && root.contentKey !== "thread-" + threadId(link))) {
            throw new Error("Il forum ha restituito una pagina diversa. Aggiorna la discussione.");
        }
        const posts = [];
        const seen = new Set();
        const episodes = new Map();
        const count = { videos: 0 };
        for (const article of root.select("article.message--post")) {
            const id = /^(?:js-)?post-([1-9]\d*)$/.exec(article.attr("id") || article.attr("data-content"));
            const body = element(article, "article.message-body .bbWrapper");
            if (!id || seen.has(id[1]) || !body) continue;
            seen.add(id[1]);
            const time = element(article, "time.u-dt");
            const stamp = time && time.attr("data-timestamp");
            const dateUpload = /^\d{9,10}$/.test(stamp) ? String(Number(stamp) * 1000) : "";
            const blocks = this.blocks(body, episodes, dateUpload, number, count);
            if (!blocks.length) {
                // Non perdere la posizione dei messaggi che contengono solo un elemento non supportato.
                blocks.push({ type: "text", text: "Questo messaggio non contiene elementi leggibili nell’app." });
            }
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
    blocks(body, episodes, dateUpload, page, count) {
        // Una sola numerazione per pagina. Una cartella o un duplicato non
        // devono incrementarla né richiedere di scorrere di nuovo l'elenco.
        if (!count) {
            count = { videos: 0 };
            for (const row of episodes.values()) if (row.kind === "video") count.videos++;
        }
        const hidden = 'script, style, template, [hidden], [aria-hidden="true"], .is-hidden, .u-hidden, ' +
            ".bbCodeBlock--hide, .bbCodeBlock--hidden, .bbCodeSpoiler, .bbCodeInlineSpoiler, .bbCodeBlock--spoiler";
        const restricted = ".hlfg-hidden-content, .hlfg-login-link";
        const elements = hidden + ", " + restricted + ", .bbCodeBlock--quote, .bbCodeBlock--unfurl, a, video, audio, iframe, img";
        const blocks = [];
        const markup = body.innerHtml;
        const native = this.hasApi("forumMedia");
        const seenMedia = new Map();
        const provider = this;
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
            if (!value) return;
            // Alcuni messaggi mostrano direttamente dominio e percorso,
            // senza tag o schema. Accetta solo lettori che già conosciamo.
            const links = /(^|[\s(\[：]|:(?!\/))(((?:https:)?\/\/)?[a-z0-9.-]+\.[a-z]{2,}(?::443)?\/[^\s<>"']+)/gi;
            let found, start = 0;
            while ((found = links.exec(value))) {
                const shown = found[2].replace(/[.,;:!)\]]+$/, "");
                const raw = publicLink(found[3] ? shown : "https://" + shown);
                if (!raw) continue;
                const player = provider.player(raw);
                if (!found[3] && (!player || player.direct)) continue;
                const photoLink = native && provider.hasApi("forumPreviews") && provider.goonboxId(raw);
                if (!photoLink && (!player || (player.album && !isCollection(player)) || provider.attachmentLabel(player, raw))) continue;
                const text = value.slice(start, found.index + found[1].length).trim();
                if (text) blocks.push({ type: "text", text });
                if (photoLink) add({ type: "photo", url: raw, title: "Apri foto" });
                else if (isCollection(player)) collection(player, "", "");
                else video(player.url, player.name, "", player.key);
                start = found.index + found[1].length + shown.length;
            }
            const text = value.slice(start).trim();
            if (text) blocks.push({ type: "text", text });
        }
        function add(block) {
            flush();
            blocks.push(block);
        }
        function collection(player, label, preview) {
            const link = player.url;
            const bunkr = player.name === "Bunkr" && player.album;
            const type = bunkr ? "Album Bunkr" : player.name === "Pixeldrain" ? "Pixeldrain" : "Cartella Gofile";
            const caption = String(label || "").trim();
            const visible = caption && !/[<>]|https?:|gofile|bunkr|pixeldrain|\.\.\.|…/i.test(caption);
            const title = type + " · " + (visible ? caption.slice(0, 60) : link.split("/").pop());
            const expand = !!collectionJob(link);
            if (!expand && (!native || !provider.hasApi("forumFolders"))) {
                add({ type: "link", title, url: link, thumbnailUrl: preview });
                return;
            }
            const id = "folder:" + player.key;
            const row = episodes.get(id) || { id, name: title, url: link, kind: "folder", dateUpload };
            if (preview && !row.thumbnailUrl) row.thumbnailUrl = preview;
            episodes.set(id, row);
            const existing = seenMedia.get(id);
            if (existing) {
                if (!existing.thumbnailUrl && preview) existing.thumbnailUrl = preview;
                return;
            }
            // L'app può sincronizzare i blocchi «folder» con Video: per le
            // raccolte espanse, non consegnarle una riga che apra l'album.
            const block = expand
                ? { type: "text", text: title + " · Filmati nella scheda Video" }
                : { type: "folder", episodeId: id, url: row.url, title: row.name, thumbnailUrl: row.thumbnailUrl };
            seenMedia.set(id, block);
            add(block);
        }
        function isCollection(player) {
            return player && (player.folder || (player.name === "Bunkr" && player.album));
        }
        function video(url, title, preview, key = url) {
            let episode = episodes.get(key);
            if (!episode) {
                const position = ++count.videos;
                const name = "Video " + position + " · Pagina " + page + " · " + (title || "SocialMediaGirls");
                // I mirror dello stesso file condividono una riga. Conserva
                // l'URL del primo lettore come id per la cronologia già salvata.
                episode = { id: url, name, url, dateUpload, kind: "video" };
                episodes.set(key, episode);
            }
            if (preview && !episode.thumbnailUrl) episode.thumbnailUrl = preview;
            const existing = seenMedia.get(key);
            if (existing) {
                if (!existing.thumbnailUrl && preview) existing.thumbnailUrl = preview;
                return;
            }
            const block = {
                type: "video", episodeId: episode.id, title: episode.name,
                url: episode.url, thumbnailUrl: episode.thumbnailUrl,
            };
            seenMedia.set(key, block);
            add(block);
        }
        function mediaHref(value) {
            const url = publicLink(value);
            if (url) return url;
            // Senza protocollo accetta solo un percorso completo di un
            // lettore noto, mai una destinazione ricavata dal testo del link.
            const shown = String(value || "").trim();
            if (!/^[a-z0-9.-]+\.[a-z]{2,}\/[^\s?#]+$/i.test(shown)) return "";
            const candidate = publicLink("https://" + shown);
            const item = candidate && provider.player(candidate);
            return item && !item.direct ? candidate : "";
        }
        // Una sorgente dichiarata nel video non coincide sempre con il primo
        // <source>: usa la prima che il lettore può gestire, in ordine HTML.
        function videoSource(clip, origin) {
            const candidates = [clip].concat(clip.select("source[src]"));
            let link = "";
            for (const source of candidates) {
                const target = publicLink(source.attr("src"));
                if (!target || (origin && !target.toLowerCase().startsWith(origin))) continue;
                if (!link) link = target;
                const inlineFile = inlineVideo(target);
                if (inlineFile && !origin) return { target, inlineFile };
                const player = origin ? provider.directClip(target) : provider.player(target);
                if (player && !isCollection(player) && !player.album) return { target, player };
            }
            return { target: link };
        }
        // Un link visibile può racchiudere un vero elemento video. Il nodo
        // padre viene consumato prima del figlio da orderedBlocks: cercare qui
        // solo sorgenti esplicite e pubbliche sullo stesso sito del link.
        // Gli avvisi del forum, i redirect e le azioni di accesso non valgono.
        function embeddedFile(anchor, href) {
            if (!anchor || anchor.localName !== "a" || !href || localPath(href) ||
                /[?#]|\/(?:goto|login|logout|register|account|redirect|confirm|captcha)(?:\/|$)/i.test(href)) return null;
            const clip = element(anchor, "video");
            if (!clip) return null;
            const origin = href.split("/").slice(0, 3).join("/").toLowerCase() + "/";
            const found = videoSource(clip, origin);
            return found.player ? { player: found.player, poster: forumImage(clip.attr("poster")) } : null;
        }
        function cardAnchor(node) {
            const first = element(node, "a[href]");
            if (!first) return null;
            // Una scheda può mostrare prima il logo (home), poi il file.
            // Non sostituire conferme, pagine del forum o domini diversi.
            const home = publicLink(first.attr("href")).replace(/\/$/, "");
            if (!/^https:\/\/[a-z0-9.-]+$/i.test(home) || home === FORUM) return first;
            for (const anchor of node.select("a[href]")) {
                const url = mediaHref(anchor.attr("href"));
                if (!url.startsWith(home + "/")) continue;
                const player = provider.player(url);
                if (player) return anchor;
            }
            return first;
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
            if (node.localName !== "img" && element(node, hidden + ", " + restricted)) continue;
            // Le faccine di XenForo sono immagini nel testo, non foto o copertine.
            if (node.localName === "img" && classes.includes("smilie")) {
                inline += String(node.attr("alt") || "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
                continue;
            }
            if (classes.includes("bbCodeBlock--quote")) {
                const quote = label(element(node, ".bbCodeBlock-expandContent") || node).replace(/Click to expand(?:\.{3}|…)\s*$/i, "").trim();
                if (quote) add({ type: "quote", text: quote, author: node.attr("data-quote") || "" });
            } else if (node.localName === "video" || node.localName === "iframe") {
                const media = node.localName === "video" ? videoSource(node) : { target: publicLink(node.attr("src")) };
                const target = media.target;
                const inlineFile = media.inlineFile || inlineVideo(target);
                const player = media.player || this.player(target);
                const poster = forumImage(node.attr("poster"));
                if (inlineFile) video(inlineFile, node.attr("title"), poster);
                else if (isCollection(player)) collection(player, node.attr("title"), poster);
                else if (player && !player.album) video(player.url, player.name, poster, player.key);
                else if (target) add({ type: "link", url: target, title: shortTitle(target, node.attr("title")) });
            } else {
                const unfurl = classes.includes("bbCodeBlock--unfurl");
                const anchor = unfurl ? cardAnchor(node) : node;
                if (!anchor || !["a", "img"].includes(anchor.localName)) continue;
                const asImage = anchor.localName === "img";
                const url = asImage ? thumbnail(anchor) || publicLink(anchor.attr("src")) : mediaHref(anchor.attr("href"));
                if (!url) continue;
                const image = asImage ? anchor : element(node, "img");
                const text = label(anchor);
                // Alcuni post contengono un tag immagine scritto come testo.
                // Leggi solo l'indirizzo: non eseguire né mostrare il markup.
                const escaped = /^<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/i.exec(text);
                const preview = thumbnail(image) || forumImage(escaped && escaped[1]);
                const player = this.player(url);
                const direct = inlineVideo(url);
                const nested = !player && !asImage && !unfurl && !direct && embeddedFile(anchor, url);
                if (nested) {
                    video(nested.player.url, nested.player.name, nested.poster || preview, nested.player.key);
                } else if (isCollection(player)) {
                    collection(player, text, preview);
                } else if (/^\/goto\/link-confir/i.test(localPath(url))) {
                    // Nessuna richiesta indiretta: l'avviso del forum richiede
                    // un gesto dell'utente e non è di per sé un URL video.
                    const host = /\bgofile\.io\b/i.test(text) ? "Gofile"
                        : /\bbunkr\.[a-z]+\b/i.test(text) ? "Bunkr" : "Collegamento";
                    add({ type: "link", url, title: host + " · Apri la conferma sul forum" });
                } else if (direct) {
                    video(direct, "SocialMediaGirls", preview);
                } else if (player && !player.folder && !player.album) {
                    const notVideo = this.attachmentLabel(player, player.url) || this.attachmentLabel(player, text);
                    if (notVideo) add({ type: "link", url: player.url, title: notVideo });
                    else video(player.url, player.name, preview, player.key);
                } else if (player && player.album) {
                    add({ type: "link", title: "Album " + player.name, url: player.url, thumbnailUrl: preview });
                } else if ((preview || this.goonboxId(url)) && native && this.hasApi("forumPreviews")) {
                    add({ type: "photo", url, thumbnailUrl: preview, title: "Apri foto" });
                } else if (preview && !localPath(preview) && this.hasApi("forumPreviews")) {
                    // Sulla 140 il blocco immagine è disponibile anche senza forumMedia.
                    add({ type: "image", url: preview });
                } else {
                    const title = escaped ? "Apri immagine"
                        : shortTitle(url, text.replace(/<[^>]*>/g, "").trim());
                    const inSentence = !unfurl && !player && !image &&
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
        const result = await this.thread(link, number);
        // Solo riferimenti stabili ai lettori. Niente testo privato, cookie,
        // parametri temporanei o indirizzi di riproduzione nella coda.
        // Anche una pagina senza filmati è già stata esaminata. Conservare
        // solo il risultato dell'estrazione evita una seconda GET in Video.
        if (this.cache && this.progressive) {
            const rows = result.episodes.map(row => {
                const copy = Object.assign({}, row);
                if (/[?#]/.test(copy.thumbnailUrl || "")) delete copy.thumbnailUrl;
                return copy;
            });
            const key = "visited:" + threadId(link);
            const data = JSON.stringify({ number: result.number, last: result.last, guest: !result.signedIn, episodes: rows });
            if (data.length < 80000 && rows.every(row => !/[?#]/.test(row.url))) {
                this.cache.set(key + ":" + number, data, 60000);
                const previous = (this.cache.get(key) || "").split(",").filter(n => n && n !== String(number));
                this.cache.set(key, [number].concat(previous.slice(0, 7)).join(","), 60000);
            }
        }
        return result;
    }

    visitedPage(state) {
        if (!this.cache) return null;
        const key = "visited:" + state.id;
        const numbers = (this.cache.get(key) || "").split(",").filter(Boolean);
        while (numbers.length) {
            const number = Number(numbers.shift());
            if (!Number.isInteger(number) || number < 1 || number > state.last ||
                state.ranges.some(range => number >= range[0] && number <= range[1])) continue;
            const rowKey = key + ":" + number;
            const saved = this.cache.get(rowKey);
            if (!saved) continue;
            this.cache.remove(rowKey);
            this.cache.set(key, numbers.join(","), 60000);
            const result = JSON.parse(saved);
            if (result.number === number && result.guest === state.guest) return result;
        }
        this.cache.remove(key);
        return null;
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

    threadCover(result, pages) {
        const saved = this.knownCover(result.link);
        if (saved) return saved;
        // Usa solo anteprime già presenti nei messaggi accessibili, senza
        // aprire un lettore o una pagina ulteriore per cercare l'immagine.
        for (const page of pages) {
            const video = page.episodes.find(row => row.kind === "video" && row.thumbnailUrl);
            if (video) return this.rememberCover(result.link, video.thumbnailUrl);
        }
        for (const page of pages) {
            for (const post of page.posts) {
                for (const block of post.blocks) {
                    const image = block.thumbnailUrl || (block.type === "image" && block.url);
                    if (image) return this.rememberCover(result.link, image);
                }
            }
        }
        return "";
    }

    detailInfo(result, pages = [result]) {
        const first = result.posts[0];
        const hasDiscussion = !!this.hasApi("forumPosts");
        const limited = !result.signedIn && pages.some(page => page.posts.some(post =>
            post.blocks.some(block => block.type === "text" && block.text === LOGIN_HELP)));
        let description = hasDiscussion ? "Apri Discussione per leggere i messaggi." : (first && first.text || "");
        if (limited) description = LOGIN_HELP;
        return {
            name: result.name, link: result.link, imageUrl: this.threadCover(result, pages),
            author: result.number === 1 && first ? first.author : "",
            description, hasDiscussion,
        };
    }

    // Solo per i video, indipendente dal cursore di lettura dei messaggi.
    // L'app conserva gli intervalli letti: un'ora fuori libreria, senza
    // scadenza in libreria. Il cursore non contiene URL, cookie o testi.
    async episodeBatch(link, opening, cursor) {
        const oldestFirst = this.oldestFirst();
        const state = episodeState(threadId(link), cursor);
        const collectionTurn = !opening && state.collections.length > 0;
        const target = collectionTurn ? 0 : opening ? state.last : missingPage(state, oldestFirst);
        const pages = [];
        const visited = opening || collectionTurn ? null : this.visitedPage(state);
        let accessRequired = false;
        if (visited) {
            state.last = Math.max(state.last, visited.last);
            pages.push(visited);
        } else if (target) {
            const first = await this.thread(link, target);
            const guest = !first.signedIn;
            if (state.guest !== guest) {
                // Non considerare già lette dopo l'accesso le pagine viste da
                // ospite. Una sessione scaduta non fa avanzare il cursore.
                if (!opening) {
                    if (guest) throw new Error(LOGIN_HELP);
                    throw new Error("Accesso cambiato. Aggiorna la discussione.");
                }
                state.guest = guest;
                state.ranges = [];
                state.seen = [];
                state.collections = [];
            }
            state.last = Math.max(state.last, first.last);
            pages.push(first);
            if (opening && target < state.last) {
                // Anche da ospite la pagina iniziale non è necessariamente
                // quella più recente. Mai più di due letture all'apertura.
                try {
                    const latest = await this.thread(link, state.last);
                    if (latest.signedIn !== first.signedIn) throw new Error(LOGIN_HELP);
                    pages.push(latest);
                } catch (error) {
                    if (!guest || error.message !== LOGIN_HELP) throw error;
                    // La prima pagina resta leggibile. Indicare il limite di
                    // accesso invece di fingere che l'elenco sia completo.
                    accessRequired = true;
                }
            }
        }
        const unique = new Map();
        for (const result of pages) {
            rememberPage(state, result.number);
            if (!visited) this.handOff(result);
            this.queueCollections(result.episodes, state);
            for (const item of result.episodes) {
                if (!collectionJob(item.url)) unique.set(item.id, item);
            }
        }
        if (collectionTurn) {
            const loaded = await this.collectionPage(state.collections[0]);
            for (const row of loaded.rows) unique.set(row.id, row);
            if (loaded.more) state.collections[0].page++;
            else state.collections.shift();
        }
        const episodes = Array.from(unique.values());
        if (!oldestFirst) episodes.reverse();
        const pagesDone = state.ranges.reduce((done, range) => done + range[1] - range[0] + 1, 0);
        const pending = state.collections.length > 0;
        const more = pagesDone < state.last || pending;
        const batch = {
            episodes, pagesDone, pagesTotal: state.last, hasNextPage: more && !accessRequired, partial: more,
            // Le raccolte già visibili continuano anche da ospite, una pagina alla volta.
            autoContinue: !state.guest || pending, oldestFirst,
            nextDelayMs: visited ? 800 : pagesDone >= 40 ? 5500 : pagesDone >= 12 ? 3000 : episodes.length ? 1650 : 1200,
            cursor: JSON.stringify(state),
        };
        if (opening && (cursor || !state.guest || accessRequired)) batch.resumeCursor = batch.cursor;
        const info = opening ? this.detailInfo(pages[0], pages.slice().reverse()) : null;
        if (accessRequired) info.description = LOGIN_HELP;
        if (info && pending && info.description !== LOGIN_HELP) {
            info.description = "I singoli filmati delle raccolte si caricano in Video mentre scorri la discussione.";
        }
        // Il primo gruppo di pagine non rappresenta necessariamente l'intera
        // discussione. Non chiedere altre pagine né aprire i link in background.
        if (info && !pending && !episodes.length && info.description !== LOGIN_HELP) {
            const links = pages.some(result => result.posts.some(post =>
                post.blocks.some(block => block.type === "link" || block.type === "embed")));
            if (batch.hasNextPage) {
                info.description = "Nessun video o album nelle pagine lette. In Video puoi continuare il caricamento delle altre pagine.";
            } else if (links) {
                info.description = "In Discussione ci sono collegamenti, ma nessun video o album riconosciuto. Le conferme del forum richiedono un tocco.";
            }
        }
        return { info, batch };
    }

    async getDetail(url) {
        const link = threadPath(url);
        if (!link) throw new Error("Indirizzo della discussione non valido.");
        if (!this.progressive) {
            const result = await this.thread(link, 1);
            this.handOff(result);
            const episodes = result.episodes.filter(row => !collectionJob(row.url));
            const clips = { collections: [], seen: [] };
            this.queueCollections(result.episodes, clips);
            // Versioni senza cursore: restituisci la prima pagina di ogni
            // raccolta visitabile, con un limite per non bloccare la scheda.
            for (const job of clips.collections.slice(0, 2)) {
                const batch = await this.collectionPage(job);
                episodes.push(...batch.rows);
            }
            if (!this.oldestFirst()) episodes.reverse();
            return Object.assign(this.detailInfo(result), { episodes });
        }
        const key = "refresh:" + threadId(link);
        if (this.cache) this.cache.remove(key);
        const resume = mangayomi.episodeResume(url);
        const result = await this.episodeBatch(link, true, resume);
        result.info.episodePage = result.batch;
        // La 142 può chiedere nuovamente la stessa pagina durante Aggiorna.
        if (resume && this.cache && !result.batch.episodes.some(row => /[?#]/.test(row.url + (row.thumbnailUrl || "")))) {
            const data = JSON.stringify(result.batch);
            if (data.length < 100000) this.cache.set(key, data, 3500);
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
        return result.batch;
    }

    queueCollections(rows, state) {
        const seen = new Set(state.seen);
        for (const row of rows) {
            const url = row.kind === "folder" && collectionJob(row.url);
            if (!url || seen.has(url)) continue;
            seen.add(url);
            state.seen.push(url);
            state.collections.push({ url, page: 1, date: /^\d{0,13}$/.test(row.dateUpload || "") ? row.dateUpload || "" : "" });
        }
    }

    async gofilePage(code, page, requestedId) {
        if (typeof evaluateJavascriptViaWebview !== "function") {
            throw new Error("La lettura dei filmati Gofile richiede la WebView delle estensioni.");
        }
        const url = "https://gofile.io/d/" + code;
        let data = await evaluateJavascriptViaWebview(url, {}, [gofileListingScript(code, page, requestedId)], 16);
        for (let i = 0; i < 2 && typeof data === "string"; i++) {
            try { data = JSON.parse(data); } catch (_) { data = null; }
        }
        if (!data || data.error) {
            const error = data && data.error;
            if (error === 429) throw new Error("Gofile ha limitato le richieste. Riprova più tardi.");
            if (error === "access" || error === 401 || error === 403) throw new Error("Gofile non consente di leggere questa cartella nella sessione corrente.");
            if (error === 404) throw new Error("La cartella Gofile non è più disponibile.");
            throw new Error("Gofile non ha restituito i filmati. Riprova.");
        }
        return data;
    }

    async collectionPage(job) {
        const player = this.player(job.url);
        if (!player) throw new Error("Indirizzo della raccolta non valido.");
        if (player.name === "Gofile") {
            const code = player.url.split("/").pop();
            const data = await this.gofilePage(code, job.page);
            if (!Array.isArray(data.rows)) throw new Error("Gofile non ha restituito un elenco di filmati valido.");
            const rows = new Map();
            for (const item of data.rows) {
                const name = item && String(item.name || "");
                if (!name || !COLLECTION_VIDEO.test(name) || !/^[A-Za-z0-9_-]{1,128}$/.test(item.id)) continue;
                const url = player.url + "#smg-video=" + item.id + "&page=" + job.page;
                rows.set(item.id, { id: "smg-gofile:" + item.id, url, name: "Gofile · " + name,
                    kind: "video", dateUpload: job.date, thumbnailUrl: forumImage(item.preview) || undefined });
            }
            return { rows: Array.from(rows.values()), more: data.more === true };
        }
        const url = player.url + (job.page === 1 ? "" : "?page=" + job.page);
        const response = await this.client.get(url, { "User-Agent": UA, Accept: "text/html", Referer: player.url }, 10000, { retry: false });
        const status = Number(response && response.statusCode);
        if (status !== 200) throw new Error("Album Bunkr non disponibile" + (status ? " (HTTP " + status + ")" : "") + ".");
        const html = String(response.body || "");
        const root = new Document(html).body;
        const items = root.select(".theItem");
        // Una verifica o una pagina di errore non sono un album vuoto.
        if (!items.length) throw new Error("Bunkr non ha mostrato l’elenco dei file dell’album.");
        const rows = new Map();
        for (const item of items) {
            const anchor = element(item, 'a[href^="/f/"]');
            const file = anchor && this.player(player.origin + anchor.attr("href"));
            const title = label(element(item, ".theName")) || item.attr("title");
            if (!file || file.name !== "Bunkr" || file.album || !COLLECTION_VIDEO.test(title)) continue;
            rows.set(file.key, { id: file.url, url: file.url, name: "Bunkr · " + title,
                kind: "video", dateUpload: job.date, thumbnailUrl: thumbnail(element(item, ".grid-images_box-img")) || undefined });
        }
        const next = job.page + 1;
        const more = root.select('a[href*="page="]').some(anchor => {
            const href = anchor.attr("href").replace(/&amp;/g, "&");
            const query = /^([^?#]*)\?page=([1-9]\d*)(?:&[^#]*)?$/.exec(href);
            return query && (!query[1] || query[1] === player.url || query[1] === player.url.slice(player.origin.length)) && Number(query[2]) >= next;
        });
        return { rows: Array.from(rows.values()), more };
    }

    async gofileVideo(match) {
        const code = match[1], id = match[2], start = Number(match[3]);
        const data = await this.gofilePage(code, start, id);
        const file = typeof data.file === "string" && /^https:\/\/(?:[a-z0-9-]+\.)+gofile\.io\/download\/(?:web|direct)\/([A-Za-z0-9_-]{1,128})\/[^?#\s\\]+(?:\?[^#\s\\]+)?$/.exec(data.file);
        if (!file || file[1] !== id || !/^[A-Za-z0-9_.~-]{1,512}$/.test(data.token || "")) {
            throw new Error("Il filmato non è più in questa pagina di Gofile. Aggiorna la discussione.");
        }
        return [{ url: file[0], originalUrl: match[0], quality: "Gofile · Originale",
            headers: { "User-Agent": UA, Referer: "https://gofile.io/", Cookie: "accountToken=" + data.token } }];
    }

    // Stessi lettori di SimpCity, chiamati solo dalla miniatura visibile o al tocco.
    // Nessun invio di dati del forum agli host dei filmati.
    goonboxId(value) {
        var match = /^https:\/\/(?:www\.)?goonbox\.cr\/img\/([a-z0-9_-]{1,128})\/?(?:[?#][^\s]*)?$/i.exec(value || "");
        return match ? match[1] : "";
    }

    async photoPreview(id) {
        var res = await this.client.get("https://goonbox.cr/api/images/" + id,
            { "Accept": "application/json", "User-Agent": UA });
        if (!res || res.statusCode !== 200) return "";
        var data = JSON.parse(String(res.body || "null"));
        if (!data || data.is_deleted || !data.image) return "";
        for (var value of [data.image.medium_url, data.image.thumb_url, data.image.original_url]) {
            var src = String(value || "").trim().replace(/&amp;/g, "&");
            if (src.indexOf("//") === 0) src = "https:" + src;
            else if (src.charAt(0) === "/") src = "https://goonbox.cr" + src;
            if (forumImage(src)) return src;
        }
        return "";
    }

    async getThumbnail(url) {
        const photoId = this.hasApi("forumMedia") && this.goonboxId(url);
        if (photoId) return (await this.photoPreview(photoId)) || null;
        const player = this.player(url);
        if (!player || player.direct || player.folder || player.album || this.attachmentLabel(player, url)) return null;
        if (this._posters[player.url]) return this._posters[player.url];
        if (this._previews.has(player.key)) return this._previews.get(player.key);
        const task = this.previewInfo(player).then(info => {
            if (info.attachment) this._attachments[player.key] = info.attachment;
            if (info.thumb) this.rememberImage(this._posters, player.url, info.thumb);
            return info.thumb || null;
        });
        this._previews.set(player.key, task);
        try { return await task; }
        finally { this._previews.delete(player.key); }
    }

    attachmentLabel(player, value) {
        if (!player || player.album || (player.name !== "Filester" && player.name !== "Bunkr")) return "";
        var name = String(value || "").trim().replace(/\s*\|\s*(?:filester|bunkr)(?:\.[a-z]+)?\s*$/i, "");
        var ext = name.match(/\.(zip|rar|7z|tar|gz|bz2|xz|pdf|png|jpe?g|webp|gif|avif|mp3|flac|wav|txt|exe|apk|iso)(?:[?#].*)?$/i);
        if (!ext) return "";
        return (/^(?:zip|rar|7z|tar|gz|bz2|xz)$/i.test(ext[1]) ? "Archivio " : "File ") + ext[1].toUpperCase() + " · " + player.name;
    }

    // Un file visibile nel messaggio non è un iframe da interrogare. Non
    // aprire servizi di conferma, link di login o indirizzi locali come video.
    directClip(value) {
        // Il frammento temporale non fa parte del file richiesto. Accetta
        // solo secondi numerici, mai una query, una sessione o altri frammenti.
        const url = String(value || "").trim().replace(/&amp;/g, "&")
            .replace(/#t=(?:npt:)?\d{1,8}(?:\.\d{1,6})?(?:,\d{1,8}(?:\.\d{1,6})?)?$/i, "");
        const file = /^https:\/\/((?:[a-z\d-]+\.)+[a-z]{2,})\/(?:[^\s\\?#]*\/)?[^\s\\/?#]+\.(mp4|webm|m4v|m3u8)$/i.exec(url);
        if (!file || url.length > 2048 || /[<>"\x00-\x20]|%(?:2f|5c|0d|0a)|\/(?:\.|%2e){1,2}\//i.test(url)) return null;
        const host = file[1].toLowerCase();
        if (/(?:^|\.)(?:localhost|local|internal|home|lan|arpa|onion)$/.test(host)) return null;
        if (/(?:^|\.)(?:simpcity\.cr|socialmediagirls\.com)$/.test(host)) return null;
        // I link ai lettori restano di competenza del relativo servizio.
        if (/(?:^|\.)(?:bunkr|filester|gofile|turbo|cyberdrop|pixeldrain)\.[a-z]+$/.test(host)) return null;
        const kind = file[2].toLowerCase();
        const name = kind === "m3u8" ? "HLS" : kind.toUpperCase();
        return { url, key: "file:" + url, name, direct: true };
    }

    async directStreams(clip) {
        // Le richieste di riproduzione esterne non ereditano l'account del forum.
        const headers = { "User-Agent": UA };
        const stream = (url, quality) => ({ url, originalUrl: clip.url, quality, headers });
        if (clip.name !== "HLS") return [stream(clip.url, clip.name + " · Originale")];
        const response = await this.client.get(clip.url, headers);
        if (!response || response.statusCode !== 200) {
            const status = response && response.statusCode;
            throw new Error("Playlist HLS non disponibile" + (status ? " (HTTP " + status + ")" : "") + ".");
        }
        const body = String(response.body || "").trim();
        if (!/^#EXTM3U(?:\s|$)/.test(body)) throw new Error("Il collegamento non restituisce una playlist HLS.");
        // Non separare le tracce audio o i sottotitoli dalla playlist originale.
        if (/^#EXT-X-MEDIA:/m.test(body)) return [stream(clip.url, "HLS · Automatica")];
        if (!/^#EXT-X-STREAM-INF:/m.test(body)) {
            if (/^#EXTINF:/m.test(body)) return [stream(clip.url, "HLS · Originale")];
            throw new Error("La playlist HLS non contiene filmati.");
        }
        const variants = new Map();
        const lines = body.split(/\r?\n/).map(row => row.trim());
        const origin = clip.url.split("/").slice(0, 3).join("/");
        const directory = clip.url.slice(0, clip.url.lastIndexOf("/") + 1);
        for (let n = 0; n + 1 < lines.length; n++) {
            if (!lines[n].startsWith("#EXT-X-STREAM-INF:")) continue;
            const height = Number((/\bRESOLUTION=\d+x(\d+)/i.exec(lines[n]) || [])[1]) || 0;
            const rate = Number((/[:,]BANDWIDTH=(\d+)/i.exec(lines[n]) || [])[1]) || 0;
            const raw = lines[n + 1];
            if (!raw || raw.startsWith("#") || raw.startsWith("//")) continue;
            const url = /^https:\/\//i.test(raw) ? raw : raw[0] === "/" ? origin + raw : directory + raw;
            const item = this.directClip(url);
            if (!item || item.name !== "HLS") continue;
            variants.set(url, { url, height, rate });
        }
        // Se il server usa URL relativi complessi, il lettore HLS nativo
        // gestisce direttamente la master senza riscrivere gli indirizzi.
        if (!variants.size) return [stream(clip.url, "HLS · Automatica")];
        return Array.from(variants.values()).sort((a, b) => b.height - a.height || b.rate - a.rate)
            .map(row => stream(row.url, row.height ? row.height + "p" : "HLS"));
    }

    player(value) {
        var url = String(value || "").trim().replace(/&amp;/g, "&");
        if (url.indexOf(FORUM + "https://") === 0) url = url.slice(FORUM.length);
        if (url.indexOf(FORUM + "/https://") === 0) url = url.slice(FORUM.length + 1);
        const bunkr = canonicalBunkr(url);
        url = bunkr || collectionAddress(url) || url;
        var link = url.split("#")[0].split("?")[0].replace(/\/+$/, "");
        var path = link.match(/^https:\/\/([a-z0-9.]+)\/([a-z]+)\/([\w.%-]+)$/i);
        if (!path || /^(?:\.|%2e){1,2}$/i.test(path[3]) || /%2f|%5c/i.test(path[3])) return this.directClip(url);
        var host = path[1].toLowerCase(), kind = path[2], id = path[3];
        var name, album = false;
        if (bunkr && /^[afv]$/.test(kind)) {
            name = "Bunkr";
            album = kind === "a";
            if (this.attachmentLabel({ name, album }, id)) return null;
            if (album && !/^[\w-]{1,128}$/.test(id)) return null;
            // Come in GoFile, l'identificativo resta identico tra i domini di Bunkr.
            // Conserva anche il nome completo nei vecchi collegamenti /v/nome-codice.mp4.
            kind = album ? "a" : "f";
        } else if (/^filester\.(?:gg|me|sh|si)$/.test(host) && /^[df]$/.test(kind)) {
            name = "Filester";
            album = kind === "f";
        } else if ((host === "gofile.io" || host === "www.gofile.io") && kind === "d" && /^[a-z0-9][\w-]{0,127}$/i.test(id)) {
            if (!collectionAddress(url)) return null;
            name = "Gofile";
            host = "gofile.io";
        } else if (host === "pixeldrain.com" && /^[ul]$/.test(kind) && /^[a-z0-9]{1,128}$/i.test(id) &&
                   this.hasApi("forumMedia") && this.hasApi("forumFolders")) {
            if (!collectionAddress(url)) return null;
            name = "Pixeldrain";
        } else if (host === "turbo.cr" && /^(?:embed|v|d)$/.test(kind) && /^[\w-]+$/.test(id)) {
            name = "Turbo";
            kind = "embed";
        } else if (host === "cyberdrop.cr" && /^[ef]$/.test(kind) && /^[\w.-]+$/.test(id)) {
            name = "Cyberdrop";
            kind = "e";
        } else {
            return this.directClip(url);
        }
        var origin = "https://" + host;
        return {
            name: name, origin: origin, url: origin + "/" + kind + "/" + id,
            album: album, folder: name === "Gofile" || name === "Pixeldrain", key: name + ":" + kind + ":" + id,
        };
    }

    sizeLabel(bytes) {
        var mib = Number(bytes) / 1048576;
        if (!isFinite(mib) || mib <= 0) return "";
        return mib >= 1024 ? (mib / 1024).toFixed(2).replace(".", ",") + " GiB"
            : mib.toFixed(1).replace(".", ",") + " MiB";
    }

    imageUrl(value) {
        return forumImage(value);
    }

    rememberImage(store, key, value) {
        if (!value || !key) return;
        var keys = Object.keys(store);
        if (keys.length >= 150 && !store[key]) delete store[keys[0]];
        store[key] = value;
    }

    mediaHeaders(player) {
        return { "Referer": player.url, "Origin": player.origin, "User-Agent": UA };
    }

    async external(player, url, data) {
        var page = url.split("?")[0] === player.url;
        var headers = page ? { "User-Agent": UA } : this.mediaHeaders(player);
        headers["Accept"] = page ? "text/html,application/xhtml+xml" : "application/json";
        if (data) headers["Content-Type"] = "application/json";
        var res;
        try {
            res = data ? await this.client.post(url, headers, data) : await this.client.get(url, headers);
        } catch (e) {
            var offline = new Error(player.name + " non risponde. Controlla la connessione e riprova.");
            offline.status = 0;
            throw offline;
        }
        var code = Number(res && (res.statusCode || res.status)) || 0;
        if (code < 200 || code >= 300) {
            var message = player.name + " ha risposto con errore " + code + ".";
            if (code === 404 || code === 410) message = "Il contenuto non è più disponibile su " + player.name + ".";
            if (code === 429) message = "Troppe richieste a " + player.name + ". Riprova più tardi.";
            var failure = new Error(message);
            failure.status = code;
            throw failure;
        }
        var body = res && res.body != null ? String(res.body) : "";
        if (page) return body;
        try { return JSON.parse(body); } catch (e) {
            throw new Error(player.name + " non ha restituito i dati di riproduzione.");
        }
    }

    jsValue(html, name) {
        var match = html.match(new RegExp("\\bvar\\s+" + name + "\\s*=\\s*(\"(?:[^\"\\\\]|\\\\.)*\")"));
        if (!match) return "";
        try { return String(JSON.parse(match[1]) || ""); } catch (e) { return ""; }
    }

    async previewInfo(player) {
        var info = {};
        if (player.name === "Cyberdrop") {
            var slug = player.url.split("/").pop();
            var details = await this.external(player,
                "https://api.cyberdrop.cr/api/file/info/" + encodeURIComponent(slug));
            if (details && /^video\//i.test(details.type || "")) {
                info.thumb = this.imageUrl(details.thumbnail_url);
                info.size = this.sizeLabel(details.size);
            }
            return info;
        }
        var page = this.player(player.url);
        if (page.name === "Turbo") page.url = page.url.replace("/embed/", "/v/");
        var html = await this.external(page, page.url);
        var doc = new Document(html);
        var meta = doc.selectFirst('meta[property="og:image"]');
        if (meta) info.thumb = this.imageUrl(meta.attr("content"));
        if (page.name === "Filester") {
            var title = (html.match(/<title>([^<]*)<\/title>/i) || [])[1] || "";
            var attachment = this.attachmentLabel(page, title);
            if (attachment) return { attachment: attachment };
        }
        if (page.name === "Turbo") {
            var poster = html.match(/\bdata-poster=["']([^"']+)["']/i);
            if (poster) info.thumb = this.imageUrl(/^\/(?!\/)/.test(poster[1]) ? page.origin + poster[1] : poster[1]) || info.thumb;
            for (var field of doc.select("div.metarow span")) {
                var value = String(field.text || "").trim();
                if (/^\d+:[0-5]\d(?::[0-5]\d)?$/.test(value)) info.duration = value;
                if (/^\d{2,5}[×x]\d{2,5}$/.test(value)) info.resolution = value;
                if (/^[\d.,]+\s*[KMG]i?B$/i.test(value)) info.size = value;
            }
        } else {
            var size = html.match(/>\s*([\d.,]+\s*[KMG]i?B)\s*</i);
            if (size) info.size = size[1];
            if (page.name === "Bunkr") {
                    info.thumb = this.imageUrl(this.jsValue(html, "videoCoverUrl")) || info.thumb;
            }
        }
        return info;
    }

    async turbo(player) {
        var html = await this.external(player, player.url);
        var poster = html.match(/\bdata-poster=["']([^"']+)["']/i);
        if (poster) this.rememberImage(this._posters, player.url, this.imageUrl(poster[1]));
        var match = html.match(/\bconst\s+vvid\s*=\s*['"]([\w-]+)['"]/);
        if (!match) throw new Error("Turbo non ha restituito l'identificativo del filmato.");
        var data = await this.external(player, player.origin + "/api/sign?v=" + encodeURIComponent(match[1]));
        return data && data.success ? data.url : "";
    }

    async bunkr(player) {
        var html = await this.external(player, player.url);
        var file = this.jsValue(html, "jsCDN");
        var service = this.jsValue(html, "signUrl");
        var type = this.jsValue(html, "jsType");
        var poster = this.imageUrl(this.jsValue(html, "videoCoverUrl"));
        this.rememberImage(this._posters, player.url, poster);
        if (!/^video\//i.test(type)) throw new Error("Questa pagina di Bunkr non contiene un file video disponibile.");
        var match = file.match(/^https:\/\/[a-z0-9.-]+\.cdn\.cr(\/[^?#\s]+)$/i);
        if (!match || !/^https:\/\/[a-z0-9.-]+\.cdn\.cr\/sign$/i.test(service)) {
            throw new Error("Bunkr non ha restituito le informazioni del lettore.");
        }
        var path = match[1];
        try { path = decodeURIComponent(path); } catch (e) {}
        var data = await this.external(player, service + "?path=" + encodeURIComponent(path));
        if (!data || !data.token || !data.ex) return "";
        return file + "?token=" + encodeURIComponent(data.token) + "&ex=" + encodeURIComponent(data.ex);
    }

    async filester(player) {
        var known = this.attachmentLabel(player, player.url) || this._attachments[player.key];
        if (known) throw new Error(known + ": questo file non è un video.");
        var slug = player.url.split("/").pop();
        var data = await this.external(player, player.origin + "/v2/api/public/view", { file_slug: slug });
        var label = this.attachmentLabel(player, data && data.file);
        if (label) {
            this._attachments[player.key] = label;
            throw new Error(label + ": questo file non è un video.");
        }
        if (!data || !data.success || !data.file || !data.token || !data.server) return "";
        var server = String(data.server).replace(/\/+$/, "");
        if (!/^https:\/\/[a-z0-9.-]+\.cdn\.cr$/i.test(server)) return "";
        return server + "/v2/" + data.file + "?token=" + encodeURIComponent(data.token);
    }

    async cyberdrop(player) {
        var slug = player.url.split("/").pop();
        var info = await this.external(player,
            "https://api.cyberdrop.cr/api/file/info/" + encodeURIComponent(slug));
        if (!info || !/^video\//i.test(String(info.type || ""))) {
            throw new Error("Questo elemento di Cyberdrop non è un video disponibile.");
        }
        if (!/^https:\/\/api\.cyberdrop\.cr\//i.test(String(info.auth_url || ""))) {
            throw new Error("Cyberdrop non ha restituito l'indirizzo del lettore.");
        }
        this.rememberImage(this._posters, player.url, this.imageUrl(info.thumbnail_url));
        var size = this.sizeLabel(info.size);
        if (size) this._sizes[player.url] = size;
        var result = await this.external(player, info.auth_url);
        return result && result.url ? result.url : "";
    }

    async getVideoList(url) {
        const address = String(url || "");
        const withoutPrefix = address.startsWith(FORUM + "/https://")
            ? address.slice(FORUM.length + 1)
            : address.startsWith(FORUM + "https://") ? address.slice(FORUM.length) : address;
        const gofile = GOFILE_EPISODE.exec(withoutPrefix);
        if (gofile) return this.gofileVideo(gofile);
        const direct = inlineVideo(url);
        if (direct) return [{ url: direct, originalUrl: direct, quality: "Originale", headers: this.getHeaders() }];
        var raw = String(url || "");
        if (raw.indexOf("%3A") >= 0 || raw.indexOf("%3a") >= 0) {
            try { raw = decodeURIComponent(raw); } catch (e) {}
        }
        var player = this.player(raw);
        if (player && player.direct) return this.directStreams(player);
        if (!player) throw new Error("Il forum non ha fornito un collegamento video utilizzabile.");
        if (player.folder) throw new Error("Apri la cartella con l’estensione Gofile e scegli un video.");
        if (player.album) throw new Error("Apri la scheda della discussione e scegli un video dell'album.");
        var file;
        if (player.name === "Turbo") file = await this.turbo(player);
        else if (player.name === "Bunkr") file = await this.bunkr(player);
        else if (player.name === "Filester") file = await this.filester(player);
        else if (player.name === "Cyberdrop") file = await this.cyberdrop(player);
        if (!file || !/^https:\/\/[^\s]+$/i.test(file)) {
            throw new Error(player.name + " non ha dato un indirizzo video valido.");
        }
        // Questi lettori offrono il file originale, non un elenco di risoluzioni.
        return [{
            url: file,
            originalUrl: player.url,
            quality: player.name + " · Originale" + (this._sizes[player.url] ? " · " + this._sizes[player.url] : ""),
            headers: this.mediaHeaders(player),
        }];
    }
}
