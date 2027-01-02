const mangayomiSources = [
    {
        "name": "Stripchat",
        "lang": "en",
        "baseUrl": "https://stripchat.com",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=stripchat.com",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.3.31",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/stripchat.js",
    },
];

// La lista Popolari usa l’API partner. Un rifiuto del servizio o una
// verifica esplicita vanno mostrati alla persona, senza cambiare host
// né sostituire i risultati con un elenco diverso.
//   GET https://go.stripchat.com/api/models?limit=60&offset=…&tag=girls/milfs&isNew=true
// Il primo file del video contiene righe «#EXT-X-MOUFLON» (indicazioni che il player
// ignora); i pezzi del video sono mp4 normali, non cifrati (provato il 10/11/2026).
const BASE = "https://stripchat.com";
const VERSION = mangayomiSources[0].version;
const API = "https://go.stripchat.com/api/models";
const FRONT = "https://stripchat.com/api/front/models";
const PER_PAGE = 60;
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

const GENDERS = [
    ["girls", "Ragazze"],
    ["couples", "Coppie"],
    ["trans", "Trans"],
    ["men", "Uomini"],
];

// Categorie provate (10/11/2026): tag=girls/<nome> cambia davvero l'elenco.
// Ignorate dal sito: featured / recommended («In evidenza» = ordine normale
// dell'elenco, cioè Popolari), hd, stockings.
const CATEGORIES = [
    ["", "Tutte"],
    ["outdoor", "All'aperto"],
    ["mobile", "Da telefono"],
    ["vr", "VR"],
    ["interactive-toys", "Giocattoli interattivi"],
    ["lovense", "Lovense"],
    ["cam2cam", "Cam2cam"],
    ["cheapest-privates", "Privati economici"],
    ["milfs", "MILF"],
    ["mature", "Mature"],
    ["granny", "Over 60"],
    ["asian", "Asiatiche"],
    ["latin", "Latine"],
    ["ebony", "Ebony"],
    ["white", "Bianche"],
    ["blondes", "Bionde"],
    ["brunettes", "More"],
    ["redheads", "Rosse"],
    ["big-tits", "Tette grandi"],
    ["small-tits", "Tette piccole"],
    ["big-ass", "Sedere grande"],
    ["curvy", "Curvy"],
    ["bbw", "BBW"],
    ["athletic", "Atletiche"],
    ["petite", "Minute"],
    ["hairy", "Pelose"],
    ["tattoos", "Tatuate"],
    ["piercings", "Piercing"],
    ["glasses", "Con gli occhiali"],
    ["lingerie", "Lingerie"],
    ["cosplay", "Cosplay"],
    ["office", "Ufficio"],
    ["shower", "Doccia"],
    ["oil-show", "Show con l'olio"],
    ["dancing", "Balli"],
    ["striptease", "Striptease"],
    ["smoking", "Fumo"],
    ["foot-fetish", "Piedi"],
    ["masturbation", "Masturbazione"],
    ["fingering", "Ditalino"],
    ["dildo-or-vibrator", "Dildo e vibratori"],
    ["squirt", "Squirt"],
    ["blowjob", "Pompini"],
    ["deepthroat", "Deepthroat"],
    ["anal", "Anal"],
    ["double-penetration", "Doppia penetrazione"],
    ["fisting", "Fisting"],
    ["ahegao", "Ahegao"],
    ["spanking", "Sculacciate"],
    ["bdsm", "BDSM"],
    ["roleplay", "Giochi di ruolo"],
    ["lesbians", "Lesbiche"],
    ["group-sex", "Sesso di gruppo"],
];

// Paesi provati: tag=girls/<paese> dà davvero modelle di quel Paese o lingua.
// Non si combina con la Categoria (due etichette insieme: il sito le ignora).
const COUNTRIES = [
    ["", "Tutti"],
    ["italian", "Italiane"],
    ["spanish", "Spagnole"],
    ["french", "Francesi"],
    ["german", "Tedesche"],
    ["romanian", "Rumene"],
    ["russian", "Russe"],
    ["ukrainian", "Ucraine"],
    ["colombian", "Colombiane"],
    ["brazilian", "Brasiliane"],
    ["american", "Americane"],
    ["japanese", "Giapponesi"],
    ["chinese", "Cinesi"],
    ["indian", "Indiane"],
    ["arab", "Arabe"],
];

// Slug dei filtri → id che /api/front/models accetta in filterGroupTags.
// Quelli non in mappa restano sull'API partner (lì il campo presets manca).
const TAG_IDS = {
    milfs: "ageMilf", mature: "ageMature", granny: "ageOld",
    asian: "ethnicityAsian", latin: "ethnicityLatino", ebony: "ethnicityEbony",
    white: "ethnicityWhite", indian: "ethnicityIndian", arab: "ethnicityMiddleEastern",
    blondes: "hairColorBlonde", brunettes: "hairColorBrown", redheads: "hairColorRed",
    petite: "bodyTypePetite", athletic: "bodyTypeAthletic", curvy: "bodyTypeCurvy", bbw: "bodyTypeBBW",
    italian: "tagLanguageItalian", spanish: "tagLanguageSpanish", french: "tagLanguageFrench",
    german: "tagLanguageGerman", romanian: "tagLanguageRomanian", russian: "tagLanguageRussian",
    ukrainian: "tagLanguageUkrainian", colombian: "tagLanguageColombian", brazilian: "tagLanguageBrazilian",
    american: "tagLanguageUSModels", japanese: "tagLanguageJapanese", chinese: "tagLanguageChinese",
    vr: "autoTagVr", mobile: "mobile", "interactive-toys": "autoTagInteractiveToy", lovense: "autoTagLovense",
    "dildo-or-vibrator": "doDildoOrVibrator",
};

const STATUS_TEXT = {
    public: "In diretta adesso",
    private: "In show privato",
    p2p: "In show privato",
    groupShow: "In show di gruppo",
    virtualPrivate: "In show privato",
    p2pVoice: "In show privato",
    idle: "Assente un momento",
    off: "Offline",
};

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
        this.client = new Client();
        // Le modelle viste nelle liste: la scheda e il video le ritrovano qui.
        this.seen = {};
    }

    getHeaders(url) {
        return { "User-Agent": UA, "Referer": BASE + "/" };
    }

    playerHeaders(user) {
        return { "Referer": BASE + "/" + user, "Origin": BASE, "User-Agent": UA };
    }

    // Il codice HTTP da solo non dimostra che sia richiesta la verifica dell'età.
    // Non copiare nell'errore né il corpo della risposta né gli URL ricevuti.
    // Una pagina normale può citare la verifica negli script o nel titolo
    // di un contenuto. Esamina solo la risposta corrente e il titolo della pagina.
    browserCheck(response, status, reason) {
        if (status && status !== 200 && status !== 403 && status !== 503) return false;
        var raw = typeof response === "string" ? response : response && response.body;
        if (raw && (typeof raw === "object" || /^\s*[\[{]/.test(raw))) return false;
        var h = response && response.headers || {};
        for (var k of Object.keys(h)) {
            if (k.toLowerCase() === "cf-mitigated") return /(?:^|,)\s*challenge\s*(?:,|$)/i.test(String(h[k]));
        }
        // Dalla 145 il client conserva il segnale del server nella risposta.
        // Un titolo o un messaggio di errore non devono aprire il browser.
        if (this.hasApi("http", 145)) return false;
        if (/cloudflare (?:verification required|browser check)|verifica cloudflare richiesta/i.test(reason || "")) return true;
        if (typeof raw !== "string" || !/^\s*</.test(raw)) return false;
        // Compatibilità con i client precedenti che potevano omettere
        // l'intestazione o restituire un errore invece della risposta.
        var start = raw.slice(0, 32768);
        var head = start.split(/<body\b|<\/head\s*>/i)[0];
        var title = /<title\b[^>]*>\s*(?:Just a moment|Un attimo|Checking your browser)[.…\s]*<\/title\s*>/i;
        return title.test(head) && (status === 403 || status === 503 ||
            /_cf_chl_opt|cf-browser-verification|challenge-platform\//.test(start));
    }

    async checkedGet(url, headers) {
        var res, failure;
        try {
            res = await this.client.get(url, headers);
        } catch (e) {
            failure = e;
            res = e && (e.response || e);
        }
        var status = Number(res && (res.statusCode || res.status)) || 0;
        var reason = String(failure && failure.message || failure || "");
        if (!status && failure) {
            var match = reason.match(/\b(?:HTTP(?:\/[\d.]+)?\s+|status(?:\s*code)?\s*[:=]?\s*)(401|403|429|451)\b/i);
            if (match) status = Number(match[1]);
        }
        var raw = res && (res.body != null ? res.body : res.data);
        var message = this.accessMessage(url, status, raw, reason);
        if (this.browserCheck(res, status, reason) && !(message && /1010|verifica dell’età/.test(message))) {
            var fromSite = url.indexOf(BASE + "/") === 0;
            var prompt = fromSite && this.hasApi("browserVerification", 139) && this.hasApi("webview") &&
                typeof Mly === "undefined" && !/^(tizen|webos)$/i.test(mangayomi.os || "");
            message = (prompt ? "NEEDS_USER_VERIFICATION " + BASE + "/ " : "") +
                (fromSite ? "Stripchat: verifica richiesta dal sito." : "Stripchat: il servizio esterno richiede una verifica.");
        }
        if (message) {
            var error = new Error(message);
            error.stripchatStop = true;
            throw error;
        }
        if (failure) throw failure;
        return res;
    }

    accessMessage(url, status, raw, reason) {
        if (status === 429) return "Stripchat: troppe richieste (HTTP 429). Riprova più tardi.";
        var partner = url.indexOf(API) === 0;
        var service = partner ? "l’API partner degli elenchi" : "il sito";
        var denied = status === 401 || status === 403 || status === 451;
        var body = typeof raw === "string" ? raw.slice(0, 200000) : "";
        if (denied && raw && typeof raw === "object") {
            try { body = JSON.stringify(raw).slice(0, 200000); } catch (e) {}
        }
        // Una configurazione disattivata o uno script presente nella pagina
        // ordinaria non sono una richiesta di verifica rivolta alla persona.
        if (/^\s*[\[{]/.test(body)) {
            if (!denied) return "";
            body = body.replace(/"[^"\n]{1,100}"\s*:\s*(?:false|null|0)\b/gi, "");
        } else if (/^\s*</.test(body)) {
            body = body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ");
        } else if (/^\s*#EXTM3U/.test(body)) {
            body = "";
        }
        if (denied && reason) body += " " + reason;
        if (status === 403 && /\berror\s*(?:code)?\s*:?\s*1010\b/i.test(body)) {
            return "Stripchat: " + service + " ha bloccato la richiesta dell’app (HTTP 403, Cloudflare 1010).";
        }
        var age = /(?:verify|confirm) your age|age[ _-]?(?:verification|gate)|verifica(?:re)? (?:dell['’]|(?:la )?(?:tua )?)et(?:à|&agrave;)/i.test(body);
        if (age || (denied && /\byoti\b|\bagekey\b|\bface ?scan\b/i.test(body))) {
            var message = "Stripchat richiede la verifica dell’età. Completala sul sito ufficiale, poi riprova.";
            if (this.hasApi("webview", 135) && this.hasApi("login") && Number(mangayomi.apiVersion) >= 4 &&
                (typeof Mly === "undefined" || !Mly || !Mly.runtime)) {
                message += " NEEDS_USER_VERIFICATION " + BASE + "/";
            }
            return message;
        }
        if (status === 401) return "Stripchat: accesso richiesto dal sito (HTTP 401).";
        if (status === 451) return "Stripchat: contenuto non disponibile per restrizioni del sito (HTTP 451).";
        if (status === 403 && /^https:\/\/(?:(?:go|it|ita)\.)?stripchat\.com\//i.test(url)) {
            return "Stripchat: " + service + " ha negato l’accesso (HTTP 403).";
        }
        return "";
    }

    async json(url) {
        var res;
        try {
            res = await this.checkedGet(url, { "Referer": BASE + "/", "Accept-Language": "it-IT,it;q=0.9,en;q=0.8" });
        } catch (e) {
            if (e && e.stripchatStop) throw e;
            try {
                res = await this.checkedGet(url, { "Referer": BASE + "/" });
            } catch (e2) {
                if (e2 && e2.stripchatStop) throw e2;
                throw new Error("Stripchat non risponde (problema di connessione). Controlla la rete e tocca Riprova.");
            }
        }
        var body = String(res.body || "");
        if (res.statusCode >= 400) throw new Error("Stripchat ha risposto con errore " + res.statusCode + ". Tocca Riprova.");
        try {
            return JSON.parse(body);
        } catch (e) {
            throw new Error("Stripchat: il server non ha restituito un elenco valido. Riprova tra poco.");
        }
    }

    pick(filters, name, fallback) {
        var value = fallback;
        (filters || []).forEach(function (f) {
            if (!f || f.type_name !== "SelectFilter" || f.name !== name) return;
            var opt = (f.values || [])[f.state || 0];
            if (opt) value = opt.value;
        });
        return value;
    }

    thumb(m) {
        // Anteprima della diretta, non l'avatar. Sul JSON della home c'è
        // snapshotTimestamp + id → https://img.doppiocdn.com/thumbs/<ts>/<id>
        // (200 image/webp, provato). I path relativi /previews/ e /avatars/ restano vuoti nell'app.
        if (m && m.id && (m.snapshotTimestamp || m.popularSnapshotTimestamp)) {
            return "https://img.doppiocdn.com/thumbs/" + (m.snapshotTimestamp || m.popularSnapshotTimestamp) + "/" + m.id;
        }
        // Chi non è in diretta non ha un'anteprima: resta la foto del profilo.
        var list = m ? [m.snapshotUrl, m.popularSnapshotUrl, m.previewUrlThumbBig, m.previewUrl, m.previewUrlThumbSmall, m.avatarUrl] : [];
        for (var i = 0; i < list.length; i++) {
            if (list[i] && /^https?:/i.test(String(list[i]))) return list[i];
        }
        return "";
    }

    card(m) {
        m._at = Date.now();
        this.seen[String(m.username).toLowerCase()] = m;
        this.rememberCard(m);
        this.rememberStream(m);
        var viewers = m.viewersCount ? " · " + m.viewersCount + " spettatori" : "";
        return { name: m.username + viewers, imageUrl: this.thumb(m), link: "/" + m.username + "#id=" + m.id };
    }

    // Popolari e scheda possono avere runtime separati. Conserva solo i
    // metadati pubblici, per pochi secondi, mai autorizzazioni o indirizzi video.
    rememberCard(m) {
        if (!this.hasApi("cache") || !this.isPublicLive(m) || !/^\d+$/.test(String(m.id || ""))) return;
        var cover = this.thumb(m);
        var card = {
            id: m.id, username: m.username, status: m.status,
            viewersCount: m.viewersCount, languages: Array.isArray(m.languages) ? m.languages : [],
            snapshotUrl: /^https:\/\/[^\s?#@]+$/i.test(cover) ? cover : "",
        };
        try { mangayomi.cache.set("card:" + m.id, JSON.stringify(card), 30000); } catch (e) {}
    }

    recentCard(user) {
        if (!user.id || !this.hasApi("cache")) return null;
        try {
            var row = JSON.parse(mangayomi.cache.get("card:" + user.id) || "null");
            if (this.isPublicLive(row) && String(row.id) === user.id &&
                String(row.username).toLowerCase() === user.name.toLowerCase()) return row;
        } catch (e) {}
        return null;
    }

    // La scheda e il lettore possono avere istanze distinte. Conservo in
    // memoria solo le playlist pubbliche dell'elenco, mai URL con parametri
    // né lo stato della stanza. Lo stato si verifica prima della lettura.
    rememberStream(m) {
        if (!m || !m.id || !m.stream || !this.isPublicLive(m) || !this.hasApi("cache") || this.homeOnly(m)) return;
        function safe(link) {
            return /^https:\/\/[a-z0-9.-]+\/[a-z0-9_./-]+\.m3u8$/i.test(link || "") ? link : "";
        }
        var stream = { url: safe(m.stream.url), urls: {} };
        var choices = m.stream.urls || {};
        for (var label of Object.keys(choices)) {
            if (/^(?:original|\d+p\d*)$/.test(label) && safe(choices[label])) stream.urls[label] = choices[label];
        }
        if (!stream.url && !Object.keys(stream.urls).length) return;
        try { mangayomi.cache.set("live:" + m.id, JSON.stringify(stream), 30000); } catch (e) {}
    }

    async publicStream(m) {
        if (!this.isPublicLive(m)) return {};
        this.withStream(m);
        if (this.hasStreamUrl(m.stream) && !this.homeOnly(m)) return m.stream;
        if (!m.id) return m.stream || {};
        if (this.hasApi("cache")) {
            try {
                var cached = mangayomi.cache.get("live:" + m.id);
                const saved = cached && JSON.parse(cached);
                if (this.hasStreamUrl(saved)) return saved;
            } catch (e) {}
        }
        // Il JSON del profilo per ID dà lo stato, non l'indirizzo del video.
        // Una sola stanza, per nome esatto e con lo stesso ID.
        var rooms = {};
        try { rooms = await this.partnerRooms([m]); } catch (e) {
            if (e && e.stripchatStop) throw e;
        }
        if (rooms[m.id]) {
            this.rememberStream(rooms[m.id]);
            return rooms[m.id].stream;
        }
        return m.stream || {};
    }

    // L'indirizzo che dà la home (hlsPlaylist) porta quasi sempre a un annuncio:
    // vale solo se il servizio partner non ne ha un altro (provato il 2/1/2027).
    homeOnly(m) {
        var stream = m && m.stream;
        return !!stream && !!m.hlsPlaylist && stream.url === m.hlsPlaylist && !Object.keys(stream.urls || {}).length;
    }

    // Il servizio partner risponde anche per nomi precisi, una pagina intera in
    // una richiesta. Restituisce solo le stanze pubbliche che hanno un video.
    async partnerRooms(models) {
        var names = [], rooms = {}, wanted = {};
        for (var m of models || []) {
            var name = String(m && m.username || "");
            if (!/^[\w-]+$/.test(name) || wanted[name.toLowerCase()]) continue;
            wanted[name.toLowerCase()] = String(m.id || "");
            names.push(name);
        }
        if (!names.length) return rooms;
        var data = await this.json(API + "?limit=" + names.length + "&strict=1&modelsList=" + encodeURIComponent(names.join(",")));
        for (var row of (data && data.models) || []) {
            if (!row || !row.id || wanted[String(row.username).toLowerCase()] !== String(row.id)) continue;
            if (this.isPublicLive(row) && this.hasStreamUrl(row.stream)) rooms[row.id] = row;
        }
        return rooms;
    }

    // Una stanza della home che il servizio partner non conosce non si apre:
    // resta fuori. Se il servizio non risponde, l'elenco resta quello della home.
    async openable(models) {
        var rooms = {};
        try { rooms = await this.partnerRooms(models); } catch (e) {
            if (e && e.stripchatStop) throw e;
        }
        if (!Object.keys(rooms).length) return models;
        return models.filter(function (m) {
            var row = m && rooms[m.id];
            if (row) m.stream = row.stream;
            return !!row;
        });
    }

    async models(page, opts) {
        var extra = opts.country || opts.category;
        var tag = (opts.gender || "girls") + (extra ? "/" + extra : "");
        var url = API + "?limit=" + PER_PAGE + "&offset=" + ((page - 1) * PER_PAGE) + "&tag=" + encodeURIComponent(tag).replace(/%2F/g, "/");
        if (opts.isNew) url += "&isNew=true";
        if (opts.sort) url += "&sortBy=" + encodeURIComponent(opts.sort);
        var data = await this.json(url);
        var list = (data && data.models) || [];
        return { raw: list, total: (data && data.total) || 0 };
    }

    // Solo le dirette che si aprono: pubbliche e con il video. Sotto «Ragazze» il
    // sito mette anche molte coppie: si tolgono, se restano abbastanza ragazze.
    // In diretta pubblica: status public, e se il sito manda isLive/isOnline non devono
    // essere falsi. La home del sito toglie chi non ha isLive. groupShow e private no.
    roomLabel(m) {
        if (this.isPublicLive(m)) return "Diretta";
        if (!m) return "Stato non disponibile";
        var status = String(m.status || "");
        if (["private", "p2p", "virtualPrivate", "p2pVoice"].indexOf(status) >= 0) return "Privata";
        if (status === "groupShow") return "Di gruppo";
        if (status === "idle") return "In pausa";
        if (status === "ended") return "Diretta terminata";
        if (status === "off" || status === "offline" || m.isOnline === false) return "Offline";
        if (m.isLive === false) return "Non in diretta";
        return "Stato non disponibile";
    }

    isPublicLive(m) {
        if (!m || !m.username) return false;
        if (String(m.status || "") !== "public") return false;
        if (m.isLive === false || m.isOnline === false || m.isBlocked === true ||
            m.isDeleted === true || m.isApprovedModel === false) return false;
        return true;
    }

    watchable(list, gender) {
        var self = this;
        var ok = list.filter(function (m) {
            return self.isPublicLive(m) && self.hasStreamUrl(self.withStream(m).stream);
        });
        if (gender === "girls") {
            var girls = ok.filter(function (m) { return !m.gender || m.gender === "female"; });
            if (girls.length >= 10) ok = girls;
        }
        return ok;
    }

    // presets assente → si tiene. Se c'è, serve almeno 720 (720p, 960p, 1080p, anche 60).
    offersHd(m) {
        var list = m && (m.presets || (m.broadcastSettings && m.broadcastSettings.presets));
        if (!list) return true;
        var best = 0;
        for (var i = 0; i < list.length; i++) {
            var n = parseInt(String(list[i]), 10) || 0;
            if (n > best) best = n;
        }
        return best >= 720;
    }

    // L'elenco e il lettore devono capire le stesse forme di playlist.
    // Considera solo indirizzi HTTPS dichiarati dal servizio, mai la copertina.
    streamAddress(value) {
        return typeof value === "string" && /^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}(?::443)?\/[^\s\\#]+$/i.test(value) &&
            !/^https:\/\/[^/]*\.(?:local|internal|lan|home|localhost|onion|arpa)(?::443)?\//i.test(value);
    }

    hasStreamUrl(stream) {
        if (!stream || typeof stream !== "object") return false;
        if (this.streamAddress(stream.url)) return true;
        const choices = stream.urls;
        if (!choices || typeof choices !== "object" || Array.isArray(choices)) return false;
        return Object.keys(choices).some(key =>
            /^(?:original|\d+p\d*)$/.test(key) && this.streamAddress(choices[key]));
    }

    withStream(m) {
        // La playlist principale è aggiuntiva: non eliminare 720p, 1080p o
        // le altre qualità che la risposta ha già fornito in stream.urls.
        if (m && this.streamAddress(m.hlsPlaylist) && !(m.stream && this.streamAddress(m.stream.url))) {
            m.stream = Object.assign({}, m.stream || {}, { url: m.hlsPlaylist });
        }
        return m;
    }

    primaryTag(gender) {
        if (gender === "men" || gender === "couples" || gender === "trans") return gender;
        return "girls";
    }

    // stripchat.com ovunque. ita solo se stripchat.com non risponde.
    async apiFirst(path, refererPath) {
        var hosts = [BASE, "https://ita.stripchat.com"];
        var last = null;
        for (var i = 0; i < hosts.length; i++) {
            try {
                var res = await this.apiJson(hosts[i] + path, {
                    "Referer": hosts[i] + (refererPath || "/"),
                    "Accept": "application/json, text/plain, */*",
                    "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
                });
                if (res && res.status < 500 && (res.data || res.status >= 400)) return res;
                last = res;
            } catch (e) { if (e && e.stripchatStop) throw e; }
        }
        return last || { status: 0, data: null, body: "" };
    }

    // Una pagina di /api/front/models (ha presets). null = il filtro non è accettato.
    async frontBatch(offset, opts, sort) {
        var slug = (opts && (opts.country || opts.category)) || "";
        if (opts && opts.isNew && !slug) slug = "new";
        var tagId = slug === "new" ? "autoTagNew" : TAG_IDS[slug];
        if (slug && !tagId) return null;
        var path = "/api/front/models?limit=" + PER_PAGE + "&offset=" + offset + "&primaryTag=" + this.primaryTag(opts && opts.gender);
        if (tagId) path += "&filterGroupTags=" + encodeURIComponent(JSON.stringify([[tagId]]));
        if (sort) path += "&sortBy=" + encodeURIComponent(sort);
        var res = await this.apiFirst(path, "/");
        if (!res.data || !res.data.models) return null;
        if (tagId && !res.data.models.length && !(res.data.filteredCount > 0)) return null;
        var total = res.data.filteredCount || res.data.totalCount || 0;
        return { raw: res.data.models, more: offset + res.data.models.length < total && res.data.models.length >= PER_PAGE };
    }

    // Riempie una pagina dell'app con stanze HD, chiedendo altre pagine API se il filtro ne toglie troppe.
    async fillFront(page, opts, sort) {
        var key = [opts && opts.gender, opts && opts.category, opts && opts.country, opts && opts.isNew, sort].join("|");
        if (!this._buckets) this._buckets = {};
        if (page === 1 || !this._buckets[key]) this._buckets[key] = { items: [], api: 0, more: true, miss: false };
        var bucket = this._buckets[key];
        var need = page * PER_PAGE;
        var guard = 0;
        while (bucket.items.length < need && bucket.more && guard < 8) {
            guard++;
            var batch;
            try {
                batch = await this.frontBatch(bucket.api * PER_PAGE, opts, sort);
                bucket.api++;
            } catch (e) {
                if (e && e.stripchatStop) throw e;
                bucket.more = false;
                bucket.miss = true;
                break;
            }
            if (!batch) {
                bucket.more = false;
                bucket.miss = true;
                break;
            }
            if (!batch.raw.length) {
                bucket.more = false;
                break;
            }
            var seen = {};
            bucket.items.forEach(function (m) { seen[m.id || m.username] = 1; });
            var self = this;
            var hd = [];
            (await this.openable(batch.raw)).forEach(function (m) {
                if (!self.offersHd(m)) return;
                self.withStream(m);
                hd.push(m);
            });
            this.watchable(hd, (opts && opts.gender) || "").forEach(function (m) {
                var id = m.id || m.username;
                if (seen[id]) return;
                seen[id] = 1;
                bucket.items.push(m);
            });
            bucket.more = batch.more;
        }
        if (bucket.miss && !bucket.items.length) return null;
        var slice = bucket.items.slice((page - 1) * PER_PAGE, page * PER_PAGE);
        return {
            list: slice.map(function (m) { return this.card(m); }, this),
            hasNextPage: bucket.items.length > page * PER_PAGE || (bucket.more && slice.length > 0),
        };
    }

    async page(page, opts) {
        page = Math.max(1, parseInt(page, 10) || 1);
        var self = this;
        var r, lastPage = page;
        // Ragazze senza Paese/Categoria: il sito mescola molte coppie. Due pagine del
        // sito per ogni pagina dell'app, così dopo averle tolte restano ~40 ragazze.
        if ((opts.gender || "girls") === "girls" && !opts.country && !opts.category) {
            lastPage = page * 2 - 1;
            r = await this.models(lastPage, opts);
            r.last = r.raw.length;
            if (r.last === PER_PAGE && (!r.total || lastPage * PER_PAGE < r.total)) {
                lastPage++;
                var more = await this.models(lastPage, opts);
                r = { raw: r.raw.concat(more.raw), total: more.total || r.total, last: more.raw.length };
            }
        } else {
            r = await this.models(page, opts);
            r.last = r.raw.length;
        }
        var seenIds = {};
        var cards = this.watchable(r.raw, opts.gender || "girls").filter(function (m) {
            if (seenIds[m.id]) return false;
            seenIds[m.id] = true;
            return true;
        }).map(function (m) { return self.card(m); });
        return { list: cards, hasNextPage: r.last >= PER_PAGE && (!r.total || lastPage * PER_PAGE < r.total) };
    }

    guestCard(session) {
        if (session && session.user) return null;
        var host = ((session && session.origin) || "https://ita.stripchat.com").replace("https://", "");
        return {
            name: "Ospite · " + VERSION + " · " + host + " · user=no",
            imageUrl: "",
            link: "/#ospite",
        };
    }

    diagText(session, where) {
        var host = ((session && session.origin) || "https://ita.stripchat.com").replace("https://", "");
        var who = session && session.user ? "sì" : "no";
        return (where ? where + ": " : "") + "Stripchat " + VERSION + " · " + host + " · user=" + who + ".";
    }

    withDiag(result, page) {
        if (!result || page !== 1) return result;
        var note = this.guestCard(this._session);
        if (!note) return result;
        return { list: [note].concat(result.list || []), hasNextPage: !!result.hasNextPage };
    }

    // Popolare = le ragazze in diretta con più spettatori, dalla più seguita.
    // L'API pubblica (go.stripchat.com) ordina da sola con sortBy=viewersCount.
    async getPopular(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        return this.page(page, { gender: "girls", sort: "viewersCount" });
    }

    async getLatestUpdates(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        // «I consigli di oggi per te»: filterGroupTags [["recommended"]] e
        // sortBy=recommendedScore. Se non arriva, niente altro elenco.
        if (page === 1 && this._session && !this._session.user) this._session = null;
        var tips = await this.fillRecommended(page);
        if (tips && (tips.list.length || page > 1)) return tips;
        throw new Error(this.diagText(this._session, "Più recente") + " I consigli di oggi non sono arrivati. Non mostro un altro elenco.");
    }

    v2HomeUrl(origin, topLimit) {
        return origin + "/api/front/v2/models?primaryTag=girls&limit=24&topLimit=" + topLimit
            + "&favoritesLimit=24&msBlock=true&byw=false&flags=0&rcmGrp=A&rbCnGr=true&iem=true"
            + "&decMb=true&dmv=false&ctryTop=true&mlfv=false&rectf=false&iig=true&sac=true&nic=true&shFv=true";
    }

    async featuredModels(topLimit) {
        var session = await this.ensureSession();
        var origins = [];
        if (session && session.origin) origins.push(session.origin);
        ["https://ita.stripchat.com", BASE].forEach(function (host) {
            if (origins.indexOf(host) === -1) origins.push(host);
        });
        var last = "vuoto";
        for (var i = 0; i < origins.length; i++) {
            var res;
            try {
                res = await this.apiJson(this.v2HomeUrl(origins[i], topLimit), this.sessionHeaders(origins[i], session, origins[i] + "/"));
            } catch (e) {
                if (e && e.stripchatStop) throw e;
                last = "nessuna risposta";
                continue;
            }
            if (!res.data) {
                last = "HTTP " + res.status;
                continue;
            }
            var blocks = res.data.blocks || [];
            for (var j = 0; j < blocks.length; j++) {
                if (blocks[j] && blocks[j].id === "topStreamsModels" && (blocks[j].models || []).length) return blocks[j].models;
            }
            last = "senza topStreamsModels";
        }
        throw new Error("Popolare: blocco in evidenza assente (" + last + ").");
    }

    // Nel blocco in evidenza si tiene l'ordine del sito. Il filtro ≥720p
    // toglieva le prime stanze (spesso solo 480p) e faceva salire modelle
    // molto più in basso, che sembravano un altro elenco.
    keepFeatured(m) {
        if (!m || !m.username) return false;
        if (m.status && String(m.status) !== "public") return false;
        if (m.isLive === false || m.isOnline === false) return false;
        this.withStream(m);
        return true;
    }

    keepListed(m) {
        if (!this.isPublicLive(m) || !this.offersHd(m)) return false;
        this.withStream(m);
        return true;
    }

    async fillFeatured(page) {
        if (!this._feat) this._feat = { items: [], got: 0, more: true };
        var need = page * PER_PAGE;
        var guard = 0;
        while (this._feat.items.length < need && this._feat.more && guard < 8) {
            guard++;
            var top = 61 + (guard - 1) * 60;
            var models = await this.featuredModels(top);
            if (guard > 1 && models.length <= this._feat.got) {
                this._feat.more = false;
                break;
            }
            this._feat.got = models.length;
            var items = [];
            var seen = {};
            var self = this;
            models.forEach(function (m) {
                var id = m && (m.id || m.username);
                if (!id || seen[id] || !self.keepFeatured(m)) return;
                seen[id] = 1;
                items.push(m);
            });
            this._feat.items = items;
            if (models.length < top) this._feat.more = false;
        }
        var slice = this._feat.items.slice((page - 1) * PER_PAGE, page * PER_PAGE);
        return {
            list: slice.map(function (m) { return this.card(m); }, this),
            hasNextPage: this._feat.items.length > page * PER_PAGE || this._feat.more,
        };
    }

    async fillRecommended(page) {
        var session = await this.ensureSession();
        var key = "recommended";
        if (!this._buckets) this._buckets = {};
        if (page === 1 || !this._buckets[key]) this._buckets[key] = { items: [], api: 0, more: true, miss: false };
        var bucket = this._buckets[key];
        var need = page * PER_PAGE;
        var flags = "&userRole=user&nic=true&rcmGrp=A&rbCnGr=true&iem=true&decMb=true&dmv=false&ctryTop=true&mlfv=false&rectf=false&iig=true&sac=true";
        var origins = [];
        if (session && session.origin) origins.push(session.origin);
        ["https://ita.stripchat.com", BASE].forEach(function (host) {
            if (origins.indexOf(host) === -1) origins.push(host);
        });
        var guard = 0;
        while (bucket.items.length < need && bucket.more && guard < 8) {
            guard++;
            var offset = bucket.api * PER_PAGE;
            var path = "/api/front/models?limit=60&offset=" + offset + "&primaryTag=girls&filterGroupTags="
                + encodeURIComponent("[[\"recommended\"]]") + "&sortBy=recommendedScore" + flags;
            var res = null;
            for (var i = 0; i < origins.length; i++) {
                try {
                    res = await this.apiJson(origins[i] + path, this.sessionHeaders(origins[i], session, origins[i] + "/girls/recommended"));
                } catch (e) {
                    if (e && e.stripchatStop) throw e;
                    res = null;
                }
                if (res && res.data && res.data.models) break;
            }
            bucket.api++;
            var models = (res && res.data && res.data.models) || [];
            if (!models.length) {
                bucket.more = false;
                if (!bucket.items.length) bucket.miss = true;
                break;
            }
            var seen = {};
            bucket.items.forEach(function (m) { seen[m.id || m.username] = 1; });
            var self = this;
            (await this.openable(models)).forEach(function (m) {
                var id = m && (m.id || m.username);
                if (!id || seen[id] || !self.keepFeatured(m)) return;
                seen[id] = 1;
                bucket.items.push(m);
            });
            var total = (res.data.filteredCount || res.data.totalCount || 0);
            bucket.more = offset + models.length < total && models.length >= 60;
        }
        if (bucket.miss && !bucket.items.length) return null;
        var slice = bucket.items.slice((page - 1) * PER_PAGE, page * PER_PAGE);
        return {
            list: slice.map(function (m) { return this.card(m); }, this),
            hasNextPage: bucket.items.length > page * PER_PAGE || (bucket.more && slice.length > 0),
        };
    }

    async search(query, page, filters) {
        var text = String(query || "").trim();
        var link = text.match(/stripchat\.com\/([A-Za-z0-9_-]+)/i);
        if (link) text = link[1];
        var show = this.pick(filters, "Mostra", "");
        if (show === "fav" || show === "fav_all") return this.favorites(page, show === "fav_all");
        var opts = {
            gender: this.pick(filters, "Genere", "girls"),
            category: this.pick(filters, "Categoria", ""),
            country: this.pick(filters, "Paese", ""),
            isNew: show === "new",
        };
        if (!text) {
            var listed = await this.fillFront(page, opts, "stripRanking").catch(function (e) {
                if (e && e.stripchatStop) throw e;
                return null;
            });
            if (listed && (listed.list.length || page > 1)) return listed;
            return this.page(page, opts);
        }
        // Il sito cerca con /api/front/v4/models/search/suggestion?query=
        // (provato: DianaGlow_ è il primo risultato, status public).
        if (page > 1) return { list: [], hasNextPage: false };
        if (Array.from(text).length < 2) throw new Error("Scrivi almeno 2 lettere.");
        if (this._session && !this._session.user) this._session = null;
        var session = await this.ensureSession();
        var origins = [];
        if (session && session.origin) origins.push(session.origin);
        ["https://ita.stripchat.com", BASE].forEach(function (host) {
            if (origins.indexOf(host) === -1) origins.push(host);
        });
        var tag = this.primaryTag(opts.gender);
        var path = "/api/front/v4/models/search/suggestion?query=" + encodeURIComponent(text) + "&primaryTag=" + tag + "&limit=60";
        var res = null;
        var last = "nessuna risposta";
        for (var i = 0; i < origins.length; i++) {
            try {
                res = await this.apiJson(origins[i] + path, this.sessionHeaders(origins[i], session, origins[i] + "/search/" + encodeURIComponent(text)));
            } catch (e) {
                if (e && e.stripchatStop) throw e;
                res = null;
                last = "nessuna risposta";
                continue;
            }
            if (res && res.data && res.data.models) { last = ""; break; }
            last = res ? "HTTP " + res.status : "nessuna risposta";
            res = null;
        }
        if (!res || !res.data) throw new Error(this.diagText(session, "Ricerca") + " La ricerca non ha risposto (" + last + ").");
        var models = res.data.models || [];
        var self = this;
        var hits = models.map(function (m) {
            if (!m || !m.username) return null;
            self.withStream(m);
            var c = self.card(m);
            if (self.hasApi("episodes")) {
                if (!self.isPublicLive(m)) c.name = m.username + " · " + self.roomLabel(m);
            } else if (!self.keepFeatured(m)) {
                var label = STATUS_TEXT[m.status] || "Non in diretta";
                c.name = m.username + " · " + label;
            }
            return c;
        }).filter(function (c) { return !!c; });
        return { list: hits, hasNextPage: false };
    }

    user(url) {
        var raw = String(url || "");
        var id = (raw.match(/#id=(\d+)/) || ["", ""])[1];
        var name = (raw.split("#")[0].split("?")[0].match(/([A-Za-z0-9_-]+)\/?$/) || ["", ""])[1];
        return { name: name, id: id };
    }

    // Lo stato delle dirette può cambiare fra l'apertura della scheda e il tocco.
    async model(u, playback) {
        if (!u.name) throw new Error("Link di Stripchat non riconosciuto.");
        var key = u.name.toLowerCase();
        var known = this.seen[key];
        if (known && (!u.id || String(known.id) === u.id) &&
            Date.now() - (known._at || 0) < (playback ? 5000 : 30000)) return known;
        var fresh = await this.frontByName(u.name, u.id);
        if (!fresh || (u.id && String(fresh.id) !== u.id)) return null;
        fresh._at = Date.now();
        this.seen[key] = fresh;
        return fresh;
    }

    async frontByName(name, id) {
        if (!name) return null;
        // La ricerca per nome può dare 200 con models:null e totalCount:0
        // anche per una diretta in corso. Nelle schede c'è già l'ID esatto.
        var exact = /^\d+$/.test(String(id || ""));
        var path = exact ? "/api/front/models/" + id :
            "/api/front/v4/models/search/group/username?query=" + encodeURIComponent(name) + "&primaryTag=girls&limit=8";
        var res = await this.apiFirst(path, "/");
        if (res.status === 429) throw new Error("Stripchat: troppe richieste (HTTP 429). Riprova più tardi.");
        if (res.status === 404 || res.status === 410) return null;
        if (res.status >= 400) throw new Error("Stripchat: impossibile leggere la stanza (HTTP " + res.status + ").");
        var data = res.data;
        if (!data) {
            if (!res.status) throw new Error("Stripchat: il servizio delle stanze non risponde.");
            throw new Error("Stripchat: il sito ha risposto con " + (/^\s*</.test(res.body || "") ?
                "una pagina HTML" : "dati non leggibili") + " invece dello stato della stanza.");
        }
        if (!exact && data.models === null && data.totalCount === 0) return null;
        var rows = exact && data.id && data.username ? [data] : data.models;
        if (!Array.isArray(rows)) throw new Error("Stripchat: formato dello stato della stanza non riconosciuto.");
        var key = String(name).toLowerCase();
        for (var m of rows) {
            if (!m || String(m.username).toLowerCase() !== key || (exact && String(m.id) !== String(id))) continue;
            if (m.isBlocked || m.isApprovedModel === false) throw new Error("Stripchat: accesso alla stanza non consentito.");
            if (m.isDeleted) return null;
            return this.withStream(m);
        }
        return null;
    }

    // Il sito ha anche ita.stripchat.com, ed è lì che resta la Webview dopo il
    // login: Mangayomi tiene i cookie dell'ultimo indirizzo visitato e toglie
    // quelli dell'altro, quindi login (e Cloudflare) valgono su uno solo dei due.
    // Si provano tutti e due e si ricorda quello che funziona.
    // Preferiti e home: prima stripchat.com (baseUrl, Webview e API). ita solo se non risponde.
    siteHosts() {
        var all = [BASE, "https://ita.stripchat.com"];
        var first = this._site;
        if (first && all.indexOf(first) !== -1 && first !== BASE) {
            return [BASE, first];
        }
        return all;
    }

    // window.__PRELOADED_STATE__ = {…} della pagina: l'oggetto preso contando
    // le graffe (dopo può esserci «;» o altro codice nello stesso <script>).
    preloadedState(body) {
        this._stateError = "";
        // Il nome compare anche nel codice della pagina («"__PRELOADED_STATE__" in
        // window»): serve il punto in cui gli viene dato il valore.
        var re = /__PRELOADED_STATE__["']?\]?\s*=(?!=)\s*/g, m, start = -1;
        while ((m = re.exec(body)) !== null) {
            var after = body.slice(re.lastIndex, re.lastIndex + 12);
            if (after.charAt(0) === "{") { start = re.lastIndex; break; }
            var jp = after.match(/^JSON\.parse\(\s*(["'])/);
            if (jp) {
                var q = jp[1], k = re.lastIndex + jp[0].length, str = "";
                while (k < body.length && body.charAt(k) !== q) {
                    if (body.charAt(k) === "\\") { str += body.substr(k, 2); k += 2; } else { str += body.charAt(k); k++; }
                }
                try { return JSON.parse(JSON.parse('"' + str.replace(/\\'/g, "'").replace(/^"|([^\\])"/g, '$1\\"') + '"')); } catch (e) {
                    this._stateError = "stato JSON.parse non leggibile";
                    return null;
                }
            }
        }
        if (start === -1) {
            this._stateError = "stato senza valore nella pagina";
            return null;
        }
        var depth = 0, inStr = false, esc = false;
        for (var j = start; j < body.length; j++) {
            var ch = body.charAt(j);
            if (inStr) {
                if (esc) esc = false;
                else if (ch === "\\") esc = true;
                else if (ch === '"') inStr = false;
            } else if (ch === '"') inStr = true;
            else if (ch === "{") depth++;
            else if (ch === "}" && --depth === 0) {
                var raw = body.slice(start, j + 1);
                try { return JSON.parse(raw); } catch (e) {}
                // Oggetto JavaScript, non JSON puro: i valori tipici del codice minimizzato.
                try {
                    return JSON.parse(this.jsToJson(raw));
                } catch (e2) {
                    this._stateError = "stato non leggibile (" + String(e2.message || e2).slice(0, 40) + ")";
                    return null;
                }
            }
        }
        return null;
    }

    // Oggetto JavaScript del codice minimizzato → JSON: nomi senza virgolette,
    // stringhe con apici singoli, !0/!1, undefined e void 0.
    jsToJson(raw) {
        var out = "", i = 0, n = raw.length;
        while (i < n) {
            var ch = raw.charAt(i);
            if (ch === '"' || ch === "'") {
                var q = ch, j = i + 1, str = "";
                while (j < n && raw.charAt(j) !== q) {
                    if (raw.charAt(j) === "\\") { str += raw.substr(j, 2); j += 2; continue; }
                    str += raw.charAt(j) === '"' ? '\\"' : raw.charAt(j);
                    j++;
                }
                if (q === "'") str = str.replace(/\\'/g, "'");
                out += '"' + str + '"';
                i = j + 1;
                continue;
            }
            var word = raw.slice(i).match(/^[A-Za-z_$][\w$]*/);
            if (word) {
                var w = word[0], rest = raw.slice(i + w.length).match(/^\s*:/);
                if (rest && /[{,]\s*$/.test(out)) out += '"' + w + '"';
                else if (w === "undefined") out += "null";
                else if (w === "void" && /^\s+0/.test(raw.slice(i + 4))) { out += "null"; i = i + 4 + raw.slice(i + 4).match(/^\s+0/)[0].length; continue; }
                else out += w;
                i += w.length;
                continue;
            }
            if (ch === "!" && (raw.charAt(i + 1) === "0" || raw.charAt(i + 1) === "1")) {
                out += raw.charAt(i + 1) === "0" ? "true" : "false";
                i += 2;
                continue;
            }
            out += ch;
            i++;
        }
        return out;
    }

    // Come il sito descrive chi sta guardando, per capire perché il login non si vede.
    userInfo(d) {
        var u = d.user;
        var keys = Object.keys(d).slice(0, 10).join(",");
        if (!u || typeof u !== "object") return "chiavi: " + keys;
        var me = u.user || u.me || u.current || u;
        var info = function (o) {
            return "id=" + (o && o.id !== undefined ? (o.id ? "sì" : String(o.id)) : "no") + " username=" + (o && o.username ? "sì" : "no") + " isGuest=" + (o ? String(o.isGuest) : "-") + (o && o.isLogged !== undefined ? " isLogged=" + o.isLogged : "");
        };
        return "user{" + Object.keys(u).slice(0, 12).join(",") + "} " + info(me) + " — chiavi: " + keys;
    }

    loggedUser(data) {
        var me = data && data.user && (data.user.user || data.user.me || data.user);
        return me && (me.id || me.username) && me.isGuest !== true ? me : null;
    }

    // L'elenco più lungo di modelle (oggetti con username e id) nei dati della pagina.
    stateModels(data, me) {
        var best = [];
        var walk = function (x, depth) {
            if (!x || typeof x !== "object" || depth > 8) return;
            if (Array.isArray(x)) {
                var models = x.filter(function (o) { return o && typeof o === "object" && o.username && o.id && (!me || o.username !== me.username); });
                if (models.length > best.length && models.length >= x.length / 2) best = models;
                x.forEach(function (o) { walk(o, depth + 1); });
                return;
            }
            Object.keys(x).forEach(function (k) { walk(x[k], depth + 1); });
        };
        walk(data, 0);
        return best;
    }

    // Pagina senza __PRELOADED_STATE__: modelle dai dati JSON sparsi nella
    // pagina («"username":"…"» con il loro id) o, in mancanza, dalle schede.
    htmlModels(body) {
        var text = body.replace(/\\"/g, '"').replace(/\\u002[fF]/g, "/");
        var out = [], seen = {};
        // Le schede hanno oggetti dentro oggetti: per ogni «"username":"…"» si
        // prende l'«"id":…» più vicino prima, nello stesso oggetto.
        var re = /["']?\busername["']?\s*:\s*["']([A-Za-z0-9_-]+)["']/g, m;
        while ((m = re.exec(text)) !== null) {
            var before = text.slice(Math.max(0, m.index - 1500), m.index);
            var ids = before.match(/["']?\bid["']?\s*:\s*\d+/g);
            var after = text.slice(m.index, m.index + 1500);
            var id = ids ? ids[ids.length - 1].match(/(\d+)$/)[1] : (after.match(/["']?\bid["']?\s*:\s*(\d+)/) || [])[1];
            if (!id || seen[m[1].toLowerCase()]) continue;
            seen[m[1].toLowerCase()] = true;
            out.push({ id: id, username: m[1], status: (after.match(/["']?\bstatus["']?\s*:\s*["'](\w+)["']/) || [])[1] });
        }
        if (out.length) return out;
        var cards = /<a\b[^>]*>/g, a;
        while ((a = cards.exec(body)) !== null) {
            if (!/class="[^"]*model[^"]*"/i.test(a[0])) continue;
            var name = (a[0].match(/href="(?:https?:\/\/[^"\/]+)?\/([A-Za-z0-9_-]{2,})"/) || [])[1];
            if (!name || seen[name.toLowerCase()] || /^(favorites|girls|couples|men|trans|login|signup|tags)$/i.test(name)) continue;
            seen[name.toLowerCase()] = true;
            out.push({ id: "", username: name });
        }
        return out;
    }

    // Per capire dove il sito mette i preferiti quando non li trovo.
    pageHints(body) {
        var title = (body.match(/<title>([^<]{0,40})/i) || ["", "senza titolo"])[1];
        var apis = {};
        (body.match(/\/api\/front\/[A-Za-z0-9_\/{}-]+/g) || []).forEach(function (x) { apis[x] = 1; });
        var globals = {};
        (body.match(/window\.__?[A-Za-z_]+__?\s*=/g) || []).forEach(function (x) { globals[x.replace(/\s*=$/, "")] = 1; });
        var bits = [];
        var as = /__PRELOADED_STATE__["']?\]?\s*=(?!=)/.exec(body);
        if (as) bits.push("valore «" + body.slice(as.index + as[0].length, as.index + as[0].length + 70).replace(/\s+/g, " ") + "»");
        else bits.push("nomi «" + (body.match(/window\.__[A-Z_]+__/g) || []).filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 4).join(" ") + "»");
        // Solo dove «username» ha un valore scritto (non il codice della pagina).
        var um, ure = /username["']?\s*:\s*["']/g, k = 0;
        while ((um = ure.exec(body)) !== null && k < 2) {
            bits.push("«" + body.slice(Math.max(0, um.index - 15), um.index + 30).replace(/\s+/g, " ") + "»");
            k++;
        }
        return (this._stateError ? this._stateError + ", " : "") + bits.join(" ") + " — " + title + ", " + Math.round(body.length / 1024) + "KB, username×" + (body.match(/username/g) || []).length +
            ", model-list×" + (body.match(/model-list/g) || []).length +
            (Object.keys(globals).length ? ", " + Object.keys(globals).slice(0, 4).join(" ") : "") +
            (Object.keys(apis).length ? ", " + Object.keys(apis).slice(0, 4).join(" ") : "");
    }

    // Chi è loggato, dai dati della pagina /favorites. Da ospite user è null
    // (provato il 10/11/2026 su ita.stripchat.com): i preferiti non sono schede
    // nell'HTML, il sito li chiede dopo all'API.
    viewerFrom(data) {
        var client = data && data.configV3 && data.configV3.initialClient;
        var user = client && client.user;
        if (!user || typeof user !== "object") return null;
        var id = user.id || (user.user && user.user.id);
        if (!id) return null;
        return { id: String(id), username: user.username || (user.user && user.user.username) || "" };
    }

    jwtFrom(data) {
        var client = data && data.configV3 && data.configV3.initialClient;
        var token = client && client.jwtToken;
        return typeof token === "string" ? token : "";
    }

    // Stesse intestazioni della pagina: il sito manda il token dell'accesso
    // (initialClient.jwtToken) come Authorization. Senza, l'API dei preferiti
    // risponde vuota (ospite, 200) o «invalid token» (401). Non si inventa.
    apiHeaders(origin, token, session) {
        var headers = {
            "Referer": origin + "/favorites",
            "Origin": origin,
            "Accept": "application/json, text/plain, */*",
            "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
            "User-Agent": UA,
        };
        if (token) headers.Authorization = token;
        if (session && session.origin === origin) {
            if (session.cookie) headers.Cookie = session.cookie;
            if (session.user && session.csrf) {
                headers["X-Session-CSRF"] = session.csrf;
                headers["X-Session-Verify"] = "1";
            }
            if (!token && session.jwt) headers.Authorization = session.jwt;
        }
        return headers;
    }

    async apiJson(url, headers) {
        var res = await this.checkedGet(url, headers);
        var body = String(res.body || "");
        var data = null;
        try { data = JSON.parse(body); } catch (e) {}
        return { status: res.statusCode, data: data, body: body };
    }

    // Schede dei preferiti. Senza il cookie di accesso l'API risponde 200 con
    // models vuoto (provato). Con l'accesso, le schede stanno in
    // /models/favorites; l'id utente, se c'è, si legge da config o dalla pagina.
    async favoriteModels(origin, viewer, token, page, includeOffline, session) {
        var headers = this.apiHeaders(origin, token, session);
        var offset = (page - 1) * PER_PAGE;
        var q = "offset=" + offset + "&sortBy=bestMatch&limit=60&mlfv=false";
        var listed = await this.apiJson(origin + "/api/front/models/favorites?" + q, headers);
        if (listed.status === 401 || listed.status === 403) return { auth: false, models: [], offline: [], more: false };
        var models = (listed.data && listed.data.models) || [];
        var total = (listed.data && (listed.data.totalCount || listed.data.filteredCount)) || models.length;
        var offline = [];
        if (includeOffline) {
            var off = await this.apiJson(origin + "/api/front/models/favorites/offline?" + q, headers);
            offline = (off.data && off.data.models) || [];
        }
        var auth = !!(viewer && viewer.id) || !!token;
        if (!models.length && viewer && viewer.id) {
            var idsRes = await this.apiJson(origin + "/api/front/users/" + encodeURIComponent(viewer.id) + "/favorites", headers);
            if (idsRes.status === 401 || idsRes.status === 403) return { auth: false, models: [], more: false };
            var ids = [];
            var bag = idsRes.data || {};
            var rawIds = bag.modelIds || bag.favoriteIds || bag.ids || [];
            if (Array.isArray(rawIds)) {
                rawIds.forEach(function (x) {
                    var id = x && typeof x === "object" ? (x.id || x.modelId) : x;
                    if (id) ids.push(String(id));
                });
            }
            var slice = ids.slice(offset, offset + PER_PAGE);
            if (slice.length) {
                var q = slice.map(function (id) { return "favoriteIds[]=" + encodeURIComponent(id); }).join("&");
                var batch = await this.apiJson(origin + "/api/front/models/favorites?" + q, headers);
                models = (batch.data && batch.data.models) || [];
                if (!models.length) {
                    var self = this;
                    var oneByOne = await Promise.all(slice.map(function (id) {
                        return self.apiJson(origin + "/api/front/models/" + encodeURIComponent(id), headers).catch(function (e) {
                            if (e && e.stripchatStop) throw e;
                            return { data: null };
                        });
                    }));
                    oneByOne.forEach(function (r) {
                        if (r.data && r.data.username && r.data.id) models.push(r.data);
                    });
                }
                total = ids.length;
            }
        }
        return { auth: auth, models: models, offline: offline, more: total > offset + 60 };
    }

    // Nomi dei cookie che Mangayomi ha messo sulla richiesta. I valori non si
    // leggono e non si scrivono da nessuna parte.
    cookieNames(res) {
        var headers = (res && res.request && res.request.headers) || {};
        var raw = "";
        Object.keys(headers).forEach(function (k) {
            if (String(k).toLowerCase() === "cookie") raw = String(headers[k] || "");
        });
        var names = [];
        raw.split(";").forEach(function (part) {
            var name = part.split("=")[0].trim();
            if (name && names.indexOf(name) === -1) names.push(name);
        });
        return names;
    }

    cookieSummary(names) {
        var other = names.filter(function (n) { return n.indexOf("ABTest_") !== 0; });
        var session = this.sessionCookie(names);
        var ab = names.length - other.length;
        var rest = other.filter(function (n) { return session.indexOf(n) === -1; });
        var shown = session.slice(0, 6).concat(rest.slice(0, 8));
        if (ab) shown.push("ABTest×" + ab);
        if (rest.length > 8) shown.push("+" + (rest.length - 8));
        var sess = session.length ? "sessione=" + session.join("+") : "sessione=NO";
        return names.length + " (" + sess + (shown.length ? ", " + shown.join(", ") : "") + ")";
    }

    sessionCookie(names) {
        var hits = [];
        (names || []).forEach(function (n) {
            if (n.indexOf("ABTest_") === 0) return;
            if (/session|sid$|auth|jwt/i.test(n) && hits.indexOf(n) === -1) hits.push(n);
        });
        return hits;
    }

    // Il sito, dopo i cookie, chiede /api/front/v3/config/initial: lì c'è l'utente
    // e il csrf. La pagina HTML da sola può restare «user: null» anche con il
    // nome del cookie di sessione. La Webview di Adam è su ita.stripchat.com:
    // si prova prima quello. I valori dei cookie non si scrivono da nessuna parte.
    cookieHeader(res) {
        var headers = (res && res.request && res.request.headers) || {};
        var raw = "";
        Object.keys(headers).forEach(function (k) {
            if (String(k).toLowerCase() === "cookie") raw = String(headers[k] || "");
        });
        return raw;
    }

    cookiePairs(raw) {
        var pairs = [];
        String(raw || "").split(";").forEach(function (part) {
            var t = part.trim();
            if (!t) return;
            var i = t.indexOf("=");
            if (i <= 0) return;
            pairs.push({ name: t.slice(0, i).trim(), value: t.slice(i + 1).trim() });
        });
        return pairs;
    }

    // Se lo stesso nome c'è due volte, resta l'ultimo valore non vuoto.
    packCookies(raw, onlyAuth) {
        var pairs = this.cookiePairs(raw);
        var order = [];
        var map = {};
        var dup = 0;
        pairs.forEach(function (p) {
            if (Object.prototype.hasOwnProperty.call(map, p.name)) dup++;
            else order.push(p.name);
            if (p.value || !Object.prototype.hasOwnProperty.call(map, p.name)) map[p.name] = p.value;
            if (p.value) map[p.name] = p.value;
        });
        var names = order.filter(function (n) {
            if (!map[n]) return false;
            if (!onlyAuth) return true;
            return /session|remember|csrf|family|guest|locale|cf_|clearance|firstVisit|alreadyVisited|agreement/i.test(n);
        });
        var sessionNames = this.sessionCookie(order);
        return {
            header: names.map(function (n) { return n + "=" + map[n]; }).join("; "),
            names: order,
            dup: dup,
            sessionNames: sessionNames,
            sessionPresent: sessionNames.some(function (n) { return !!map[n]; }),
            sessionEmpty: sessionNames.length > 0 && sessionNames.every(function (n) { return !map[n]; }),
            hasCsrf: order.indexOf("__Secure-csrf_token") !== -1 || order.indexOf("csrf_token") !== -1,
            hasFamily: order.indexOf("__Secure-family_id") !== -1 || order.indexOf("family_id") !== -1,
        };
    }

    readClient(data) {
        var client = data && data.initial && data.initial.client;
        if (!client && data && data.configV3) client = data.configV3.initialClient;
        var user = client && client.user;
        var id = user && (user.id || user.userId || (user.user && user.user.id));
        var dynamic = data && (data.dynamic || data.initialDynamic);
        var jwt = "";
        if (dynamic && typeof dynamic.jwtToken === "string") jwt = dynamic.jwtToken;
        else if (client && typeof client.jwtToken === "string") jwt = client.jwtToken;
        return {
            user: id ? { id: String(id), username: user.username || (user.user && user.user.username) || "" } : null,
            csrf: client && typeof client.csrfToken === "string" ? client.csrfToken : "",
            jwt: jwt,
            hasFavorites: dynamic && typeof dynamic.hasFavorites === "boolean" ? dynamic.hasFavorites : null,
        };
    }

    async getJson(url, headers) {
        var res = await this.checkedGet(url, headers);
        var body = String(res.body || "");
        var data = null;
        try { data = JSON.parse(body); } catch (e) {}
        return { status: res.statusCode, data: data, body: body, res: res };
    }

    baseHeaders(origin) {
        return {
            "Referer": origin + "/",
            "Origin": origin,
            "Accept": "application/json, text/plain, */*",
            "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
            "User-Agent": UA,
        };
    }

    // Legge la sessione senza inventare token. Prima i cookie che aggiunge l'app,
    // poi gli stessi senza doppioni vuoti, poi solo i cookie di accesso se l'header
    // intero non basta. ita prima: è l'indirizzo della Webview.
    async probeOrigin(origin) {
        var headers = this.baseHeaders(origin);
        var res;
        try {
            res = await this.getJson(origin + "/api/front/v3/config/initial", headers);
        } catch (e) {
            if (e && e.stripchatStop) throw e;
            return { origin: origin, failed: true, note: { host: origin.replace("https://", ""), status: "nessuna risposta", user: "null", jwt: "no", fav: "n.d.", cookies: "0", mode: "app", api: "" } };
        }
        var sent = this.cookieHeader(res.res);
        var packed = this.packCookies(sent, false);
        var info = this.readClient(res.data);
        var mode = "app";
        var cookie = "";
        if (!info.user && (packed.dup || packed.sessionEmpty)) {
            var again = this.packCookies(sent, false);
            if (again.header) {
                try {
                    var res2 = await this.getJson(origin + "/api/front/v3/config/initial", Object.assign({}, headers, { "Cookie": again.header }));
                    var info2 = this.readClient(res2.data);
                    if (info2.user) { info = info2; mode = "dedup"; cookie = again.header; res = res2; }
                } catch (e2) { if (e2 && e2.stripchatStop) throw e2; }
            }
        }
        if (!info.user && packed.sessionNames.length) {
            var short = this.packCookies(sent, true);
            if (short.header && short.header !== sent) {
                try {
                    var res3 = await this.getJson(origin + "/api/front/v3/config/initial", Object.assign({}, headers, { "Cookie": short.header }));
                    var info3 = this.readClient(res3.data);
                    if (info3.user) { info = info3; mode = "corti"; cookie = short.header; res = res3; }
                } catch (e3) { if (e3 && e3.stripchatStop) throw e3; }
            }
        }
        var dynHeaders = this.baseHeaders(origin);
        if (cookie) dynHeaders.Cookie = cookie;
        var dyn;
        try { dyn = await this.getJson(origin + "/api/front/v3/config/dynamic", dynHeaders); } catch (e4) {
            if (e4 && e4.stripchatStop) throw e4;
            dyn = { data: null };
        }
        var extra = this.readClient(dyn.data);
        if (!info.jwt && extra.jwt) info.jwt = extra.jwt;
        if (extra.hasFavorites !== null) info.hasFavorites = extra.hasFavorites;
        var note = {
            host: origin.replace("https://", ""),
            status: String(res.status),
            bytes: String(res.body || "").length,
            user: info.user ? "sì" : "null",
            jwt: info.jwt ? "sì" : "no",
            fav: info.hasFavorites === true ? "sì" : info.hasFavorites === false ? "no" : "n.d.",
            cookies: packed.names.length + " (sessione=" + (packed.sessionNames.length ? packed.sessionNames.slice(0, 4).join("+") : "NO")
                + (packed.sessionEmpty ? " vuoto" : packed.sessionPresent ? " presente" : "")
                + ", doppi=" + packed.dup
                + ", csrf=" + (packed.hasCsrf ? "sì" : "no")
                + ", family=" + (packed.hasFamily ? "sì" : "no") + ")",
            mode: mode,
            api: "",
        };
        if (this.browserCheck(res, Number(res.status), "")) {
            note.api = "Cloudflare";
        }
        return {
            origin: origin,
            user: info.user,
            csrf: info.csrf,
            jwt: info.jwt,
            cookie: cookie,
            hasFavorites: info.hasFavorites,
            mode: mode,
            sessionPresent: packed.sessionPresent,
            sessionEmpty: packed.sessionEmpty,
            note: note,
        };
    }

    async ensureSession() {
        if (this._session) return this._session;
        var hosts = ["https://ita.stripchat.com", BASE];
        var notes = [];
        var best = null;
        for (var i = 0; i < hosts.length; i++) {
            var probe = await this.probeOrigin(hosts[i]);
            notes.push(probe.note);
            if (!best) best = probe;
            if (probe.user) { best = probe; break; }
        }
        best.notes = notes;
        best._at = Date.now();
        if (best.user) this._session = best;
        else if (!this._session || !this._session.user) this._session = best;
        return best;
    }

    sessionHeaders(origin, session, referer) {
        var headers = this.baseHeaders(origin);
        if (referer) headers.Referer = referer;
        if (session && session.origin === origin) {
            if (session.cookie) headers.Cookie = session.cookie;
            if (session.user && session.csrf) {
                headers["X-Session-CSRF"] = session.csrf;
                headers["X-Session-Verify"] = "1";
            }
            if (session.user && session.jwt) headers.Authorization = session.jwt;
        }
        return headers;
    }

    // Preferite con l'account. Basta il login nella Webview: si leggono i cookie
    // che l'app allega e si chiede la stessa config che usa il sito.
    async favorites(page, includeOffline) {
        if (this._session && !this._session.user) this._session = null;
        var session = await this.ensureSession();
        var hosts = [];
        if (session && session.origin) hosts.push(session.origin);
        ["https://ita.stripchat.com", BASE].forEach(function (host) {
            if (hosts.indexOf(host) === -1) hosts.push(host);
        });
        var notes = (session && session.notes) ? session.notes.slice() : [];
        var found = null;
        var authed = false;
        for (var h = 0; h < hosts.length && !found; h++) {
            var origin = hosts[h];
            var note = null;
            for (var n = 0; n < notes.length; n++) if (notes[n].host === origin.replace("https://", "")) note = notes[n];
            if (!note) note = { host: origin.replace("https://", ""), status: "?", user: "null", jwt: "no", fav: "n.d.", cookies: "0", mode: "app", api: "" };
            if (note.api === "Cloudflare") continue;
            var viewer = session && session.origin === origin ? session.user : null;
            var token = session && session.origin === origin ? session.jwt : "";
            if (!viewer && session && session.origin !== origin) {
                var other = await this.probeOrigin(origin);
                viewer = other.user;
                token = other.jwt;
                if (other.user) session = other;
                note = other.note;
            }
            var got;
            try {
                got = await this.favoriteModels(origin, viewer, token, page, includeOffline, session && session.origin === origin ? session : null);
            } catch (e) {
                if (e && e.stripchatStop) throw e;
                note.api = "API muta";
                continue;
            }
            note.api = (viewer || (got && got.auth)) ? "accesso" : "ospite";
            note.user = viewer ? "sì" : "null";
            if (got.models.length || (includeOffline && got.offline && got.offline.length)) found = { origin: origin, models: got.models, offline: got.offline || [], more: got.more };
            else if (viewer || got.auth) authed = true;
        }
        if (!found) {
            var lines = notes.map(function (n) {
                return n.host + " HTTP " + n.status + ", " + (n.bytes ? Math.round(n.bytes / 1024) + "KB, " : "") + "user=" + n.user + ", jwt=" + n.jwt + ", preferiti=" + (n.fav || "n.d.") + ", cookie " + n.cookies + ", modo=" + (n.mode || "app") + (n.api ? ", " + n.api : "");
            });
            var anySession = session && (session.sessionPresent || session.sessionEmpty);
            var cf = notes.length && notes.every(function (n) { return n.api === "Cloudflare"; });
            if (notes.length && notes.every(function (n) { return n.status === "nessuna risposta"; })) {
                throw new Error("Stripchat: connessione non riuscita. Riprova tra poco.");
            }
            if (this.hasApi("webview")) {
                if (authed) throw new Error("Stripchat: nessun preferito disponibile.");
                if (cf) throw new Error("Stripchat: verifica richiesta dal sito.");
                throw new Error("Stripchat: i preferiti richiedono una sessione valida.");
            }
            if (authed) throw new Error("Preferiti Stripchat " + VERSION + ": il sito ti riconosce ma l'elenco è vuoto. " + lines.join(" | "));
            if (cf) throw new Error("Stripchat " + VERSION + " chiede una verifica (Cloudflare). Tocca Webview, aspetta la pagina, poi Riprova. " + lines.join(" | "));
            var limit = !anySession
                ? " Manca il cookie di sessione tra quelli copiati dalla Webview."
                : session.sessionEmpty
                    ? " Il cookie di sessione copiato è vuoto: un valore vecchio ha coperto quello del login. È un limite di come Mangayomi salva i cookie (solo nome=valore, senza dominio)."
                    : " Il cookie di sessione c'è, ma /api/front/v3/config/initial risponde comunque da ospite su ita e su stripchat.com. Il sito tiene anche la sessione nel localStorage della Webview: Mangayomi non la manda con le richieste dell'estensione.";
            throw new Error("Preferiti Stripchat " + VERSION + ". " + lines.join(" | ") + "." + limit);
        }
        this._site = found.origin;
        this._session = session && session.origin === found.origin ? session : this._session;
        var gotModels = found.models || [];
        var offlineModels = includeOffline ? (found.offline || []) : [];
        var more = found.more;
        var self = this;
        var seenIds = {};
        var list = [];
        gotModels.forEach(function (o) {
            if (!o || !o.username || seenIds[String(o.username).toLowerCase()]) return;
            seenIds[String(o.username).toLowerCase()] = true;
            var known = self.seen[String(o.username).toLowerCase()];
            var c = known ? self.card(known) : { name: o.username, imageUrl: self.thumb(o), link: "/" + o.username + (o.id ? "#id=" + o.id : "") };
            if (!known) self.seen[String(o.username).toLowerCase()] = Object.assign({ _at: 0 }, o);
            if (self.hasApi("episodes")) {
                var state = o.status || o.isOnline === false || o.isLive === false ? o : known || o;
                if (!self.isPublicLive(state)) c.name = o.username + " · " + self.roomLabel(state);
            } else {
                c.name = "● " + String(c.name).replace(/^● /, "");
            }
            list.push(c);
        });
        if (includeOffline) {
            offlineModels.forEach(function (o) {
                if (!o || !o.username || seenIds[String(o.username).toLowerCase()]) return;
                seenIds[String(o.username).toLowerCase()] = true;
                var known = self.seen[String(o.username).toLowerCase()];
                var c = known ? self.card(known) : { name: o.username, imageUrl: self.thumb(o), link: "/" + o.username + (o.id ? "#id=" + o.id : "") };
                if (!known) self.seen[String(o.username).toLowerCase()] = Object.assign({ _at: 0 }, o);
                if (self.hasApi("episodes")) {
                    c.name = o.username + " · " + self.roomLabel(o.status ? o : { status: "off" });
                } else {
                    c.name = String(c.name).replace(/^● /, "");
                    var label = STATUS_TEXT[o.status] || "";
                    if (label) c.name = c.name + " · " + label;
                }
                list.push(c);
            });
        }
        if (!list.length) {
            if (page > 1) return { list: [], hasNextPage: false };
            throw new Error("Nessuna delle tue preferite è in diretta adesso. Prova «Le mie preferite (anche offline)».");
        }
        return this.withDiag({ list: list, hasNextPage: !!more }, page);
    }

    // Se lo status manca, si legge da /api/front/models (status, isLive, hlsPlaylist).
    async enrichFavoriteStatus(models) {
        var pending = {};
        models.forEach(function (m) {
            if (!m || m.status) return;
            if (m.username) pending[String(m.username).toLowerCase()] = m;
            if (m.id) pending["#" + m.id] = m;
        });
        if (!Object.keys(pending).length) return;
        for (var offset = 0; offset <= 120; offset += 60) {
            var res;
            try {
                res = await this.apiFirst("/api/front/models?limit=60&offset=" + offset + "&primaryTag=girls", "/");
            } catch (e) {
                if (e && e.stripchatStop) throw e;
                break;
            }
            var list = (res.data && res.data.models) || [];
            if (!list.length) break;
            list.forEach(function (m) {
                var hit = pending["#" + m.id] || pending[String(m.username || "").toLowerCase()];
                if (!hit || hit.status) return;
                if (m.status) hit.status = m.status;
                if (hit.isLive == null) hit.isLive = m.isLive;
                if (hit.isOnline == null) hit.isOnline = m.isOnline;
                if (!hit.hlsPlaylist && m.hlsPlaylist) hit.hlsPlaylist = m.hlsPlaylist;
            });
        }
    }

    async getDetail(url) {
        var u = this.user(url);
        if (!u.name) {
            if (String(url || "").indexOf("#ospite") !== -1) {
                throw new Error("Stripchat " + VERSION + ": il sito non ha riconosciuto l'accesso. Popolare, consigli e preferiti sono quelli da ospite finché il login non arriva alle richieste.");
            }
            throw new Error("Link di Stripchat non riconosciuto.");
        }
        // Solo la scheda riutilizza la riga appena toccata. Al tocco sul
        // video il lettore verifica lo stato corrente e gli eventuali divieti.
        var m = this.recentCard(u) || await this.model(u);
        var live = this.isPublicLive(m);
        var status = m ? String(m.status || "off") : "off";
        if (status === "public" && !live) status = "off";
        var statusText = STATUS_TEXT[status] || (m ? "Non in diretta pubblica" : "Offline (o non tra le dirette più viste)");
        var native = this.hasApi("episodes"), label = this.roomLabel(m);
        var lines = [native && !live ? label : statusText];
        if (m && m.viewersCount && (live || !native)) lines.push(m.viewersCount + " spettatori");
        if (m && m.languages && m.languages.length) lines.push("Lingue: " + m.languages.join(", "));
        var image = m ? this.thumb(m) : undefined;
        var link = "/" + u.name + (m && m.id ? "#id=" + m.id : "");
        var chapter = { name: live ? "▶ Diretta" : "Diretta (" + statusText.toLowerCase() + ")", url: link };
        if (image) chapter.thumbnailUrl = image;
        if (native) {
            chapter.kind = "live";
            chapter.name = label;
        }
        if (this.hasApi("stableEpisodeIds")) chapter.id = "live:" + String(u.name).toLowerCase();
        return {
            name: u.name,
            imageUrl: image,
            link: link,
            description: lines.join(this.hasApi("episodes") ? "\n" : "\n\n"),
            genre: ["Diretta"],
            status: live ? 0 : 5,
            chapters: [chapter],
        };
    }

    async getVideoList(url) {
        var u = this.user(url);
        var m = await this.model(u, true);
        if (!this.isPublicLive(m)) {
            var status = this.hasApi("episodes") ? this.roomLabel(m) : m && m.status !== "public" ? STATUS_TEXT[m.status] : "";
            throw new Error(u.name + ": " + (status || "non in diretta pubblica").toLowerCase() + ".");
        }
        var headers = this.playerHeaders(m.username);
        var stream = await this.publicStream(m);
        var candidates = [], seen = {};
        var add = (href, quality) => {
            if (!this.streamAddress(href) || seen[href]) return;
            seen[href] = true;
            var match = String(quality || "").match(/^(\d+)p(\d+)?$/);
            var score = match ? Number(match[1]) * 1000 + Number(match[2] || 0) : 0;
            candidates.push({ url: href, quality: quality || "Diretta", score: score });
        };
        var choices = stream.urls || {};
        var labels = this.cleanPresets(Object.keys(choices));
        for (var label of labels) add(choices[label], label);
        add(choices.original, "Originale");
        add(stream.url, (String(stream.url || "").match(/_(\d+p\d*)\.m3u8(?:\?|$)/i) || [])[1]);
        if (!candidates.length) {
            var info = await this.presetInfo(m);
            for (var item of info) add(item.url, item.quality);
        }
        if (!candidates.length) throw new Error("Stripchat: la stanza è pubblica, ma non indica un indirizzo video disponibile.");
        candidates.sort(function (a, b) { return b.score - a.score; });
        var out = [], errors = [], requested = {};
        for (var candidate of candidates.slice(0, 6)) {
            var choice = await this.liveTrack(candidate.url, headers, errors, requested, 0);
            if (!choice || out.some(function (v) { return v.url === choice.url; })) continue;
            out.push({ url: choice.url, originalUrl: candidate.url, quality: choice.quality || candidate.quality, headers: headers });
        }
        if (!out.length) {
            delete this.seen[String(m.username).toLowerCase()];
            if (this.hasApi("cache")) {
                try { mangayomi.cache.remove("live:" + m.id); } catch (e) {}
            }
            throw new Error("Stripchat: " + (errors[0] || "nessuna variante pubblica disponibile") + ".");
        }
        out.sort(function (a, b) { return (parseInt(b.quality, 10) || 0) - (parseInt(a.quality, 10) || 0); });
        return out;
    }

    cleanPresets(list) {
        var names = [];
        (list || []).forEach(function (name) {
            if (/^\d+p\d*$/.test(name) && names.indexOf(name) === -1) names.push(name);
        });
        names.sort(function (a, b) {
            var pa = a.match(/^(\d+)p(\d+)?$/), pb = b.match(/^(\d+)p(\d+)?$/);
            var ra = (parseInt(pa[1], 10) * 1000) + (pa[2] ? parseInt(pa[2], 10) : 0);
            var rb = (parseInt(pb[1], 10) * 1000) + (pb[2] ? parseInt(pb[2], 10) : 0);
            return rb - ra;
        });
        return names;
    }

    // Legge esclusivamente i preset pubblicati per questa diretta. La pagina
    // dichiara il modello dell'indirizzo, il dominio e il nome del flusso.
    async presetInfo(m) {
        var id = String(m.id || "");
        if (!/^\d+$/.test(id) || !this.isPublicLive(m)) return [];
        var path = "/" + encodeURIComponent(m.username);
        var url = BASE + path;
        var page;
        for (var i = 0; i < 3; i++) {
            try {
                page = await this.checkedGet(url, {
                    "Referer": BASE + "/", "User-Agent": UA,
                    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                    "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
                });
            } catch (e) {
                if (e && e.stripchatStop) throw e;
                return [];
            }
            if (!page) return [];
            if (page.statusCode === 401) {
                throw new Error("Stripchat: accesso alla stanza non consentito (HTTP " + page.statusCode + ").");
            }
            if (page.statusCode !== 301 && page.statusCode !== 302) break;
            var next = String(page.headers && (page.headers.location || page.headers.Location) || "");
            if (next === url || (next !== "https://it.stripchat.com" + path && next !== "https://ita.stripchat.com" + path)) return [];
            url = next;
        }
        if (!page || page.statusCode >= 300) return [];
        var text = String(page.body || "").replace(/\\u0022/g, '"').replace(/\\u002f|\\\//gi, "/");
        var found = text.match(/"broadcastSettings"\s*:\s*\{[\s\S]{0,900}?"presets"\s*:\s*\[([^\]]*)\]/);
        var stream = (text.match(/"streamName"\s*:\s*"?(\d+)"?/) || [])[1];
        var host = (text.match(/"hlsStreamHost"\s*:\s*"([a-z0-9.-]+)"/i) || [])[1];
        var template = (text.match(/"hlsStreamUrlTemplate"\s*:\s*"([^"]+)"/) || [])[1];
        if (!found || !host || stream !== id || !template) return [];
        if (template !== "https://edge-hls.{cdnHost}/hls/{streamName}/master/{streamName}{suffix}.m3u8") return [];
        var base = template.replace("{cdnHost}", host).replace(/\{streamName\}/g, stream);
        var presets;
        try { presets = JSON.parse("[" + found[1] + "]"); } catch (e) { return []; }
        if (!Array.isArray(presets)) return [];
        return this.cleanPresets(presets).map(function (label) {
            return { quality: label, url: base.replace("{suffix}", "_" + label) };
        });
    }

    // Il sito può dare all'account una diretta con i nomi dei pezzi nascosti
    // («#EXT-X-MOUFLON:FILE/URI» e al posto del pezzo un finto «media.mp4»):
    // il player resta a girare. Quella si scarta e resta la diretta normale.
    adPlaylist(body, url) {
        var text = String(body || "");
        var where = text + "\n" + String(url || "");
        if (/MOUFLON-ADVERT/i.test(where)) return true;
        if (/\/cpa\//i.test(where)) return true;
        if (/PLAYLIST-TYPE:\s*VOD/i.test(text)) return true;
        if (/#EXT-X-ENDLIST/i.test(text)) return true;
        return false;
    }

    // I percorsi senza slash iniziale partono dalla cartella del master,
    // non dalla radice del dominio. La query di ogni variante resta intatta.
    playlistUrl(value, base) {
        var link = String(value || "").trim();
        if (!link || /[\s\\]/.test(link)) return "";
        if (/^https?:\/\//i.test(link)) return link;
        if (/^[a-z][\w+.-]*:/i.test(link)) return "";
        var source = String(base || "").split(/[?#]/)[0];
        var match = source.match(/^(https?:)\/\/([^/]+)(\/.*)?$/i);
        if (!match) return "";
        if (link.indexOf("//") === 0) return match[1] + link;
        if (link.charAt(0) === "?") return source + link;
        var path = link.split(/[?#]/)[0];
        var query = link.slice(path.length);
        if (path.charAt(0) !== "/") path = (match[3] || "/").replace(/[^/]*$/, "") + path;
        var pieces = path.slice(1).split("/"), out = [];
        for (var part of pieces) {
            if (part === "..") out.pop();
            else if (part !== ".") out.push(part);
        }
        return match[1] + "//" + match[2] + "/" + out.join("/") + query;
    }

    // Una risposta HTTP valida non basta: il master deve portare a una
    // playlist in diretta con segmenti reali. Non si aprono chiavi o file protetti.
    async playable(url, headers) {
        return !!(await this.liveTrack(url, headers, [], {}, 0));
    }

    async liveTrack(url, headers, errors, requested, depth) {
        if (!/^https:\/\/[^/\s]+\//i.test(url) || requested[url] || Object.keys(requested).length >= 8) return null;
        requested[url] = true;
        function failed(reason) {
            errors.push(reason);
            return null;
        }
        var res;
        try {
            res = await this.checkedGet(url, headers);
        } catch (e) {
            if (e && e.stripchatStop) throw e;
            return failed("il server della diretta non risponde");
        }
        var status = Number(res && (res.statusCode || res.status)) || 0;
        if (!res || status >= 300) return failed("playlist non disponibile" + (status ? " (HTTP " + status + ")" : ""));
        var body = String(res.body || "").trim();
        var finalUrl = String(res.url || res.finalUrl || (res.request && res.request.url) || url);
        if (!/^#EXTM3U(?:\s|$)/.test(body)) return failed("il server non ha restituito una playlist HLS");
        if (this.adPlaylist(body, finalUrl) || this.adPlaylist(body, url)) return failed("diretta terminata o solo annuncio disponibile");
        if (/#EXT-X-MOUFLON:(FILE|URI)|#EXT-X-(?:SESSION-)?KEY:(?![^\r\n]*METHOD=NONE)/i.test(body)) {
            return failed("la playlist è protetta e non è riproducibile nell’app");
        }
        var rows = body.split(/\r?\n/).map(function (r) { return r.trim(); });
        var tracks = [], pending = null, master = false;
        for (var row of rows) {
            if (row.indexOf("#EXT-X-STREAM-INF:") === 0) {
                master = true;
                pending = row;
            } else if (pending && row && row.charAt(0) !== "#") {
                var next = this.playlistUrl(row, finalUrl);
                var resolution = /RESOLUTION=\d+x(\d+)/i.exec(pending);
                var rate = /\bBANDWIDTH=(\d+)/i.exec(pending);
                tracks.push({ url: next, height: resolution ? Number(resolution[1]) : 0, rate: rate ? Number(rate[1]) : 0 });
                pending = null;
            }
        }
        if (master) {
            if (depth || !tracks.length) return failed("la playlist non contiene una variante valida");
            tracks.sort(function (a, b) { return b.height - a.height || b.rate - a.rate; });
            for (var track of tracks) {
                var video = await this.liveTrack(track.url, headers, errors, requested, depth + 1);
                if (video) {
                    if (track.height) video.quality = track.height + "p";
                    return video;
                }
            }
            return null;
        }
        if (!/#EXTINF:/.test(body)) return failed("la diretta non ha ancora segmenti video");
        var segs = rows.filter(function (l) { return l && l.charAt(0) !== "#"; });
        if (!segs.length || segs.some(function (l) { return /(^|\/)media\.mp4(\?|$)/.test(l); })) {
            return failed("la playlist non espone i segmenti della diretta");
        }
        var id = (String(url).match(/\/(\d{5,})\//) || [])[1];
        var self = this;
        if (id && !segs.some(function (l) { return self.playlistUrl(l, finalUrl).indexOf(id) !== -1; })) {
            return failed("la playlist non corrisponde alla stanza richiesta");
        }
        return { url: url };
    }

    getFilterList() {
        var options = function (pairs) {
            return pairs.map(function (p) { return { type_name: "SelectOption", name: p[1], value: p[0] }; });
        };
        return [
            {
                type_name: "HeaderFilter",
                name: this.hasApi("webview")
                    ? "Il Paese ha priorità sulla categoria. I preferiti richiedono l’accesso."
                    : "Solo dirette che si aprono. Paese e Categoria non si combinano: se scegli un Paese vale quello. «Le mie preferite» vuole il login: tocca Webview e accedi a Stripchat.",
            },
            { type_name: "SelectFilter", name: "Genere", state: 0, values: options(GENDERS) },
            { type_name: "SelectFilter", name: "Paese", state: 0, values: options(COUNTRIES) },
            { type_name: "SelectFilter", name: "Categoria", state: 0, values: options(CATEGORIES) },
            {
                type_name: "SelectFilter",
                name: "Mostra",
                state: 0,
                values: options([
                    ["", "Tutte"],
                    ["new", "Solo nuove"],
                    ["fav", "Le mie preferite (account)"],
                    ["fav_all", "Le mie preferite (anche offline)"],
                ]),
            },
        ];
    }

    getSourcePreferences() {
        return [];
    }
}
