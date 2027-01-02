const mangayomiSources = [
    {
        "name": "HypnoTube",
        "lang": "en",
        "baseUrl": "https://hypnotube.com",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=hypnotube.com",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.5.4",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/hypnotube.js",
    },
];

const DEFAULT_BASE = "https://hypnotube.com";
const PREF_BASE = "hypnotube_base_url";
const PREF_PROFILES = "hypnotube_recent_profiles";
const PREF_SURPRISE = "hypnotube_surprise_popular";
const PREF_POPULAR_PICK = "hypnotube_popular_pick";
const PREF_QUALITY = "hypnotube_quality";
const PREF_PL_RANDOM = "hypnotube_playlist_random";
const PREF_PL_SEEN = "hypnotube_playlist_seen";
const PREF_LIST_RANDOM = "hypnotube_list_random";
const PREF_SEARCH_RANDOM = "hypnotube_search_random";
const UA =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

// value = tratto di path dopo l'origine (paginazione: <base>pageN.html).
const ORDERS = [
    ["most-recent", "Recenti"],
    ["most-viewed", "Più visti"],
    ["top-rated", "Più votati"],
    ["most-discussed", "Più commentati"],
    ["longest", "Più lunghi"],
    ["top-rated/week", "Più votati della settimana"],
    ["top-rated/month", "Più votati del mese"],
    ["random", "Casuale"],
];

// Dentro un canale e nei risultati di ricerca il sito ordina con un pezzo di path
// (verificato): canale «» recenti, views/, rating/, longest/; ricerca «» pertinenza,
// newest/, views/, rating/, longest/. Settimana/mese e commentati non esistono lì.
const CHANNEL_SORT = {
    "most-viewed": "views/",
    "top-rated": "rating/",
    "top-rated/week": "rating/",
    "top-rated/month": "rating/",
    "longest": "longest/",
};
const SEARCH_SORT = {
    "most-recent": "newest/",
    "most-viewed": "views/",
    "top-rated": "rating/",
    "top-rated/week": "rating/",
    "top-rated/month": "rating/",
    "longest": "longest/",
};

// Minuti. Value vuoto = nessun filtro. Si applica sulla durata in lista.
const DURATIONS = [
    ["10", "10+ minuti"],
    ["20", "20+ minuti"],
    ["45", "45+ minuti"],
];

// Canali già presenti in CHANNELS, messi in cima al filtro.
const PREFERRED_CHANNELS = [
    "23/music-pmv",
    "11/hypnosis",
    "28/sissy-training",
    "4/captions",
    "6/chastity",
    "2/asian",
];

// value con "/" = canale. Altrimenti è il testo di ricerca, codificato una sola volta.
const PRINCIPALI = [
    ["91/gooning", "Gooning"],
    ["poppers", "Poppers"],
    // «blackedraw» trovava 12 video (1 pagina), «blacked» circa 22 pagine.
    ["blacked", "Blacked"],
];

const PRESETS = [
    ["sissy hypno caption", "Sissy Hypno"],
    ["egirl", "Egirl PMV"],
    ["lingerie stockings heels", "Lingerie e Tacchi"],
    ["chastity caption", "Chastity"],
    ["bnwo", "BNWO"],
    ["poppers blacked", "Poppers + Blacked"],
    ["poppers bbc", "Poppers + BBC (più video)"],
];

// Categorie del sito ("channels"): value = "<id>/<slug>".
const CHANNELS = [
    ["1/anti-sissy", "Anti Sissy"],
    ["2/asian", "Asian"],
    ["3/big-cock", "Big Cock"],
    ["4/captions", "Captions"],
    ["5/cei-cum-eating-instructions", "CEI Cum Eating Instructions"],
    ["6/chastity", "Chastity"],
    ["7/cock-sucking", "Cock Sucking"],
    ["8/cum", "Cum"],
    ["9/cuckold", "Cuckold"],
    ["10/deepslutpuppy", "Deepslutpuppy"],
    ["11/hypnosis", "Hypnosis"],
    ["12/emperor-hypnos", "Emperor Hypnos"],
    ["13/female-pov", "Female POV"],
    ["14/femdom", "Femdom"],
    ["15/feminization", "Feminization"],
    ["16/fucking", "Fucking"],
    ["17/gay", "Gay"],
    ["18/humiliation", "Humiliation"],
    ["19/interracial", "Interracial"],
    ["20/jizzfeed", "Jizzfeed"],
    ["21/jlodalisque", "Jlodalisque"],
    ["22/miscon", "Miscon"],
    ["23/music-pmv", "Music PMV"],
    ["24/pandora-sissy", "Pandora Sissy"],
    ["25/sissy-sandra", "Sissy Sandra"],
    ["26/sissygasm", "Sissygasm"],
    ["27/small-cock", "Small Cock"],
    ["28/sissy-training", "Sissy Training"],
    ["29/tgirls", "TGirls"],
    ["30/toys", "Toys"],
    ["31/movies", "Movies"],
    ["34/gloryhole", "Gloryhole"],
    ["35/bdsm", "BDSM"],
    ["36/girl-mode", "Girl Mode"],
    ["37/audio", "Audio"],
    ["38/hd", "HD"],
    ["39/amber-sis", "Amber Sis"],
    ["40/back-door-man", "Back Door Man"],
    ["41/gargantua4", "Gargantua4"],
    ["42/klausner", "Klausner"],
    ["43/male-voice", "Male Voice"],
    ["44/vr", "VR"],
    ["46/holditsissy", "Holditsissy"],
    ["47/amateur", "Amateur"],
    ["48/censored", "Censored"],
    ["49/nyarlathotep", "Nyarlathotep"],
    ["50/brainwashing", "Brainwashing"],
    ["51/sissycouture", "Sissycouture"],
    ["52/revolutionarygurl", "Revolutionarygurl"],
    ["53/zoepmv", "Zoepmv"],
    ["54/evasissyslut", "Evasissyslut"],
    ["56/leyendecker", "Leyendecker"],
    ["57/leal2k", "Leal2k"],
    ["58/anal-cum-bunny", "Anal Cum Bunny"],
    ["59/no-music", "No Music"],
    ["60/andreealuv", "Andreealuv"],
    ["61/sissy-gal-jasmine", "Sissy Gal Jasmine"],
    ["62/sissylady-b", "Sissylady B"],
    ["64/instructional", "Instructional"],
    ["65/tgirls-for-guys", "TGirls For Guys"],
    ["66/f3mm3f4t4l3", "F3mm3f4t4l3"],
    ["67/hypnocypher", "Hypnocypher"],
    ["68/art", "Art"],
    ["69/cocotranse", "Cocotranse"],
    ["70/sissy-student", "Sissy Student"],
    ["71/drogon", "Drogon"],
    ["73/for-girls", "For Girls"],
    ["74/starter-content", "Starter Content"],
    ["75/affirming", "Affirming"],
    ["76/anal", "Anal"],
    ["77/chandra-spirit", "Chandra Spirit"],
    ["78/hypnorko", "Hypnorko"],
    ["79/hentai", "Hentai"],
    ["80/betaslaver", "Betaslaver"],
    ["81/tests", "Tests"],
    ["84/non-english", "Non English"],
    ["85/furry", "Furry"],
    ["86/caption-story", "Caption Story"],
    ["87/holopmv", "Holopmv"],
    ["88/dosha-pmv", "Dosha PMV"],
    ["89/bambi", "Bambi"],
    ["90/vip", "Vip"],
    ["91/gooning", "Gooning"],
    ["92/vertical-video", "Vertical Video"],
    ["93/created-sissy", "Created Sissy"],
    ["94/pelo", "Pelo"],
    ["95/mk-ultra", "MK Ultra"],
    ["96/goonlimp", "Goonlimp"],
    ["97/cbt", "CBT"],
    ["98/sph", "SPH"],
    ["99/ai", "AI"],
    ["100/joi-jerk-off-instructions", "JOI Jerk Off Instructions"],
    ["101/gangbang", "Gangbang"],
];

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
        name = String(name || "").replace(/\s+/g, " ").trim();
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

    popularPool() {
        var pool = [];
        // "Recenti" ha già la sua scheda (Ultimi): Popolari non deve ripeterla.
        for (var i = 0; i < ORDERS.length; i++) {
            if (ORDERS[i][0] === "most-recent") continue;
            pool.push({ pick: "o:" + ORDERS[i][0], w: 5 });
        }
        for (var j = 0; j < PREFERRED_CHANNELS.length; j++) pool.push({ pick: "c:" + PREFERRED_CHANNELS[j], w: 1 });
        pool.push({ pick: "c:91/gooning", w: 1 });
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
                // Mai la pagina 1 dei recenti: sarebbe identica a Ultimi.
                if (chosen === "o:random") chosen = "o:random:" + (2 + Math.floor(Math.random() * 10));
                return chosen;
            }
        }
        return choices[0].pick;
    }

    popularPath(pick, page) {
        // Un canale per più visti: l'ordine predefinito di /channels/<id>/<nome>/ è per
        // recenti e i primi video erano gli stessi di Ultimi (issue #7).
        if (pick.indexOf("c:") === 0) return { base: "/channels/" + pick.slice(2) + "/" + CHANNEL_SORT["most-viewed"], page: page };
        if (pick.indexOf("o:random:") === 0) {
            var start = Math.max(2, parseInt(pick.slice(9), 10) || 2);
            return { base: "/most-recent/", page: start + (page > 1 ? page - 1 : 0) };
        }
        var ord = pick.indexOf("o:") === 0 ? pick.slice(2) : "most-viewed";
        return { base: "/" + ord + "/", page: page };
    }

    getBaseUrl() {
        var v = this.getPreference(PREF_BASE);
        return (v && v.length ? v : DEFAULT_BASE).replace(/\/+$/, "");
    }

    headers(referer) {
        var h = {
            "User-Agent": UA,
            "Referer": referer || this.getBaseUrl() + "/",
        };
        var cookie = this.cookieHeader();
        if (cookie) h["Cookie"] = cookie;
        return h;
    }

    cookieHeader() {
        var c = this._cookie;
        if (!c) return "";
        var bits = [];
        for (var k in c) if (c[k]) bits.push(k + "=" + c[k]);
        return bits.join("; ");
    }

    rememberCookies(res) {
        var raw = this.headerOf(res, "set-cookie");
        if (!raw) return;
        var m = String(raw).match(/PHPSESSID=([^;\s,]+)/);
        if (!m) return;
        if (!this._cookie) this._cookie = {};
        this._cookie.PHPSESSID = m[1];
    }

    // Valori delle impostazioni della sorgente: si leggono con get().
    settingValue(key) {
        try {
            var v = new SharedPreferences().get(key);
            return v == null ? "" : String(v).trim();
        } catch (e) { return ""; }
    }

    // Archivio interno dell'estensione (getString/setString), separato dalle impostazioni.
    readPref(key) {
        try { return String(new SharedPreferences().getString(key, "") || "").trim(); } catch (e) { return ""; }
    }

    // L'app scrive in coda: chi rilegge il valore alla pagina dopo deve aspettarlo.
    async writePref(key, value) {
        try { await new SharedPreferences().setString(key, value); } catch (e) {}
    }

    supportsLogin() {
        return true;
    }

    getLoginFields() {
        return [
            { key: "username", label: "Nome utente", type: "text" },
            { key: "password", label: "Password", type: "password" },
        ];
    }

    async login(fields) {
        return this.loginSource(fields);
    }

    // Usa il modulo già previsto dal sito; solo l'app conserva la sessione.
    async loginSource(fields) {
        var username = String(fields && fields.username || "").trim();
        var password = String(fields && fields.password || "");
        if (!username || !password) throw new Error("HypnoTube: inserisci nome utente e password.");
        if (this.getBaseUrl() !== DEFAULT_BASE) {
            throw new Error("HypnoTube: per accedere ripristina il dominio ufficiale " + DEFAULT_BASE + ".");
        }
        var client = new Client({ followRedirects: false, verifyCertificates: true });
        var headers = {
            "User-Agent": UA,
            "Referer": DEFAULT_BASE + "/login",
            "Origin": DEFAULT_BASE,
            "Content-Type": "application/x-www-form-urlencoded",
        };
        var body = "ahd_username=" + encodeURIComponent(username) +
            "&ahd_password=" + encodeURIComponent(password) + "&Submit=Login";
        var res;
        try {
            res = await client.post(DEFAULT_BASE + "/login", headers, body, 15000, { retry: false });
        } catch (e) {
            throw new Error("HypnoTube: connessione non riuscita durante l’accesso.");
        }
        this.checkLimit(res);
        var status = Number(res && (res.statusCode || res.status)) || 0;
        var location = this.headerOf(res, "location");
        var html = String(res && res.body || "");
        if (this.isGate(html) || /age-gate/i.test(location) || /challenge/i.test(this.headerOf(res, "cf-mitigated"))) {
            throw new Error("HypnoTube richiede una verifica sul sito prima dell’accesso.");
        }
        if (status === 401) throw new Error("LOGIN_FAILED");
        if (status < 200 || status >= 400) throw new Error("HypnoTube: accesso non riuscito (HTTP " + status + ").");
        var profile = /^(?:https:\/\/hypnotube\.com)?\/my-profile\/?(?:[?#].*)?$/.test(location);
        var loggedIn = status < 300 && /href=["'][^"']*\/logout\/?["']/i.test(html);
        if (!(status >= 300 && profile) && !loggedIn) throw new Error("LOGIN_FAILED");
        var session = "";
        var parts = this.headerOf(res, "set-cookie").split(/,(?=\s*[\w.-]+=)|[\r\n]+/);
        for (var part of parts) {
            var match = /^\s*PHPSESSID=([^;,\s]*)/i.exec(part);
            if (!match) continue;
            var expires = /;\s*expires=([^;]+)/i.exec(part);
            var expired = /;\s*max-age\s*=\s*(?:0|-\d+)\b/i.test(part) || (expires && Date.parse(expires[1]) <= Date.now());
            session = expired ? "" : match[1];
        }
        if (!session) throw new Error("HypnoTube: il sito non ha restituito una sessione valida.");
        this._cookie = null;
        return { cookies: "PHPSESSID=" + session };
    }

    async logout() {
        this.memory("session", "");
        this._cookie = null;
        this._sessionReady = false;
        this._gateAttempted = false;
        this._gateRetried = false;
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

    checkLimit(res) {
        if (Number(res && (res.statusCode || res.status)) === 429) {
            throw new Error("HypnoTube: troppe richieste (HTTP 429). Riprova più tardi.");
        }
    }

    async doc(path) {
        var url = path.indexOf("http") === 0 ? path : this.getBaseUrl() + path;
        return new Document(await this.getPage(url, this.headers()));
    }

    // base finisce con "/"; pagina N>1 -> base + "pageN.html".
    paged(base, page) {
        return page > 1 ? base + "page" + page + ".html" : base;
    }

    norm(s) {
        return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
    }

    minutesOf(text) {
        var m = String(text || "").trim().match(/(\d+):(\d+)(?::(\d+))?/);
        if (!m) return null;
        if (m[3] != null) return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
        return parseInt(m[1], 10);
    }

    formatCount(raw) {
        var n = parseInt(String(raw || "").replace(/[^\d]/g, ""), 10);
        if (!isFinite(n)) return String(raw || "").trim();
        if (n >= 1000000) {
            var m = n / 1000000;
            return (m >= 10 ? String(Math.round(m)) : String(Math.round(m * 10) / 10)) + "M";
        }
        if (n >= 1000) {
            var k = n / 1000;
            return (k >= 10 ? String(Math.round(k)) : String(Math.round(k * 10) / 10)) + "K";
        }
        return String(n);
    }

    // Un solo passaggio: spazio -> "+", il resto con encodeURIComponent.
    formBody(query, type) {
        var q = String(query || "").trim().replace(/\s+/g, " ");
        var enc = "";
        for (var i = 0; i < q.length; i++) {
            var c = q.charAt(i);
            enc += c === " " ? "+" : encodeURIComponent(c);
        }
        return "q=" + enc + "&type=" + type;
    }

    headerOf(res, name) {
        var h = res && res.headers;
        if (!h) return "";
        if (typeof h.get === "function") {
            var v = h.get(name);
            return v ? String(v) : "";
        }
        var keys = Object.keys(h);
        for (var i = 0; i < keys.length; i++) {
            if (String(keys[i]).toLowerCase() === name) {
                var val = h[keys[i]];
                if (name === "set-cookie" && Array.isArray(val)) return val.join(", ");
                return Array.isArray(val) ? String(val[0] || "") : String(val || "");
            }
        }
        return "";
    }

    maxPage(doc) {
        var max = 1;
        var links = doc.select('a[href*="page"]');
        for (var i = 0; i < links.length; i++) {
            var href = String(links[i].getHref || "");
            var m = href.match(/page(\d+)\.html/);
            if (m) max = Math.max(max, parseInt(m[1], 10));
        }
        return max;
    }

    channelByName(query) {
        var n = this.norm(query);
        if (!n) return "";
        for (var i = 0; i < CHANNELS.length; i++) {
            if (this.norm(CHANNELS[i][1]) === n) return CHANNELS[i][0];
        }
        for (var j = 0; j < PRINCIPALI.length; j++) {
            if (PRINCIPALI[j][0].indexOf("/") > 0 && this.norm(PRINCIPALI[j][1]) === n) return PRINCIPALI[j][0];
        }
        return "";
    }

    orderedChannels() {
        var rank = {};
        for (var i = 0; i < PREFERRED_CHANNELS.length; i++) rank[PREFERRED_CHANNELS[i]] = i;
        var front = [];
        var rest = [];
        for (var j = 0; j < CHANNELS.length; j++) {
            var at = rank[CHANNELS[j][0]];
            if (at == null) rest.push(CHANNELS[j]);
            else front[at] = CHANNELS[j];
        }
        var out = [];
        for (var k = 0; k < front.length; k++) if (front[k]) out.push(front[k]);
        return out.concat(rest);
    }

    parseList(doc) {
        var list = [];
        for (var item of doc.select("div.item-col")) {
            var a = item.selectFirst('a[href*="/video/"]');
            if (!a) continue;
            var link = a.getHref;
            if (!link) continue;
            var name = a.attr("title") || "";
            var img = item.selectFirst("img");
            var imageUrl = img ? img.attr("src") || img.attr("data-src") || "" : "";
            if (!name && img) name = img.attr("alt") || "";
            if (!name) {
                var titleEl = item.selectFirst("span.title");
                if (titleEl) name = titleEl.text.trim();
            }
            if (!name) continue;
            var timeEl = item.selectFirst("span.time");
            list.push({
                name: name,
                imageUrl: imageUrl,
                link: link,
                _minutes: timeEl ? this.minutesOf(timeEl.text) : null,
                _duration: timeEl && this.hasApi("episodes") ? String(timeEl.text || "").trim() : "",
            });
        }
        return { list: list, hasNextPage: list.length > 0 && this.found(doc, 'a[rel="next"]') };
    }

    // Nell'app selectFirst restituisce sempre un oggetto, anche quando l'elemento non
    // c'è: per sapere se c'è davvero si contano i risultati di select.
    found(root, selector) {
        return root.select(selector).length > 0;
    }

    parsePlaylists(doc) {
        var list = [];
        for (var item of doc.select("div.playlist-item")) {
            var a = item.selectFirst('a[href*="/playlist/"]');
            if (!a) continue;
            var link = a.getHref;
            if (!link) continue;
            // Il titolo stava in h4.title; ora è nel link e in span.title.
            var titleEl = item.selectFirst("span.title");
            var name = (a.attr("title") || "").trim() || (titleEl ? titleEl.text.trim() : "");
            if (!name || name === "Favorite") continue;
            var img = item.selectFirst("img");
            var imageUrl = img ? img.attr("src") || "" : "";
            list.push({ name: name, imageUrl: imageUrl, link: link });
        }
        return { list: list, hasNextPage: list.length > 0 && this.found(doc, 'a[rel="next"]') };
    }

    applyDuration(parsed, minMinutes) {
        var src = parsed.list || [];
        var list = [];
        if (!minMinutes) {
            for (var i = 0; i < src.length; i++) {
                list.push({ name: src[i].name, imageUrl: src[i].imageUrl, link: src[i].link });
            }
            return { list: list, hasNextPage: parsed.hasNextPage };
        }
        var known = false;
        for (var j = 0; j < src.length; j++) {
            if (src[j]._minutes == null) {
                list.push(src[j]);
                continue;
            }
            known = true;
            if (src[j]._minutes >= minMinutes) list.push(src[j]);
        }
        if (known && !list.length) list = src.slice();
        var out = [];
        for (var k = 0; k < list.length; k++) {
            out.push({ name: list[k].name, imageUrl: list[k].imageUrl, link: list[k].link });
        }
        return { list: out, hasNextPage: parsed.hasNextPage };
    }

    // Casuale: pagina di partenza a caso a pagina 1, poi avanti in ordine (vedi playlistListing).
    async listing(base, page, random) {
        if (!random) return this.parseList(await this.doc(this.paged(base, page)));
        var saved = this.readPref(PREF_LIST_RANDOM).split("|");
        var start = saved[0] === base ? parseInt(saved[1], 10) || 0 : 0;
        if (page <= 1 || !start) {
            var first = await this.doc(base);
            var max = this.maxPage(first);
            start = 1 + Math.floor(Math.random() * Math.max(1, max - 5));
            await this.writePref(PREF_LIST_RANDOM, base + "|" + start);
            if (start === 1) return this.parseList(first);
        }
        return this.parseList(await this.doc(this.paged(base, start + page - 1)));
    }

    isGate(html) {
        return /Checking access|JavaScript is required/.test(String(html || ""));
    }

    // Pagina 403 «Access check»: il modulo va reinviato dopo il controllo di accesso.
    isAccessCheck(res) {
        var html = String(res && res.body || "");
        return /id=["']ht-resubmit["']|<title>\s*Access check/i.test(html) ||
            /^(?:pending|blocked)$/i.test(this.headerOf(res, "x-geo-gate"));
    }

    // La pagina «Checking access…» porta in JSON l'indirizzo da riaprire dopo il controllo.
    gateReturnPath(html) {
        var m = String(html || "").match(/"returnPath"\s*:\s*"([^"\\]+)"/);
        return m ? m[1].replace(/\\\//g, "/") : "";
    }

    // Il form risponde con l'URL già pronto (anche con spazi). Non ricodificarlo.
    decodePath(path) {
        path = String(path || "");
        if (/%[0-9A-Fa-f]{2}/.test(path)) {
            try { path = decodeURIComponent(path); } catch (e) {}
        }
        return path;
    }

    pathOf(loc) {
        var base = this.getBaseUrl();
        var path = "";
        if (loc.indexOf(base) === 0) path = loc.slice(base.length);
        else {
            var m = String(loc).match(/https?:\/\/[^/]+(\/.*)$/);
            path = m ? m[1] : String(loc || "");
        }
        if (/%[0-9A-Fa-f]{2}/.test(path)) {
            try { path = decodeURIComponent(path); } catch (e) {}
        }
        return path;
    }

    returnPath(html) {
        var m = String(html || "").match(/returnPath = "([^"]+)"/);
        if (!m) return "";
        return m[1].replace(/\\\//g, "/");
    }

    // Lo spazio nell'URL diventa %20 una volta sola, qui.
    urlFor(path) {
        if (path.indexOf("http") === 0) return path.replace(/ /g, "%20");
        return this.getBaseUrl() + path.replace(/ /g, "%20");
    }

    sleep(ms) {
        return new Promise(function (resolve) {
            var timer = typeof setTimeout === "function" ? setTimeout : globalThis.setTimeout;
            if (typeof timer === "function") timer(resolve, ms);
            else {
                var end = Date.now() + ms;
                while (Date.now() < end) {}
                resolve();
            }
        });
    }

    // Il sito vuole due secondi fra le pagine di una ricerca (prima risponde 404) e
    // tre fra una ricerca e l'altra. Liste, schede e playlist non passano di qui.
    async paceSearch(pause) {
        var last = Math.max(this._lastSearchAt || 0, Number(this.memory("search-at")) || 0);
        var wait = last ? pause - (Date.now() - last) : 0;
        if (wait > 0) await this.sleep(Math.min(wait, pause));
    }

    // «Please wait 2 second(s) before your next search» e «Search error» arrivano con
    // HTTP 200 e senza video: la ricerca non è stata accolta e va inviata di nuovo.
    searchPause(html) {
        var asked = /Please wait\s+(\d+)\s*second/i.exec(String(html || ""));
        if (asked) return Math.min(20, Number(asked[1]) + 1) * 1000;
        return /Search error/i.test(String(html || "")) ? 3000 : 0;
    }

    async passGate(path) {
        this._gateAttempted = true;
        path = this.decodePath(path || "/");
        if (path.indexOf("age-gate") !== -1) {
            var nested = path.match(/[?&]return=([^&]+)/);
            path = nested ? this.decodePath(nested[1]) : "/";
        }
        if (!path || path.charAt(0) !== "/") path = "/" + (path || "");
        var gateHeaders = this.headers();
        gateHeaders["Content-Type"] = "application/json";
        gateHeaders["Accept"] = "application/json";
        gateHeaders["Origin"] = this.getBaseUrl();
        var res = await this.client.post(
            this.getBaseUrl() + "/age-gate?return=" + encodeURIComponent(path),
            gateHeaders,
            { timeZone: "UTC", languages: ["en"] },
        );
        this.rememberCookies(res);
        var body = res && res.body ? String(res.body) : "";
        if (/"blocked"\s*:\s*true/.test(body)) return false;
        this._sessionReady = true;
        this.memory("session", "1");
        return true;
    }

    // Il sito ricorda il controllo con un cookie, che l'app conserva. Rifarlo a ogni passo
    // costava una richiesta in più per ogni elenco, scheda e video: se la pagina lo chiede
    // di nuovo, getPage e searchRequest lo ripetono.
    async ensureSession() {
        if (!this._sessionReady && this.memory("session")) this._sessionReady = true;
        if (this._sessionReady) return;
        if (this._sessionPromise) {
            await this._sessionPromise;
            return;
        }
        if (this._gateAttempted) return;
        this._sessionPromise = this.passGate("/");
        try { await this._sessionPromise; }
        finally { this._sessionPromise = null; }
    }

    // Una GET. Il controllo di accesso si fa una volta per sessione, poi si riusa il cookie.
    async getPage(url, headers) {
        await this.ensureSession();
        var h = headers || this.headers();
        var cookie = this.cookieHeader();
        if (cookie) h["Cookie"] = cookie;
        var res = await this.client.get(url, h);
        this.checkLimit(res);
        this.rememberCookies(res);
        var html = res && res.body ? String(res.body) : "";
        var loc = this.headerOf(res, "location");
        if (!this.isGate(html) && !/age-gate/.test(loc)) return html;
        if (this._gateRetried) {
            if (this.isGate(html)) throw new Error("HypnoTube chiede un controllo del browser. Aprilo con Web, completalo nella pagina, poi Indietro e Riprova.");
            return html;
        }
        this._gateRetried = true;
        this._sessionReady = false;
        this.memory("session", "");
        await this.passGate(this.pathOf(url) || "/");
        h = this.headers();
        res = await this.client.get(url, h);
        this.checkLimit(res);
        this.rememberCookies(res);
        html = res && res.body ? String(res.body) : "";
        if (this.isGate(html)) throw new Error("HypnoTube chiede un controllo del browser. Aprilo con Web, completalo nella pagina, poi Indietro e Riprova.");
        return html;
    }

    async openGated(path) {
        if (!path) return "";
        if (path.charAt(0) !== "/") path = "/" + path;
        var gateHeaders = this.headers();
        gateHeaders["Content-Type"] = "application/json";
        gateHeaders["Accept"] = "application/json";
        gateHeaders["Origin"] = this.getBaseUrl();
        var gated = await this.client.post(
            this.getBaseUrl() + "/age-gate?return=" + encodeURIComponent(path),
            gateHeaders,
            { timeZone: "UTC", languages: ["en"] },
        );
        this.rememberCookies(gated);
        var results = await this.searchRequest(path, this.getBaseUrl() + "/search");
        return String(results.body || "");
    }

    // POST e GET condividono la gestione degli errori.
    async searchRequest(path, referer, form) {
        var url = this.urlFor(path);
        for (var renewed = false; ;) {
            var headers = this.headers(referer);
            if (form) {
                headers["Content-Type"] = "application/x-www-form-urlencoded";
                headers["Origin"] = this.getBaseUrl();
            }
            var res;
            try {
                res = form ? await this.client.post(url, headers, form) : await this.client.get(url, headers);
            } catch (e) {
                throw new Error("HypnoTube: ricerca non riuscita. Controlla la connessione e riprova.");
            }
            this.checkLimit(res);
            var status = Number(res && (res.statusCode || res.status));
            if (!res || status === 0) throw new Error("HypnoTube: nessuna risposta alla ricerca. Riprova.");
            // 403 «Access check» (X-Geo-Gate: pending): il controllo di accesso della
            // sessione è scaduto prima dell'invio del modulo. Si rifà lo stesso
            // controllo che fa la pagina del sito e si reinvia una volta sola.
            if (status === 403 && !renewed && this.isAccessCheck(res)) {
                renewed = true;
                this.rememberCookies(res);
                this._sessionReady = false;
                if (await this.passGate(path)) continue;
            }
            this._lastSearchAt = Date.now();
            this.memory("search-at", String(this._lastSearchAt));
            if (status >= 400) {
                var error = new Error("HypnoTube: ricerca non riuscita (HTTP " + status + "). Riprova più tardi.");
                error.status = status;
                throw error;
            }
            this.rememberCookies(res);
            return res;
        }
    }

    // La pagina N della ricerca, con l'ordine scelto.
    async searchPage(path, sort, number, type) {
        var base = (path.charAt(path.length - 1) === "/" ? path : path + "/") + (sort || "");
        var pagePath = number > 1 ? base + "page" + number + ".html" : base;
        await this.paceSearch(2300);
        var res = await this.searchRequest(pagePath, this.urlFor(base));
        var html = String(res.body || "");
        if (this.isGate(html)) html = await this.openGated(pagePath);
        return this.searchResults(html, type);
    }

    // Memoria dell'app per dieci minuti, mai scritta su disco. Senza value legge.
    memory(key, value) {
        if (!this.hasApi("cache")) return "";
        try {
            if (value == null) return String(mangayomi.cache.get(key) || "");
            mangayomi.cache.set(key, value, 600000);
        } catch (e) {}
        return "";
    }

    // Le pagine dopo la prima continuano la ricerca già accolta dal sito, che la
    // ricorda nella sessione.
    searchKey(query, type) {
        return "search:" + type + "|" + String(query || "").trim().toLowerCase();
    }

    rememberSearch(query, type, path) {
        this.memory(this.searchKey(query, type), JSON.stringify({
            path: path, session: this._cookie && this._cookie.PHPSESSID || "",
        }));
    }

    async continueSearch(query, type, sort, number) {
        var saved = null;
        try { saved = JSON.parse(this.memory(this.searchKey(query, type)) || "null"); } catch (e) {}
        if (!saved || !/^\/search\/[^/]/.test(saved.path || "")) return null;
        // Di norma la sessione la tiene già l'app fra i cookie del sito.
        if (saved.session) this._cookie = { PHPSESSID: saved.session };
        this._sessionReady = true;
        try {
            var doc = await this.searchPage(saved.path, sort, number, type);
            this.rememberSearch(query, type, saved.path);
            return doc;
        } catch (e) {
            // Sessione scaduta: si rifà la ricerca da capo.
            this._cookie = null;
            this._sessionReady = false;
            return null;
        }
    }

    searchResults(html, type) {
        if (this.isGate(html)) throw new Error("HypnoTube: completa la verifica sul sito e riprova la ricerca.");
        var doc = new Document(html);
        var selector = type === "members" ? 'a[href*="/user/"]' :
            type === "playlists" ? 'div.playlist-item a[href*="/playlist/"]' : 'div.item-col a[href*="/video/"]';
        // La scritta «No results found» compare anche nel modulo delle pagine piene.
        if (!this.found(doc, selector) && !this.found(doc, ".notification.empty")) {
            throw new Error("HypnoTube: pagina dei risultati non riconosciuta. Riprova la ricerca.");
        }
        return doc;
    }

    async loadSearch(query, type, page, random, sort) {
        var endpoint = this.getBaseUrl() + "/search";
        if (page > 1 && !random) {
            var following = await this.continueSearch(query, type, sort, page);
            if (following) return following;
        }
        // Il modulo di ricerca vuole una sessione che ha già passato il controllo
        // di accesso, altrimenti risponde 403 «Access check».
        await this.ensureSession();
        var accepted = null;
        for (var attempt = 0; attempt < 3 && !accepted; attempt++) {
            accepted = await this.sendSearch(query, type, endpoint);
            var pause = this.searchPause(accepted.html);
            if (!pause) break;
            accepted = null;
            if (attempt < 2) await this.sleep(pause);
        }
        if (!accepted) throw new Error("HypnoTube: il sito chiede di aspettare prima di un'altra ricerca. Riprova tra poco.");
        var path = accepted.path;
        var doc = this.searchResults(accepted.html, type);
        var want = page > 1 ? page : 0;
        if (random) {
            // Pagina di partenza a caso a pagina 1, poi avanti in ordine.
            var saved = this.readPref(PREF_SEARCH_RANDOM).split("|");
            var start = saved[0] === path ? parseInt(saved[1], 10) || 0 : 0;
            if (page <= 1 || !start) {
                var max = this.maxPage(doc);
                start = 1 + Math.floor(Math.random() * Math.max(1, max - 5));
                await this.writePref(PREF_SEARCH_RANDOM, path + "|" + start);
            }
            want = start + (page > 1 ? page - 1 : 0);
        }
        if (want > 1 || sort) doc = await this.searchPage(path, sort, want, type);
        this.rememberSearch(query, type, path);
        return doc;
    }

    // Invia il modulo e legge la pagina dei risultati a cui il sito rimanda.
    async sendSearch(query, type, endpoint) {
        await this.paceSearch(3100);
        var posted = await this.searchRequest("/search", endpoint, this.formBody(query, type));
        var html = String(posted.body || "");
        // Alcuni client seguono già il 303: in quel caso usa la pagina ricevuta.
        var location = this.headerOf(posted, "location");
        var canon = html.match(/<link\b[^>]*\brel=["']canonical["'][^>]*\bhref=["']([^"']+)["']/i);
        var path = location || this.returnPath(html) || this.gateReturnPath(html) || (canon && canon[1]) || posted.finalUrl || posted.url ||
            (posted.request && posted.request.url) || "";
        path = String(path);
        if (path.indexOf(this.getBaseUrl() + "/") === 0) path = path.slice(this.getBaseUrl().length);
        // Seguendo i redirect si può finire su /age-gate?return=<risultati>.
        var gateReturn = /^\/age-gate\/?(?:\?|&).*?\breturn=([^&#]+)/i.exec(path);
        if (gateReturn) path = this.decodePath(gateReturn[1]);
        if (!/^\/search\/[^/]/.test(path) || /[\\\r\n]/.test(path)) {
            throw new Error("HypnoTube: il sito non ha restituito un indirizzo valido per i risultati della ricerca.");
        }
        if (location) {
            var results = await this.searchRequest(path, endpoint);
            html = String(results.body || "");
        }
        if (this.isGate(html)) html = await this.openGated(path);
        return { path: path, html: html };
    }

    async getPopular(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        if (!this.surpriseOn()) return this.applyDuration(await this.listing("/most-viewed/", page, false), 0);
        var prev = this.savedPopular();
        // Una scelta salvata da una versione precedente può essere "Recenti": si scarta.
        if (prev === "o:most-recent") prev = "";
        var pick = page > 1 && prev ? prev : this.rollPopular(prev);
        if (page <= 1 || !prev) await this.savePopular(pick);
        var spec = this.popularPath(pick, page);
        return this.applyDuration(await this.listing(spec.base, spec.page, false), 0);
    }

    async getLatestUpdates(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        return this.applyDuration(await this.listing("/most-recent/", page, false), 0);
    }

    channelLabel(value) {
        for (var i = 0; i < CHANNELS.length; i++) {
            if (CHANNELS[i][0] === value) return CHANNELS[i][1];
        }
        for (var j = 0; j < PRINCIPALI.length; j++) {
            if (PRINCIPALI[j][0] === value) return PRINCIPALI[j][1];
        }
        return String(value || "");
    }

    // @nome nella barra: ricerca account (type=members), poi la pagina /user/<slug>/.
    async uploaderListing(name, page) {
        var key = String(name || "").trim().toLowerCase();
        var path = this.memory("user:" + key);
        if (!path) {
            var found = await this.loadSearch(name, "members", 1, false);
            var links = found.select('a[href*="/user/"]');
            var fallback = "";
            for (var i = 0; i < links.length; i++) {
                var href = String(links[i].getHref || "");
                if (href.indexOf("/user/") === -1) continue;
                var title = String(links[i].attr("title") || links[i].text.trim() || "").trim();
                if (!fallback) fallback = href;
                if (title.toLowerCase() === key) {
                    path = href;
                    break;
                }
            }
            if (!path) path = fallback;
            if (path) this.memory("user:" + key, path);
        }
        if (!path) return { list: [], hasNextPage: false };
        var base = path.charAt(path.length - 1) === "/" ? path : path + "/";
        return this.parseList(await this.doc(this.paged(base, page)));
    }

    // Casuale: a pagina 1 si sceglie una pagina di partenza a caso, poi si va avanti
    // in ordine (prima ogni pagina ne pescava un'altra a caso e si ripetevano).
    async playlistListing(base, page, random) {
        if (!random) return this.parsePlaylists(await this.doc(this.paged(base, page)));
        var saved = this.readPref(PREF_PL_RANDOM).split("|");
        var start = saved[0] === base ? parseInt(saved[1], 10) || 0 : 0;
        if (page <= 1 || !start) {
            var first = await this.doc(base);
            var max = this.maxPage(first);
            start = 1 + Math.floor(Math.random() * Math.max(1, max - 5));
            await this.writePref(PREF_PL_RANDOM, base + "|" + start);
            if (start === 1) return this.parsePlaylists(first);
        }
        var n = start + page - 1;
        var parsed = this.parsePlaylists(await this.doc(this.paged(base, n)));
        if (!parsed.list.length && page <= 1) return this.parsePlaylists(await this.doc(base));
        return parsed;
    }

    // Le playlist già mostrate in questa lista non si ripetono: il sito aggiunge
    // playlist nuove mentre scorri e quelle viste scivolano alla pagina dopo.
    async unseenPlaylists(key, page, parsed) {
        var raw = this.readPref(PREF_PL_SEEN);
        var cut = raw.indexOf("\n");
        var ids = page > 1 && cut > 0 && raw.slice(0, cut) === key ? raw.slice(cut + 1).split(" ") : [];
        var seen = {};
        for (var k = 0; k < ids.length; k++) if (ids[k]) seen[ids[k]] = true;
        var list = [];
        for (var i = 0; i < parsed.list.length; i++) {
            var item = parsed.list[i];
            var id = (String(item.link).match(/\/playlist\/(\d+)/) || [])[1] || item.link;
            if (seen[id]) continue;
            seen[id] = true;
            ids.push(id);
            list.push(item);
        }
        await this.writePref(PREF_PL_SEEN, key + "\n" + ids.slice(-600).join(" "));
        return { list: list, hasNextPage: parsed.hasNextPage };
    }

    async search(query, page, filters) {
        var text0 = query && String(query).trim() ? String(query).trim() : "";
        var profile = this.filterValue(filters, "Profili");
        var who = text0.charAt(0) === "@" ? text0.slice(1).trim() : (profile ? String(profile).trim() : "");
        if (who) {
            var minForProfile = parseInt(this.filterValue(filters, "Durata minima") || "0", 10) || 0;
            return this.applyDuration(await this.uploaderListing(who, page), minForProfile);
        }
        var tipo = this.filterValue(filters, "Tipo") || "video";
        var preset = this.filterValue(filters, "Preset sessione");
        var principale = this.filterValue(filters, "Categorie principali");
        var channel = this.filterValue(filters, "Categoria");
        var chosen = this.filterValue(filters, "Ordine");
        var order = chosen || "most-recent";
        if (tipo === "playlist") {
            var qpl = (query && String(query).trim()) || preset || "";
            if (!qpl && principale) qpl = this.channelLabel(principale);
            if (!qpl && channel) qpl = this.channelLabel(channel);
            var plKey = "pl|" + qpl + "|" + order;
            if (qpl) {
                var found = this.parsePlaylists(await this.loadSearch(qpl, "playlists", page, false));
                if (found.list.length) return this.unseenPlaylists(plKey, page, found);
                // Pagina successiva vuota (fine o sito che non risponde): la lista finisce qui,
                // senza mescolare le playlist generali ai risultati.
                if (page > 1) return { list: [], hasNextPage: false };
            }
            var basePl = "/playlists/";
            if (!qpl && order === "most-viewed") basePl = "/playlists/views/";
            else if (!qpl && order === "top-rated") basePl = "/playlists/rating/";
            // Più lunghi, più commentati, settimana e mese non hanno una pagina playlist: si resta su /playlists/.
            return this.unseenPlaylists(plKey, page, await this.playlistListing(basePl, page, !qpl && order === "random"));
        }

        var minMinutes = parseInt(this.filterValue(filters, "Durata minima") || "0", 10) || 0;
        var random = order === "random";
        var text = query && String(query).trim() ? String(query).trim() : "";
        if (text) {
            var mapped = this.channelByName(text);
            if (mapped) {
                channel = mapped;
                text = "";
            }
        }

        var chSort = CHANNEL_SORT[chosen] || "";
        var srSort = SEARCH_SORT[chosen] || "";
        var parsed;
        if (preset) {
            parsed = this.parseList(await this.loadSearch(preset, "videos", page, random, srSort));
        } else if (principale) {
            if (principale.indexOf("/") > 0) {
                parsed = await this.listing("/channels/" + principale + "/" + chSort, page, random);
            } else {
                parsed = this.parseList(await this.loadSearch(principale, "videos", page, random, srSort));
            }
        } else if (text) {
            parsed = this.parseList(await this.loadSearch(text, "videos", page, random, srSort));
        } else if (channel) {
            parsed = await this.listing("/channels/" + channel + "/" + chSort, page, random);
        } else {
            var path = "/" + (random ? "most-recent" : order) + "/";
            parsed = await this.listing(path, page, random);
        }
        return this.applyDuration(parsed, minMinutes);
    }

    setVideoIdentity(chapter) {
        if (!this.hasApi("stableEpisodeIds")) return;
        var path = String(chapter.url || "").match(/\/video\/([^?#]+?)(?:\/)?(?:[?#]|$)/i);
        if (path) chapter.id = "video:" + path[1];
    }

    chapterThumb(ch, thumb) {
        if (typeof thumb !== "string") return ch;
        var s = thumb.trim();
        if (/^https?:\/\//i.test(s) && !/[\u0000-\u001F]/.test(s)) ch.thumbnailUrl = s;
        return ch;
    }

    async getDetail(url) {
        var raw = String(url);
        var lastHttp = raw.lastIndexOf("http");
        if (lastHttp > 0) raw = raw.slice(lastHttp);
        var doc = await this.doc(raw);
        if (raw.indexOf("/playlist/") !== -1) {
            var parsed = this.parseList(doc);
            var h1 = doc.selectFirst("h1");
            var chapters = [];
            for (var i = 0; i < parsed.list.length; i++) {
                var ch = {
                    name: "Episodio " + (i + 1) + " - " + parsed.list[i].name,
                    url: parsed.list[i].link,
                };
                this.chapterThumb(ch, parsed.list[i].imageUrl);
                if (this.hasApi("episodes")) {
                    ch.name = parsed.list[i].name;
                    if (parsed.list[i]._duration) ch.duration = parsed.list[i]._duration;
                }
                this.setVideoIdentity(ch);
                chapters.push(ch);
            }
            return {
                link: raw,
                description: (h1 ? h1.text.trim() : "Playlist") + (chapters.length ? " · " + chapters.length + " video" : ""),
                genre: [],
                status: 0, // in corso: le playlist crescono, l'aggiornamento della libreria le controlla
                chapters: chapters,
            };
        }

        var description = "";
        var d = doc.selectFirst(this.found(doc, "div.main-description") ? "div.main-description" : ".video-description");
        if (d) description = d.text.trim();
        if (!description) {
            var meta = doc.selectFirst('meta[name="description"]');
            if (meta) description = (meta.attr("content") || "").trim();
        }

        var stats = doc.select(".stats-list .sub-label");
        var duration = stats.length ? String(stats[0].text || "").trim() : "";
        var views = stats.length > 1 ? String(stats[1].text || "").trim() : "";
        var voteEl = doc.selectFirst("li.li-vote-percent");
        var vote = voteEl ? String(voteEl.text || "").trim() : "";
        var head = [];
        if (duration && !this.hasApi("episodes")) head.push("Durata " + duration);
        if (vote) head.push("Voto " + (vote.indexOf("%") >= 0 ? vote : vote + "%"));
        if (views) head.push(this.formatCount(views) + " visualizzazioni");
        if (head.length) description = head.join(" · ") + "\n\n" + (description || "");

        var genre = [];
        var blocks = doc.select("div.tags-block");
        if (blocks.length) {
            var tags = blocks[0].select("a");
            for (var t = 0; t < tags.length && genre.length < 3; t++) {
                var name = tags[t].text.trim();
                if (name && genre.indexOf(name) === -1) genre.push(name);
            }
        }
        for (var g of doc.select("a.link12")) {
            var label = g.text.trim();
            if (label && label !== "Categories" && genre.indexOf(label) === -1) genre.push(label);
        }
        var whoEl = doc.selectFirst("a.name_normal");
        var author = whoEl ? String(whoEl.attr("title") || whoEl.text.trim() || "").trim() : "";
        if (author) genre.unshift("@" + author);

        var og = doc.selectFirst('meta[property="og:image"]');
        var chapter = { name: "Episodio 1", url: raw };
        this.setVideoIdentity(chapter);
        if (this.hasApi("episodes")) {
            chapter.name = "Guarda";
            if (duration) chapter.duration = duration;
        }
        this.chapterThumb(chapter, og ? og.attr("content") : "");
        var detail = {
            link: raw,
            description: description || "Nessuna descrizione.",
            genre: genre,
            status: 1,
            chapters: [chapter],
        };
        if (author) {
            detail.author = author;
            this.rememberProfile(author);
        }
        return detail;
    }

    async getVideoList(url) {
        var raw = String(url);
        try { raw = decodeURIComponent(raw); } catch (e) {}
        var lastHttp = raw.lastIndexOf("http");
        if (lastHttp > 0) raw = raw.slice(lastHttp);
        var pageUrl = raw.indexOf("http") === 0 ? raw : this.getBaseUrl() + raw;

        var html = String(await this.getPage(pageUrl, this.headers()) || "");
        // Il client aggiunge la sessione dell'app, se presente. Gli ospiti
        // continuano a ricevere le qualità pubbliche, senza tentativi di login.
        var headers = this.headers(pageUrl);

        // Il player riceve l'elenco delle qualità («sources: [...]»). Senza accesso
        // c'è di solito solo 480p; altre qualità compaiono se il sito le manda.
        var streams = [];
        var list = html.match(/sources:\s*(\[[^\]]*\])/);
        if (list) {
            try {
                var arr = JSON.parse(list[1]);
                arr.sort(function (a, b) {
                    return (Number(b.size) || 0) - (Number(a.size) || 0);
                });
                for (var i = 0; i < arr.length; i++) {
                    var src = String(arr[i].src || "");
                    if (!/^https?:\/\//.test(src)) continue;
                    var size = Number(arr[i].size);
                    streams.push({ url: src, originalUrl: src, quality: size ? size + "p" : "HypnoTube", headers: headers });
                }
            } catch (e) {}
        }
        if (!streams.length) {
            var s = html.match(/<source[^>]+src="([^"]+\.mp4[^"]*)"/);
            if (!s) s = html.match(/https?:\/\/media\.hypnotube\.com\/[^\s'"]+\.mp4[^\s'"]*/);
            if (!s) throw new Error("Nessuno stream trovato per questo video");
            var mp4 = (s[1] || s[0]).replace(/&amp;/g, "&");
            streams.push({ url: mp4, originalUrl: mp4, quality: "HypnoTube", headers: headers });
        }
        // Qualità preferita: quella scelta va per prima, se il sito la manda.
        var wanted = this.settingValue(PREF_QUALITY);
        if (wanted === "480") {
            for (var q = 1; q < streams.length; q++) {
                if (streams[q].quality.indexOf("480") === 0) { streams.unshift(streams.splice(q, 1)[0]); break; }
            }
        }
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
                name: "Preset, poi Categorie principali, poi il testo, poi la categoria. Durata e Casuale si applicano ai video.",
            },
            {
                type_name: "SelectFilter",
                name: "Tipo",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "Video", value: "video" },
                    { type_name: "SelectOption", name: "Playlist", value: "playlist" },
                ],
            },
            { type_name: "SelectFilter", name: "Profili", state: 0, values: this.profileOptions() },
            { type_name: "SelectFilter", name: "Preset sessione", state: 0, values: this.options(PRESETS, "Nessuno") },
            { type_name: "SelectFilter", name: "Categorie principali", state: 0, values: this.options(PRINCIPALI, "Nessuna") },
            { type_name: "SelectFilter", name: "Ordine", state: 0, values: this.options(ORDERS, "Predefinito") },
            { type_name: "SelectFilter", name: "Durata minima", state: 0, values: this.options(DURATIONS, "Tutte") },
            { type_name: "SelectFilter", name: "Categoria", state: 0, values: this.options(this.orderedChannels(), "Tutte") },
        ];
    }

    getSourcePreferences() {
        return [
            {
                key: PREF_BASE,
                editTextPreference: {
                    title: "Dominio HypnoTube",
                    summary: "Cambialo se il sito cambia indirizzo (es. https://hypnotube.com)",
                    value: DEFAULT_BASE,
                    dialogTitle: "Dominio HypnoTube",
                    dialogMessage: "URL base, senza slash finale",
                },
            },
            {
                key: PREF_QUALITY,
                listPreference: {
                    title: "Qualità preferita",
                    summary: "Per il 720p premi «Accedi» nelle impostazioni dell’estensione. Il 480p consuma meno dati.",
                    valueIndex: 0,
                    entries: ["Più alta disponibile (720p)", "480p"],
                    entryValues: ["high", "480"],
                },
            },
            {
                key: PREF_SURPRISE,
                switchPreferenceCompat: {
                    title: "Popular a sorpresa",
                    summary: "All'apertura di Popolari sceglie un ordine o, a volte, un canale. Spegni per tornare a Più visti.",
                    value: true,
                },
            },
        ];
    }
}
