const mangayomiSources = [
    {
        "name": "XChina",
        "id": 9284011657,
        "lang": "it",
        "baseUrl": "https://xchina.co",
        "apiUrl": "",
        "iconUrl": "https://xchina.co/assets/img/favicon.png",
        "typeSource": "single",
        "isNsfw": true,
        "hasCloudflare": true,
        "itemType": 1,
        "version": "1.0.2",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/xchina.js"
    }
];

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const BASE = mangayomiSources[0].baseUrl;
const VIDEO_PATH = /^\/video\/([a-f0-9]{13})$/;
const PHOTO_URL = /^https:\/\/r2\.xchina\.download\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:webp|png|jpe?g)$/i;
const WAIT_KEY = "xchina_retry_after";
// mpv riconosce solo data:// (con data: cercherebbe un file). L'opzione name
// viene ignorata, ma le versioni recenti pretendono .m3u8 prima della query.
const PLAYLIST_DATA = "data://application/vnd.apple.mpegurl;name=video.m3u8?;base64,";
const SECTIONS = [
    { value: "new", name: "Ultimi video", path: "/videos/new" },
    { value: "popular", name: "In evidenza sul sito", path: "/videos" },
    { value: "cn", name: "Produzioni cinesi", path: "/video-category/cn" },
    { value: "movie", name: "Film", path: "/video-category/movie" },
    { value: "other", name: "Altri video", path: "/video-category/other" },
];

// Le tre classifiche hanno lunghezze diverse. L'ordine per visualizzazioni
// è quello dei collegamenti «观看最多» di ogni categoria, non quello dei recenti.
const CHARTS = SECTIONS.filter(function (section) {
    return ["cn", "movie", "other"].indexOf(section.value) >= 0;
}).map(function (section) {
    return { value: section.value, path: section.path, byViews: true };
});

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client();
        this._pending = {};
        this._queue = Promise.resolve();
        this._paused = 0;
        this._last = null;
        this._chartSizes = {};
        this._opening = {};
    }

    get isTV() {
        return typeof Mly !== "undefined" && !!(Mly && Mly.runtime);
    }

    get supportsLatest() {
        return true;
    }

    getHeaders(referer) {
        // Queste due intestazioni sono gestite dal browser su Tizen.
        if (this.isTV) return {};
        return { "User-Agent": UA, "Referer": referer || BASE + "/" };
    }

    text(node) {
        return String(node && node.text || "").replace(/\s+/g, " ").trim();
    }

    attr(node, name) {
        return String(node && node.attr(name) || "").trim();
    }

    relative(value) {
        var raw = String(value || "").trim();
        if (raw.indexOf(BASE + "/") === 0) return raw.slice(BASE.length);
        return /^\/(?!\/)/.test(raw) ? raw : "";
    }

    picture(value) {
        return PHOTO_URL.test(value || "") ? value : "";
    }

    errorFor(status, response) {
        var message = "Connessione non riuscita.";
        if (status === 429) {
            var headers = response && response.headers || {};
            var retry = String(headers["retry-after"] || headers["Retry-After"] || "");
            var until = /^\d+$/.test(retry) ? Date.now() + Number(retry) * 1000 : Date.parse(retry);
            this._paused = until > Date.now() ? until : Date.now() + 60000;
            try {
                new SharedPreferences().setString(WAIT_KEY, String(this._paused));
            } catch (e) {}
            message = "Troppe richieste (HTTP 429). Attendi prima di riprovare.";
        } else if (status === 401 || status === 403) {
            message = "Accesso negato (HTTP " + status + ").";
            if (!this.isTV) message += " Verifica la pagina originale in Webview.";
        } else if (status === 404 || status === 410) {
            message = "Risorsa non disponibile (HTTP " + status + ").";
        } else if (status) {
            message = "Risposta HTTP " + status + ".";
        }
        var error = new Error("XChina: " + message);
        error.status = status;
        return error;
    }

    async read(url, headers) {
        var until = this._paused;
        try {
            until = Math.max(until, Number(new SharedPreferences().getString(WAIT_KEY, "")) || 0);
        } catch (e) {}
        if (until > Date.now()) {
            throw new Error("XChina: limite HTTP 429. Riprova tra " + Math.ceil((until - Date.now()) / 1000) + " s.");
        }
        var response;
        try {
            response = await this.client.get(url, headers);
        } catch (e) {
            var failure = e && (e.response || e);
            var status = Number(failure && (failure.statusCode || failure.status)) || 0;
            var detail = String(e && e.message || e || "");
            var code = detail.match(/\b(401|403|404|410|429|503)\b/);
            if (!status && code) status = Number(code[1]);
            if (status === 429) throw this.errorFor(status, failure);
            // Un semplice 403 non identifica un controllo Cloudflare.
            if (this.challenge(failure) || /cloudflare verification required|cloudflare browser check|resolve challenge/i.test(detail)) {
                throw this.verification();
            }
            throw this.errorFor(status, failure);
        }
        var code = Number(response && (response.statusCode || response.status)) || 0;
        if (code === 429) throw this.errorFor(code, response);
        var body = typeof response === "string" ? response : response && response.body;
        if (this.challenge(response)) throw this.verification();
        if (code >= 300) throw this.errorFor(code, response);
        if (typeof body !== "string" || !body.trim()) throw new Error("XChina: risposta vuota.");
        return body;
    }

    challenge(response) {
        var h = response && response.headers || {};
        for (var k of Object.keys(h)) {
            if (k.toLowerCase() === "cf-mitigated" && /(?:^|,)\s*challenge\s*(?:,|$)/i.test(String(h[k]))) return true;
        }
        var body = typeof response === "string" ? response : response && response.body;
        return /<title[^>]*>\s*(?:Just a moment|Attention Required|Verify your age)/i.test(body || "");
    }

    verification() {
        return new Error(this.isTV ? "XChina: il sito richiede una verifica nel browser, non disponibile su questa TV." :
            "XChina: completa la verifica richiesta dall’app nella Webview e riprova.");
    }

    async waitFor(operation, step) {
        // Alcuni ambienti JS non espongono i timer. In quel caso resta valido
        // il limite del client nativo. Non avviare altri tentativi allo scadere.
        // Il motore di Mangayomi ha setTimeout ma non clearTimeout: lì il timer
        // scade a vuoto, senza effetti su un'operazione già conclusa.
        if (typeof setTimeout !== "function") return operation;
        var timer;
        try {
            var deadline = new Promise(function (_, reject) {
                timer = setTimeout(function () {
                    var error = new Error("XChina: tempo scaduto durante " + step + ".");
                    error.timedOut = true;
                    reject(error);
                }, 18000);
            });
            return await Promise.race([operation, deadline]);
        } finally {
            if (timer !== undefined && typeof clearTimeout === "function") clearTimeout(timer);
        }
    }

    async request(url, headers) {
        // Una sola lettura per gli accessi contemporanei. Nessun nuovo tentativo automatico.
        if (this._pending[url]) return this._pending[url];
        var self = this;
        var task = this._queue.then(function () {
            var step = url.indexOf(BASE + "/hls/key/") === 0 ? "la lettura della chiave" :
                url.indexOf(BASE + "/hls/") === 0 ? "la lettura della playlist" : "la lettura della pagina";
            return self.waitFor(self.read(url, headers), step);
        });
        this._pending[url] = task;
        this._queue = task.then(function () {}, function () {});
        try {
            return await task;
        } finally {
            delete this._pending[url];
        }
    }

    path(section, query, page) {
        if (query) return "/search?q=" + encodeURIComponent(query) + "&type=video" + (page > 1 ? "&page=" + page : "");
        return section.path + (page > 1 ? "/" + page : "") + (section.byViews ? "?sort=read" : "");
    }

    hasNext(doc, section, query, page) {
        var target = this.path(section, query, page + 1);
        for (var anchor of doc.select("a[href]")) {
            var path = this.relative(this.attr(anchor, "href"));
            if (path === target) return true;
            if (query && path.indexOf("/search?") === 0) {
                var parts = /^\/search\?q=([^&]*)&type=video&page=(\d+)$/.exec(path);
                if (!parts || Number(parts[2]) !== page + 1) continue;
                try {
                    if (decodeURIComponent(parts[1].replace(/\+/g, " ")) === query) return true;
                } catch (e) {}
            }
        }
        return false;
    }

    async listing(page, section, query) {
        page = Math.max(1, Math.floor(Number(page) || 1));
        query = String(query || "").trim();
        var featured = !query && section.value === "popular";
        if (featured && page > 1) return { list: [], hasNextPage: false };
        var path = this.path(section, query, page);
        var html = await this.request(BASE + path, this.getHeaders());
        var doc = new Document(html);
        var root = doc.selectFirst("main");
        if (!root || !this.text(root)) throw new Error("XChina: pagina del catalogo non riconosciuta.");
        if (featured) {
            // Il riquadro della home non è paginato. Rimane nel filtro In evidenza.
            var area = null;
            for (var group of root.select("section")) {
                if (this.text(group.selectFirst("h2")) === "近期热门") {
                    area = group;
                    break;
                }
            }
            if (!area) throw new Error("XChina: sezione in evidenza non trovata.");
            root = area;
        }
        var list = [], seen = {};
        for (var a of root.select("a[href]")) {
            var href = this.relative(this.attr(a, "href"));
            if (!VIDEO_PATH.test(href) || seen[href]) continue;
            var img = a.selectFirst("img[src]");
            var name = this.attr(img, "alt") || this.text(a.selectFirst("span.mt-2"));
            if (!name) continue;
            var image = this.picture(this.attr(img, "src"));
            list.push({ name: name, link: BASE + href, imageUrl: image });
            seen[href] = true;
        }
        if (!list.length && !query && page === 1) throw new Error("XChina: nessuna scheda video riconosciuta.");
        var more = !!list.length && !featured && this.hasNext(doc, section, query, page);
        if (section.byViews) {
            // Non accettare una prima pagina ripetuta o un ordinamento perso.
            var jump = doc.selectFirst("form[data-page-jump]");
            var count = Number(this.attr(jump, "data-total"));
            var current = Number(this.attr(jump, "data-current"));
            var first = this.relative(this.attr(jump, "data-first"));
            if (!list.length || first !== this.path(section, "", 1) || current !== page ||
                !Number.isSafeInteger(count) || count < page || more !== (page < count)) {
                throw new Error("XChina: paginazione dei più visti non riconosciuta.");
            }
            this.rememberSize(section, count);
        }
        return { list: list, hasNextPage: more };
    }

    // Mangayomi può ricreare l'estensione a ogni pagina. Salva solo il numero
    // di pagine pubblicato dal sito, non titoli, URL o cronologia dell'utente.
    chartSize(section) {
        var key = section.value;
        if (!this._chartSizes[key]) {
            try {
                var count = Number(new SharedPreferences().getString("xchina_pages_" + key, ""));
                if (Number.isSafeInteger(count) && count > 0) this._chartSizes[key] = count;
            } catch (e) {}
        }
        return this._chartSizes[key] || 0;
    }

    rememberSize(section, count) {
        if (this.chartSize(section) === count) return;
        this._chartSizes[section.value] = count;
        try {
            new SharedPreferences().setString("xchina_pages_" + section.value, String(count));
        } catch (e) {}
    }

    async getPopular(page) {
        // Alterna una pagina intera per sezione: Cina, film, altri video.
        // Quando una classifica si esaurisce, proseguono le restanti senza salti.
        var offset = Math.max(1, Math.floor(Number(page) || 1)) - 1;
        var active = CHARTS.slice(), round = 1;
        while (active.length) {
            if (offset < active.length) {
                var rows = await this.listing(round, active[offset], "");
                var more = offset < active.length - 1 || active.some(s => this.chartSize(s) > round);
                return { list: rows.list, hasNextPage: more };
            }
            // In scorrimento normale le lunghezze sono già note. Se si salta
            // direttamente a una pagina, leggi solo le prime pagine mancanti.
            var end = Infinity;
            for (var section of active) {
                if (!this.chartSize(section)) await this.listing(1, section, "");
                end = Math.min(end, this.chartSize(section));
            }
            var rounds = Math.min(end - round + 1, Math.floor(offset / active.length));
            offset -= rounds * active.length;
            round += rounds;
            active = active.filter(s => this.chartSize(s) >= round);
        }
        return { list: [], hasNextPage: false };
    }

    async getLatestUpdates(page) {
        return this.listing(page, SECTIONS[0], "");
    }

    async search(query, page, filters) {
        var section = SECTIONS[0];
        for (var f of filters || []) {
            if (!f || f.type_name !== "SelectFilter" || f.name !== "Sezione" || !f.values) continue;
            var option = f.values[f.state];
            if (option) section = SECTIONS.find(function (s) { return s.value === option.value; }) || section;
        }
        return this.listing(page, section, query);
    }

    structuredVideo(html, id, link) {
        // Legge solo i dati JSON-LD del video corrente. Non esegue gli script del sito.
        var pattern = /<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi;
        var match;
        while ((match = pattern.exec(html))) {
            var record;
            try {
                record = JSON.parse(match[1]);
            } catch (e) {
                continue;
            }
            if (!record || record["@type"] !== "VideoObject") continue;
            if (String(record.identifier) !== id || record.mainEntityOfPage !== link) continue;
            return record;
        }
        return null;
    }

    duration(value) {
        var match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value || "");
        if (!match || !(match[1] || match[2] || match[3])) return "";
        var hours = Number(match[1] || 0), minutes = Number(match[2] || 0), seconds = Number(match[3] || 0);
        if (seconds >= 60) return "";
        hours += Math.floor(minutes / 60);
        return (hours ? hours + ":" : "") + ("0" + minutes % 60).slice(-2) + ":" + ("0" + seconds).slice(-2);
    }

    async info(input) {
        var path = this.relative(input);
        var match = VIDEO_PATH.exec(path);
        if (!match) throw new Error("XChina: indirizzo della scheda non riconosciuto.");
        var id = match[1], link = BASE + path;
        if (this._last && this._last.url === link && this._last.until > Date.now()) return this._last;
        var html = await this.request(link, this.getHeaders());
        var data = this.structuredVideo(html, id, link);
        if (!data || typeof data.name !== "string" || !data.name.trim()) {
            throw new Error("XChina: il sito non ha restituito la scheda video richiesta.");
        }
        var doc = new Document(html);
        var player = doc.selectFirst('div[id="video-player"]');
        var image = this.picture(data.thumbnailUrl) || this.picture(this.attr(player, "data-poster"));
        var source = this.relative(this.attr(player, "data-src"));
        // L'indirizzo deve essere dichiarato dal lettore della stessa scheda.
        // Non dedurre un flusso dall'ID se il sito non lo pubblica.
        var route = /^\/hls\/([a-f0-9]{13})\/master\.m3u8$/.exec(source);
        var master = route && route[1] === id ? BASE + source : "";
        var chapters = [];
        var duration = this.duration(data.duration);
        var published = Date.parse(data.uploadDate || "");
        if (master) {
            var episode = { name: duration ? "Guarda · " + duration : "Guarda · XChina", url: link, thumbnailUrl: image };
            if (published > 0) episode.dateUpload = String(published);
            chapters.push(episode);
        }
        var cast = [];
        for (var person of Array.isArray(data.actor) ? data.actor : []) {
            var actor = person && typeof person.name === "string" ? person.name.trim() : "";
            if (actor && cast.indexOf(actor) < 0) cast.push(actor);
        }
        var notes = [];
        if (!master) notes.push("La pagina non espone una sorgente HLS compatibile.");
        if (!this.isTV) notes.push(master ? "Se il video non parte, apri Webview nella scheda per usare il lettore del sito." :
            "Apri Webview nella scheda per consultare la pagina originale.");
        if (duration) notes.push("Durata: " + duration);
        if (cast.length) notes.push("Interpreti: " + cast.join(", "));
        if (typeof data.description === "string" && data.description.trim() !== data.name.trim()) notes.push(data.description.trim());
        var detail = {
            name: data.name.trim(), link: link, imageUrl: image, author: "XChina", artist: cast.join(", "),
            description: notes.filter(Boolean).join("\n"), genre: ["XChina"], status: 1, chapters: chapters,
        };
        this._last = { url: link, until: Date.now() + 30000, detail: detail, master: master };
        return this._last;
    }

    async getDetail(url) {
        return (await this.info(url)).detail;
    }

    variantUrl(master, raw) {
        // La variante può essere relativa. Mantieni la query originale, senza
        // decodificarla né trasferirla su un altro dominio o un altro video.
        var folder = master.slice(0, master.lastIndexOf("/") + 1);
        var path = this.relative(raw);
        var url = path ? BASE + path : folder + raw.replace(/^\.\//, "");
        var name = url.slice(folder.length);
        if (url.indexOf(folder) !== 0 || url.split("?")[0] === master ||
            !/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.m3u8(?:\?[^\s#\\]*)?$/i.test(name)) {
            throw new Error("XChina: indirizzo della traccia HLS non riconosciuto.");
        }
        return url;
    }

    choosePlaylist(body, master) {
        var playlist = String(body || "").trim();
        if (!/^#EXTM3U\b/.test(playlist)) throw new Error("XChina: il sito non ha restituito una playlist HLS.");
        var variant = "", best = null, segment = false, media = false, grouped = false;
        for (var raw of playlist.split(/\r?\n/)) {
            var line = raw.trim();
            if (!line) continue;
            if (line[0] === "#") {
                if (line.indexOf("#EXT-X-STREAM-INF:") === 0) variant = line;
                if (line.indexOf("#EXTINF:") === 0) segment = true;
                // Audio, sottotitoli o impostazioni comuni richiedono la master.
                if (/^#EXT-X-(?:MEDIA|SESSION-KEY|DEFINE):/.test(line)) grouped = true;
                continue;
            }
            if (variant) {
                var size = /\bRESOLUTION=\d+x(\d+)/i.exec(variant);
                var rate = /(?:[:,])\s*BANDWIDTH=(\d+)/i.exec(variant);
                var height = size ? Number(size[1]) : 0;
                var bandwidth = rate ? Number(rate[1]) : 0;
                if (!best || height > best.height || (height === best.height && bandwidth > best.bandwidth)) {
                    best = { ref: line, height: height, bandwidth: bandwidth };
                }
                variant = "";
            } else if (segment) {
                media = true;
                segment = false;
            }
        }
        if (!best && !media) throw new Error("XChina: playlist vuota o incompleta.");
        if (!best) return { url: master, label: "" };
        var label = best.height ? (grouped ? "Auto fino a " : "") + best.height + "p · " : "";
        // Per i video con audio incluso, consegna al lettore la traccia effettiva
        // già dichiarata dal sito, non una seconda richiesta alla stessa master.
        return { url: grouped ? master : this.variantUrl(master, best.ref), label: label };
    }

    denied(resource, status) {
        var error = new Error("XChina: accesso negato " + resource + " (HTTP " + status + "). Verifica la pagina in Webview.");
        error.status = status;
        return error;
    }

    absolute(ref, from) {
        if (/^https:\/\/[^\s"]+$/i.test(ref)) return ref;
        if (!ref || /^[a-z][a-z0-9+.-]*:|^\/\/|[\s"\\]/i.test(ref)) {
            throw new Error("XChina: indirizzo non riconosciuto nella playlist.");
        }
        if (ref[0] === "/") return BASE + ref;
        return from.split("?")[0].replace(/[^/]*$/, "") + ref.replace(/^\.\//, "");
    }

    // Un carattere per byte: il motore dell'app non ha btoa.
    base64(bytes) {
        var abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        var out = [];
        for (var i = 0; i < bytes.length; i += 3) {
            var a = bytes.charCodeAt(i), b = bytes.charCodeAt(i + 1), c = bytes.charCodeAt(i + 2);
            out.push(abc[a >> 2] + abc[(a & 3) << 4 | b >> 4] +
                (i + 1 < bytes.length ? abc[(b & 15) << 2 | c >> 6] : "=") +
                (i + 2 < bytes.length ? abc[c & 63] : "="));
        }
        return out.join("");
    }

    async readKey(url, headers) {
        if (url.indexOf(BASE + "/") !== 0) throw new Error("XChina: indirizzo della chiave non riconosciuto.");
        var key;
        try {
            key = await this.request(url, headers);
        } catch (e) {
            if (e && (e.status === 401 || e.status === 403)) throw this.denied("alla chiave del video", e.status);
            throw e;
        }
        // Sono 16 byte, che il client dell'app consegna come testo.
        if (key.length !== 16 || /[^\u0000-\u00ff]/.test(key)) throw new Error("XChina: chiave del video non valida.");
        return "data:application/octet-stream;base64," + this.base64(key);
    }

    // Il sito rilascia la chiave al client dell'estensione, ma la nega (HTTP 403)
    // al servizio HLS e al lettore dell'app, che restano in caricamento senza dire
    // perché. Qui la playlist viene completata prima di consegnarla: la chiave è
    // già dentro, gli indirizzi sono assoluti e il lettore chiede solo i segmenti.
    async completePlaylist(body, url, headers) {
        var playlist = String(body || "").trim();
        if (!/^#EXTM3U\b/.test(playlist) || !/^#EXTINF:/m.test(playlist)) {
            throw new Error("XChina: traccia HLS vuota o non riconosciuta.");
        }
        var lines = [], keys = {};
        for (var raw of playlist.split(/\r?\n/)) {
            var line = raw.trim();
            var uri = line[0] === "#" ? /\bURI="([^"]*)"/.exec(line) : null;
            if (/^#EXT-X-KEY:/.test(line) && !/\bMETHOD=NONE\b/.test(line)) {
                if (!uri || !/\bMETHOD=AES-128\b/.test(line)) throw new Error("XChina: cifratura del video non supportata.");
                var address = this.absolute(uri[1], url);
                if (!keys[address]) keys[address] = await this.readKey(address, headers);
                line = line.replace(uri[0], 'URI="' + keys[address] + '"');
            } else if (uri) {
                line = line.replace(uri[0], 'URI="' + this.absolute(uri[1], url) + '"');
            } else if (line && line[0] !== "#") {
                line = this.absolute(line, url);
            }
            lines.push(line);
        }
        // I caratteri fuori da ASCII diventano byte UTF-8 prima della codifica.
        return (lines.join("\n") + "\n").replace(/[^\u0000-\u007f]+/g, function (part) {
            return encodeURIComponent(part).replace(/%([0-9A-F]{2})/g, function (_, hex) {
                return String.fromCharCode(parseInt(hex, 16));
            });
        });
    }

    async getVideoList(url) {
        var path = this.relative(url);
        if (!VIDEO_PATH.test(path)) throw new Error("XChina: indirizzo della scheda non riconosciuto.");
        if (this._opening[path]) return this._opening[path];
        var task = this.openVideo(path);
        this._opening[path] = task;
        try {
            return await task;
        } finally {
            // Il riferimento della variante può cambiare tra due riproduzioni.
            delete this._opening[path];
        }
    }

    async openVideo(url) {
        var page = await this.info(url);
        if (!page.master) throw new Error("XChina: questa scheda non offre una sorgente HLS compatibile.");
        var master = page.master;
        var headers = { "User-Agent": UA, "Referer": page.url };
        // Su Tizen è AVPlay a leggere direttamente il master, e non accetta una
        // playlist consegnata come dati.
        if (this.isTV) return [{ url: master, originalUrl: master, quality: "HLS · XChina", headers: headers }];
        var manifest;
        try {
            manifest = await this.request(master, headers);
        } catch (e) {
            // Distingui il rifiuto della playlist da un errore successivo del
            // lettore. L'estensione non riceve le sue risposte di rete interne.
            if (e && (e.status === 401 || e.status === 403)) throw this.denied("alla playlist principale", e.status);
            throw e;
        }
        var selected = this.choosePlaylist(manifest, master), track = manifest;
        if (selected.url !== master) {
            track = await this.request(selected.url, headers);
        } else if (/^#EXT-X-STREAM-INF:/m.test(manifest)) {
            // Con audio o sottotitoli separati serve la master, letta dal lettore.
            return [{ url: master, originalUrl: master, quality: selected.label + "HLS · XChina", headers: headers }];
        }
        var playlist = await this.completePlaylist(track, selected.url, headers);
        return [{
            url: PLAYLIST_DATA + this.base64(playlist), originalUrl: selected.url,
            quality: selected.label + "XChina", headers: headers,
        }];
    }

    getFilterList() {
        return [
            { type_name: "HeaderFilter", name: "Scegli una sezione e lascia vuota la ricerca. Le parole cercate si applicano all’intero catalogo video." },
            {
                type_name: "SelectFilter", name: "Sezione", state: 0,
                values: SECTIONS.map(function (s) {
                    return { type_name: "SelectOption", name: s.name, value: s.value };
                }),
            },
        ];
    }

    getSourcePreferences() {
        return [];
    }
}

/*
# Aggiornamento 1.0.2

Il video non partiva perché il sito nega la chiave AES-128 (HTTP 403) al servizio HLS integrato e al lettore dell’app, che restano in caricamento senza mostrare l’errore. La rilascia invece al client dell’estensione, `new Client()`, con le stesse intestazioni e senza cookie.

- Su telefono e computer l’estensione legge master, variante e chiave e consegna al lettore una playlist completa come `data://`. Il lettore chiede solo i segmenti. `createHlsProxyUrl` non viene più usato. Su Tizen non cambia nulla.
- L’indirizzo deve iniziare con `data://`, altrimenti mpv cerca un file, e avere `.m3u8` prima del punto interrogativo, altrimenti le versioni recenti di FFmpeg non riconoscono la playlist.
- Provato su PC con la libreria di rete e il libmpv originali di Mangayomi 1.0.0-rc e con mpv 0.36 e FFmpeg 6.0, le versioni della libreria iOS: avvio, oltre 30 secondi, audio, salto e riapertura. La prova sull’iPhone resta da fare.

Dove l’incarico qui sotto dice altro, vale questo aggiornamento.

# Incarico: completare XChina per Mangayomi

Riprendi l’estensione esistente, non riscriverla da zero. **Voglio premere “Guarda” e vedere il video nel lettore interno di Mangayomi su iPhone.** Nel lettore del sito il video parte; in Mangayomi vedevo copertina e scheda, ma al tocco il caricamento non finiva. Questo sintomo è stato segnalato prima della pubblicazione della 1.0.1: l’esito sul mio iPhone dopo l’aggiornamento non è ancora confermato. La Webview serve come confronto, non è la soluzione. Mantieni Android e Samsung Tizen. Non voglio un PC acceso, un Worker, un server esterno o un’altra estensione.

## Punto di partenza verificato

- Repository: [adam72881/mangayomi-anime-extensions](https://github.com/adam72881/mangayomi-anime-extensions), ramo `main`. [XChina 1.0.1 pubblicata](https://github.com/adam72881/mangayomi-anime-extensions/commit/685dde36a6405edeae6c67d7cb28b5ff34581020), ID `9284011657`. Controlla se nel frattempo ci sono modifiche locali o nuovi commit. Non sovrascriverli.
- Sorgente: `~/progetti/mangayomi-anime-extensions/src/xchina.js`
- Prove: `~/progetti/mangayomi-anime-extensions/test/xchina.mjs`
- Indice: `~/progetti/mangayomi-anime-extensions/anime_index.json` — [indirizzo pubblico letto da Mangayomi](https://raw.githubusercontent.com/adam72881/mangayomi-anime-extensions/main/anime_index.json).
- Scrivi in italiano, inclusi commenti e messaggi di commit. Prima di modificare il codice, leggi l’indice e due o tre estensioni funzionanti dello stesso repository, per esempio AnimeWorld, LiveCamRips e Asian. Mantieni `mangayomiSources`, `DefaultExtension extends MProvider`, `new Client()` e `new Document(html)`. Non inventare URL, endpoint o selettori.

## Cosa funziona e non va perso

“Popolari” non è più limitato a 12 schede. Alterna le classifiche per visualizzazioni delle sezioni Produzioni cinesi, Film e Altri video. Le lunghezze sono ricavate dal sito: al controllo erano 671, 5 e 8 pagine, per un totale di 684. Non fissare questi numeri nel codice. La verifica ha riguardato otto pagine reali, 150 schede distinte e quattro immagini campione; l’intera sequenza è stata provata con dati simulati. Le 12 proposte della home sono rimaste in “In evidenza sul sito”. Conserva ricerca, recenti, filtri esistenti, miniature, `hasNextPage`, richieste sequenziali e pausa su 429. Non aggiungere altre fonti o filtri.

## Cosa ha già cambiato la 1.0.1

Nel sorgente esamina `waitFor` (riga 156), `hasAppHls` e `info` (351–357), `variantUrl` e `choosePlaylist` (413–427), `getVideoList` e `openVideo` (463–477). I numeri valgono per il commit indicato.

- La scheda non avvia lo stream. Al tocco il modulo mobile rilegge la master, seleziona la qualità più alta e conserva la query della variante. Mantiene la master quando occorre per le tracce separate. Non conservare riferimenti temporanei tra riproduzioni.
- Su mobile, se la versione dell’app espone `createHlsProxyUrl`, il modulo usa il servizio HLS integrato (“HLS app”), altrimenti passa il flusso pubblicato al lettore (“HLS diretto”). La disponibilità della funzione non dimostra che il servizio si avvii o che il video parta. Su Tizen la master va direttamente ad AVPlay.
- Il limite di 18 secondi riguarda le operazioni JavaScript dove sono disponibili i timer. Non può interrompere il buffering del lettore dopo che `getVideoList` ha restituito la sorgente.

## Evidenze e problema aperto

Su un campione: scheda, master e variante 720p hanno risposto HTTP 200. La variante conteneva 331 segmenti e `#EXT-X-KEY:METHOD=AES-128`. Una precedente lettura parziale del primo segmento ha dato 206: non è una prova di decodifica. Nella prova diretta controllata con PyAV su PC è arrivato HTTP 403 su una risorsa della playlist prima del primo segmento, con zero fotogrammi. L’unico tag con URI in quella posizione era `#EXT-X-KEY`. È un indizio, non una conferma della causa su iPhone. Non attribuire l’errore a Cloudflare, TLS, cookie o chiave senza prove. Il servizio HLS mobile è stato simulato nei test JS, non provato su dispositivo.

## Prossimi passi, in ordine

1. Verifica versione dell’estensione effettivamente installata, versione dell’app e modalità indicata nella scheda. Se non hai il telefono, chiedimi solo i dati che mancano. Non presumere che il mio iPhone usi AVPlayer o una specifica build di Mangayomi.
2. Isola il punto di arresto: ingresso e uscita di `getVideoList`, avvio dell’eventuale servizio integrato, apertura della sorgente da parte del player, primo fotogramma e avanzamento del tempo. Distingui un errore JS dal buffering successivo. Usa soltanto diagnostica anonima: fase, durata, stato HTTP e tipo di risorsa, mai URL firmati, cookie, token, chiavi o dati personali.
3. Confronta il comportamento con un flusso HLS di prova autorizzato nello stesso lettore. Controlla il contratto JS dell’app installata e la gestione nativa delle playlist. Usa solo i metodi supportati. Al primo rifiuto HTTP interrompi la prova: niente tentativi a raffica, aggiramenti dei blocchi o recupero manuale delle chiavi. Se serve una modifica dell’app o un’autorizzazione del servizio, spiega il limite prima di procedere oltre l’estensione.
4. Correggi la causa riproducibile con la modifica minima. Se il problema persiste, non presentare un timeout, una pagina Webview o una playlist HTTP 200 come video funzionante. Verifica sull’iPhone il primo fotogramma, almeno 30 secondi di riproduzione, audio se presente, salto avanti e riapertura. Distingui chiaramente prove fisiche, simulazioni e verifiche non eseguite.
5. Valida sintassi JS, JSON, test XChina e suite completa. Baseline confermata: 19 test XChina superati su 19; nel repository 75 su 76. L’errore già presente nel test Asian dipende da Sukebei Nyaa che riusa il vecchio ID Korz `9284011655`. Non cambiare ID, test o fonti estranee per nasconderlo.
6. Se apporti una correzione, aggiorna in modo coerente sorgente e indice alla successiva versione libera (1.0.2 se ancora disponibile), preserva l’ID XChina e controlla le differenze. Riporta cosa hai risolto e cosa resta da verificare. **Aspetta il mio nuovo OK prima di fare `git commit` e `git push`.** L’approvazione precedente riguardava solo la 1.0.1.

Riferimenti per la verifica: [Apple, playlist multivarianti e multimediali](https://developer.apple.com/documentation/http-live-streaming/multivariant-and-media-playlists) · [RFC 8216](https://www.rfc-editor.org/info/rfc8216/) · [esempio di servizio HLS in Mangayomi-F](https://github.com/mangayomi-forked/mangayomi-f/blob/b115f4a97b53dbe60ed93cd39743d241f29ce10d/packages/mangayomi-core/lib/services/http/hls_proxy.dart#L16-L58). Quest’ultimo è un riferimento, non la prova della versione installata.
*/
