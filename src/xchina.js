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
        "version": "1.2.2",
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
// Titoli e trame in italiano con Google Translate, se la preferenza lo consente.
const LANGUAGE_KEY = "xchina_translation";
const ITALIAN_KEY = "xchina_italian";
const ITALIAN_WAIT_KEY = "xchina_italian_retry";
const TRANSLATOR = "https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&dj=1";
const FOREIGN = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
// mpv riconosce solo data:// (con data: cercherebbe un file). L'opzione name
// viene ignorata, ma le versioni recenti pretendono .m3u8 prima della query.
const PLAYLIST_DATA = "data://application/vnd.apple.mpegurl;name=video.m3u8?;base64,";
const SECTIONS = [
    { value: "new", name: "Ultimi video", path: "/videos/new" },
    { value: "popular", name: "In evidenza sul sito", path: "/videos" },
    { value: "cn", name: "Produzioni cinesi", path: "/video-category/cn" },
    { value: "movie", name: "Film", path: "/video-category/movie" },
    { value: "jav", name: "AV giapponesi", path: "/video-category/jav" },
    { value: "ai", name: "Video IA", path: "/video-category/ai" },
    { value: "other", name: "Altri video", path: "/video-category/other" },
];
// Tag e serie pubblicati dal sito: [indirizzo, nome nei filtri e nella scheda,
// nome originale]. I nomi coincidono, così l'app abbina un genere al suo filtro.
const TAGS = [
    ["sub", "Sottotitoli in cinese", "中文字幕"],
    ["reduced", "Mosaico rimosso", "马赛克破解"],
    ["leak", "Versione senza mosaico", "无码流出"],
    ["vertical", "Video verticali", "竖屏"],
];
const SERIES = [
    ["21", "Madou Media", "麻豆传媒"], ["20", "Tangxin Vlog", "糖心Vlog"], ["70", "Mitao Media", "蜜桃传媒"],
    ["133", "Xingkong Media", "星空传媒"], ["8", "Banana Video", "香蕉视频"], ["120", "Tianmei Media", "天美传媒"],
    ["33", "Guodong Media", "果冻传媒"], ["18", "Xingba", "杏吧"], ["42", "Jingdong Pictures", "精东影业"],
    ["62", "Servizi di modelle", "模特私拍"], ["78", "Aidou Media", "爱豆传媒"], ["95", "Xingshijie", "性视界"],
    ["60", "ED Mosaic", ""], ["55", "PANS", ""], ["58", "Daxiang Media", "大象传媒"], ["122", "Koukou Media", "扣扣传媒"],
    ["195", "SA International", "SA国际传媒"], ["44", "Balli", "热舞"], ["54", "Dirette", "直播"], ["15", "Faphouse", ""],
    ["128", "Douyin 18+", "抖阴"], ["218", "Hulu Pictures", "葫芦影业"], ["171", "Utopia", "乌托邦"],
    ["292", "Aishen Media", "爱神传媒"], ["99", "Lebo Media", "乐播传媒"], ["38", "JVID", ""],
    ["5", "AV senza censura", "无码"], ["4", "AV con censura", "有码"],
    ["61", "Film in cinese", "华语"], ["118", "Occidentali", "欧美"], ["137", "Coreani", "韩国"], ["156", "Giapponesi", "日本"],
    ["107", "Videoclip e musical", "MV & 音乐剧"], ["169", "Serie brevi", "短剧"],
];
const ORDERS = [["", "Più recenti"], ["read", "Più visti"], ["comment", "Più commentati"], ["length", "Più lunghi"]];
// Voci della scheda del sito da riportare in italiano, nell'ordine di lettura.
const FACTS = [["片商", "Studio"], ["导演", "Regia"], ["番号", "Codice"], ["原名", "Titolo originale"]];
// Mai in elenco: titoli o serie che richiamano minori.
const MINORS = new RegExp([
    "萝莉|蘿莉|幼女|幼齿|幼齒|未成年|正太|小学生|小學生|中学生|中學生|初中生|高中生|国中生|國中生|高校生|女子高生|女子校生",
    "[初高][一二三](?:女|妹|学生|學生)|[嫩幼稚]\\S{0,2}(?:学生|學生)|\\bloli(?:ta|con)?\\b",
    "(?:^|\\D)1[0-7]\\s*[岁歲]|(?:^|[^二三四五六七八九])十[一二三四五六七]?[岁歲]",
].join("|"), "i");
// Serie di riprese diffuse o girate senza consenso: nessuna scorciatoia.
const NO_CONSENT = /门事件|素人泄露|探花/;
// Mai in elenco neppure i titoli di riprese nascoste, sottratte o ritoccate con l'IA.
const STOLEN = /偷拍|盗摄|盜攝|针孔|針孔|换脸|換臉|AI\s*(?:脱衣|脫衣|魔改)|泄露|洩露|泄密|洩密|不雅|(?:私密|私拍|视频|視頻|影片|照片|手机|手機)\S{0,4}流出|门事件|門事件|迷奸|迷姦/i;

// Le tre classifiche hanno lunghezze diverse. L'ordine per visualizzazioni
// è quello dei collegamenti «观看最多» di ogni categoria, non quello dei recenti.
function charts(sort) {
    return SECTIONS.filter(function (section) {
        return ["cn", "movie", "other"].indexOf(section.value) >= 0;
    }).map(function (section) {
        return { value: section.value, path: section.path, sort: sort, chart: true };
    });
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
        this._pending = {};
        this._queue = Promise.resolve();
        this._paused = 0;
        this._last = null;
        this._chartSizes = {};
        this._opening = {};
        this._italian = null;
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
            if (!this.isTV && !this.hasApi("webview")) message += " Verifica la pagina originale in Webview.";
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
            if (this.browserCheck(failure, status, detail)) throw this.verification(url);
            if (/timed?\s*out|ETIMEDOUT|-1001\b/i.test(detail)) throw new Error("XChina: tempo di attesa scaduto. Riprova.");
            throw this.errorFor(status, failure);
        }
        var code = Number(response && (response.statusCode || response.status)) || 0;
        if (code === 429) throw this.errorFor(code, response);
        var body = typeof response === "string" ? response : response && response.body;
        if (this.browserCheck(response, code, "")) throw this.verification(url);
        if (typeof body === "string" && /^\s*</.test(body) && /<title\b[^>]*>\s*Verify your age\s*<\/title>/i.test(body.slice(0, 2000))) {
            throw new Error("XChina: il sito richiede la verifica dell’età. Completala sul sito ufficiale.");
        }
        if (code >= 300) throw this.errorFor(code, response);
        if (typeof body !== "string" || !body.trim()) throw new Error("XChina: risposta vuota.");
        return body;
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

    verification(url) {
        if (this.isTV || (typeof mangayomi !== "undefined" && mangayomi && /^(tizen|webos)$/i.test(mangayomi.os || ""))) {
            return new Error("XChina: il sito richiede una verifica nel browser, non disponibile su questa TV.");
        }
        if (url && url.indexOf(BASE + "/") !== 0) return new Error("XChina: verifica richiesta dal servizio esterno.");
        if (this.hasApi("webview") && this.hasApi("browserVerification", 139)) {
            return new Error("NEEDS_USER_VERIFICATION " + BASE + "/ XChina: completa la verifica del sito.");
        }
        if (this.hasApi("webview")) return new Error("XChina: completa la verifica del sito dalla notifica dell’app, se presente, poi riprova.");
        return new Error("XChina: completa la verifica nel browser del sito e riprova.");
    }

    async waitFor(operation, step, limit) {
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
                }, limit || 18000);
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

    // Traduzioni già ottenute, dal testo del sito all'italiano. L'app riconosce una
    // scheda dal nome: elenco e scheda devono usare la stessa traduzione.
    translations() {
        if (!this._italian) {
            try {
                this._italian = new Map(JSON.parse(new SharedPreferences().getString(ITALIAN_KEY, "") || "[]"));
            } catch (e) {
                this._italian = new Map();
            }
        }
        return this._italian;
    }

    // Maschera solo i nomi espliciti della scheda e con confini di parola:
    // una parte di una parola cinese o coreana non è per forza un nome.
    translationLine(text, names, known) {
        if (!text || /[a-z]+:[:/]|www\.|magnet:|@|#video=|\bdata:|QZX\d+XZQ/i.test(text)) return null;
        var line = text, keep = [];
        for (var name of names || []) {
            if (typeof name !== "string" || !name || name.length > 100 || line.indexOf(name) < 0) continue;
            var literal = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            var gap = "[^a-zA-Z0-9_\\u3040-\\u30ff\\u3400-\\u9fff\\uac00-\\ud7af]";
            line = line.replace(new RegExp("(^|" + gap + ")" + literal + "(?=$|" + gap + ")", "g"), function (_, prefix) {
                return prefix + "QZX" + keep.push(name) + "XZQ";
            });
        }
        if (known.has(text)) {
            var previous = known.get(text);
            if (typeof previous === "string" && keep.every(function (word) { return previous.indexOf(word) >= 0; })) return null;
            known.delete(text);
        }
        if (keep.length && !/[a-zA-Z\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(line.replace(/QZX\d+XZQ/g, ""))) return null;
        return { line: line, keep: keep };
    }

    restoreNames(value, plan) {
        // Non mostrare mai un segnaposto se il servizio lo perde o lo duplica.
        if (!plan || !value || /<[^>]+>|[a-z]+:\/\/|magnet:/i.test(value)) return "";
        var found = new Set(), invalid = false;
        var restored = value.replace(/QZX(\d+)XZQ/gi, function (_, id) {
            var index = Number(id) - 1;
            if (!plan.keep[index] || found.has(index)) invalid = true;
            found.add(index);
            return plan.keep[index] || "";
        });
        return invalid || found.size !== plan.keep.length ? "" : restored;
    }

    // Il dizionario di traduzione contiene anche trame e note: per la ricerca
    // indicizza separatamente solo titoli e tag effettivamente visualizzati.
    titleIndex() {
        if (!this._titles) {
            try {
                this._titles = new Map(JSON.parse(new SharedPreferences().getString(ITALIAN_KEY + "_titles", "[]")));
            } catch (e) {
                this._titles = new Map();
            }
        }
        return this._titles;
    }

    rememberTitles(entries) {
        var index = this.titleIndex(), changed = false;
        for (var entry of entries) {
            var shown = entry[0], raw = entry[1];
            if (!shown || !raw || shown === raw || shown.length > 460 || raw.length > 360 ||
                /(?:https?:|www\.|magnet:|@|\n)/i.test(shown + raw)) continue;
            var key = shown.trim().replace(/\s+/g, " ").toLowerCase();
            if (index.get(key) === raw) continue;
            index.delete(key);
            index.set(key, raw);
            changed = true;
        }
        if (!changed) return;
        while (index.size > 1000) index.delete(index.keys().next().value);
        try { new SharedPreferences().setString(ITALIAN_KEY + "_titles", JSON.stringify(Array.from(index))); } catch (e) {}
    }

    translates() {
        // Se la preferenza non si legge, la scelta non è nota: nessun invio.
        try {
            return new SharedPreferences().get(LANGUAGE_KEY) !== "zh";
        } catch (e) {
            return false;
        }
    }

    // Una sola richiesta per i testi che mancano. A Google vanno solo titoli e trame
    // pubblicati dal sito, mai ricerche, indirizzi o dati del lettore.
    async translate(texts, names) {
        if (!this.translates()) return new Map();
        var known = this.translations(), prefs = new SharedPreferences(), missing = [], lines = [], size = 0;
        var plans = new Map();
        for (var text of texts) {
            if (!text || !FOREIGN.test(text) || plans.has(text)) continue;
            var plan = this.translationLine(text, names, known);
            if (!plan) continue;
            plans.set(text, plan);
            var line = "[" + (missing.length + 1) + "] " + this.phrase(plan.line);
            if (missing.length >= 150 || size + line.length > 7000) continue;
            missing.push(text);
            lines.push(line);
            size += line.length + 1;
        }
        if (!lines.length || Number(prefs.getString(ITALIAN_WAIT_KEY, "")) > Date.now()) return known;
        var rows;
        try {
            var client = new Client({ followRedirects: false, maxRedirects: 0, connectTimeout: 3, timeout: 8 });
            var headers = { "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" };
            var body = "sl=zh-CN&tl=it&q=" + encodeURIComponent(lines.join("\n"));
            var response = await this.waitFor(client.post(TRANSLATOR, headers, body), "la traduzione", 8000);
            if (Number(response.statusCode) !== 200) throw new Error("HTTP " + response.statusCode);
            rows = JSON.parse(response.body).sentences.map(function (row) { return row.trans || ""; }).join("").trim().split(/\r?\n/);
        } catch (e) {
            // Restano i testi del sito. La pausa evita di rallentare ogni pagina e,
            // dopo un limite di Google, di prolungarne il blocco.
            var limited = /\b(?:302|403|429)\b/.test(String(e && e.message || ""));
            prefs.setString(ITALIAN_WAIT_KEY, String(Date.now() + (limited ? 900000 : 120000)));
            return known;
        }
        var pairs = this.pair(rows, missing), used = new Set(known.values());
        for (var pair of pairs) {
            var restored = this.restoreNames(pair[1], plans.get(pair[0]));
            if (!restored) continue;
            // Titoli distinti con la stessa traduzione devono restare ricercabili.
            var value = used.has(restored) ? restored + " (" + pair[0] + ")" : restored;
            used.add(value);
            known.set(pair[0], value);
        }
        if (pairs.length) prefs.setString(ITALIAN_KEY, JSON.stringify(Array.from(known).slice(-1000)));
        return known;
    }

    // Una riga per il traduttore. Gli spazi fra ideogrammi separano frasi: senza
    // punteggiatura Google unisce più titoli e a volte non ne traduce nessuno.
    phrase(text) {
        var line = text.replace(/\s+/g, " ").trim()
            .replace(/([\u3040-\u30ff\u3400-\u9fff）】』」》]) (?=[\u3040-\u30ff\u3400-\u9fff（【『「《])/g, "$1，")
            // In cinese è l'università, ma Google la rende con «liceo».
            .replace(/高校/g, "大学");
        return /[.。!！?？…~]$/.test(line) ? line : line + "。";
    }

    // Abbina le righe tradotte ai testi. Un numero fuori posto annulla tutto, perché
    // un titolo finirebbe su un altro video; se ne manca qualcuno basta la posizione.
    pair(rows, texts) {
        var pairs = [], numbered = 0;
        if (rows.length !== texts.length) return pairs;
        for (var i = 0; i < rows.length; i++) {
            var row = /^\s*(?:[\[【]\s*(\d+)\s*[\]】])?\s*(.*)$/.exec(rows[i].replace(/\u200b/g, ""));
            if (row[1] && Number(row[1]) !== i + 1) return [];
            if (row[1]) numbered++;
            var value = row[1] ? row[2] : row[2].replace(new RegExp("^" + (i + 1) + "[.)]\\s*"), "");
            // Il punto finale lo ha aggiunto phrase().
            if (!/[.。!！?？…~]\s*$/.test(texts[i])) value = value.replace(/\s*[.。]\s*$/, "");
            var left = value.match(/[\u3400-\u9fff\uac00-\ud7af]/g), before = texts[i].match(/[\u3400-\u9fff\uac00-\ud7af]/g);
            // Una riga rimasta in cinese non è una traduzione: non va ricordata.
            if (value.trim() && (left || []).length <= (before || []).length / 2) pairs.push([texts[i], value.trim()]);
        }
        return rows.length === 1 || numbered * 2 >= rows.length ? pairs : [];
    }

    async inItalian(rows) {
        var names = [], titles = [];
        for (var row of rows.list) {
            if (row.author) names.push(row.author);
            if (row.artist) names.push(row.artist);
        }
        var italian = await this.translate(rows.list.map(function (row) { return row.name; }), names);
        for (var row of rows.list) {
            var original = row.name;
            row.name = italian.get(original) || original;
            if (row.name !== original) titles.push([row.name, original]);
        }
        if (titles.length) this.rememberTitles(titles);
        return rows;
    }

    original(text) {
        if (!text || this.translations().has(text)) return text;
        var key = text.trim().replace(/\s+/g, " ").toLowerCase();
        return this.titleIndex().get(key) || text;
    }

    path(section, query, page) {
        if (query) return "/search?q=" + encodeURIComponent(query) + "&type=video" + (page > 1 ? "&page=" + page : "");
        return section.path + (page > 1 ? "/" + page : "") + (section.sort ? "?sort=" + section.sort : "");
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
            // La prima etichetta sulla copertina è la serie o la categoria.
            var words = name + " " + this.text(a.selectFirst("span.cover-pill"));
            if (!name || MINORS.test(words) || STOLEN.test(words)) continue;
            var image = this.picture(this.attr(img, "src"));
            list.push({ name: name, link: BASE + href, imageUrl: image });
            seen[href] = true;
        }
        if (!list.length && !query && page === 1) throw new Error("XChina: nessuna scheda video riconosciuta.");
        var more = !!list.length && !featured && this.hasNext(doc, section, query, page);
        if (section.chart) {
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

    // Mangayomi può ricreare l'estensione a ogni pagina. Qui salva solo il numero
    // di pagine pubblicato dal sito, non URL o cronologia dell'utente.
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

    filteredList(filters) {
        return this.hasApi("filtersOnLists", 135) && Array.isArray(filters) && filters.some(function (item) {
            return item && item.type_name === "SelectFilter" && Number(item.state) > 0;
        });
    }

    async getPopular(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        return this.inItalian(await this.ranking(page, "read"));
    }

    async ranking(page, sort) {
        // Alterna una pagina intera per sezione: Cina, film, altri video.
        // Quando una classifica si esaurisce, proseguono le restanti senza salti.
        var offset = Math.max(1, Math.floor(Number(page) || 1)) - 1;
        var active = charts(sort), round = 1;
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

    async getLatestUpdates(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        return this.inItalian(await this.listing(page, SECTIONS[0], ""));
    }

    // Pagina del sito per un filtro: una sezione, una serie oppure un tag.
    place(kind, value) {
        if (kind === "tag" && TAGS.some(function (t) { return t[0] === value; })) {
            return { value: value, path: "/video-tag/" + value, sorted: true };
        }
        if (kind === "series" && SERIES.some(function (s) { return s[0] === value; })) {
            return { value: value, path: "/video-series/" + value, sorted: true };
        }
        var section = kind === "section" && SECTIONS.find(function (s) { return s.value === value; });
        if (!section) return null;
        return { value: section.value, path: section.path, sorted: section.path.indexOf("/video-category/") === 0 };
    }

    // Toccando un genere alcune versioni dell'app cercano il suo nome.
    placeNamed(text) {
        var name = String(text || "").trim().toLowerCase();
        if (!name) return null;
        for (var group of [["tag", TAGS], ["series", SERIES]]) {
            for (var entry of group[1]) {
                if (entry[1].toLowerCase() === name || entry[2].toLowerCase() === name) return this.place(group[0], entry[0]);
            }
        }
        var section = SECTIONS.find(function (s) { return s.name.toLowerCase() === name; });
        return section ? this.place("section", section.value) : null;
    }

    async search(query, page, filters) {
        return this.inItalian(await this.find(query, page, filters));
    }

    async find(query, page, filters) {
        var chosen = {};
        for (var f of filters || []) {
            if (!f || f.type_name !== "SelectFilter" || !f.values) continue;
            var option = f.values[f.state];
            if (option && option.value) chosen[f.name] = option.value;
        }
        query = String(query || "").trim();
        var target = query ? this.placeNamed(query) : this.place("tag", chosen["Tag"]) ||
            this.place("series", chosen["Serie e studi"]) || this.place("section", chosen["Sezione"]) || this.place("section", "new");
        if (!target) return this.listing(page, SECTIONS[0], this.original(query));
        var sort = ORDERS.some(function (o) { return o[0] === chosen["Ordine"]; }) ? chosen["Ordine"] : "";
        // «Ultimi video» non ha un ordine proprio sul sito: usa le classifiche.
        if (sort && target.value === "new") return this.ranking(page, sort);
        if (sort && target.sorted) target.sort = sort;
        return this.listing(page, target, "");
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

    // Categoria, serie e tag della scheda, con gli stessi nomi dei filtri.
    placement(doc) {
        var facts = {}, terms = doc.select("main dl dt"), values = doc.select("main dl dd");
        for (var i = 0; i < terms.length && i < values.length; i++) facts[this.text(terms[i])] = values[i];
        var self = this, result = { facts: facts, kinds: [], tags: [], series: "" };
        var name = function (anchor) {
            var match = /^\/video-(category|series|tag)\/([a-z0-9]+)$/.exec(self.relative(self.attr(anchor, "href")));
            var site = self.text(anchor);
            if (!match || !site || MINORS.test(site) || NO_CONSENT.test(site)) return null;
            var known = match[1] === "category" ? SECTIONS.find(function (s) { return s.value === match[2]; }) :
                (match[1] === "tag" ? TAGS : SERIES).find(function (e) { return e[0] === match[2]; });
            return { kind: match[1], name: known ? known.name || known[1] : site };
        };
        for (var anchor of facts["系列"] ? facts["系列"].select("a[href]") : []) {
            var found = name(anchor);
            if (!found) continue;
            result.kinds.push(found.name);
            if (found.kind === "series") result.series = found.name;
        }
        for (var link of doc.select('main a[href*="/video-tag/"]')) {
            var tag = name(link);
            if (tag && result.tags.indexOf(tag.name) < 0) result.tags.push(tag.name);
        }
        return result;
    }

    day(value) {
        var match = /^(\d{4})-(\d\d)-(\d\d)/.exec(value || "");
        return match ? match[3] + "/" + match[2] + "/" + match[1] : "";
    }

    facts(html, doc, data, place, cast, duration, code) {
        var lines = [];
        if (place.kinds.length) lines.push("Categoria: " + place.kinds.join(" › "));
        if (place.tags.length && !this.hasApi("episodes")) lines.push("Tag: " + place.tags.join(", "));
        if (cast.length) lines.push("Interpreti: " + cast.join(", "));
        for (var fact of FACTS) {
            var value = this.text(place.facts[fact[0]]) || (fact[1] === "Codice" ? code : "");
            if (value) lines.push(fact[1] + ": " + value);
        }
        if (duration && !this.hasApi("episodes")) lines.push("Durata: " + duration);
        // Sotto il titolo, per i film e gli AV, c'è anche la data di uscita.
        var head = /<\/h1>([\s\S]{0,900}?)<\/div>/.exec(html);
        var release = this.day((/\b\d{4}-\d\d-\d\d\b/.exec(head ? head[1].replace(/<[^>]*>/g, " ") : "") || [])[0]);
        var published = this.day(data.uploadDate);
        if (release && release !== published) lines.push("Uscita: " + release);
        if (published) lines.push("Pubblicato: " + published);
        var comments = parseInt(this.text(doc.selectFirst('main a[href="#comments"]')), 10);
        if (comments > 0) lines.push("Commenti: " + comments);
        return lines.join("\n");
    }

    // Spesso il sito riempie la descrizione con un testo automatico: non è una
    // trama e ripete i dati della scheda. I commenti degli utenti non si leggono.
    plot(data) {
        var text = typeof data.description === "string" ? data.description.trim() : "";
        return text === data.name.trim() || text.indexOf("高清在线观看") >= 0 ? "" : text;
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
            if (this.hasApi("episodes")) {
                episode.name = "Guarda";
                if (duration) episode.duration = duration;
            }
            if (this.hasApi("stableEpisodeIds")) episode.id = "xc:" + id;
            if (published > 0) episode.dateUpload = String(published);
            chapters.push(episode);
        }
        var cast = [];
        for (var person of Array.isArray(data.actor) ? data.actor : []) {
            var actor = person && typeof person.name === "string" ? person.name.trim() : "";
            if (actor && cast.indexOf(actor) < 0) cast.push(actor);
        }
        // Negli elenchi il codice degli AV sta sulla copertina, non nel titolo: con lo
        // stesso nome l'app riconosce la scheda già aperta o salvata.
        var name = data.name.trim(), code = this.text(doc.selectFirst("main h1 span"));
        if (code && name.indexOf(code + " ") === 0) name = name.slice(code.length).trim();
        else code = "";
        var place = this.placement(doc);
        var genre = place.kinds.concat(place.tags, cast).filter(function (name, i, all) { return name && all.indexOf(name) === i; });
        var detail = {
            name: name, link: link, imageUrl: image, author: this.text(place.facts["片商"]) || place.series || "XChina", artist: cast.join(", "),
            genre: genre.length ? genre : ["XChina"], status: 1, chapters: chapters,
        };
        this._last = {
            url: link, until: Date.now() + 30000, detail: detail, master: master,
            names: cast.concat([detail.author, this.text(place.facts["导演"])]).filter(Boolean),
            facts: this.facts(html, doc, data, place, cast, duration, code), plot: this.plot(data),
        };
        return this._last;
    }

    async getDetail(url) {
        // Solo la scheda passa dal traduttore: la riproduzione legge info().
        var page = await this.info(url), raw = page.detail;
        var names = page.names || [raw.author].concat(String(raw.artist || "").split(", "));
        var italian = await this.translate([raw.name, page.plot], names);
        var name = italian.get(raw.name) || raw.name, plot = italian.get(page.plot) || page.plot;
        if (name !== raw.name) this.rememberTitles([[name, raw.name]]);
        var notes = [page.facts, plot && "Trama: " + plot];
        if (!page.master) notes.unshift("La pagina non espone una sorgente HLS compatibile.");
        if (name !== raw.name) notes.push("Titolo sul sito: " + raw.name);
        else if (FOREIGN.test(name) && this.translates() && names.indexOf(name) < 0) {
            notes.push("Traduzione non disponibile ora. Aggiorna la scheda più tardi.");
        }
        if (!this.isTV && !this.hasApi("webview")) notes.push(page.master ? "Se il video non parte, apri Webview nella scheda per usare il lettore del sito." :
            "Apri Webview nella scheda per consultare la pagina originale.");
        return Object.assign({}, raw, { name: name, description: notes.filter(Boolean).join("\n\n") });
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
        var help = this.hasApi("webview") ? "" : " Verifica la pagina in Webview.";
        var error = new Error("XChina: accesso negato " + resource + " (HTTP " + status + ")." + help);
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
        var select = function (name, options) {
            return {
                type_name: "SelectFilter", name: name, state: 0,
                values: options.map(function (o) { return { type_name: "SelectOption", name: o[1], value: o[0] }; }),
            };
        };
        return [
            { type_name: "HeaderFilter", name: "Il sito non combina i filtri: vale il tag, poi la serie, poi la sezione. Le parole cercate si applicano all’intero catalogo video." },
            select("Sezione", SECTIONS.map(function (s) { return [s.value, s.name]; })),
            select("Serie e studi", [["", "Tutte"]].concat(SERIES)),
            select("Tag", [["", "Tutti"]].concat(TAGS)),
            select("Ordine", ORDERS),
        ];
    }

    getSourcePreferences() {
        return [{
            key: LANGUAGE_KEY,
            listPreference: {
                title: "Traduzione in italiano",
                summary: "Titoli e trame passano da Google Translate, che riceve quel testo. Le ricerche non vengono inviate. Dopo una modifica aggiorna la pagina.",
                valueIndex: 0,
                entries: ["Italiano · Google Translate", "Cinese originale"],
                entryValues: ["google", "zh"],
            },
        }];
    }
}

/*
# Aggiornamento 1.0.2

Il video non partiva perché il sito nega la chiave AES-128 (HTTP 403) al servizio HLS integrato e al lettore dell’app, che restano in caricamento senza mostrare l’errore. La rilascia invece al client dell’estensione, `new Client()`, con le stesse intestazioni e senza cookie.

- Su telefono e computer l’estensione legge master, variante e chiave e consegna al lettore una playlist completa come `data://`. Il lettore chiede solo i segmenti. `createHlsProxyUrl` non viene più usato. Su Tizen non cambia nulla.
- L’indirizzo deve iniziare con `data://`, altrimenti mpv cerca un file, e avere `.m3u8` prima del punto interrogativo, altrimenti le versioni recenti di FFmpeg non riconoscono la playlist.
- Provato su PC con la libreria di rete e il libmpv originali di Mangayomi 1.0.0-rc e con mpv 0.36 e FFmpeg 6.0, le versioni della libreria iOS: avvio, oltre 30 secondi, audio, salto e riapertura. Sull’iPhone il video parte, confermato da Adam con la 1.0.2.
- Dalla 1.1.0 ci sono, su sua richiesta, tutte le categorie, le serie, i tag e gli ordini del sito, e la descrizione usa i dati della scheda. Restano fuori le serie e i titoli che richiamano minori o riprese senza consenso.
- Sempre dalla 1.1.0 titoli e trame sono in italiano. Passano da Google Translate con una richiesta per pagina, poi restano salvati sul dispositivo. Dalle preferenze dell’estensione si torna al cinese. La riproduzione non aspetta mai il traduttore.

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
