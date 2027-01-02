const mangayomiSources = [
    {
        "name": "Iwara",
        "lang": "it",
        "baseUrl": "https://www.iwara.tv",
        "apiUrl": "https://api.iwara.tv",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=iwara.tv",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.1.7",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/iwara.js",
    },
];

const API = "https://api.iwara.tv";
const FILES = "https://files.iwara.tv";
// Firma dei video: lo stesso «salt» del frontend di iwara (confermato anche da yt-dlp).
const SALT = "mSvL05GfEmeEmsEYfGCnVpEjYgTJraJN";
// Un semplice 403 non è un invito alla verifica del sito.
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const PER = 32;

// Vista web nascosta dell'app (evaluateJavascriptViaWebview): apre l'indirizzo dei dati con il
// motore del browser vero, che può superare il controllo Cloudflare che il client HTTP
// dell'app non supera. Quando il controllo finisce la pagina si ricarica e mostra il JSON,
// che lo script legge e restituisce. Non serve fetch da www.iwara.tv: da qui quel sito
// risponde al controllo anche lui, e la richiesta incrociata fallirebbe.
const WEBVIEW_KEY = "iwara_webview_until";
const WEBVIEW_MEMORY_MS = 6 * 60 * 60 * 1000;
const WEBVIEW_TIME = 35; // secondi concessi alla vista web nascosta

// Script eseguito dentro la pagina dei dati: se il documento è già il JSON lo restituisce,
// altrimenti aspetta (il controllo Cloudflare ricarica la pagina e lo script riparte).
function iwaraWebScript(budgetMs) {
    return "(function () {\n" +
        "var budget = " + Number(budgetMs || 30000) + ";\n" +
        String.raw`    var done = false, started = Date.now();
    function send(o) { if (done) return; done = true; try { window.flutter_inappwebview.callHandler('setResponse', JSON.stringify(o)); } catch (e) {} }
    function text() {
        var t = '';
        try { t = document.body ? String(document.body.innerText || document.body.textContent || '') : ''; } catch (e) {}
        if (!t.trim()) { try { t = String(document.documentElement.textContent || ''); } catch (e) {} }
        return t.trim();
    }
    function pageChallenged() {
        var t = String(document.title || '');
        var h = '';
        try { h = document.documentElement ? String(document.documentElement.innerHTML || '').slice(0, 20000) : ''; } catch (e) {}
        return /Just a moment|Attention Required|Un attimo|Einen Moment/i.test(t) || /_cf_chl_opt|challenge-platform|cf-chl/i.test(h);
    }
    function step() {
        if (done) return;
        var t = text();
        if (/^[\[{]/.test(t)) {
            try { JSON.parse(t); send({ ok: true, status: 200, text: t }); return; } catch (e) {}
        }
        if (Date.now() - started < budget) { setTimeout(step, 500); return; }
        var ch = pageChallenged();
        send({ ok: false, challenge: ch, status: 0, why: ch ? 'attesa' : 'pagina senza dati' });
    }
    step();
})();` + "\n";
}

// SHA-1 (UTF-8 -> hex). Serve per l'header X-Version che sblocca le qualità alte.
function sha1(str) {
    function rotl(n, s) { return (n << s) | (n >>> (32 - s)); }
    function hx(n) { var s = "", v; for (var i = 7; i >= 0; i--) { v = (n >>> (i * 4)) & 0x0f; s += v.toString(16); } return s; }
    var b = [];
    for (var i = 0; i < str.length; i++) {
        var c = str.charCodeAt(i);
        if (c < 0x80) b.push(c);
        else if (c < 0x800) b.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
        else if (c < 0xd800 || c >= 0xe000) b.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
        else { i++; var c2 = str.charCodeAt(i); var cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff)); b.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f)); }
    }
    var ml = b.length * 8;
    b.push(0x80);
    while (b.length % 64 !== 56) b.push(0);
    for (var i = 7; i >= 0; i--) b.push((ml / Math.pow(2, i * 8)) & 0xff);
    var h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476, h4 = 0xC3D2E1F0;
    for (var j = 0; j < b.length; j += 64) {
        var w = new Array(80);
        for (var i = 0; i < 16; i++) w[i] = (b[j + i * 4] << 24) | (b[j + i * 4 + 1] << 16) | (b[j + i * 4 + 2] << 8) | (b[j + i * 4 + 3]);
        for (var i = 16; i < 80; i++) w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
        var a = h0, bb = h1, c = h2, d = h3, e = h4;
        for (var i = 0; i < 80; i++) {
            var f, k;
            if (i < 20) { f = (bb & c) | (~bb & d); k = 0x5A827999; }
            else if (i < 40) { f = bb ^ c ^ d; k = 0x6ED9EBA1; }
            else if (i < 60) { f = (bb & c) | (bb & d) | (c & d); k = 0x8F1BBCDC; }
            else { f = bb ^ c ^ d; k = 0xCA62C1D6; }
            var t = (rotl(a, 5) + f + e + k + w[i]) | 0;
            e = d; d = c; c = rotl(bb, 30); bb = a; a = t;
        }
        h0 = (h0 + a) | 0; h1 = (h1 + bb) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0;
    }
    return hx(h0) + hx(h1) + hx(h2) + hx(h3) + hx(h4);
}

class DefaultExtension extends MProvider {
    hasApi(name, minBuild) {
        if (typeof mangayomi === "undefined" || !mangayomi ||
            typeof mangayomi.has !== "function" || !mangayomi.has(name)) return false;
        // Le build precedenti espongono gli stessi flag ma non tutte le correzioni.
        return !minBuild || (/^\d+$/.test(String(mangayomi.build)) && Number(mangayomi.build) >= minBuild);
    }

    constructor() {
        super();
        this.client = new Client();
    }

    hdr(extra) {
        var h = { "User-Agent": UA, "Accept": "application/json" };
        if (extra) for (var k in extra) h[k] = extra[k];
        return h;
    }

    // Il limite dell'app è per l'intera operazione (120 s). Evita di arrivarci ancora
    // in attesa di una delle ripetizioni automatiche del client HTTP, ma lascia
    // all'app il tempo di completare lo sblocco Cloudflare invisibile (dalla build 138).
    // La vista web nascosta c'è solo nelle app che espongono la funzione (non sulla TV).
    canWebView() {
        // Sulla 139 il controllo è già gestito dal client dell’app.
        if (this.hasApi("browserVerification", 139)) return false;
        if (typeof evaluateJavascriptViaWebview !== "function") return false;
        if (typeof Mly !== "undefined") return false;
        var os = (typeof mangayomi !== "undefined" && mangayomi && mangayomi.os) ? String(mangayomi.os).toLowerCase() : "";
        return os !== "tizen" && os !== "webos";
    }

    webviewRemembered() {
        try {
            var until = Number(new SharedPreferences().getString(WEBVIEW_KEY, "")) || 0;
            return until > Date.now();
        } catch (e) { return false; }
    }

    rememberWebview(on) {
        try { new SharedPreferences().setString(WEBVIEW_KEY, on ? String(Date.now() + WEBVIEW_MEMORY_MS) : ""); } catch (e) {}
    }

    // Apre l'indirizzo dei dati nella vista web nascosta e ne legge il JSON.
    // Risultato: { ok, status, body (JSON letto o null), challenge, why }.
    async viaWebView(url, extra) {
        var raw = "";
        try {
            // Nessun User-Agent: la vista web usa il suo, quello del browser vero.
            raw = await evaluateJavascriptViaWebview(url, extra || {}, [iwaraWebScript((WEBVIEW_TIME - 6) * 1000)], WEBVIEW_TIME);
        } catch (e) {
            return { ok: false, status: 0, body: null, challenge: false, why: "vista web non disponibile" };
        }
        var out = null;
        try { out = JSON.parse(String(raw || "null")); } catch (e) { out = null; }
        // Nessuna risposta non prova che il sito chieda una verifica.
        if (!out || typeof out !== "object") return { ok: false, status: 0, body: null, challenge: false, why: "nessuna risposta dalla vista web" };
        var body = null;
        if (typeof out.text === "string") { try { body = JSON.parse(out.text); } catch (e) { body = null; } }
        var status = Number(out.status) || 0;
        return { ok: !!out.ok && body !== null, status: status, body: body, challenge: !!out.challenge, why: String(out.why || "") };
    }

    webViewFailure(r) {
        if (r && r.challenge) return new Error("NEEDS_USER_VERIFICATION https://www.iwara.tv/");
        if (r && r.status === 429) return new Error("Iwara: troppe richieste (HTTP 429). Riprova più tardi.");
        if (r && r.status) return new Error("Iwara: anche dal browser dell'app la richiesta non è riuscita (HTTP " + r.status + ").");
        return new Error("Iwara: il browser dell'app non è riuscito a leggere i dati (" + ((r && r.why) || "nessuna risposta") + "). Riprova tra poco.");
    }

    async getJsonViaWebView(path) {
        var r = await this.viaWebView(API + path, null);
        if (r.ok && typeof r.body === "object" && !Array.isArray(r.body)) {
            this.rememberWebview(true);
            return r.body;
        }
        if (r.ok) r = { ok: false, status: r.status, challenge: false, why: "risposta non valida" };
        throw this.webViewFailure(r);
    }

    async getJson(path) {
        var useWeb = this.canWebView();
        var webTried = false;
        if (useWeb && this.webviewRemembered()) {
            webTried = true;
            try {
                return await this.getJsonViaWebView(path);
            } catch (e) {
                // La via dal browser non ha funzionato: si riprova quella normale.
                if (/NEEDS_USER_VERIFICATION/.test(String(e && e.message))) {
                    try {
                        return await this.getJsonDirect(path);
                    } catch (e2) {
                        if (e2 && e2.iwaraChallenge) throw e;
                        throw e2;
                    }
                }
            }
        }
        try {
            return await this.getJsonDirect(path);
        } catch (e) {
            if (useWeb && !webTried && e && e.iwaraChallenge) {
                try {
                    return await this.getJsonViaWebView(path);
                } catch (e2) {
                    if (/NEEDS_USER_VERIFICATION/.test(String(e2 && e2.message))) throw e2;
                    throw new Error(String(e.message) + " " + String(e2 && e2.message || ""));
                }
            }
            throw e;
        }
    }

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

    async getJsonDirect(path) {
        var timer, res, failure = "";
        try {
            var request = this.client.get(API + path, this.hdr(), 45000, { retry: false });
            if (typeof setTimeout === "function") {
                var deadline = new Promise(function (_, reject) {
                    timer = setTimeout(function () { reject(new Error("timeout")); }, 50000);
                });
                request = Promise.race([request, deadline]);
            }
            res = await request;
        } catch (e) {
            res = e && (e.response || e);
            failure = String(e && (e.message || e.code) || e || "");
        } finally {
            if (timer != null && typeof clearTimeout === "function") clearTimeout(timer);
        }
        var code = Number(res && (res.statusCode || res.status)) || 0;
        var status = /\b(?:HTTP(?:\/[\d.]+)?|status(?:\s*code)?)\s*[:=]?\s*([45]\d\d)\b/i.exec(failure);
        if (!code && status) code = Number(status[1]);
        if (code === 429) throw new Error("Iwara: troppe richieste (HTTP 429). Riprova più tardi.");
        var body = res && res.body;
        if (code === 200 && !failure) {
            var data = body;
            if (typeof data === "string") {
                try { data = JSON.parse(data.replace(/^\uFEFF/, "")); } catch (e) { data = null; }
            }
            if (data && typeof data === "object" && !Array.isArray(data)) return data;
        }
        if (this.browserCheck(res, code, failure)) {
            if (this.hasApi("browserVerification", 139) && this.hasApi("webview") &&
                typeof Mly === "undefined" && !/^(?:tizen|webos)$/i.test(mangayomi.os || "")) {
                throw new Error("NEEDS_USER_VERIFICATION https://www.iwara.tv/ Iwara: verifica Cloudflare richiesta.");
            }
            var ce = new Error("Iwara: verifica Cloudflare richiesta. Se appare la notifica dell’app, completa la verifica e riprova.");
            ce.iwaraChallenge = true;
            throw ce;
        }
        if (code === 403) throw new Error("Iwara: accesso negato (HTTP 403).");
        if (code && code !== 200) throw new Error("Iwara: richiesta non riuscita (HTTP " + code + ").");
        if (/timed?\s*out|ETIMEDOUT|-1001\b/i.test(failure)) throw new Error("Iwara: tempo di attesa scaduto. Riprova tra poco.");
        if (failure || !code) throw new Error("Iwara: connessione non riuscita. Controlla la rete e riprova.");
        throw new Error("Iwara: risposta non valida.");
    }

    // Copertina: miniatura personalizzata se c'è, altrimenti il frame scelto dal video.
    thumbOf(v) {
        var ct = v && v.customThumbnail;
        if (ct && ct.id && ct.name) return FILES + "/image/large/" + ct.id + "/" + ct.name;
        var f = v && v.file;
        if (f && f.id) {
            var n = typeof v.thumbnail === "number" ? v.thumbnail : 0;
            var nn = (n < 10 ? "0" : "") + n;
            return FILES + "/image/thumbnail/" + f.id + "/thumbnail-" + nn + ".jpg";
        }
        return "";
    }

    card(v) {
        return { name: String(v.title || v.slug || v.id), imageUrl: this.thumbOf(v), link: "/video/" + v.id };
    }

    mapList(data) {
        var self = this;
        if (!data || !Array.isArray(data.results)) throw new Error("Iwara: elenco non riconosciuto. Riprova più tardi.");
        return data.results
            .filter(function (v) { return v && v.id && !v.private && v.file && v.file.id; })
            .map(function (v) { return self.card(v); });
    }

    // /videos: count = (page+1)*limit+1 finché c'è una pagina dopo.
    // /search: count = totale vero. In entrambi i casi vale (page+1)*limit < count.
    hasNext(data, page0) {
        var total = (data && typeof data.count === "number") ? data.count : 0;
        return (page0 + 1) * PER < total;
    }

    // tags: id di una categoria/tag (opzionale). La virgola sarebbe un AND, qui
    // ne passiamo una sola. La ricerca per parola non accetta tags, solo lo sfoglio.
    async browse(sort, rating, tags, page) {
        var p = (page || 1) - 1;
        var url = "/videos?sort=" + encodeURIComponent(sort) + "&rating=" + encodeURIComponent(rating) + "&page=" + p + "&limit=" + PER;
        if (tags) url += "&tags=" + encodeURIComponent(tags);
        var data = await this.getJson(url);
        return { list: this.mapList(data), hasNextPage: this.hasNext(data, p) };
    }

    async getPopular(page, filters) {
        if (this.hasApi("filtersOnLists", 135) && filters && filters.length) {
            var sort = this.sortOf(filters);
            return this.browse(sort === "date" ? "trending" : sort, this.ratingOf(filters), this.categoryOf(filters), page);
        }
        return this.browse("trending", "all", "", page);
    }

    async getLatestUpdates(page, filters) {
        if (this.hasApi("filtersOnLists", 135) && filters && filters.length) {
            return this.browse(this.sortOf(filters), this.ratingOf(filters), this.categoryOf(filters), page);
        }
        return this.browse("date", "all", "", page);
    }

    async search(query, page, filters) {
        var q = String(query == null ? "" : query).trim();
        var p = (page || 1) - 1;
        if (!q) {
            return this.browse(this.sortOf(filters), this.ratingOf(filters), this.categoryOf(filters), page);
        }
        // La ricerca per parola vuole type=videos (plurale) e non accetta sort/rating.
        var data = await this.getJson("/search?type=videos&query=" + encodeURIComponent(q) + "&page=" + p + "&limit=" + PER);
        return { list: this.mapList(data), hasNextPage: this.hasNext(data, p) };
    }

    async getDetail(url) {
        var id = String(url).replace(/^\/video\//, "").split(/[?#]/)[0];
        var v = await this.getJson("/video/" + encodeURIComponent(id));
        if (v && /privateVideo/.test(String(v.message || ""))) throw new Error("Video privato: serve un account Iwara per vederlo.");
        if (v && /notFound/.test(String(v.message || ""))) throw new Error("Questo video non esiste più su Iwara.");
        var title = String(v.title || v.slug || id);
        var author = (v.user && (v.user.name || v.user.username)) || "";
        var genre = [];
        if (author) genre.push("@" + author);
        ((v.tags || [])).forEach(function (t) { if (t && t.id && genre.length < 8) genre.push(t.id); });
        var lines = [];
        if (typeof v.numViews === "number") lines.push(v.numViews + " visualizzazioni");
        if (v.rating === "ecchi") lines.push("+18");
        var body = String(v.body || "").trim();
        var description = (lines.join(" · ") + (body ? "\n\n" + body : "")).trim() || "Nessuna descrizione.";
        var chapter = { name: "Guarda", url: "/video/" + id, thumbnailUrl: this.thumbOf(v) };
        if (this.hasApi("stableEpisodeIds")) chapter.id = "iwara:" + id;
        if (this.hasApi("episodes") && v.file && Number(v.file.size) > 0) {
            chapter.downloadSize = (Number(v.file.size) / 1048576).toFixed(1) + " MiB";
        }
        var when = Date.parse(v.createdAt || "");
        if (when) chapter.dateUpload = String(when);
        return {
            name: title,
            link: "/video/" + id,
            imageUrl: this.thumbOf(v),
            author: author,
            description: description,
            genre: genre,
            status: 1,
            chapters: [chapter],
        };
    }

    async getVideoList(url) {
        var id = String(url).replace(/^\/video\//, "").split(/[?#]/)[0];
        var v = await this.getJson("/video/" + encodeURIComponent(id));
        if (v && /privateVideo/.test(String(v.message || ""))) throw new Error("Video privato: serve un account Iwara.");
        var fileUrl = v && v.fileUrl;
        if (!fileUrl) {
            if (v && v.embedUrl) throw new Error("Questo video è ospitato su un altro sito, non apribile qui.");
            throw new Error("Iwara: questo video non è riproducibile.");
        }
        var path = String(fileUrl).replace(/^https?:\/\/[^/]+/, "").split("?")[0];
        var lastSeg = path.split("/").filter(function (s) { return s; }).pop() || "";
        var expires = (String(fileUrl).match(/[?&]expires=([^&]+)/) || [])[1] || "";
        var xver = sha1(lastSeg + "_" + expires + "_" + SALT);
        var arr = null;
        var useWeb = this.canWebView();
        if (useWeb && this.webviewRemembered()) arr = await this.filesViaWebView(fileUrl, xver, false);
        if (!arr) {
            var fres = null;
            try { fres = await this.client.get(fileUrl, this.hdr({ "X-Version": xver })); } catch (e) { fres = e && e.response || null; }
            var status = Number(fres && (fres.statusCode || fres.status)) || 0;
            if (status === 429) throw new Error("Iwara: troppe richieste per i formati video (HTTP 429). Riprova più tardi.");
            if (status === 404 || status === 410) throw new Error("Iwara: video non disponibile (HTTP " + status + ").");
            if (fres && fres.statusCode === 200) {
                try { arr = JSON.parse(String(fres.body || "")); } catch (e) { arr = []; }
            } else if (useWeb) {
                arr = await this.filesViaWebView(fileUrl, xver, true);
            } else if (status >= 400) {
                throw new Error("Iwara: impossibile leggere i formati (HTTP " + status + ").");
            }
        }
        if (!Array.isArray(arr)) throw new Error("Iwara: impossibile ottenere i formati del video.");
        var rank = { "Source": 4, "540": 3, "360": 2, "preview": 0 };
        var out = [];
        (arr || []).forEach(function (f) {
            if (!f || f.name === "preview") return; // «preview» è una clip breve, non il video intero
            var src = (f.src && (f.src.view || f.src.download)) || "";
            if (!src) return;
            if (src.indexOf("//") === 0) src = "https:" + src;
            out.push({ url: src, originalUrl: src, quality: "Iwara · " + (f.name || "video"), headers: { "User-Agent": UA }, _r: rank[f.name] || 1 });
        });
        out.sort(function (a, b) { return b._r - a._r; });
        out.forEach(function (x) { delete x._r; });
        if (!out.length) throw new Error("Iwara: nessun formato disponibile per questo video.");
        return out;
    }

    // Formati del video dalla vista web nascosta, con lo stesso header X-Version.
    async filesViaWebView(fileUrl, xver, required) {
        var r = await this.viaWebView(fileUrl, { "X-Version": xver, "Accept": "application/json" });
        if (r.ok && Array.isArray(r.body)) return r.body;
        if (!required && !r.challenge) return null;
        if (r.challenge) throw this.webViewFailure(r);
        if (required) throw new Error("Iwara: impossibile ottenere i formati del video" + (r.status ? " (HTTP " + r.status + " dal browser dell'app)" : "") + ".");
        return null;
    }

    selectVal(filters, name, fallback) {
        try {
            for (var i = 0; i < (filters || []).length; i++) {
                var f = filters[i];
                if (f && f.type_name === "SelectFilter" && f.name === name && f.values && typeof f.state === "number") {
                    var v = f.values[f.state];
                    return (v && v.value) || fallback;
                }
            }
        } catch (e) {}
        return fallback;
    }

    sortOf(filters) {
        var v = this.selectVal(filters, "Ordine", "date");
        return (v === "trending" || v === "popularity" || v === "views" || v === "likes") ? v : "date";
    }

    ratingOf(filters) {
        var v = this.selectVal(filters, "Contenuti", "all");
        return (v === "ecchi" || v === "general") ? v : "all";
    }

    categoryOf(filters) {
        return this.selectVal(filters, "Categoria", "") || "";
    }

    getFilterList() {
        return [
            {
                type_name: "SelectFilter",
                name: "Ordine",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "Novità", value: "date" },
                    { type_name: "SelectOption", name: "Tendenza", value: "trending" },
                    { type_name: "SelectOption", name: "Popolari", value: "popularity" },
                    { type_name: "SelectOption", name: "Più visti", value: "views" },
                    { type_name: "SelectOption", name: "Più piaciuti", value: "likes" },
                ],
            },
            {
                type_name: "SelectFilter",
                name: "Contenuti",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "Tutti", value: "all" },
                    { type_name: "SelectOption", name: "Solo +18 (ecchi)", value: "ecchi" },
                    { type_name: "SelectOption", name: "Solo soft (general)", value: "general" },
                ],
            },
            {
                type_name: "SelectFilter",
                name: "Categoria",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "Tutte", value: "" },
                    { type_name: "SelectOption", name: "Cosplay", value: "cosplay" },
                    { type_name: "SelectOption", name: "MMD", value: "mikumikudance" },
                    { type_name: "SelectOption", name: "Koikatsu", value: "koikatsu" },
                    { type_name: "SelectOption", name: "Honey Select", value: "honey_select" },
                    { type_name: "SelectOption", name: "Virt-a-Mate", value: "virt_a_mate" },
                    { type_name: "SelectOption", name: "Blender", value: "blender" },
                    { type_name: "SelectOption", name: "SFM (Source Filmmaker)", value: "sfm" },
                    { type_name: "SelectOption", name: "AI generato", value: "ai_generated" },
                    { type_name: "SelectOption", name: "HMV", value: "hmv" },
                ],
            },
            { type_name: "HeaderFilter", name: "Senza testo vedi l'elenco secondo «Ordine», «Contenuti» e «Categoria». Con una parola cerchi (la ricerca ignora i filtri e mostra tutti i tipi)." },
        ];
    }

    getSourcePreferences() {
        return [];
    }
}
