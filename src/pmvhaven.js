const mangayomiSources = [
    {
        "name": "PMVHaven",
        "lang": "en",
        "baseUrl": "https://pmvhaven.com",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=pmvhaven.com",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.8.5",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/pmvhaven.js",
    },
];

const DEFAULT_BASE = "https://pmvhaven.com";
const PREF_BASE = "pmvhaven_base_url";
const PREF_PROFILES = "pmvhaven_recent_profiles";
const PREF_SURPRISE = "pmvhaven_surprise_popular";
const PREF_POPULAR_PICK = "pmvhaven_popular_pick";
const PREF_SEEN = "pmvhaven_seen_ids";
const PREF_QUALITY = "pmvhaven_quality";
const LOGIN_HINT = "Per il profilo e i preferiti premi «Accedi» nelle impostazioni dell’estensione PMVHaven.";
const PREF_RELATED = "pmvhaven_related";
const PREF_FAV_TAGS = "pmvhaven_fav_tags";
const PREF_CJK = "pmvhaven_asiatiche";
const PREF_CJK_SEED = "pmvhaven_asiatiche_seme";
const CJK_TTL = 2 * 3600000;
const FAV_TAG = /^[☆★] (?:Aggiungi ai|Togli dai) preferiti: (.+)$/;
const UA =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

// Ordini video della home (sort di /api/videos). «Più visti» sul sito è disabilitato in UI ma l'API risponde.
const VIDEO_ORDERS = [
    ["-releaseDate", "Più recenti"],
    ["releaseDate", "Più vecchi"],
    ["-bayesianRating", "Più votati"],
    ["-views", "Più visti"],
    ["-likes", "Più apprezzati"],
    ["-duration", "Più lunghi"],
    ["duration", "Più corti"],
    ["random", "Casuale"],
];

// Un solo filtro. Il valore è la voce; video e playlist usano sort diversi.
const ORDERS = [
    ["recent", "Più recenti"],
    ["old", "Più vecchi"],
    ["rated", "Più votati"],
    ["views", "Più visti"],
    ["likes", "Più apprezzati"],
    ["long", "Più lunghi"],
    ["short", "Più corti"],
    ["random", "Casuale"],
];

// Pill e tag rapidi della home. Raccomandato richiede il login (personalizedOnly vuoto).
const SECTIONS = [
    ["", "Tutti i video"],
    ["trending", "Di tendenza"],
    ["popular", "Popolare"],
    ["tag:HMV", "HMV"],
    ["tag:TikTok", "TikTok"],
    ["tag:Hypno", "Ipnosi"],
    ["tag:Korean BJ", "BJ coreano"],
];

const DURATIONS = [
    ["600", "10+ minuti"],
    ["1200", "20+ minuti"],
    ["2700", "45+ minuti"],
];

// In cima al filtro. Valore = nome esatto del tag (verificato con /api/videos?tags=…&expandTags=false).
const FRONT_TAGS = [
    ["gooning", "Gooning"],
    ["blacked", "Blacked"],
    ["poppers", "Poppers"],
    ["pmv", "PMV"],
    ["hypno", "Hypno"],
    ["sissy", "Sissy"],
    ["egirls", "Egirl"],
    ["blonde", "Blonde"],
    ["bnwo", "BNWO"],
    ["captions", "Caption"],
    ["ahegao", "Ahegao"],
    ["stockings", "Stockings"],
    ["high heels", "Heels"],
    ["lingerie", "Lingerie"],
    ["chastity", "Chastity"],
    ["asian", "Asian"],
    ["public", "Public"],
];

const PRINCIPALI = [
    ["gooning", "Gooning"],
    ["blacked", "Blacked"],
    ["poppers", "Poppers"],
    // Non è un tag: il sito segna da sé i video con contenuto estremo (includeExtreme=true).
    ["extreme", "Estremi"],
    ["unseen", "Mai visti"],
];

// Video: tag da avere tutti (tagMode=AND). Con tre tag i risultati erano troppo pochi
// (sissy+hypno+captions 86), con due bastano (sissy+hypno 494, egirls+pmv 822).
const PRESETS = [
    ["sissy,hypno", "Sissy Hypno"],
    ["egirls,pmv", "Egirl PMV"],
    ["lingerie", "Lingerie e Tacchi"],
    ["chastity", "Chastity"],
    ["bnwo", "BNWO"],
    ["poppers,blacked|poppers,bbc|poppers,bnwo", "Poppers + Blacked / BBC / BNWO"],
    ["poppers,blacked", "Poppers + Blacked (solo)"],
];

// Playlist: il sito cerca nel nome della playlist (anche parole simili). Scelte le
// parole con più nomi pertinenti: «heels» 29/34 («high heels» trova «high»),
// «egirls» 38/40 («pmv egirl blonde» 1/40). Le altre usano il nome del tag.
const PLAYLIST_TEXT = {
    "sissy,hypno": "sissy hypno caption",
    "egirls,pmv": "egirls",
    "high heels": "heels",
    "extreme": "extreme",
    "poppers,blacked": "poppers",
    "poppers,blacked|poppers,bbc|poppers,bnwo": "poppers",
};

// value = nome tag (il filtro ?tags= è case-insensitive).
const TAGS = [
    ["blowjob", "Blowjob"],
    ["big ass", "Big Ass"],
    ["big boobs", "Big Boobs"],
    ["cumshot", "Cumshot"],
    ["riding", "Riding"],
    ["goon", "Goon"],
    ["teen", "Teen"],
    ["hardcore", "Hardcore"],
    ["bbc", "BBC"],
    ["big dick", "Big Dick"],
    ["cute", "Cute"],
    ["splitscreen", "Splitscreen"],
    ["cum", "Cum"],
    ["doggystyle", "Doggystyle"],
    ["anal", "Anal"],
    ["facial", "Facial"],
    ["bouncing tits", "Bouncing Tits"],
    ["cum on face", "Cum On Face"],
    ["cowgirl", "Cowgirl"],
    ["blonde", "Blonde"],
    ["ass shake", "Ass Shake"],
    ["teasing", "Teasing"],
    ["brunette", "Brunette"],
    ["tiktok", "Tiktok"],
    ["interracial", "Interracial"],
    ["big tits", "Big Tits"],
    ["gooning", "Gooning"],
    ["dancing", "Dancing"],
    ["oral", "Oral"],
    ["asian", "Asian"],
    ["deepthroat", "Deepthroat"],
    ["pawg", "PAWG"],
    ["hmv", "HMV"],
    ["cum in mouth", "Cum In Mouth"],
    ["twerking", "Twerking"],
    ["multiple girls", "Multiple Girls"],
    ["white girl", "White Girl"],
    ["pov", "POV"],
    ["big booty", "Big Booty"],
    ["blacked", "Blacked"],
    ["rough", "Rough"],
    ["creampie", "Creampie"],
    ["missionary", "Missionary"],
    ["milf", "Milf"],
    ["handjob", "Handjob"],
    ["threesome", "Threesome"],
    ["japanese", "Japanese"],
    ["fun", "Fun"],
    ["bnwo", "BNWO"],
    ["jav", "JAV"],
    ["gangbang", "Gangbang"],
    ["tribute", "Tribute"],
    ["huge ass", "Huge Ass"],
    ["non-nude", "Non-nude"],
    ["ahegao", "Ahegao"],
    ["big black cock", "Big Black Cock"],
    ["hypno", "Hypno"],
    ["sissy", "Sissy"],
    ["ass clap", "Ass Clap"],
    ["bbc only", "BBC Only"],
    ["cosplay", "Cosplay"],
    ["transgender", "Transgender"],
    ["natural tits", "Natural Tits"],
    ["hentai", "Hentai"],
    ["3d", "3D"],
    ["boobjob", "Boobjob"],
    ["double penetration", "Double Penetration"],
    ["oil", "Oil"],
    ["cum on tits", "Cum On Tits"],
    ["black dick", "Black Dick"],];
const NAME2TAG = {};
function rememberTag(pair) {
    NAME2TAG[pair[0].toLowerCase()] = pair[0];
    NAME2TAG[pair[1].toLowerCase()] = pair[0];
}
for (var _i = 0; _i < TAGS.length; _i++) rememberTag(TAGS[_i]);
for (var _j = 0; _j < FRONT_TAGS.length; _j++) rememberTag(FRONT_TAGS[_j]);

// Asiatiche non usa la parola «asian»: sul sito quella ricerca è quasi tutta in inglese.
// Si interrogano caratteri che l'indice del sito trova davvero (misurati: coprono la
// quasi totalità dei titoli con han, hangul o kana) e poi si tiene solo il titolo
// che contiene quella scrittura. Hiragana/katakana senza il solo trattino ー o il
// punto ・, così un titolo inglese con un trattino non passa per giapponese.
var CJK_HAN = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
var CJK_HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/;
var CJK_KANA = /[\u3041-\u3096\u30A1-\u30FA\u31F0-\u31FF\uFF66-\uFF6F\uFF71-\uFF9D]/;
// Prima quelle che trovano più video e quelle coreane, che ne trovano pochi: se il
// sito chiede di rallentare, ogni lingua ha già qualcosa.
var CJK_QUERIES = [
    "的", "女", "日", "小", "丝", "美", "情", "子", "み",
    "한", "수", "이", "나", "더", "다", "한국", "な", "り", "の",
    "娘", "多", "一", "乳", "本", "出", "き", "し", "不", "交",
    "国", "人", "射", "教", "无", "黑", "白", "和", "る", "口",
    "夜", "快", "了", "中", "服", "生", "겨울", "밤",
];
// Come Gofile: solo età e minorenne. Vale solo per Asiatiche.
var CJK_BLOCK = new RegExp([
    "\\bunderage\\b", "\\bpre[-\\s]?teens?\\b", "\\bjailbait\\b", "\\bpedoph", "\\bpaedophil",
    "\\binfant\\b", "\\btoddler\\b", "\\bminors?\\b",
    "未成年",
    "(?:^|[^\\d])(?:1[0-7]|[1-9])\\s*(?:yo|y\\.o\\.?|years?\\s*old)\\b",
].join("|"), "i");

class DefaultExtension extends MProvider {
    hasApi(name, minBuild) {
        if (typeof mangayomi === "undefined" || !mangayomi ||
            typeof mangayomi.has !== "function" || !mangayomi.has(name)) return false;
        // Le build precedenti espongono gli stessi flag ma non tutte le correzioni.
        return !minBuild || (/^\d+$/.test(String(mangayomi.build)) && Number(mangayomi.build) >= minBuild);
    }

    filteredList(filters) {
        return this.hasApi("filtersOnLists", 135) && Array.isArray(filters) && filters.some(function (item) {
            return item && item.type_name === "SelectFilter" && Number(item.state) > 0;
        });
    }

    constructor() {
        super();
        this.client = new Client({ verifyCertificates: true });
    }

    getPreference(key) {
        return new SharedPreferences().get(key);
    }

    rememberProfile(name) {
        name = this.cleanLine(name);
        if (!name) return;
        try {
            var prefs = new SharedPreferences();
            var raw = prefs.getString(PREF_PROFILES, "") || "";
            var list = [name];
            var parts = String(raw).split("\n");
            for (var i = 0; i < parts.length && list.length < 3; i++) {
                var s = parts[i].trim();
                if (s && s.toLowerCase() !== name.toLowerCase()) list.push(s);
            }
            prefs.setString(PREF_PROFILES, list.join("\n"));
        } catch (e) {}
    }

    recentProfiles() {
        var raw = "";
        try { raw = new SharedPreferences().getString(PREF_PROFILES, "") || ""; } catch (e) {}
        var out = [];
        var seen = {};
        var parts = String(raw).split("\n");
        for (var i = 0; i < parts.length && out.length < 3; i++) {
            var s = parts[i].trim();
            var key = s.toLowerCase();
            if (!s || seen[key]) continue;
            seen[key] = true;
            out.push(s);
        }
        return out;
    }

    rememberSeen(id) {
        id = String(id || "").trim();
        if (!id || id.indexOf("pmv:") === 0) return;
        try {
            var prefs = new SharedPreferences();
            var raw = prefs.getString(PREF_SEEN, "") || "";
            var list = [id];
            var parts = String(raw).split("\n");
            for (var i = 0; i < parts.length && list.length < 500; i++) {
                var s = parts[i].trim();
                if (s && s !== id) list.push(s);
            }
            prefs.setString(PREF_SEEN, list.join("\n"));
        } catch (e) {}
    }

    seenSet() {
        var set = {};
        try {
            var raw = new SharedPreferences().getString(PREF_SEEN, "") || "";
            var parts = String(raw).split("\n");
            for (var i = 0; i < parts.length && i < 500; i++) {
                var s = parts[i].trim();
                if (s) set[s] = true;
            }
        } catch (e) {}
        return set;
    }

    hideSeen(parsed) {
        var seen = this.seenSet();
        var src = (parsed && parsed.list) || [];
        var list = [];
        for (var i = 0; i < src.length; i++) {
            var link = String(src[i].link || "");
            var last = link.split("?")[0].split("/").pop();
            if (seen[link] || (last && seen[last])) continue;
            list.push(src[i]);
        }
        return { list: list, hasNextPage: !!(parsed && parsed.hasNextPage) };
    }

    surpriseOn() {
        try {
            var v = new SharedPreferences().get(PREF_SURPRISE);
            if (v === false || v === "false" || v === 0) return false;
        } catch (e) {}
        return true;
    }

    savedPopular() {
        try { return String(new SharedPreferences().getString(PREF_POPULAR_PICK, "") || ""); } catch (e) { return ""; }
    }

    savePopular(pick) {
        return this.writePref(PREF_POPULAR_PICK, pick);
    }

    // Ordini peso 5, categorie in cima al filtro peso 1.
    popularPool() {
        var pool = [];
        // «Più recenti» è già la scheda Recenti: in Popolare non va estratto.
        for (var i = 0; i < VIDEO_ORDERS.length; i++) {
            if (VIDEO_ORDERS[i][0] === "-releaseDate") continue;
            pool.push({ pick: "o:" + VIDEO_ORDERS[i][0], w: 5 });
        }
        for (var j = 0; j < FRONT_TAGS.length; j++) pool.push({ pick: "q:" + FRONT_TAGS[j][0], w: 1 });
        return pool;
    }

    rollPopular(prev) {
        var pool = this.popularPool();
        var previous = String(prev || "");
        if (previous.indexOf("o:random:") === 0) previous = "o:random";
        var choices = [];
        for (var i = 0; i < pool.length; i++) if (pool[i].pick !== previous) choices.push(pool[i]);
        if (!choices.length) choices = pool;
        var total = 0;
        for (var t = 0; t < choices.length; t++) total += choices[t].w;
        var hit = Math.random() * total;
        var acc = 0;
        for (var c = 0; c < choices.length; c++) {
            acc += choices[c].w;
            if (hit < acc) {
                var chosen = choices[c].pick;
                // Pagine 2-11 dei recenti: la pagina 1 è identica alla scheda Recenti.
                if (chosen === "o:random") chosen = "o:random:" + (2 + Math.floor(Math.random() * 10));
                return chosen;
            }
        }
        return choices[0].pick;
    }

    async loadPopular(pick, page) {
        if (pick.indexOf("q:") === 0) {
            return this.api("/api/videos?tags=" + encodeURIComponent(pick.slice(2)) + "&tagMode=AND&expandTags=false&sort=-views&page=" + page);
        }
        if (pick.indexOf("o:random:") === 0) {
            var start = Math.max(2, parseInt(pick.slice(9), 10) || 2);
            var n = start + (page > 1 ? page - 1 : 0);
            if (n > 11) n = ((n - 2) % 10) + 2;
            return this.api("/api/videos?sort=-releaseDate&page=" + n);
        }
        var sort = pick.indexOf("o:") === 0 ? pick.slice(2) : "-views";
        return this.api("/api/videos?sort=" + encodeURIComponent(sort) + "&page=" + page);
    }

    getBaseUrl() {
        var v = this.getPreference(PREF_BASE);
        return (v && v.length ? v : DEFAULT_BASE).replace(/\/+$/, "");
    }

    headers() {
        // Il client dell’app aggiunge la sessione solo al sito di destinazione.
        return {
            "User-Agent": UA,
            "Accept": "application/json",
            "Referer": this.getBaseUrl() + "/",
        };
    }
    // Archivio interno dell'estensione (getString/setString), separato dalle impostazioni.
    readPref(key) {
        try { return String(new SharedPreferences().getString(key, "") || "").trim(); } catch (e) { return ""; }
    }

    // L'app scrive in coda: chi deve rileggere il valore alla pagina dopo lo aspetta.
    async writePref(key, value) {
        try { await new SharedPreferences().setString(key, value); } catch (e) {}
    }

    // Tutti i nome=valore di Set-Cookie (Mangayomi li unisce con ", ").
    cookiePairs(raw) {
        var out = [];
        var parts = String(raw || "").split(/,(?=\s*[A-Za-z0-9_.-]+=)/);
        for (var i = 0; i < parts.length; i++) {
            if (/;\s*max-age\s*=\s*(?:0|-\d+)\b/i.test(parts[i])) continue;
            var expires = /;\s*expires=([^;]+)/i.exec(parts[i]);
            if (expires && Date.parse(expires[1]) <= Date.now()) continue;
            var pair = parts[i].split(";")[0].trim();
            if (pair.indexOf("=") > 0) out.push(pair);
        }
        return out;
    }

    headerOf(res, name) {
        var h = res && res.headers;
        if (!h) return "";
        var keys = Object.keys(h);
        for (var i = 0; i < keys.length; i++) {
            if (String(keys[i]).toLowerCase() === name) return String(h[keys[i]]);
        }
        return "";
    }

    supportsLogin() {
        return true;
    }

    getLoginFields() {
        return [
            { key: "email", label: "Email", type: "email" },
            { key: "password", label: "Password", type: "password" },
        ];
    }

    // La build 135 chiama login(fields), non legge credenziali dalle preferenze.
    async login(fields) {
        return this.loginSource(fields);
    }

    // Stesso accesso Better Auth del sito. Non inviare mai le credenziali a un
    // dominio personalizzato o alla destinazione di un reindirizzamento.
    async loginSource(fields) {
        var email = String(fields && fields.email || "").trim();
        var password = String(fields && fields.password || "");
        if (!email || !password) throw new Error("PMVHaven: inserisci email e password.");
        if (this.getBaseUrl() !== DEFAULT_BASE) {
            throw new Error("PMVHaven: per accedere ripristina il dominio ufficiale " + DEFAULT_BASE + ".");
        }
        var client = new Client({ followRedirects: false, verifyCertificates: true });
        var res;
        try {
            res = await client.post(
                DEFAULT_BASE + "/api/auth/sign-in/email",
                {
                    "User-Agent": UA,
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                    "Origin": DEFAULT_BASE,
                    "Referer": DEFAULT_BASE + "/login",
                },
                { email: email, password: password, rememberMe: true },
                15000, { retry: false }
            );
        } catch (e) {
            throw new Error("PMVHaven: connessione non riuscita durante l’accesso.");
        }
        var code = Number(res && (res.statusCode || res.status)) || 0;
        if (code === 429) throw new Error("PMVHaven: troppe richieste (HTTP 429). Riprova più tardi.");
        if (/challenge/i.test(this.headerOf(res, "cf-mitigated")) || /<title[^>]*>\s*Just a moment/i.test(res && res.body)) {
            throw new Error("PMVHaven richiede una verifica sul sito prima dell’accesso.");
        }
        if (code === 400 || code === 401 || code === 422) throw new Error("LOGIN_FAILED");
        if (code < 200 || code >= 300) throw new Error("PMVHaven: accesso non riuscito (HTTP " + code + ").");
        var result = res.body;
        if (typeof result === "string") {
            try { result = JSON.parse(result); } catch (e) { result = null; }
        }
        if (result && result.twoFactorRedirect) throw new Error("PMVHaven richiede una seconda verifica sul sito.");
        if (result && (result.error || result.success === false)) throw new Error("LOGIN_FAILED");
        var pairs = this.cookiePairs(this.headerOf(res, "set-cookie")).filter(function (p) {
            return /^(?:[a-z0-9_.-]+[._-])?session(?:[._-]?token)?(?:\.\d+)?=[^\s;,]+$/i.test(p);
        });
        if (!pairs.length) throw new Error("PMVHaven: il sito non ha restituito una sessione valida.");
        return { cookies: pairs.join("; ") };
    }

    // Mangayomi rimuove la sessione e le credenziali dal proprio archivio sicuro.
    async logout() {}

    async currentUser(required) {
        var session = null;
        try {
            session = await this.api("/api/auth/session");
        } catch (e) {
            if (required && e && e.status === 401) throw new Error("NOT_LOGGED_IN: " + LOGIN_HINT);
            if (required) throw e;
        }
        var user = session && (session.user || (session.data && session.data.user));
        return user && (user.id || user._id) ? user : null;
    }

    filterValue(filters, name) {
        if (!filters || !filters.length) return "";
        for (var i = 0; i < filters.length; i++) {
            var f = filters[i];
            if (!f || f.type_name !== "SelectFilter" || f.name !== name) continue;
            var opt = f.values && f.values[f.state];
            return opt && opt.value != null ? String(opt.value) : "";
        }
        return "";
    }

    async api(path) {
        var res = await this.client.get(this.getBaseUrl() + path, this.headers());
        var code = Number(res && (res.statusCode || res.status)) || 0;
        if (code >= 400) {
            var error = new Error(code === 429 ? "PMVHaven: troppe richieste (HTTP 429). Riprova più tardi."
                : "PMVHaven ha risposto con errore HTTP " + code + ".");
            error.status = code;
            throw error;
        }
        if (res && res.body && typeof res.body === "object") return res.body;
        try {
            return JSON.parse(String(res && res.body || ""));
        } catch (e) {
            throw new Error("PMVHaven: risposta non valida. Riprova più tardi.");
        }
    }

    toList(json, minSec) {
        var vids = json.videos || [];
        if (!vids.length && Array.isArray(json.data) && json.data[0] && json.data[0].title) vids = json.data;
        var list = [];
        var raw = [];
        for (var i = 0; i < vids.length; i++) {
            var v = vids[i];
            var name = this.cleanLine(v && v.title);
            if (!v || !v._id || !name) continue;
            var item = {
                name: name,
                imageUrl: this.httpUrl(v.thumbnailUrl || v.thumbnail),
                link: v._id,
            };
            raw.push(item);
            if (minSec && v.durationSeconds != null && Number(v.durationSeconds) < minSec) continue;
            list.push(item);
        }
        if (minSec && !list.length) list = raw;
        this.noteListed(vids);
        var hasNext = json.pagination ? !!json.pagination.hasNext : list.length > 0;
        return { list: list, hasNextPage: hasNext };
    }

    // L'elenco dice già i tag di ogni video: aprendo una scheda i simili si chiedono
    // insieme ai dati del video, invece che dopo.
    noteListed(rows) {
        if (!this.hasApi("cache") || !rows.length) return;
        var slim = rows.filter(function (v) { return v && v._id && v.title; }).map(function (v) {
            var tags = Array.isArray(v.top5Tags) && v.top5Tags.length ? v.top5Tags : (Array.isArray(v.tags) ? v.tags : []);
            return { _id: v._id, title: v.title, duration: v.duration, uploadDate: v.uploadDate,
                thumbnailUrl: v.thumbnailUrl || v.thumbnail, top5Tags: tags.slice(0, 2) };
        });
        try { mangayomi.cache.set("listed", JSON.stringify(slim.concat(this.listedRows()).slice(0, 120)), 3600000); } catch (e) {}
    }

    listedRows() {
        try {
            var rows = this.hasApi("cache") && JSON.parse(mangayomi.cache.get("listed") || "[]");
            return Array.isArray(rows) ? rows : [];
        } catch (e) { return []; }
    }

    // Sapere se c'è un accesso serve solo al tag dei preferiti: non si richiede a ogni
    // scheda. Accesso e uscita svuotano questa memoria.
    async isLogged() {
        var known = this.hasApi("cache") ? mangayomi.cache.get("logged") : null;
        if (known) return known === "1";
        var logged = !!(await this.currentUser());
        if (this.hasApi("cache")) mangayomi.cache.set("logged", logged ? "1" : "0", 600000);
        return logged;
    }

    toPlaylists(json) {
        var rows = json.data || json.playlists || [];
        var list = [];
        for (var i = 0; i < rows.length; i++) {
            var p = rows[i];
            var name = this.cleanLine(p && p.name);
            if (!p || !p._id || !name) continue;
            list.push({
                name: name,
                imageUrl: this.httpUrl(p.thumbnailUrl || p.thumbnail),
                link: "/playlists/" + p._id,
            });
        }
        var hasNext = false;
        if (json.meta) hasNext = !!(json.meta.hasMore || (json.meta.page && json.meta.totalPages && json.meta.page < json.meta.totalPages));
        else if (json.pagination) hasNext = !!json.pagination.hasNext;
        return { list: list, hasNextPage: hasNext };
    }

    totalPages(json) {
        var p = json.pagination || json.meta || {};
        var n = parseInt(p.totalPages, 10);
        return n > 0 ? n : 1;
    }

    since(days) {
        return new Date(Date.now() - days * 86400000).toISOString();
    }

    formatCount(raw) {
        var n = Number(raw);
        if (!isFinite(n)) return "";
        if (n >= 1000000) {
            var m = n / 1000000;
            return (m >= 10 ? String(Math.round(m)) : String(Math.round(m * 10) / 10)) + "M";
        }
        if (n >= 1000) {
            var k = n / 1000;
            return (k >= 10 ? String(Math.round(k)) : String(Math.round(k * 10) / 10)) + "K";
        }
        return String(Math.round(n));
    }

    orderedTags() {
        var seen = {};
        var out = [];
        function push(pair) {
            var key = pair[0].toLowerCase();
            if (seen[key]) return;
            seen[key] = true;
            out.push(pair);
        }
        for (var i = 0; i < FRONT_TAGS.length; i++) push(FRONT_TAGS[i]);
        for (var j = 0; j < TAGS.length; j++) push(TAGS[j]);
        return out;
    }

    // Preset «uno o l'altro»: gruppi separati da «|», ognuno con tutti i suoi tag
    // (es. poppers+blacked | poppers+bbc | poppers+bnwo). Il sito non fa l'OR fra
    // tag: si leggono i gruppi, si tolgono i doppioni e si ordinano qui. Ogni gruppo
    // arriva già ordinato, quindi per la pagina N bastano le sue prime N pagine.
    async anyOfGroups(groups, extraTags, spec, minSec, page, extreme) {
        var self = this, per = 32, failure = null;
        var sort = spec.random ? "-releaseDate" : spec.sort;
        var read = async function (job) {
            var tags = extraTags.concat(job.group.split(","));
            var path = "/api/videos?tags=" + encodeURIComponent(tags.join(",")) + "&tagMode=AND&expandTags=false&sort=" + encodeURIComponent(sort);
            if (extreme) path += "&includeExtreme=true";
            try { return await self.api(path + "&page=" + job.page); } catch (e) { failure = e; return null; }
        };
        var jobs = [];
        for (var n = 1; n <= (spec.random ? 1 : page); n++) {
            groups.forEach(function (group) { jobs.push({ group: group, page: n }); });
        }
        var pages = await this.mapPool(jobs, 4, read);
        if (spec.random) {
            // Una pagina a caso di ogni gruppo, fra quelle che il sito dichiara.
            pages = await this.mapPool(jobs.map(function (job, i) {
                return { group: job.group, page: 1 + Math.floor(Math.random() * (pages[i] ? self.totalPages(pages[i]) : 1)), first: pages[i] };
            }), 4, async function (job) { return job.page === 1 ? job.first : await read(job); });
        }
        if (!pages.some(Boolean)) throw failure || new Error("PMVHaven: elenco non disponibile. Riprova più tardi.");
        var seen = {}, all = [];
        pages.forEach(function (json) {
            ((json && (json.data || json.videos)) || []).forEach(function (v) {
                if (!v || !v._id || seen[v._id]) return;
                seen[v._id] = 1;
                all.push(v);
            });
        });
        if (spec.random) {
            all = this.cjkShuffle(all);
            return this.toList({ data: all.slice(0, per), pagination: { hasNext: all.length > 0 } }, minSec);
        }
        var desc = sort.charAt(0) === "-";
        var field = sort.replace(/^-/, "");
        if (field === "duration") field = "durationSeconds";
        var val = function (v) {
            var x = v[field];
            if (typeof x === "string" && /date/i.test(field)) return Date.parse(x) || 0;
            return Number(x) || 0;
        };
        all.sort(function (a, b) { return desc ? val(b) - val(a) : val(a) - val(b); });
        var more = all.length > page * per || pages.slice(-groups.length).some(function (json) {
            return !!(json && json.pagination && json.pagination.hasNext);
        });
        return this.toList({ data: all.slice((page - 1) * per, page * per), pagination: { hasNext: more } }, minSec);
    }

    async loadQuery(path, page, random, maxRandom) {
        var join = path.indexOf("?") >= 0 ? "&" : "?";
        if (!random) return this.api(path + join + "page=" + page);
        var cap = maxRandom || 0;
        if (cap) {
            var n = 1 + Math.floor(Math.random() * cap);
            var picked = await this.api(path + join + "page=" + n);
            var rows = picked.data || picked.videos || [];
            if (Array.isArray(rows) && rows.length) return picked;
            return this.api(path + join + "page=1");
        }
        var first = await this.api(path + join + "page=1");
        var total = this.totalPages(first);
        var n2 = 1 + Math.floor(Math.random() * total);
        if (n2 === 1) return first;
        return this.api(path + join + "page=" + n2);
    }

    async getPopular(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        if (!this.surpriseOn()) return this.toList(await this.api("/api/videos?sort=-views&page=" + page));
        var prev = this.savedPopular();
        if (prev === "o:-releaseDate") prev = "";
        var pick = page > 1 && prev ? prev : this.rollPopular(prev);
        if (page <= 1 || !prev) await this.savePopular(pick);
        return this.toList(await this.loadPopular(pick, page));
    }

    async getLatestUpdates(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        return this.toList(await this.api("/api/videos?sort=-uploadDate&page=" + page));
    }

    orderQuery(order) {
        if (!order || order === "random") return { sort: "-releaseDate", random: order === "random" };
        return { sort: order, random: false };
    }

    videoSort(kind) {
        var table = {
            recent: "-releaseDate",
            old: "releaseDate",
            rated: "-bayesianRating",
            views: "-views",
            likes: "-likes",
            long: "-duration",
            short: "duration",
            random: "random",
        };
        return table[kind] || "-releaseDate";
    }

    playlistSort(kind) {
        var table = {
            recent: "-createdAt",
            old: "createdAt",
            rated: "-bayesianRating",
            views: "-views",
            likes: "-likes",
            long: "-views",
            short: "createdAt",
            random: "-createdAt",
        };
        return table[kind] || "-createdAt";
    }

    byVideoCount(json, dir) {
        var copy = {};
        for (var k in json) copy[k] = json[k];
        var rows = (json.data || []).slice();
        rows.sort(function (a, b) {
            var av = Number(a && (a.validVideoCount != null ? a.validVideoCount : a.videoCount)) || 0;
            var bv = Number(b && (b.validVideoCount != null ? b.validVideoCount : b.videoCount)) || 0;
            return dir < 0 ? bv - av : av - bv;
        });
        copy.data = rows;
        return copy;
    }

    playlistId(raw) {
        var s = String(raw || "");
        var m = s.match(/\/playlists\/([a-f0-9]{24})/i);
        if (m) return m[1];
        m = s.match(/playlist:([a-f0-9]{24})/i) || s.match(/playlist%3A([a-f0-9]{24})/i);
        if (m) return m[1];
        return "";
    }

    playlistVideos(json) {
        var d = json && json.data;
        var pag = (json && (json.pagination || json.meta)) || {};
        if (Array.isArray(d)) return { info: {}, videos: d, pagination: pag };
        var info = d && typeof d === "object" ? d : (json || {});
        var vids = info.videoDetails;
        if (!Array.isArray(vids) || !vids.length) {
            if (Array.isArray(info.videos) && info.videos[0] && info.videos[0]._id) vids = info.videos;
            else vids = [];
        }
        if (!pag.page && info.pagination) pag = info.pagination;
        return { info: info, videos: vids, pagination: pag };
    }

    loginItem() {
        return {
            list: [{
                name: LOGIN_HINT,
                imageUrl: "",
                link: "pmv:login",
            }],
            hasNextPage: false,
        };
    }

    profileStamp(value) {
        if (typeof value === "number" && isFinite(value)) return value;
        var n = Date.parse(String(value || ""));
        return isFinite(n) ? n : 0;
    }

    async myProfile(page) {
        var user = await this.currentUser(true);
        var id = user && (user.id || user._id);
        if (!id) return this.loginItem();

        // Una lista accessibile resta utile se l'altra non risponde. Non scambiare
        // due errori per un profilo vuoto e non insistere dopo un limite del sito.
        var failed = null;
        function profileFailure(e) {
            if (e.status === 429) throw e;
            if (e.status === 401) throw new Error("NOT_LOGGED_IN: " + LOGIN_HINT);
            if (!failed) failed = e;
        }
        var favJson = {};
        var postJson = {};
        try {
            // La scheda Preferiti del profilo chiama /api/users/{id}/favorites, non /api/user/favorites.
            favJson = await this.api("/api/users/" + encodeURIComponent(id) + "/favorites?page=1&limit=50&sortBy=added&sortOrder=desc");
        } catch (e1) { profileFailure(e1); }
        try {
            postJson = await this.api("/api/users/" + encodeURIComponent(id) + "/posts?page=1&limit=50");
        } catch (e2) { profileFailure(e2); }

        var byId = {};
        var favs = favJson.favorites || favJson.videos || favJson.items || [];
        if (!favs.length && Array.isArray(favJson.data)) favs = favJson.data;
        if (!favs.length && favJson.data && Array.isArray(favJson.data.favorites)) favs = favJson.data.favorites;
        for (var i = 0; i < favs.length; i++) {
            var rawFav = favs[i] || {};
            if (typeof rawFav === "string") rawFav = { _id: rawFav };
            var nested = rawFav.video || rawFav.videoId;
            var fav = nested && typeof nested === "object" ? nested : rawFav;
            var favId = fav._id || fav.id || (typeof nested === "string" ? nested : "");
            if (!favId) continue;
            var favAt = this.profileStamp(rawFav.favoritedAt || rawFav.addedAt || fav.uploadDate || fav.releaseDate);
            byId[favId] = {
                id: favId,
                name: this.cleanLine(fav.title) || "Video",
                imageUrl: this.httpUrl(fav.thumbnailUrl || fav.thumbnail),
                at: favAt,
            };
        }
        var posts = postJson.data || postJson.posts || [];
        if (!posts.length && postJson.data && Array.isArray(postJson.data.posts)) posts = postJson.data.posts;
        for (var p = 0; p < posts.length; p++) {
            var post = posts[p] || {};
            if (!post.isRepost) continue;
            var vid = post.videoId || post.video;
            var video = vid && typeof vid === "object" ? vid : {};
            var vidId = video._id || video.id || (typeof vid === "string" ? vid : "");
            if (!vidId) continue;
            var at = this.profileStamp(post.createdAt);
            var prev = byId[vidId];
            if (prev && prev.at >= at) continue;
            byId[vidId] = {
                id: vidId,
                name: this.cleanLine(video.title) || (prev && prev.name) || "Video",
                imageUrl: this.httpUrl(video.thumbnailUrl || video.thumbnail) || (prev && prev.imageUrl) || "",
                at: at || (prev && prev.at) || 0,
            };
        }
        var rows = [];
        for (var key in byId) rows.push(byId[key]);
        if (!rows.length && failed) throw failed;
        rows.sort(function (a, b) { return b.at - a.at; });
        var size = 24;
        var start = (page > 1 ? page - 1 : 0) * size;
        var slice = rows.slice(start, start + size);
        var list = [];
        for (var n = 0; n < slice.length; n++) {
            list.push({ name: slice[n].name, imageUrl: slice[n].imageUrl, link: slice[n].id });
        }
        return { list: list, hasNextPage: start + size < rows.length };
    }

    cjkScriptOf(name) {
        if (CJK_HANGUL.test(name)) return "ko";
        if (CJK_KANA.test(name)) return "ja";
        if (CJK_HAN.test(name)) return "zh";
        return "";
    }

    cjkScriptOk(name, mode) {
        var han = CJK_HAN.test(name);
        var hangul = CJK_HANGUL.test(name);
        var kana = CJK_KANA.test(name);
        if (mode === "ko") return hangul;
        if (mode === "ja") return kana;
        if (mode === "zh") return han && !hangul && !kana;
        return han || hangul || kana;
    }

    cjkBlocked(v, name) {
        var parts = [name || ""];
        parts.push(this.cleanBlock(v && v.description));
        parts.push(this.cleanLine(v && (v.uploader || v.uploaderUsername)));
        var tags = ((v && v.tags) || []).concat((v && v.top5Tags) || []);
        for (var i = 0; i < tags.length; i++) parts.push(this.cleanLine(tags[i]));
        return CJK_BLOCK.test(parts.join("\n"));
    }

    cjkHasTags(v, need) {
        if (!need || !need.length) return true;
        var have = {};
        var tags = v.tags || [];
        for (var i = 0; i < tags.length; i++) have[String(tags[i]).toLowerCase()] = 1;
        for (var j = 0; j < need.length; j++) {
            if (!have[String(need[j]).toLowerCase()]) return false;
        }
        return true;
    }

    cjkAnyGroup(v, groups) {
        for (var g = 0; g < groups.length; g++) {
            var parts = String(groups[g] || "").split(",");
            var need = [];
            for (var i = 0; i < parts.length; i++) if (parts[i]) need.push(parts[i]);
            if (need.length && this.cjkHasTags(v, need)) return true;
        }
        return false;
    }

    // Con lo stesso seme l'ordine casuale è sempre lo stesso: serve a non ripetere
    // i video quando si passa alla pagina dopo.
    cjkShuffle(rows, seed) {
        var arr = rows.slice(), state = seed || 1 + Math.floor(Math.random() * 2147483646);
        for (var i = arr.length - 1; i > 0; i--) {
            state = (state * 48271) % 2147483647;
            var j = state % (i + 1);
            var t = arr[i];
            arr[i] = arr[j];
            arr[j] = t;
        }
        return arr;
    }

    sortCjk(rows, kind) {
        var arr = rows.slice();
        var date = function (v) { return Date.parse(v.releaseDate || "") || 0; };
        var seconds = function (v) { return Number(v.durationSeconds) || 0; };
        var key = {
            recent: date,
            old: function (v) { return -date(v); },
            rated: function (v) { return Number(v.bayesianRating) || 0; },
            views: function (v) { return Number(v.views) || 0; },
            likes: function (v) { return Number(v.likes) || 0; },
            long: seconds,
            short: function (v) { return -seconds(v); },
        }[kind || "recent"];
        if (key) arr.sort(function (a, b) { return key(b) - key(a); });
        return arr;
    }

    async mapPool(items, limit, fn) {
        var out = new Array(items.length);
        var next = 0;
        var run = async function () {
            while (next < items.length) {
                var i = next++;
                out[i] = await fn(items[i]);
            }
        };
        var jobs = [];
        var n = limit < items.length ? limit : items.length;
        for (var w = 0; w < n; w++) jobs.push(run());
        await Promise.all(jobs);
        return out;
    }

    // null = il sito non ha risposto a questa ricerca: va rifatta.
    async fetchCjkQuery(q) {
        var rows = [];
        for (var p = 1; p <= 4; p++) {
            var json;
            try {
                json = await this.api("/api/videos/search?q=" + encodeURIComponent(q) + "&sort=-uploadDate&limit=100&page=" + p);
            } catch (e) {
                if (p === 1) return null;
                break;
            }
            var part = (json && (json.data || json.videos)) || [];
            for (var i = 0; i < part.length; i++) rows.push(part[i]);
            var pag = json && json.pagination;
            if (!part.length || !pag || !pag.hasNext) break;
        }
        return rows;
    }

    cjkSlim(v, name) {
        var tags = [];
        var seen = {};
        var src = (v.tags || []).concat(v.top5Tags || []);
        for (var i = 0; i < src.length; i++) {
            var t = this.cleanLine(src[i]);
            var key = t.toLowerCase();
            if (!t || seen[key]) continue;
            seen[key] = 1;
            tags.push(t);
        }
        var up = this.cleanLine(v.uploader || v.uploaderUsername);
        var desc = this.cleanBlock(v.description || "");
        return {
            _id: v._id,
            name: name,
            imageUrl: v.thumbnailUrl || v.thumbnail || "",
            tags: tags,
            releaseDate: v.releaseDate || v.uploadDate || "",
            views: Number(v.views) || 0,
            likes: Number(v.likes) || 0,
            bayesianRating: Number(v.bayesianRating) || 0,
            durationSeconds: v.durationSeconds != null ? Number(v.durationSeconds) : null,
            hasExtremeContent: !!v.hasExtremeContent,
            more: (up + " " + desc).slice(0, 300).trim(),
        };
    }

    // Il sito accetta 60 richieste al minuto e questo elenco ne vuole una cinquantina:
    // si conserva fra un'apertura e l'altra. La prima volta si leggono tutte le
    // ricerche; dopo due ore, aprendo la prima pagina, se ne rinnovano dodici per
    // volta. Quelle che il sito respinge restano in coda per l'apertura seguente.
    async cjkCorpus(page) {
        var now = Date.now(), today = Math.floor(now / 86400000), saved = null;
        try { saved = JSON.parse(this.readPref(PREF_CJK) || "null"); } catch (e) {}
        if (!saved || saved.v !== mangayomiSources[0].version || !Array.isArray(saved.rows) || !Array.isArray(saved.todo)) {
            saved = { at: 0, todo: [], rows: [] };
        }
        var todo = saved.todo.length ? saved.todo : now - saved.at > CJK_TTL ? CJK_QUERIES.slice() : [];
        if (todo.length && (!saved.rows.length || page <= 1 && now - saved.at > 60000)) {
            var self = this, refused = false, byId = {};
            saved.rows.forEach(function (row) { byId[row._id] = row; });
            var batch = todo.slice(0, saved.rows.length ? 12 : todo.length);
            var left = todo.slice(batch.length);
            var lists = await this.mapPool(batch, 6, async function (q) {
                var got = refused ? null : await self.fetchCjkQuery(q);
                if (!got) refused = true;
                return got;
            });
            for (var i = 0; i < lists.length; i++) {
                if (!lists[i]) left.push(batch[i]);
                for (var v of lists[i] || []) {
                    var name = this.cleanLine(v && v.title);
                    if (!v || !v._id || !name || !this.cjkScriptOf(name) || this.cjkBlocked(v, name)) continue;
                    byId[v._id] = this.cjkSlim(v, name);
                    byId[v._id].day = today;
                }
            }
            // Un video che il sito non mostra più da dieci giorni è stato tolto.
            saved.rows = Object.keys(byId).map(function (id) { return byId[id]; })
                .filter(function (row) { return today - row.day <= 10; });
            await this.writePref(PREF_CJK, JSON.stringify({ v: mangayomiSources[0].version, at: now, todo: left, rows: saved.rows }));
        }
        if (!saved.rows.length) throw new Error("PMVHaven: elenco Asiatiche non disponibile. Riprova tra un minuto.");
        return saved.rows;
    }

    async cjkVideos(script, tags, groups, kind, minSec, page, extreme, text) {
        var all = await this.cjkCorpus(page);
        var needle = text ? String(text).toLowerCase() : "";
        var rows = [];
        for (var i = 0; i < all.length; i++) {
            var v = all[i];
            if (!this.cjkScriptOk(v.name, script)) continue;
            if (extreme && !v.hasExtremeContent) continue;
            if (minSec && v.durationSeconds != null && v.durationSeconds < minSec) continue;
            if (needle && (v.name + "\n" + v.more + "\n" + v.tags.join(" ")).toLowerCase().indexOf(needle) === -1) continue;
            if (!this.cjkHasTags(v, tags)) continue;
            if (groups && !this.cjkAnyGroup(v, groups)) continue;
            rows.push(v);
        }
        if (kind === "random") {
            // Ogni pagina è un avvio nuovo dell'estensione: l'ordine si ritrova dal seme.
            var seed = page > 1 ? parseInt(this.readPref(PREF_CJK_SEED), 10) || 0 : 0;
            if (!seed) {
                seed = 1 + Math.floor(Math.random() * 2147483646);
                await this.writePref(PREF_CJK_SEED, String(seed));
            }
            rows = this.cjkShuffle(rows, seed);
        } else {
            rows = this.sortCjk(rows, kind || "recent");
        }
        var per = 32;
        var start = ((page > 1 ? page : 1) - 1) * per;
        var slice = rows.slice(start, start + per);
        var list = [];
        for (var n = 0; n < slice.length; n++) {
            list.push({
                name: slice[n].name,
                imageUrl: this.httpUrl(slice[n].imageUrl),
                link: slice[n]._id,
            });
        }
        return { list: list, hasNextPage: start + per < rows.length };
    }

    async search(query, page, filters) {
        var tipo = this.filterValue(filters, "Tipo") || "video";
        if (tipo === "profile") return this.myProfile(page);
        var text = query && String(query).trim() ? String(query).trim() : "";
        var favMatch = FAV_TAG.exec(text);
        if (favMatch) return page > 1 ? { list: [], hasNextPage: false } : this.favoriteFromTag(favMatch[1]);
        var profile = this.filterValue(filters, "Profili");
        var who = text.charAt(0) === "@" ? text.slice(1).trim() : (profile ? String(profile).trim() : "");
        if (who) {
            var specP = this.orderQuery(this.videoSort(this.filterValue(filters, "Ordine") || "recent"));
            var byPath = "/api/videos?uploader=" + encodeURIComponent(who);
            if (!specP.random) byPath += "&sort=" + encodeURIComponent(specP.sort);
            return this.toList(await this.loadQuery(byPath, page, specP.random, specP.random ? 10 : 0), 0);
        }
        var preset = this.filterValue(filters, "Preset sessione");
        var principale = this.filterValue(filters, "Categorie principali");
        var unseen = principale === "unseen";
        if (unseen) principale = "";
        var extreme = principale === "extreme";
        var tag = this.filterValue(filters, "Categoria");
        var section = this.filterValue(filters, "Sezione");
        var kind = this.filterValue(filters, "Ordine");
        if (tipo === "playlist") {
            var plKey = preset || principale || tag || "";
            var qpl = text || PLAYLIST_TEXT[plKey] || plKey;
            var randomPl = kind === "random";
            var psort = this.playlistSort(kind);
            var plist = qpl
                ? "/api/playlists/search?q=" + encodeURIComponent(qpl) + "&sort=" + encodeURIComponent(psort)
                : "/api/playlists?isPublic=true&limit=24&sort=" + encodeURIComponent(psort);
            var plJson = await this.loadQuery(plist, page, randomPl, randomPl ? 10 : 0);
            // Pagina vuota oltre la fine dei risultati: lista finita, non si riparte dai recenti.
            if (!(plJson.data || []).length) {
                if (page > 1 && !randomPl) return { list: [], hasNextPage: false };
                plJson = await this.api("/api/playlists?isPublic=true&limit=24&sort=-createdAt&page=1");
            }
            if (kind === "long") plJson = this.byVideoCount(plJson, -1);
            if (kind === "short") plJson = this.byVideoCount(plJson, 1);
            return this.toPlaylists(plJson);
        }

        var minSec = parseInt(this.filterValue(filters, "Durata minima") || "0", 10) || 0;
        if (text) {
            var known = NAME2TAG[text.toLowerCase()];
            if (known) {
                tag = known;
                text = "";
            }
        }
        var scrittura = this.filterValue(filters, "Asiatiche");
        var out;
        if (scrittura) {
            // Il testo, se c'è, restringe questo elenco: non si usa la ricerca «asian».
            var tagsC = [];
            if (section.indexOf("tag:") === 0) tagsC.push(section.slice(4));
            if (principale && !extreme) tagsC.push(principale);
            if (tag) tagsC.push(tag);
            var groups = null;
            if (preset && preset.indexOf("|") !== -1) groups = preset.split("|");
            else if (preset) tagsC = tagsC.concat(preset.split(","));
            var order = kind || (section === "popular" && !tagsC.length ? "likes" : (section === "trending" ? "views" : "recent"));
            out = await this.cjkVideos(scrittura, tagsC, groups, order, minSec, page, extreme, text);
            if (unseen) out = this.hideSeen(out);
            return out;
        }
        if (text) {
            out = await this.searchText(text, kind, minSec, page, extreme);
        } else {
            // Sezione-tag, categoria principale, categoria e preset si sommano (tagMode=AND).
            var tags = [];
            if (section.indexOf("tag:") === 0) tags.push(section.slice(4));
            if (principale && !extreme) tags.push(principale);
            if (tag) tags.push(tag);
            if (preset && preset.indexOf("|") !== -1) {
                var ord = kind || "views";
                out = await this.anyOfGroups(preset.split("|"), tags, this.orderQuery(this.videoSort(ord)), minSec, page, extreme);
                if (unseen) out = this.hideSeen(out);
                return out;
            }
            if (preset) tags = tags.concat(preset.split(","));
            // La lista tendenza non riporta l'etichetta «estremo»: con Estremi si usano i più visti.
            if (section === "trending" && !tags.length && !extreme) {
                out = await this.trending(kind, minSec, page);
            } else {
                var order = kind || (section === "popular" && !tags.length ? "likes" : (section === "trending" ? "views" : "recent"));
                var spec = this.orderQuery(this.videoSort(order));
                var path = "/api/videos?";
                // Senza expandTags=false il sito allarga ai «tag simili» e il filtro non filtra più.
                if (tags.length) path += "tags=" + encodeURIComponent(tags.join(",")) + "&tagMode=AND&expandTags=false&";
                path += "sort=" + encodeURIComponent(spec.sort);
                if (minSec) path += "&durationMin=" + minSec;
                if (extreme) path += "&includeExtreme=true";
                out = this.toList(await this.loadQuery(path, page, spec.random, spec.random ? 10 : 0), minSec);
            }
        }
        if (unseen) out = this.hideSeen(out);
        return out;
    }

    // Ricerca per testo (/api/videos/search). Qui il sito ordina per visite, voti,
    // like e data di caricamento, ma non per durata: Più lunghi/Più corti ordinano la pagina.
    async searchText(text, kind, minSec, page, extreme) {
        var table = { recent: "-uploadDate", old: "uploadDate", rated: "-bayesianRating", views: "-views", likes: "-likes" };
        var path = "/api/videos/search?q=" + encodeURIComponent(text);
        if (table[kind]) path += "&sort=" + table[kind];
        if (minSec) path += "&durationMin=" + minSec;
        if (extreme) path += "&includeExtreme=true";
        var json = await this.loadQuery(path, page, kind === "random", kind === "random" ? 10 : 0);
        if (kind === "long" || kind === "short") json = this.sortRows(json, kind);
        return this.toList(json, minSec);
    }

    // /api/videos/trending: solo il periodo 24h risponde (7d e 30d danno errore 500)
    // e la pagina è una sola; l'Ordine scelto si applica a quella lista.
    async trending(kind, minSec, page) {
        if (page > 1) return { list: [], hasNextPage: false };
        var json = await this.api("/api/videos/trending?period=24h&limit=100");
        if (kind) json = this.sortRows(json, kind);
        var out = this.toList(json, minSec);
        out.hasNextPage = false;
        return out;
    }

    sortRows(json, kind) {
        var rows = (json.videos || json.data || []).slice();
        if (kind === "random") {
            for (var i = rows.length - 1; i > 0; i--) {
                var j = Math.floor(Math.random() * (i + 1));
                var tmp = rows[i]; rows[i] = rows[j]; rows[j] = tmp;
            }
        } else {
            var seconds = function (v) {
                if (isFinite(Number(v.durationSeconds))) return Number(v.durationSeconds);
                var parts = String(v.duration || "0").split(":"), n = 0;
                for (var k = 0; k < parts.length; k++) n = n * 60 + (parseInt(parts[k], 10) || 0);
                return n;
            };
            var key = {
                recent: function (v) { return Date.parse(v.uploadDate || v.releaseDate || "") || 0; },
                old: function (v) { return -(Date.parse(v.uploadDate || v.releaseDate || "") || 0); },
                rated: function (v) { return Number(v.bayesianRating) || 0; },
                views: function (v) { return Number(v.views) || 0; },
                likes: function (v) { return Number(v.likes) || 0; },
                long: seconds,
                short: function (v) { return -seconds(v); },
            }[kind];
            if (key) rows.sort(function (a, b) { return key(b) - key(a); });
        }
        var copy = {};
        for (var f in json) copy[f] = json[f];
        if (json.videos) copy.videos = rows; else copy.data = rows;
        return copy;
    }

    // Solo cifre: dateFormat fa int.parse e un valore non intero manda in errore tutta la riga.
    millisString(value) {
        var n;
        if (typeof value === "number") n = value;
        else if (typeof value === "string" && /^\d+$/.test(value.trim())) n = Number(value.trim());
        else if (typeof value === "string") n = Date.parse(value.trim());
        else return "";
        if (!isFinite(n)) return "";
        var s = String(Math.round(n));
        return /^\d+$/.test(s) ? s : "";
    }

    httpUrl(value) {
        if (typeof value !== "string") return "";
        var s = value.trim();
        if (!/^https?:\/\//i.test(s)) return "";
        if (/[\u0000-\u001F]/.test(s)) return "";
        return s;
    }

    stripSurrogates(s) {
        var out = "";
        for (var i = 0; i < s.length; i++) {
            var c = s.charCodeAt(i);
            if (c >= 0xD800 && c <= 0xDBFF) {
                var n = s.charCodeAt(i + 1);
                if (n >= 0xDC00 && n <= 0xDFFF) {
                    out += s.charAt(i) + s.charAt(i + 1);
                    i++;
                }
                continue;
            }
            if (c >= 0xDC00 && c <= 0xDFFF) continue;
            out += s.charAt(i);
        }
        return out;
    }

    cleanBlock(value) {
        if (typeof value !== "string") return "";
        return this.stripSurrogates(value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")).trim();
    }

    cleanLine(value) {
        return this.cleanBlock(value).replace(/\s+/g, " ").trim();
    }

    videoId(item) {
        if (!item || typeof item !== "object") return "";
        var id = item._id;
        if (typeof id === "string" && id.trim()) return id.trim();
        if (id && typeof id === "object" && typeof id.$oid === "string" && id.$oid.trim()) return id.$oid.trim();
        return "";
    }

    chapterExtras(ch, dateValue, thumb) {
        if (this.hasApi("stableEpisodeIds") && /^[a-z0-9_-]+$/i.test(String(ch.url || ""))) {
            ch.id = "pmv:" + ch.url;
        }
        var date = this.millisString(dateValue);
        if (date) ch.dateUpload = date;
        var url = this.httpUrl(thumb);
        if (url) ch.thumbnailUrl = url;
        return ch;
    }

    videoChapter(url, dateValue, thumb) {
        return this.chapterExtras({ name: "Episodio 1", url: url }, dateValue, thumb);
    }

    relatedTags(v) {
        return (Array.isArray(v.top5Tags) && v.top5Tags.length ? v.top5Tags : (v.tags || []))
            .map(function (t) { return this.cleanLine(t); }.bind(this))
            .filter(function (t) { return t; }).slice(0, 2);
    }

    // Video con gli stessi tag messi dopo «Episodio 1», così a fine video il player
    // passa al successivo. Prima i due tag principali insieme, poi solo il primo.
    // Il sito a volte impiega diversi secondi: pick() dà quelli arrivati fin lì.
    relatedSearch(v, id) {
        var mode = this.getPreference(PREF_RELATED) || "mix";
        var tags = mode === "off" ? [] : this.relatedTags(v);
        var self = this;
        var want = 10;
        var lists = [[], []];
        var fetchSort = async function (slot, sort) {
            var out = lists[slot];
            var groups = tags.length > 1 ? [tags.slice(0, 2), tags.slice(0, 1)] : [tags.slice(0, 1)];
            for (var g = 0; g < groups.length && out.length < want; g++) {
                try {
                    var json = await self.api("/api/videos?tags=" + encodeURIComponent(groups[g].join(",")) +
                        "&tagMode=AND&expandTags=false&sort=" + sort + "&limit=20&page=1");
                    (json.data || json.videos || []).forEach(function (x) { out.push(x); });
                } catch (e) {}
            }
        };
        return {
            tags: tags.join(","),
            started: Date.now(),
            done: !tags.length ? Promise.resolve() : Promise.all([
                mode === "recent" ? null : fetchSort(0, "-views"),
                mode === "popular" ? null : fetchSort(1, "-uploadDate"),
            ]),
            pick: function () {
                var seen = {};
                seen[id] = 1;
                var picked = [];
                for (var i = 0; picked.length < want && (i < lists[0].length || i < lists[1].length); i++) {
                    [lists[0][i], lists[1][i]].forEach(function (x) {
                        if (!x || !x._id || seen[x._id] || picked.length >= want) return;
                        seen[x._id] = 1;
                        picked.push(x);
                    });
                }
                return picked;
            },
        };
    }

    // Se i simili non arrivano in tempo, dopo il video si prosegue con quelli che
    // lo seguono nell'elenco da cui è stato aperto.
    listedAfter(id) {
        if ((this.getPreference(PREF_RELATED) || "mix") === "off") return [];
        var rows = this.listedRows(), seen = {}, at = -1;
        for (var i = 0; i < rows.length && at < 0; i++) if (rows[i]._id === id) at = i;
        if (at < 0) return [];
        seen[id] = true;
        return rows.slice(at + 1).concat(rows.slice(0, at)).filter(function (x) {
            return seen[x._id] ? false : (seen[x._id] = true);
        }).slice(0, 10);
    }

    // La scheda non aspetta i simili più di un secondo in tutto.
    async relatedVideos(search, id) {
        var left = Math.max(250, 1000 - (Date.now() - search.started));
        var late = typeof setTimeout !== "function" ? null : new Promise(function (resolve) { setTimeout(resolve, left); });
        await (late ? Promise.race([search.done, late]) : search.done);
        var found = search.pick();
        return found.length || !search.tags ? found : this.listedAfter(id);
    }

    async getDetail(url) {
        var raw = String(url);
        if (raw.indexOf("pmv:login") !== -1) {
            return {
                link: "pmv:login",
                name: "Accesso PMVHaven",
                description: LOGIN_HINT,
                genre: [],
                status: 5,
                chapters: [],
            };
        }
        var id = raw.split("?")[0].split("#")[0].replace(/\/+$/, "")
            .split("/").filter(function (s) {
                return s.length > 0;
            }).pop();
        var pid = this.playlistId(raw);
        if (pid) {
            // Una sola richiesta: fetchAll scarica migliaia di video e può superare il timeout.
            var pl = await this.api("/api/playlists/" + pid + "?page=1&limit=50");
            var parsed = this.playlistVideos(pl);
            var d = parsed.info;
            var chapters = [];
            for (var i = 0; i < parsed.videos.length; i++) {
                var item = parsed.videos[i];
                var vid = this.videoId(item);
                if (!vid) continue;
                var ch = {
                    name: "Episodio " + (chapters.length + 1) + " - " + (this.cleanLine(item.title) || "Video"),
                    url: vid,
                };
                this.chapterExtras(ch, item.uploadDate, item.thumbnailUrl || item.thumbnail);
                if (this.hasApi("episodes")) {
                    ch.name = this.cleanLine(item.title) || ch.name;
                    if (item.duration) ch.duration = this.cleanLine(item.duration);
                }
                chapters.push(ch);
            }
            var who = this.cleanLine(d.ownerUsername);
            if (!who && typeof d.owner === "string") who = this.cleanLine(d.owner);
            var about = [];
            var plot = this.cleanBlock(d.description);
            if (plot) about.push(plot);
            var detail = {
                link: "/playlists/" + pid,
                description: about.join("\n\n") || this.cleanLine(d.name) || "Playlist",
                genre: [],
                status: 0, // in corso: le playlist crescono, l'aggiornamento della libreria le controlla
                // Dall'ultimo al primo, come le altre sorgenti: con l'ordine opposto
                // Mangayomi non trovava l'episodio successivo (⏭ spento).
                chapters: chapters.reverse(),
            };
            if (who) {
                detail.author = who;
                this.rememberProfile(who);
            }
            return detail;
        }

        var listed = this.listedRows().filter(function (x) { return x._id === id; })[0];
        var search = listed && this.relatedTags(listed).length ? this.relatedSearch(listed, String(id || "")) : null;
        var both = await Promise.all([
            this.api("/api/videos/" + id),
            this.isLogged(),
        ]);
        var json = both[0];
        var v = json.data || json.video || json;
        var logged = both[1];
        if (!search || search.tags !== this.relatedTags(v).join(",")) search = this.relatedSearch(v, String(id || ""));

        var genre = [];
        var main = Array.isArray(v.top5Tags) ? v.top5Tags.slice(0, 3) : [];
        var rest = Array.isArray(v.tags) ? v.tags : [];
        var pushGenre = function (value) {
            var s = this.cleanLine(value);
            if (s && genre.indexOf(s) === -1) genre.push(s);
        }.bind(this);
        for (var g = 0; g < main.length && genre.length < 3; g++) pushGenre(main[g]);
        for (var r = 0; r < rest.length && genre.length < 20; r++) pushGenre(rest[r]);
        var uploader = this.cleanLine(v.uploader);
        if (uploader) genre.unshift("@" + uploader);

        var head = [];
        var duration = this.cleanLine(v.duration);
        if (duration && !this.hasApi("episodes")) head.push("Durata " + duration);
        var likes = Number(v.likes);
        var dislikes = Number(v.dislikes);
        if (isFinite(likes) && isFinite(dislikes) && likes + dislikes > 0) {
            head.push("Voto " + Math.round((100 * likes) / (likes + dislikes)) + "%");
        }
        if (v.views != null) head.push(this.formatCount(v.views) + " visualizzazioni");

        var body = [];
        var plot = this.cleanBlock(v.description);
        if (plot) body.push(plot);
        var music = this.cleanLine(v.music);
        if (music) body.push("♪ " + music);
        var description = head.join(" · ");
        if (body.length) description = description ? description + "\n\n" + body.join("\n") : body.join("\n");

        // L'id (non l'mp4) così getVideoList può offrire le qualità HLS.
        var play = String(id || "") || this.httpUrl(v.videoUrl);
        var detail = {
            link: String(id || ""),
            description: description || "PMVHaven",
            genre: genre,
            status: 1,
            chapters: [this.videoChapter(play, v.uploadDate, v.thumbnailUrl || v.thumbnail)],
        };
        var related = [];
        if (this.hasApi("episodes")) {
            detail.chapters[0].name = "Guarda";
            if (duration) detail.chapters[0].duration = duration;
            if (detail.chapters[0].thumbnailUrl) detail.imageUrl = detail.chapters[0].thumbnailUrl;
        }
        try { related = await this.relatedVideos(search, String(id || "")); } catch (e) {}
        for (var k = 0; k < related.length; k++) {
            var rv = related[k];
            var next = this.chapterExtras({
                name: "Episodio " + (k + 2) + " - " + (this.cleanLine(rv.title) || "Video"),
                url: rv._id,
            }, rv.uploadDate, rv.thumbnailUrl || rv.thumbnail);
            if (this.hasApi("episodes")) {
                next.name = this.cleanLine(rv.title) || next.name;
                if (rv.duration) next.duration = this.cleanLine(rv.duration);
            }
            detail.chapters.push(next);
        }
        detail.chapters.reverse();
        // Preferiti come tag, non come episodio: un episodio senza numero finirebbe in
        // testa e «Inizia» lo aprirebbe al posto del video.
        if (logged && id) genre.unshift(this.favTag(v.isFavorited, this.cleanLine(v.title) || "video", String(id)));
        if (uploader) {
            detail.author = uploader;
            this.rememberProfile(uploader);
        }
        this.rememberSeen(id);
        return detail;
    }

    // Il tag porta solo il titolo: l'id si ritrova qui quando l'app lo cerca.
    favTag(isFav, title, id) {
        var tag = (isFav ? "★ Togli dai" : "☆ Aggiungi ai") + " preferiti: " + title;
        try {
            var map = JSON.parse(this.readPref(PREF_FAV_TAGS) || "{}");
            delete map[title];
            map[title] = id;
            var keys = Object.keys(map);
            for (var i = 0; i < keys.length - 100; i++) delete map[keys[i]];
            new SharedPreferences().setString(PREF_FAV_TAGS, JSON.stringify(map));
        } catch (e) {}
        return tag;
    }

    async favoriteFromTag(title) {
        var map = {};
        try { map = JSON.parse(this.readPref(PREF_FAV_TAGS) || "{}"); } catch (e) {}
        var id = map[title];
        if (!id) throw new Error("PMVHaven: riapri la scheda del video e tocca di nuovo il tag dei preferiti.");
        var r = await this.toggleFavorite(id);
        return {
            list: [{ name: r.message, imageUrl: this.httpUrl(r.video.thumbnailUrl || r.video.thumbnail), link: id }],
            hasNextPage: false,
        };
    }

    // Lo stato si rilegge al momento: il tag resta quello di quando la scheda è
    // stata aperta e può non essere più vero.
    async toggleFavorite(id) {
        var json = await this.api("/api/videos/" + id);
        var v = json.data || json.video || json;
        var action = v.isFavorited ? "unfavorite" : "favorite";
        var h = this.headers();
        h["Content-Type"] = "application/json";
        h["Origin"] = this.getBaseUrl();
        var res = await this.client.put(this.getBaseUrl() + "/api/videos/" + id + "/favorite", h, { action: action });
        var code = Number(res && (res.statusCode || res.status)) || 0;
        if (code === 401) throw new Error("NOT_LOGGED_IN: " + LOGIN_HINT);
        if (code === 403) throw new Error("PMVHaven: accesso negato. " + LOGIN_HINT);
        if (code < 200 || code >= 300) throw new Error("PMVHaven: preferiti non aggiornati (HTTP " + code + ").");
        var title = this.cleanLine(v.title) || "video";
        return {
            video: v,
            message: action === "favorite" ? "★ Aggiunto ai preferiti: " + title : "☆ Tolto dai preferiti: " + title,
        };
    }

    async getVideoList(url) {
        var raw = String(url);
        try { raw = decodeURIComponent(raw); } catch (e) {}
        var lastHttp = raw.lastIndexOf("http");
        if (lastHttp > 0) raw = raw.slice(lastHttp);
        var headers = { "User-Agent": UA, "Referer": this.getBaseUrl() + "/" };

        // Capitoli salvati con le versioni precedenti: solo l'mp4 originale.
        if (raw.indexOf("http") === 0 && /\.(mp4|m3u8)/.test(raw)) {
            return [{ url: raw, originalUrl: raw, quality: "Originale", headers: headers }];
        }

        var id = raw.split("?")[0].split("#")[0].replace(/\/+$/, "")
            .split("/").filter(function (s) {
                return s.length > 0;
            }).pop();
        var json = await this.api("/api/videos/" + id);
        var v = json.data || json.video || json;

        // Le versioni HLS (360p…2160p) partono subito e caricano a pezzi;
        // l'mp4 originale pesa centinaia di MB e si blocca spesso.
        var streams = [], heights = [];
        var variants = Array.isArray(v.hlsVariants) ? v.hlsVariants.filter(Boolean) : [];
        variants.sort(function (a, b) {
            return (Number(b.height) || 0) - (Number(a.height) || 0);
        });
        for (var i = 0; i < variants.length; i++) {
            var hls = this.httpUrl(variants[i].playlistUrl);
            if (!hls) continue;
            var label = this.cleanLine(variants[i].resolution) || (variants[i].height + "p");
            var h = Number(variants[i].height) || 0;
            heights.push(h);
            if (h >= 2160) label += " (4K)";
            else if (h >= 1440) label += " (2K)";
            streams.push({ url: hls, originalUrl: hls, quality: label, headers: headers });
        }
        var master = this.httpUrl(v.hlsMasterPlaylistUrl);
        if (master) streams.push({ url: master, originalUrl: master, quality: "Auto", headers: headers });
        var mp4 = this.httpUrl(v.videoUrl);
        if (mp4) {
            var h = Number(v.height);
            streams.push({ url: mp4, originalUrl: mp4, quality: "Originale" + (h ? " " + h + "p" : "") + " (mp4)", headers: headers });
        }
        if (!streams.length) throw new Error("Nessuno stream trovato per questo video");

        var wanted = this.getPreference(PREF_QUALITY) || "max";
        var pick = -1;
        if (wanted === "max") {
            pick = 0; // le varianti HLS sono già dalla più alta
        } else if (wanted === "auto" || wanted === "mp4") {
            var key = wanted === "auto" ? "Auto" : "Originale";
            for (var k = 0; k < streams.length; k++) {
                if (streams[k].quality.indexOf(key) === 0) { pick = k; break; }
            }
        } else {
            // La più alta non sopra quella scelta, altrimenti la più bassa disponibile.
            var target = Number(wanted);
            // Conta solo le varianti con URL: Auto e MP4 non hanno un indice HLS.
            for (var j = 0; j < heights.length; j++) {
                if (heights[j] <= target) { pick = j; break; }
            }
            if (pick < 0 && heights.length) pick = heights.length - 1;
        }
        if (pick > 0) streams.unshift(streams.splice(pick, 1)[0]);
        return streams;
    }

    options(pairs, anyLabel) {
        var out = [];
        if (anyLabel) out.push({ type_name: "SelectOption", name: anyLabel, value: "" });
        for (var i = 0; i < pairs.length; i++) {
            out.push({ type_name: "SelectOption", name: pairs[i][1], value: pairs[i][0] });
        }
        return out;
    }

    profileOptions() {
        var values = [{ type_name: "SelectOption", name: "Nessuno", value: "" }];
        var names = this.recentProfiles();
        for (var i = 0; i < names.length; i++) {
            values.push({ type_name: "SelectOption", name: names[i], value: names[i] });
        }
        return values;
    }

    getFilterList() {
        return [
            {
                type_name: "HeaderFilter",
                name: "Senza testo: sezione, categorie e preset si sommano. Se scrivi un testo vale la ricerca per testo (lì Più lunghi/Più corti ordinano solo la pagina). Asiatiche tiene solo i titoli con scrittura cinese, coreana o giapponese. L'Ordine vale anche per le playlist.",
            },
            {
                type_name: "SelectFilter",
                name: "Tipo",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "Video", value: "video" },
                    { type_name: "SelectOption", name: "Playlist", value: "playlist" },
                    { type_name: "SelectOption", name: "Il mio profilo", value: "profile" },
                ],
            },
            { type_name: "SelectFilter", name: "Profili", state: 0, values: this.profileOptions() },
            { type_name: "SelectFilter", name: "Sezione", state: 0, values: this.options(SECTIONS, "") },
            { type_name: "SelectFilter", name: "Ordine", state: 0, values: this.options(ORDERS, "Predefinito") },
            { type_name: "SelectFilter", name: "Preset sessione", state: 0, values: this.options(PRESETS, "Nessuno") },
            { type_name: "SelectFilter", name: "Categorie principali", state: 0, values: this.options(PRINCIPALI, "Nessuna") },
            { type_name: "SelectFilter", name: "Durata minima", state: 0, values: this.options(DURATIONS, "Tutte") },
            { type_name: "SelectFilter", name: "Categoria", state: 0, values: this.options(this.orderedTags(), "Tutte") },
            {
                type_name: "SelectFilter",
                name: "Asiatiche",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "Nessuna", value: "" },
                    { type_name: "SelectOption", name: "Tutte", value: "all" },
                    { type_name: "SelectOption", name: "Cinese", value: "zh" },
                    { type_name: "SelectOption", name: "Coreano", value: "ko" },
                    { type_name: "SelectOption", name: "Giapponese", value: "ja" },
                ],
            },
        ];
    }

    getSourcePreferences() {
        return [
            {
                key: PREF_BASE,
                editTextPreference: {
                    title: "Dominio PMVHaven",
                    summary: "Cambialo se il sito cambia indirizzo (es. https://pmvhaven.com)",
                    value: DEFAULT_BASE,
                    dialogTitle: "Dominio PMVHaven",
                    dialogMessage: "URL base, senza slash finale",
                },
            },
            {
                key: PREF_QUALITY,
                listPreference: {
                    title: "Qualità preferita",
                    summary: "La prima della lista quando apri un video. Le altre restano da scegliere nel player.",
                    // La voce nuova va in fondo: l'app salva la posizione scelta, e spostare
                    // le altre cambierebbe la qualità a chi l'ha già impostata.
                    valueIndex: 6,
                    entries: ["1080p", "720p", "480p", "360p", "Auto (adattiva)", "Originale (mp4, pesante)", "Massima disponibile (fino a 4K)", "2160p (4K)", "1440p (2K)"],
                    entryValues: ["1080", "720", "480", "360", "auto", "mp4", "max", "2160", "1440"],
                },
            },
            {
                key: PREF_RELATED,
                listPreference: {
                    title: "Video simili dopo il video",
                    summary: "Sotto «Episodio 1» mette 10 video con gli stessi tag, così a fine video parte il successivo. Recenti cambia spesso: se tieni i video in libreria, Popolari dà meno aggiornamenti.",
                    valueIndex: 0,
                    entries: ["Popolari e recenti", "Solo popolari", "Solo recenti", "Spento"],
                    entryValues: ["mix", "popular", "recent", "off"],
                },
            },
            {
                key: PREF_SURPRISE,
                switchPreferenceCompat: {
                    title: "Popular a sorpresa",
                    summary: "All'apertura di Popolari sceglie un ordine o, a volte, una categoria. Spegni per tornare a Più visti.",
                    value: true,
                },
            },
        ];
    }
}
