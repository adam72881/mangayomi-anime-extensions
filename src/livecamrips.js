const mangayomiSources = [
    {
        "name": "LiveCamRips",
        "lang": "en",
        "baseUrl": "https://livecamrips.to",
        "apiUrl": "",
        "iconUrl": "https://livecamrips.to/ico/apple-touch-icon.png",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.4.6",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/livecamrips.js",
    },
];

const BASE = "https://livecamrips.to";
const IMAGES = "https://images.livecamrips.to";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const ORDER_KEY = "livecamrips_profile_order";
const COVER_KEY = "livecamrips_profile_covers";
const PROGRESS_KEY = "livecamrips_profile_pages";
const SHOWN_KEY = "livecamrips_shown_profiles";
const PAUSE_KEY = "livecamrips_retry_at";
const LOAD_KEY = "livecamrips_profile_load";
// Il sito accetta una dozzina di pagine ogni 10 secondi, poi risponde 429 e si
// riapre dopo pochi secondi. Con una pagina ogni 0,85 s non ha mai rifiutato.
const BURST = 11;
const PACE = 850;
const ORDERS = ["newest", "oldest", "views", "likes"];
const SECTIONS = [
    ["/category/Featured", "Video in evidenza"],
    ["/category/All", "Tutti i video"],
    ["/models", "Profili"],
    ["/category/Couple", "Coppie"],
    ["/category/Female", "Donne"],
    ["/category/Trans", "Trans"],
    ["/website/BongaCams", "BongaCams"],
    ["/website/Cam4", "Cam4"],
    ["/website/Camsoda", "Camsoda"],
    ["/website/Chaturbate", "Chaturbate"],
    ["/website/Stripchat", "Stripchat"],
];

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
        this._pending = {};
        this._profiles = {};
        this._queue = Promise.resolve();
        this._pause = 0;
    }

    getHeaders(referer) {
        return {
            "User-Agent": UA,
            "Referer": referer || (BASE + "/"),
        };
    }

    onTv() {
        return typeof Mly !== "undefined" && !!(Mly && Mly.runtime);
    }

    readStore(key) {
        try {
            return String(new SharedPreferences().getString(key, "") || "");
        } catch (e) {
            return "";
        }
    }

    // L'app scrive in coda: chi rilegge il valore alla pagina dopo deve aspettarlo.
    async writeStore(key, value) {
        try {
            await new SharedPreferences().setString(key, value);
        } catch (e) {}
    }

    order() {
        var choice;
        try {
            choice = new SharedPreferences().get(ORDER_KEY);
        } catch (e) {}
        if (ORDERS.indexOf(choice) >= 0) return choice;
        return ORDERS[Number(choice)] || "newest";
    }

    fastLoad() {
        var choice;
        try {
            choice = new SharedPreferences().get(LOAD_KEY);
        } catch (e) {}
        return choice === "fast" || Number(choice) === 1;
    }

    local(url) {
        var path = String(url || "").trim().replace(/^https:\/\/livecamrips\.to(?=\/)/i, "");
        if (!/^\/(?!\/)/.test(path) || /[\\\s#]|\/\.\.?(?:\/|$)/.test(path)) return "";
        return path;
    }

    text(node) {
        return String(node && node.text || "").replace(/\s+/g, " ").trim();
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

    // Apri solo la pagina pubblica che ha risposto, mai URL presi dall'errore,
    // ricerche, profili, identificativi video o parametri della richiesta.
    verificationPage(url) {
        var home = BASE + "/";
        if (typeof url !== "string" || url.indexOf(home) !== 0) return home;
        var path = url.slice(BASE.length).split(/[?#]/)[0];
        if (/^\/models\/(?:featured\/[1-9]\d{0,6}|[A-Z0](?:\/[1-9]\d{0,6})?)$/.test(path)) return BASE + path;
        var section = path.replace(/\/[1-9]\d{0,6}$/, "");
        if (SECTIONS.some(function (pair) { return pair[0] === section; })) return BASE + path;
        return home;
    }

    // Il client può rifiutare la richiesta con una stringa, un Error o una
    // risposta annidata. Interpreta la causa, non mostrare URL o intestazioni.
    requestError(name, err, url) {
        var res = err && err.response || err || {};
        var status = Number(res.statusCode || res.status || (err && (err.statusCode || err.status)));
        var cause = err && err.cause || {};
        var reason = [typeof err === "string" ? err : err && err.message,
            err && err.name, err && err.code, cause.code, cause.message,
            typeof res === "string" ? res : res.message, res.code, res.reasonPhrase]
            .filter(function (v) { return typeof v === "string" || typeof v === "number"; }).join(" ");
        if (!(status >= 300 && status < 600)) {
            var http = /(?:^|\bHTTP(?:\/[\d.]+)?(?:\s+error)?|\bstatus(?:[ _-]*code)?)\s*[:=]?\s*([45]\d\d)\b/i.exec(reason);
            status = http ? Number(http[1]) : 0;
        }
        // Un 403 da solo o la semplice intestazione Server non bastano.
        if (this.browserCheck(res, status, reason)) {
            // Il 403 da solo non giustifica l’apertura di una pagina. La TV
            // e gli host video esterni non offrono il controllo della fonte.
            var interactive = name === "LiveCamRips" && this.hasApi("webview", 138) && !this.onTv() &&
                !/^(?:tizen|webos)$/i.test(mangayomi.os || "");
            var marker = interactive ? "NEEDS_USER_VERIFICATION " + this.verificationPage(url) + " " : "";
            var verification = new Error(marker + name + ": il sito richiede una verifica nel browser.");
            verification.status = status;
            return verification;
        }
        if (status) return this.errorFor(name, status, res);

        // Codici di NSURLErrorDomain e messaggi del client Dart/QuickJS.
        var message;
        if (/cancel(?:led|ed)|aborterror|\bECANCELED\b|-999\b/i.test(reason)) {
            message = "richiesta annullata.";
        } else if (/failed host lookup|cannot find host|could not resolve|name or service not known|nodename nor servname|ENOTFOUND|EAI_AGAIN|-100[36]\b/i.test(reason)) {
            message = "impossibile trovare l’indirizzo del sito (DNS). Controlla se il sito si apre nel browser.";
        } else if (/certificate|handshake|\b(?:TLS|SSL)\b|secure connection|-120[0-6]\b/i.test(reason)) {
            message = "connessione sicura non riuscita (TLS). Controlla data e ora del dispositivo.";
        } else if (/timed?\s*out|ETIMEDOUT|-1001\b/i.test(reason)) {
            message = "tempo di attesa scaduto. Riprova tra poco.";
        } else if (/offline|not connected to the internet|network is unreachable|ENETUNREACH|-1009\b/i.test(reason)) {
            message = "rete non disponibile. Controlla la connessione del dispositivo.";
        } else if (/connection (?:reset|closed|refused|aborted|was lost)|ECONN(?:RESET|REFUSED|ABORTED)|broken pipe|-100[45]\b/i.test(reason)) {
            message = "connessione al server interrotta o rifiutata. Riprova tra poco.";
        } else if (/is not a subtype of type|type cast|http bridge|sendMessage is not defined/i.test(reason)) {
            message = "errore del client HTTP di Mangayomi. Controlla se è disponibile un aggiornamento dell’app.";
        } else {
            message = "richiesta non riuscita senza codice HTTP. Controlla il Registro estensione di Mangayomi.";
        }
        var error = new Error(name + ": " + message);
        error.status = 0;
        return error;
    }

    errorFor(name, status, response) {
        var message = name + ": risposta HTTP " + status + ".";
        if (status === 429) {
            var headers = response && response.headers || {};
            var value = String(headers["retry-after"] || headers["Retry-After"] || "");
            var until = /^\d+$/.test(value) ? Date.now() + Number(value) * 1000 : Date.parse(value);
            if (!(until > Date.now())) until = Date.now() + (name === "LiveCamRips" ? 15000 : 60000);
            if (name === "LiveCamRips") {
                this._pause = until;
                this.writeStore(PAUSE_KEY, String(until));
            }
            message = name + ": troppe richieste. Riprova più tardi (HTTP 429).";
        } else if (status === 403) {
            message = name + ": accesso al contenuto negato (HTTP 403).";
        } else if (status === 404 || status === 410) {
            message = name + ": contenuto non disponibile (HTTP " + status + ").";
        }
        var error = new Error(message);
        error.status = status;
        return error;
    }

    async request(url, headers, name, postData) {
        var res;
        try {
            if (postData != null) {
                res = await this.client.post(url, headers, postData);
            } else if (url.indexOf(BASE + "/") === 0) {
                // La pausa dopo il 429 è gestita qui, non dal client nativo.
                res = await this.client.get(url, headers, 15000, { retry: false });
            } else {
                res = await this.client.get(url, headers);
            }
        } catch (e) {
            throw this.requestError(name, e, url);
        }
        if (res == null || res.statusCode === 0 || res.status === 0) {
            throw this.requestError(name, res, url);
        }
        var code = Number(res && (res.statusCode || res.status)) || 0;
        // Alcuni client restituiscono il 302 di MixDrop, altri lo seguono già.
        if (code === 302 && /^https:\/\/mdzsmutpcvykb\.net\/e\//i.test(url)) {
            var location = String(res.headers && (res.headers.location || res.headers.Location) || "");
            if (/^https:\/\/mxdrop\.st\/e\//i.test(location)) return this.request(location, headers, name);
            // Il secondo dominio osservato conserva lo stesso codice video.
            // Non trasferire credenziali né seguire altri indirizzi dal 302.
            var path = /^https:\/\/mdzsmutpcvykb\.net(\/e\/[\w-]+)$/i.exec(url);
            if (path && location === "https://mixdroop.net" + path[1]) {
                return this.request(location, { "User-Agent": UA }, name);
            }
        }
        if (code >= 300 || this.browserCheck(res, code, "")) throw this.requestError(name, res, url);
        if (postData != null && res && res.body && typeof res.body === "object") {
            return JSON.stringify(res.body);
        }
        var body = typeof res === "string" ? res : String(res && res.body || "");
        if (!body.trim()) {
            var empty = new Error(name + ": risposta vuota.");
            empty.empty = true;
            throw empty;
        }
        return body;
    }

    pageHeaders() {
        var headers = this.getHeaders();
        headers["Accept"] = "text/html,application/xhtml+xml";
        headers["Accept-Language"] = "en-US,en;q=0.9";
        return headers;
    }

    // Una sola lettura per indirizzo, anche se l'app apre più volte la stessa scheda.
    async page(path) {
        if (!path || path !== this.local(path)) throw new Error("Indirizzo LiveCamRips non valido.");
        if (this._pending[path]) return this._pending[path];
        var self = this;
        var task = this._queue.then(async function () {
            var pause = Math.max(self._pause, Number(self.readStore(PAUSE_KEY)) || 0);
            if (pause > Date.now()) {
                throw new Error("LiveCamRips ha limitato le richieste. Riprova tra " + Math.ceil((pause - Date.now()) / 1000) + " s.");
            }
            var html = await self.request(BASE + path, self.pageHeaders(), "LiveCamRips");
            var doc = new Document(html);
            // Nell'app selectFirst dà sempre un oggetto: se l'elemento c'è davvero lo dice select.
            if (!doc.select("h1").length) throw new Error("LiveCamRips non ha restituito la pagina richiesta.");
            return doc;
        });
        this._pending[path] = task;
        this._queue = task.then(function () {}, function () {});
        try {
            return await task;
        } finally {
            delete this._pending[path];
        }
    }

    // Stessa miniatura PNG costruita da ImageFallback sul sito, senza dipendere
    // dal dominio del lettore o fare richieste aggiuntive per ciascuna copertina.
    thumbnail(id) {
        if (!/^\d+$/.test(String(id || ""))) return "";
        return IMAGES + "/" + Math.floor(Number(id) / 10000) + "/" + id + ".png";
    }

    nextPage(doc) {
        var next = doc.selectFirst("a.tm-btn-next");
        if (!next || /\bdisabled\b/.test(next.attr("class") || "")) return "";
        return this.local(next.attr("href"));
    }

    stamp(date) {
        var parts = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)$/.exec(date);
        if (!parts) return "";
        return String(new Date(+parts[1], +parts[2] - 1, +parts[3], +parts[4], +parts[5]).getTime());
    }

    rows(doc) {
        var rows = [], seen = {};
        for (var box of doc.select("div.jc-caption")) {
            var card = box.selectFirst("figure.tm-video-item a");
            var link = this.local(card && card.attr("href"));
            var video = /^\/video\/(\d+)$/.exec(link);
            if (!video && !/^\/model\/\d+\/[^/?]+$/.test(link)) continue;
            if (seen[link]) continue;
            var model = box.selectFirst('div.tm-text-gray a[href*="/model/"]');
            var name = this.text(model);
            if (!name) continue;
            var img = card.selectFirst("img");
            var id = video ? video[1] : img && img.attr("data-thumb-id");
            var date = (this.text(box).match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/) || [])[0] || "";
            var owner = this.modelPath(this.local(model.attr("href")));
            seen[link] = true;
            rows.push({
                id: video ? video[1] : "",
                coverId: video ? "" : String(id || ""),
                link: link,
                profile: owner ? owner[1] : "",
                name: name,
                imageUrl: this.thumbnail(id) || (img && img.attr("src")) || "",
                date: date,
                duration: this.text(box.selectFirst("figcaption span")),
                site: this.text(box.selectFirst('a[href*="/website/"]')),
                category: this.text(box.selectFirst('a[href*="/category/"]')),
            });
        }
        return rows;
    }

    // La foto scelta dal sito per il profilo non è sempre quella del video
    // più recente. Ricorda solo gli ID delle ultime copertine, anche fra due avvii.
    covers(rows) {
        var current = this._covers;
        if (!current) {
            try {
                current = JSON.parse(this.readStore(COVER_KEY) || "[]");
            } catch (e) {}
        }
        if (!Array.isArray(current)) current = [];
        var map = {}, saved = [];
        var add = function (id, photo) {
            if (saved.length >= 128 || !/^\d+$/.test(id) || !/^\d+$/.test(photo) || map[id]) return;
            map[id] = photo;
            saved.push([id, photo]);
        };
        for (var row of rows || []) {
            if (row.coverId) add(row.link.split("/")[2], row.coverId);
        }
        var changed = saved.length > 0;
        for (var item of current) {
            if (Array.isArray(item)) add(item[0], item[1]);
        }
        if (changed) {
            this._covers = saved;
            this.writeStore(COVER_KEY, JSON.stringify(saved));
        }
        return map;
    }

    profileCard(doc, path, id, first) {
        return {
            name: this.text(doc.selectFirst("h1")) || (first && first.name) || "",
            link: BASE + path,
            imageUrl: this.thumbnail(this.covers()[id]) || (first && first.imageUrl) || "",
        };
    }

    modelPath(path) {
        return /^(\/model\/(\d+)\/[^/?]+)(?:\/\d+)?$/.exec(path);
    }

    async listPage(path, page) {
        if (path === "/category/Featured" && page === 1) path = "/";
        if (page > 1) {
            if (path === "/models") path += "/featured";
            path += "/" + page;
        }
        var doc;
        try {
            doc = await this.page(path);
        } catch (e) {
            if (page > 1 && e.empty) return { rows: [], more: false };
            throw e;
        }
        var rows = this.rows(doc);
        if (rows.some(function (r) { return !!r.coverId; })) this.covers(rows);
        if (!rows.length && doc.select("div.jc-caption").length) {
            throw new Error("Non riesco a leggere le schede di LiveCamRips.");
        }
        var next = this.nextPage(doc);
        var number = next.match(/\/(\d+)\/?(?:\?.*)?$/);
        // Con il nome esatto il sito apre direttamente il profilo: le pagine dopo
        // contengono altri suoi video, non altri risultati della ricerca.
        var more = rows.length > 0 && next !== path && !this.modelPath(next) &&
            !!number && Number(number[1]) === page + 1;
        return { rows: rows, more: more };
    }

    // Sezioni e tag elencano singoli video e lo stesso profilo ricompare nelle
    // pagine dopo. Per gli ultimi tre elenchi aperti ricorda il percorso e, pagina
    // per pagina, fin dove ha letto sul sito e gli ID già mostrati.
    shownLists() {
        var lists;
        try {
            lists = JSON.parse(this.readStore(SHOWN_KEY) || "[]");
        } catch (e) {}
        return (Array.isArray(lists) ? lists : []).filter(function (l) {
            return Array.isArray(l) && Array.isArray(l[1]);
        });
    }

    saveShown(path, pages) {
        var others = this.shownLists().filter(function (l) { return l[0] !== path; });
        return this.writeStore(SHOWN_KEY, JSON.stringify([[path, pages]].concat(others.slice(0, 2))));
    }

    // Una sola copertina per profilo, anche se la pagina contiene i suoi video.
    async listAt(path, page) {
        page = Math.max(1, parseInt(page, 10) || 1);
        var own = this.shownLists().filter(function (l) { return l[0] === path; })[0];
        var before = own ? own[1].slice(0, page - 1) : [];
        var seen = {}, added = [], list = [], grouped = false, more = true;
        for (var old of before) {
            for (var known of old.slice(1)) seen[known] = true;
        }
        // Una pagina dell'app può averne lette più di una sul sito.
        var number = before.length && before.length === page - 1 ? before[page - 2][0] + 1 : page;
        var covers = this.covers();
        // Se una pagina ha solo profili già mostrati prova la successiva, al
        // massimo due volte, altrimenti lo scorrimento si fermerebbe lì.
        for (var reads = 0; more && !list.length && reads < 3; reads++, number++) {
            if (reads && typeof setTimeout === "function") {
                await new Promise(function (resolve) { setTimeout(resolve, 350); });
            }
            var found = await this.listPage(path, number);
            more = found.more;
            for (var row of found.rows) {
                if (!row.id || !row.profile) {
                    var name = row.id && row.date ? row.name + " · " + row.date : row.name;
                    list.push({ name: name, imageUrl: row.imageUrl, link: BASE + row.link });
                    continue;
                }
                grouped = true;
                var key = row.profile.split("/")[2];
                if (seen[key]) continue;
                seen[key] = true;
                added.push(key);
                list.push({ name: row.name, imageUrl: this.thumbnail(covers[key]) || row.imageUrl, link: BASE + row.profile });
            }
        }
        // I nomi cercati non vengono salvati.
        if (grouped && path.indexOf("/search/") !== 0) {
            while (before.length < page - 1) before.push([before.length + 1]);
            await this.saveShown(path, before.concat([[number - 1].concat(added)]));
        }
        return { list: list, hasNextPage: more && list.length > 0 };
    }

    usesFilters(filters) {
        if (!this.hasApi("filtersOnLists", 135)) return false;
        var section = this.selectValue(filters, "Sezione");
        return !!this.selectValue(filters, "Iniziale del profilo") || (!!section && section !== "/models");
    }

    async getPopular(page, filters) {
        if (this.usesFilters(filters)) return this.search("", page, filters);
        return this.listAt("/models", page);
    }

    async getLatestUpdates(page, filters) {
        if (this.usesFilters(filters)) return this.search("", page, filters);
        return this.listAt("/category/All", page);
    }

    selectValue(filters, name) {
        for (var i = 0; i < (filters || []).length; i++) {
            var f = filters[i];
            if (f && f.type_name === "SelectFilter" && f.name === name && f.values) {
                var v = f.values[f.state];
                return v && v.value ? v.value : "";
            }
        }
        return "";
    }

    async search(query, page, filters) {
        var q = String(query == null ? "" : query).trim();
        if (q) {
            var path = this.local(q.split(/[?#]/)[0].replace(/\/$/, ""));
            var model = this.modelPath(path);
            if (model) {
                // Anche incollando un link paginato si apre un solo profilo.
                if (page > 1) return { list: [], hasNextPage: false };
                var doc = await this.page(model[1]);
                var first = this.rows(doc).filter(function (r) { return !!r.id; })[0];
                var card = this.profileCard(doc, model[1], model[2], first);
                return { list: [card], hasNextPage: false };
            }
            if (/^\/video\/\d+$/.test(path)) {
                var detail = await this.getDetail(path);
                return { list: [{ name: detail.name, imageUrl: detail.imageUrl, link: detail.link }], hasNextPage: false };
            }
            if (q.charAt(0) === "#") {
                var tag = q.slice(1).trim().toLowerCase();
                if (!/^[a-z0-9_-]+$/.test(tag)) throw new Error("Scrivi un solo tag di LiveCamRips dopo #.");
                return this.listAt("/tag/" + tag, page);
            }
            // Il modulo del sito rimanda alla pagina pubblica di ricerca dei profili.
            // Con un nome esatto quella pagina reindirizza al profilo stesso.
            if (/[\\/]/.test(q) || /^\.{1,2}$/.test(q)) throw new Error("Scrivi il nome del profilo da cercare.");
            return this.listAt("/search/" + encodeURIComponent(q), page);
        }
        var letter = this.selectValue(filters, "Iniziale del profilo");
        if (/^[A-Z0]$/.test(letter)) return this.listAt("/models/" + letter, page);
        var section = this.selectValue(filters, "Sezione");
        for (var pair of SECTIONS) {
            if (section === pair[0]) return this.listAt(section, page);
        }
        return this.getPopular(page);
    }

    async videoPage(path) {
        var cached = this._lastVideo;
        if (cached && cached.path === path && Date.now() - cached.time < 90000) return cached;
        var doc = await this.page(path);
        var title = this.text(doc.selectFirst("h1"));
        var author = this.text(doc.selectFirst('h1 a[href*="/model/"]'));
        var date = (title.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/) || [])[0] || "";
        var site = (title.match(/\s-\s+([^-]+?)\s+-\s+\d{4}-\d{2}-\d{2}/) || [])[1] || "";
        var iframe = doc.selectFirst('iframe[id="iframe-video"]');
        var src = String(iframe && iframe.attr("src") || "").trim();
        if (!author || !title) throw new Error("Scheda video LiveCamRips non disponibile.");
        var info = {
            path: path, time: Date.now(), frame: src, author: author, date: date,
            name: date ? author + " · " + date : title,
            site: site, caption: this.text(doc.selectFirst("div.video-caption")),
        };
        this._lastVideo = info;
        return info;
    }

    async singleVideo(path, id) {
        var info = await this.videoPage(path);
        var image = this.thumbnail(id);
        var lines = [info.site, info.date].filter(Boolean);
        var description = [lines.join(" · "), info.caption].filter(Boolean);
        var player = this.player(info.frame);
        if (!player) description.push(this.notPlayable(info.frame));
        var chapter = { name: "Video", url: BASE + path, thumbnailUrl: image };
        if (info.date) chapter.dateUpload = this.stamp(info.date);
        if (this.hasApi("stableEpisodeIds")) chapter.id = "lcr:" + id;
        return {
            name: info.name, link: BASE + path, author: info.author, imageUrl: image,
            description: description.join("\n"), genre: info.site ? [info.site] : [],
            status: 1, chapters: player ? [chapter] : [],
        };
    }

    // Mantiene il punto di lettura di più profili senza salvare pagine, URL
    // temporanei o cookie. Legge anche la singola scheda delle versioni precedenti.
    history() {
        if (this._history) return this._history;
        var old;
        try {
            old = JSON.parse(this.readStore(PROGRESS_KEY) || "[]");
        } catch (e) {}
        return Array.isArray(old) ? old : old && old.key ? [old] : [];
    }

    saveProgress(state) {
        var recent = [state];
        for (var old of this.history()) {
            if (old && old.key !== state.key && recent.length < 4) recent.push(old);
        }
        this._history = recent;
        var saved = recent.slice();
        while (saved.length && JSON.stringify(saved).length > 750000) saved.pop();
        this.writeStore(PROGRESS_KEY, JSON.stringify(saved));
    }

    // Le pagine dopo la prima si leggono dal testo. Un profilo può averne più di
    // cento e passare ogni scheda dal DOM dell'app bloccherebbe lo schermo.
    compactRows(html) {
        var rows = [], seen = {};
        for (var part of html.split(/<div\b[^>]*\bjc-caption\b/).slice(1)) {
            var video = /<a\b[^>]*\bhref="(?:https:\/\/livecamrips\.to)?\/video\/(\d+)"/.exec(part);
            if (!video || seen[video[1]]) continue;
            seen[video[1]] = true;
            var row = [video[1]];
            for (var pattern of [
                /(\d{4}-\d{2}-\d{2} \d{2}:\d{2})/,
                /<figcaption\b[^>]*>\s*<span\b[^>]*>([\s\S]*?)<\/span>/,
                /<a\b[^>]*\/website\/[^>]*>([\s\S]*?)<\/a>/,
                /<a\b[^>]*\/category\/[^>]*>([\s\S]*?)<\/a>/,
            ]) {
                var match = pattern.exec(part);
                row.push(match ? match[1].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : "");
            }
            rows.push(row);
        }
        return rows;
    }

    // Riprende un profilo già letto. In ordine di data i video nuovi sono in cima:
    // basta unirli, senza rileggere tutto il profilo a ogni aggiornamento.
    progress(key, first, total, order) {
        var old = this.history().filter(function (v) { return v && v.key === key; })[0];
        if (!old || !Array.isArray(old.rows) || !old.rows.length || !first.length) return null;
        var age = Date.now() - (old.since || old.time || 0);
        // Ogni due settimane riparte da capo, così spariscono i video rimossi.
        if (!(age >= 0 && age < 1209600000)) return null;
        var known = {};
        for (var row of old.rows) known[row[0]] = true;
        if (order !== "newest") {
            // Per visite e apprezzamenti l'ordine cambia: vale solo se è lo stesso.
            if (old.first !== first[0][0] || age > 86400000) return null;
            return { key: key, first: old.first, since: old.since || old.time, total: total, page: Math.min(old.page, total), rows: old.rows.slice() };
        }
        var fresh = first.findIndex(function (r) { return known[r[0]]; });
        if (fresh < 0) return null;
        var rows = first.slice(0, fresh).concat(old.rows);
        var page = old.page >= old.total ? total : Math.max(1, Math.min(total, Math.floor(rows.length / first.length)) - 1);
        return { key: key, first: first[0][0], since: old.since || old.time, total: total, page: page, rows: rows };
    }

    wait(ms) {
        return new Promise(function (resolve) { setTimeout(resolve, Math.max(0, ms)); });
    }

    // Al primo errore non partono altre letture.
    async readTogether(paths) {
        var self = this, results = [], next = 0, failed = false;
        var worker = async function () {
            while (!failed && next < paths.length) {
                var index = next++;
                try {
                    results[index] = { rows: self.compactRows(await self.request(BASE + paths[index], self.pageHeaders(), "LiveCamRips")) };
                } catch (e) {
                    results[index] = { error: e };
                    failed = true;
                }
            }
        };
        await Promise.all([worker(), worker(), worker(), worker()]);
        return results;
    }

    // Legge le pagine mancanti al passo accettato dal sito. Salva ogni dieci
    // pagine: uscendo dalla scheda non si perde quanto già letto.
    async loadProfile(state, path, order, limit) {
        var started = Date.now(), first = state.page, retried = false, known = {};
        var timed = typeof setTimeout === "function";
        for (var row of state.rows) known[row[0]] = true;
        while (state.page < state.total) {
            // Se quel che manca sta in un gruppo lo chiede insieme, altrimenti una
            // pagina alla volta. Senza timer non può regolare il passo: un gruppo e basta.
            var left = state.total - state.page, now = Date.now();
            var size = state.page === first && (left <= BURST || !timed || !limit) ? Math.min(left, BURST) : 1;
            var paths = [];
            for (var n = state.page + 1; n <= state.page + size; n++) {
                paths.push(path + "/" + n + (order === "newest" ? "" : "?sort=" + order));
            }
            var problem = null;
            for (var result of await this.readTogether(paths)) {
                if (!result) break;
                if (result.error && !result.error.empty) {
                    problem = result.error;
                    break;
                }
                // Una pagina vuota chiude l'elenco prima del totale dichiarato.
                if (result.error || !result.rows.length) {
                    state.page = state.total;
                    break;
                }
                for (var added of result.rows) {
                    if (known[added[0]]) continue;
                    known[added[0]] = true;
                    state.rows.push(added);
                }
                state.page++;
            }
            if (state.page % 10 === 0) this.saveProgress(state);
            if (problem) {
                // Il blocco del sito dura pochi secondi: un solo nuovo tentativo.
                var pause = this._pause - Date.now() + 500;
                if (problem.status !== 429 || retried || !timed || Date.now() + pause - started > limit) return problem;
                retried = true;
                await this.wait(pause);
                continue;
            }
            if (state.page >= state.total || !timed || now + size * PACE - started >= limit) break;
            await this.wait(now + size * PACE - Date.now());
        }
        return null;
    }

    pagedProfiles() {
        return !this.onTv() && this.hasApi("episodes") && this.hasApi("partialEpisodes");
    }

    profileChapter(row) {
        var details = this.hasApi("episodes");
        var parts = [row[1], row[3]];
        if (!details) parts.push(row[2]);
        // La 0.9.97 interpreta l'inizio di una data come numero di episodio:
        // tutti i video dello stesso mese finirebbero sotto una sola chiave.
        // Usa il vero numero del video solo dove non esiste l'id nativo.
        var stable = this.hasApi("stableEpisodeIds");
        if (!stable && !this.onTv()) parts.unshift("Video " + row[0]);
        var ch = {
            name: parts.filter(Boolean).join(" · ") || ("Video " + row[0]),
            url: BASE + "/video/" + row[0], thumbnailUrl: this.thumbnail(row[0]),
        };
        if (row[1]) ch.dateUpload = this.stamp(row[1]);
        if (details && row[2]) ch.duration = row[2];
        if (stable) ch.id = "lcr:" + row[0];
        return ch;
    }

    async profilePage(path, order, page, total) {
        var started = Date.now();
        var address = path + (page > 1 ? "/" + page : "") + (order === "newest" ? "" : "?sort=" + order);
        var doc = await this.page(address);
        var cards = this.rows(doc).filter(function (r) { return !!r.id; });
        var pages = /(\d+)\D+(\d+)/.exec(this.text(doc.selectFirst("small")));
        var count = pages ? Number(pages[2]) : 0;
        if (pages && (Number(pages[1]) !== page || count < page)) {
            throw new Error("LiveCamRips: pagina del profilo diversa da quella richiesta. Aggiorna il profilo.");
        }
        var box = doc.selectFirst("div.jc-caption");
        if (!cards.length && (page > 1 || count > 1 || (box && box.outerHtml))) {
            throw new Error("Non riesco a leggere i video del profilo LiveCamRips.");
        }
        return {
            doc: doc, first: cards[0], started: started, total: count || total || 1,
            rows: cards.map(function (r) { return [r.id, r.date, r.duration, r.site, r.category]; }),
        };
    }

    // Il numero di pagina dell'app può essere diverso da quello del sito
    // dopo un aggiornamento. Il cursore contiene solo numeri e l'ordine.
    profileCursor(key, cursor) {
        var match = /^(\d+:[a-z]+):(\d{1,7}):(\d{1,7}):(\d{1,16})(?::(\d+))?$/.exec(String(cursor || ""));
        if (!match || match[1] !== key) return null;
        var next = Number(match[2]), total = Number(match[3]);
        if (next < 2 || next > total + (match[5] ? 1 : 0)) return null;
        return { next: next, total: total, started: Number(match[4]), head: match[5] || "" };
    }

    episodePage(key, page, batch, chapters, previous) {
        var order = key.split(":")[1];
        var canResume = this.hasApi("episodesAutoContinue", 139) && this.hasApi("episodeResume", 139) &&
            typeof mangayomi.episodeResume === "function";
        // Il caricamento automatico dell'app ordina per data. Le due
        // classifiche per visite e apprezzamenti mantengono l'ordine del sito.
        var automatic = canResume && (order === "newest" || order === "oldest");
        var head = page === 1 ? batch.rows[0] && batch.rows[0][0] : previous && previous.head;
        var done = page;
        if (automatic && page === 1 && previous && previous.head === head && previous.total === batch.total) {
            done = previous.next - 1;
        }
        var more = chapters.length > 0 && done < batch.total;
        var parts = [key, done + 1, batch.total, batch.started];
        if (canResume && head) parts.push(head);
        var result = {
            episodes: chapters, hasNextPage: more, partial: more,
            cursor: more || (automatic && head) ? parts.join(":") : "",
            pagesDone: done, pagesTotal: more ? batch.total : done,
        };
        if (automatic) {
            result.autoContinue = true;
            result.oldestFirst = order === "oldest";
            result.nextDelayMs = Math.max(PACE, 1200 - (Date.now() - batch.started));
        }
        if (canResume && page === 1) result.resumeCursor = result.cursor;
        return result;
    }

    // La scheda e la pagina 1 possono essere richieste da due istanze JS distinte.
    // Condividi solo l'elenco appena letto, mai l'HTML o gli URL del lettore.
    rememberProfilePage(key, result) {
        this._firstPage = { key: key, result: result, until: Date.now() + 15000 };
        if (this.hasApi("cache")) {
            try { mangayomi.cache.set("first:" + key, JSON.stringify(result), 15000); } catch (e) {}
        }
    }

    async getEpisodes(url, page, cursor) {
        if (!this.pagedProfiles()) return null;
        var path = this.local(String(url || "").split(/[?#]/)[0].replace(/\/$/, ""));
        var model = this.modelPath(path);
        if (!model) return null; // Un singolo video usa la scheda già restituita.
        var order = this.order(), key = model[2] + ":" + order;
        page = Number(page || 1);
        if (page === 1 && !cursor) {
            var first = this._firstPage;
            if (first && first.key === key && first.until > Date.now()) return first.result;
            if (this.hasApi("cache")) {
                try {
                    var saved = JSON.parse(mangayomi.cache.get("first:" + key) || "null");
                    if (saved && Array.isArray(saved.episodes)) return saved;
                } catch (e) {}
            }
        }
        var previous = null;
        if (page !== 1 || cursor) {
            previous = this.profileCursor(key, cursor);
            if (!previous || previous.next > previous.total ||
                (!previous.head && page !== 1 && previous.next !== page)) {
                throw new Error("LiveCamRips: aggiorna il profilo per riprendere con l’ordine scelto.");
            }
            page = previous.next;
            var wait = PACE - (Date.now() - previous.started);
            if (wait > 0 && wait <= PACE && typeof setTimeout === "function") await this.wait(wait);
        }
        var batch = await this.profilePage(model[1], order, page, previous ? previous.total : 1);
        var chapters = batch.rows.map(this.profileChapter, this);
        return this.episodePage(key, page, batch, chapters, previous);
    }

    async profile(path, id, order, url) {
        var batch = await this.profilePage(path, order, 1);
        var first = batch.rows, total = batch.total;
        var key = id + ":" + order;
        var paged = this.pagedProfiles();
        var state = paged ? null : this.progress(key, first, total, order);
        // Solo l'app classica ha bisogno del caricamento a blocchi e del suo salvataggio.
        var limit = paged || this.fastLoad() ? 0 : state ? 120000 : 60000;
        if (!state) {
            state = { key: key, first: first.length ? first[0][0] : "", since: Date.now(), total: total, page: 1, rows: first.slice() };
        }
        var problem = !paged && total > 1 ? await this.loadProfile(state, path, order, limit) : null;
        if (!paged && total > 1) this.saveProgress(state);
        var seen = {}, labels = [], chapters = [];
        for (var row of state.rows) {
            if (!row[0] || seen[row[0]]) continue;
            seen[row[0]] = true;
            // Le categorie prendono il nome che hanno nel filtro Sezione.
            var section = SECTIONS.find(function (pair) { return pair[0] === "/category/" + row[4]; });
            for (var label of [row[3], section ? section[1] : row[4]]) {
                if (label && labels.indexOf(label) < 0) labels.push(label);
            }
            chapters.push(this.profileChapter(row));
        }
        var lines = [chapters.length + " video"];
        var firstPage;
        if (paged) {
            var resume = this.hasApi("episodeResume", 139) && typeof mangayomi.episodeResume === "function"
                ? this.profileCursor(key, mangayomi.episodeResume(url)) : null;
            firstPage = this.episodePage(key, 1, batch, chapters, resume);
            this.rememberProfilePage(key, firstPage);
            if (total > 1 && chapters.length) lines[0] = "Profilo · " + total + " pagine";
        } else if (state.page < total) {
            lines[0] += " su circa " + total * first.length;
            lines.push("Aggiorna la scheda per caricare gli altri: riprende da qui.");
        }
        if (problem) lines.push("Mi sono fermato a pagina " + state.page + " di " + total + ". " + String(problem.message || problem));
        var card = this.profileCard(batch.doc, path, id, batch.first);
        var detail = {
            name: card.name, link: card.link, author: card.name, imageUrl: card.imageUrl,
            description: lines.join("\n"), genre: labels, status: 0, chapters: chapters,
        };
        if (paged) {
            detail.kind = "profile";
            // La scheda comprende già gli episodi: non occorre rileggere
            // la prima pagina se la richiesta successiva usa un altro isolate.
            if (this.hasApi("episodeResume", 139)) detail.episodePage = firstPage;
        }
        return detail;
    }

    async getDetail(url) {
        var path = this.local(String(url || "").split(/[?#]/)[0].replace(/\/$/, ""));
        var video = /^\/video\/(\d+)$/.exec(path);
        if (video) return this.singleVideo(path, video[1]);
        var model = this.modelPath(path);
        if (!model) throw new Error("Indirizzo della scheda LiveCamRips non riconosciuto.");
        var order = this.order(), key = model[2] + ":" + order;
        if (this._profiles[key]) return this._profiles[key];
        var task = this.profile(model[1], model[2], order, url);
        this._profiles[key] = task;
        try {
            return await task;
        } finally {
            delete this._profiles[key];
        }
    }

    vidaraPlayer(embedUrl) {
        // Riconosce anche il secondo dominio pubblicato da Vidara, senza ripetere le richieste.
        var target = /^(https:\/\/(?:www\.)?(vidara\.to|vidara\.so|streamix\.so|stmix\.io|ogbnequ\.store))(\/[^?#\s]*)/i.exec(embedUrl);
        if (!target) return null;
        var mirror = /^(streamix\.so|stmix\.io)$/i.test(target[2]);
        var code = target[3].match(/^\/(?:(?:e|v)\/)?([A-Za-z0-9]+)\/?$/);
        if (!code) return null;
        return {
            name: "Vidara", origin: target[1], filecode: code[1],
            endpoint: target[1] + (mirror ? "/ajax/stream" : "/api/stream"),
            cdn: /(?:^|\.)(?:s1q2105\.com|97bf1\.com|vidara\.to|vidara\.so|streamix\.so|stmix\.io)$/i,
        };
    }

    // Solo file dichiarati dal lettore: non modificare percorso, estensione o query.
    preferredSource(values, player) {
        var hls = "";
        for (var value of values) {
            if (typeof value !== "string") continue;
            var url = this.mediaUrl(value, player);
            var path = url.split(/[?#]/)[0];
            if (/\.mp4$/i.test(path)) return url;
            if (!hls && /\.m3u8$/i.test(path)) hls = url;
        }
        return hls;
    }

    async vidaraSource(embedUrl, player) {
        var headers = this.getHeaders(embedUrl);
        headers["Origin"] = player.origin;
        headers["Content-Type"] = "application/json";
        headers["Accept"] = "application/json";
        headers["X-Requested-With"] = "XMLHttpRequest";
        var payload = JSON.stringify({ filecode: player.filecode, device: "desktop" });
        var response = await this.request(player.endpoint, headers, player.name, payload);
        var data;
        try {
            data = JSON.parse(response);
        } catch (e) {
            throw new Error("Vidara: risposta JSON non valida.");
        }
        var files = [data && data.streaming_url, data && data.file];
        // Vidara cambia spesso il dominio dei file (virelios.live dal 2027): vale quello
        // che dichiara la sua risposta, e le qualità devono restare sullo stesso.
        for (var file of files) {
            var host = (/^https:\/\/((?:[a-z0-9-]+\.)+[a-z]{2,})\/[^\s\\]*\.(?:m3u8|mp4)(?:[?#]|$)/i.exec(file || "") || [])[1];
            if (!host || /\.(?:local|internal|lan|home)$/i.test(host)) continue;
            player.cdn = new RegExp("(?:^|\\.)" + host.split(".").slice(-2).join("\\.") + "$", "i");
            break;
        }
        return this.preferredSource(files, player);
    }

    player(frame) {
        if (/^https:\/\/(?:mdzsmutpcvykb\.net|mxdrop\.st)\/e\//i.test(frame)) {
            // Il primo dominio risponde con un reindirizzamento a mxdrop.st.
            return { name: "MixDrop", origin: "https://mxdrop.st", cdn: /\.mxcontent\.net$/i };
        }
        if (/^https:\/\/uqload\.vc\/embed-/i.test(frame)) {
            return { name: "Uqload", origin: "https://uqload.vc", cdn: /\.uqload\.vc$/i };
        }
        if (/^https:\/\/streamcash\.to\/embed\//i.test(frame)) {
            return { name: "Streamcash", origin: "https://streamcash.to", cdn: /^cdn\.streamcash\.to$/i };
        }
        var ab = /^https:\/\/abstream\.to\/(?:embed-)?([A-Za-z0-9_-]+)(?:\.html)?(?:[?#].*)?$/i.exec(frame);
        if (ab) {
            return {
                name: "ABStream", origin: "https://abstream.to", cdn: /\.streambucket\.xyz$/i,
                embed: "https://abstream.to/embed-" + ab[1] + ".html",
            };
        }
        return this.vidaraPlayer(frame);
    }

    notPlayable(frame) {
        if (!frame) return "LiveCamRips non ha fornito un lettore per questo video.";
        return "Lettore LiveCamRips non supportato.";
    }

    // I due lettori usano un dizionario di parole per la configurazione.
    // Si leggono soltanto i dati, senza eseguire JavaScript proveniente dalla pagina.
    playerData(html, field) {
        var scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) || [];
        for (var script of scripts) {
            if (script.indexOf(field) < 0 || script.indexOf(".split('|')") < 0) continue;
            var m = script.match(/\}\('([\s\S]*?)',(10|36),(\d+),'([^']*)'\.split\('\|'\)/);
            if (!m) continue;
            var radix = Number(m[2]);
            var words = m[4].split("|");
            if (words.length !== Number(m[3])) continue;
            var tokens = radix === 10 ? /\b\d+\b/g : /\b[a-z0-9]+\b/g;
            return m[1].replace(tokens, function (token) {
                var n = parseInt(token, radix);
                return n < words.length && n.toString(radix) === token && words[n] ? words[n] : token;
            });
        }
        return "";
    }

    b64(str) {
        var abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        var out = "", bits = 0, val = 0;
        for (var i = 0; i < str.length && str.charAt(i) !== "="; i++) {
            val = (val << 6) | abc.indexOf(str.charAt(i));
            bits += 6;
            if (bits >= 8) {
                bits -= 8;
                out += String.fromCharCode((val >> bits) & 255);
            }
        }
        return out;
    }

    mediaUrl(value, player, parent) {
        var url = String(value || "").trim();
        if (!url) return "";
        if (url.indexOf("//") === 0) url = "https:" + url;
        if (parent && !/^https?:\/\//i.test(url)) {
            var base = parent.split(/[?#]/)[0];
            var origin = (base.match(/^https:\/\/[^/]+/) || [])[0];
            if (!origin) return "";
            url = url.charAt(0) === "/" ? origin + url : base.slice(0, base.lastIndexOf("/") + 1) + url;
        }
        var host = (url.match(/^https:\/\/([a-z0-9.-]+)\//i) || [])[1];
        if (!host || !player.cdn.test(host) || /[\s\\]/.test(url)) return "";
        return url;
    }

    source(html, player) {
        var data, m;
        if (player.name === "MixDrop") {
            data = this.playerData(html, "wurl");
            m = data.match(/MDCore\.wurl\s*=\s*"([^"]+)"/);
        } else if (player.name === "Streamcash") {
            m = html.match(/window\.__PCr\s*=\s*['"]([a-zA-Z0-9+/=]+)['"]/);
            if (!m) return "";
            try {
                return this.mediaUrl(JSON.parse(this.b64(m[1])).src, player);
            } catch (e) {
                return "";
            }
        } else {
            if (/Video is processing now|Conversion stage:/i.test(html)) {
                throw new Error(player.name + ": video in conversione. Riprova più tardi.");
            }
            if (/File is no longer available|File not found/i.test(html)) {
                throw new Error(player.name + ": il video risulta scaduto o rimosso.");
            }
            data = player.name === "Uqload" ? this.playerData(html, "sources") : html;
            // Le tracce di sottotitoli e gli annunci non sono sorgenti video.
            var sources = data.match(/\bsources\s*:\s*\[([\s\S]*?)\]/i);
            if (!sources) return "";
            var fields = /\bfile\s*:\s*["']([^"']+)["']/gi;
            var urls = [];
            while ((m = fields.exec(sources[1])) !== null) {
                urls.push(m[1]);
            }
            return this.preferredSource(urls, player);
        }
        return this.preferredSource([m && m[1]], player);
    }

    variants(master, src, player) {
        var audios = {}, out = [];
        var rows = master.split(/\r?\n/), i;
        for (i = 0; i < rows.length; i++) {
            if (rows[i].indexOf("#EXT-X-MEDIA:") !== 0 || !/TYPE=AUDIO/.test(rows[i])) continue;
            var group = (rows[i].match(/GROUP-ID="([^"]+)"/) || [])[1];
            var uri = (rows[i].match(/URI="([^"]+)"/) || [])[1];
            if (group && uri && (!audios[group] || /DEFAULT=YES/.test(rows[i]))) {
                audios[group] = this.mediaUrl(uri, player, src);
            }
        }
        for (i = 0; i < rows.length - 1; i++) {
            var info = rows[i].trim();
            if (info.indexOf("#EXT-X-STREAM-INF:") !== 0) continue;
            var next = rows[i + 1].trim();
            if (!next || next.charAt(0) === "#") continue;
            var media = this.mediaUrl(next, player, src);
            if (!media) continue;
            var audio = (info.match(/AUDIO="([^"]+)"/) || [])[1];
            out.push({
                url: media,
                height: Number((info.match(/RESOLUTION=\d+x(\d+)/) || [])[1]) || 0,
                bandwidth: Number((info.match(/\bBANDWIDTH=(\d+)/) || [])[1]) || 0,
                fps: Number((info.match(/FRAME-RATE=([\d.]+)/) || [])[1]) || 0,
                audio: audio && audios[audio],
            });
        }
        out.sort(function (a, b) {
            return b.height - a.height || b.fps - a.fps || b.bandwidth - a.bandwidth;
        });
        return out;
    }

    async getVideoList(url) {
        var path = this.local(String(url || "").split(/[?#]/)[0].replace(/\/$/, ""));
        if (!/^\/video\/\d+$/.test(path)) throw new Error("Seleziona un video di LiveCamRips.");
        var info = await this.videoPage(path);
        var player = this.player(info.frame);
        if (!player) throw new Error(this.notPlayable(info.frame));
        var src, headers;
        if (player.name === "Vidara") {
            src = await this.vidaraSource(info.frame, player);
            headers = this.getHeaders(info.frame);
        } else {
            var html = await this.request(player.embed || info.frame, this.getHeaders(), player.name);
            src = this.source(html, player);
            headers = this.getHeaders(player.origin + "/");
        }
        if (!src) throw new Error(player.name + ": nessun file MP4 o flusso HLS disponibile.");
        headers["Origin"] = player.origin;
        var pathMedia = src.split(/[?#]/)[0];
        if (/\.mp4$/i.test(pathMedia)) {
            return [{ url: src, originalUrl: src, quality: player.name + " · MP4", headers: headers }];
        }
        if (!/\.m3u8$/i.test(pathMedia)) throw new Error(player.name + ": formato video non riconosciuto.");

        // L'estensione legge solo la master. La riproduzione e le richieste dei
        // segmenti spettano al lettore nativo di Mangayomi.
        var playlist = (await this.request(src, headers, player.name)).trim();
        if (playlist.indexOf("#EXTM3U") !== 0) throw new Error(player.name + ": playlist HLS non valida.");
        var variants = this.variants(playlist, src, player);
        if (!variants.length && /#EXTINF:/.test(playlist)) {
            return [{ url: src, originalUrl: src, quality: player.name + " · HLS", headers: headers }];
        }
        if (!variants.length) throw new Error(player.name + ": nessuna qualità video disponibile.");
        var result = [], seen = {};
        for (var v of variants) {
            if (seen[v.url]) continue;
            seen[v.url] = true;
            var label = v.height ? v.height + "p" : "HLS";
            var item = { url: v.url, originalUrl: v.url, quality: label + " · " + player.name, headers: headers };
            if (v.audio) item.audios = [{ file: v.audio, label: "Audio" }];
            result.push(item);
            if (this.onTv() && player.name !== "Vidara") break;
        }
        return result;
    }

    getFilterList() {
        var options = function (pairs) {
            return pairs.map(function (p) {
                return { type_name: "SelectOption", name: p[1], value: p[0] };
            });
        };
        var initials = [["", "Usa la sezione"], ["0", "#"]];
        for (var letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") initials.push([letter, letter]);
        return [
            {
                type_name: "HeaderFilter",
                name: this.pagedProfiles() ? "Cerca un nome o #tag, oppure scegli una sezione o un’iniziale." :
                    "Ogni copertina è un profilo, anche nella ricerca e nelle sezioni. Aprila per vedere i video, aggiorna la scheda per caricarne altri. Cerca un nome o #tag, oppure scegli una sezione o un’iniziale.",
            },
            { type_name: "SelectFilter", name: "Sezione", state: 2, values: options(SECTIONS) },
            { type_name: "SelectFilter", name: "Iniziale del profilo", state: 0, values: options(initials) },
        ];
    }

    getSourcePreferences() {
        var preferences = [{
            key: ORDER_KEY,
            listPreference: {
                title: "Ordine dei video nei profili",
                summary: "Usa l’ordine scelto per tutte le pagine del profilo.",
                valueIndex: 0,
                entries: ["Più recenti prima", "Più vecchi prima", "Più visti", "Più apprezzati"],
                entryValues: ORDERS,
            },
        }, {
            key: LOAD_KEY,
            listPreference: {
                title: "Caricamento dei profili",
                summary: "Il sito accetta poche pagine alla volta. Completo attende fino a un minuto e legge circa 1.000 video, Veloce circa 190 per volta.",
                valueIndex: 0,
                entries: ["Completo", "Veloce"],
                entryValues: ["full", "fast"],
            },
        }];
        return this.pagedProfiles() ? preferences.slice(0, 1) : preferences;
    }
}
