const mangayomiSources = [
    {
        "name": "Asian",
        "lang": "it",
        "baseUrl": "https://koreanpornmovie.com",
        "apiUrl": "https://tpb-adult-addon.click",
        "iconUrl": "https://koreanpornmovie.com/wp-content/uploads/2020/01/cropped-koreanpornmovie-favicon-192x192.png",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.3.1",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/asian.js",
    },
];

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const API = "https://tpb-adult-addon.click";
const SERVER_KEY = "asian_stremio_local";
const FORUM = { key: "98t", name: "98T · Cina", base: API };
const DIRECT = [
    { key: "kbj", name: "Korean BJ", base: "https://kbjclub.club", popular: "most-viewed" },
    { key: "cams", name: "Asian Cams", base: "https://tubeasiancams.com", popular: "popular" },
    { key: "kpm", name: "Film coreani", base: "https://koreanpornmovie.com" },
];
const KBJ_EMBED = /^https:\/\/31cek\.xyz\/embed\/kbj\.php\?[^\s#]+$/i;
const KBJ_NON_COMPATIBILE = "Korean BJ: il sito usa un lettore non compatibile con Mangayomi per questa scheda.";
const KORZ = { key: "korz", name: "Korz · Taiwan", base: "https://korz.one", popular: true };
const KORZ_HLS = /^https:\/\/vz-959f8e2a-389\.b-cdn\.net\/[a-f0-9-]{36}\/(?:\d+p\/)?[^\s\\/?#]+\.m3u8$/i;
const SIFANG = { key: "sifang", name: "SifangKTV · Cina", base: "https://sfktv66.com", popular: true };
const SIFANG_POST = /^https:\/\/sfktv66\.com\/archives\/([1-9]\d{0,14})\/$/;
const SIFANG_HLS = /^https:\/\/op\.orwebn\.cn\/[^\s\\?#]+\.m3u8(?:\?[^\s\\#]*)?$/i;
const KORZ_PAGE = 12;
const FORUM_PAGE = 20;

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client();
        this._pending = {};
        this._queue = Promise.resolve();
        this._paused = {};
        this._ends = {};
        this._korz = {};
        this._sifang = null;
        this._last = null;
    }

    get supportsLatest() {
        return true;
    }

    getHeaders(referer) {
        // Il browser della TV imposta da sé User-Agent e Referer.
        if (typeof Mly !== "undefined" && Mly && Mly.runtime) return {};
        var headers = { "User-Agent": UA };
        if (referer) headers["Referer"] = referer;
        return headers;
    }

    text(node) {
        return String(node && node.text || "").replace(/\s+/g, " ").trim();
    }

    attr(node, name) {
        return String(node && node.attr(name) || "").trim();
    }

    // L'elenco 98T generale comprende anche altre sezioni: non lo interroghiamo.
    // Scarta le etichette JAV esplicite anche nei titoli e nei tag dei siti diretti.
    jav(value) {
        return /(?:^|[^a-z0-9])(?:jav(?:$|[^a-z])|fc2[\s_-]*ppv|(?:japan(?:ese)?|jpn)[\s_-]+(?:av|porn|adult))|(?:日本|日系)\s*(?:AV|成人|無碼|无码|有碼|有码|A片)/i.test(String(value || ""));
    }

    errorFor(site, status, response) {
        var message = site.name + ": connessione non riuscita.";
        if (status === 429) {
            var headers = response && response.headers || {};
            var retry = String(headers["retry-after"] || headers["Retry-After"] || "");
            var until = /^\d+$/.test(retry) ? Date.now() + Number(retry) * 1000 : Date.parse(retry);
            if (!(until > Date.now())) until = Date.now() + 60000;
            this._paused[site.key] = until;
            try {
                new SharedPreferences().setString("asian_retry_" + site.key, String(until));
            } catch (e) {}
            message = site.name + ": troppe richieste (HTTP 429). Attendi e riprova.";
        } else if (status === 403 || status === 401) {
            message = site.name + ": accesso negato (HTTP " + status + ").";
        } else if (status === 404 || status === 410) {
            message = site.name + ": contenuto non disponibile (HTTP " + status + ").";
        } else if (status) {
            message = site.name + ": risposta HTTP " + status + ".";
        }
        var error = new Error(message);
        error.status = status;
        return error;
    }

    async read(site, url, headers, payload) {
        var until = this._paused[site.key] || 0;
        try {
            var saved = new SharedPreferences().getString("asian_retry_" + site.key, "");
            until = Math.max(until, Number(saved) || 0);
        } catch (e) {}
        if (until > Date.now()) {
            throw new Error(site.name + ": limite HTTP 429. Riprova tra " + Math.ceil((until - Date.now()) / 1000) + " s.");
        }
        var res;
        try {
            res = payload == null
                ? await this.client.get(url, headers)
                : await this.client.post(url, headers, payload);
        } catch (e) {
            var response = e && (e.response || e);
            var status = Number(response && (response.statusCode || response.status)) || 0;
            if (!status && /\b429\b/.test(String(e && e.message || ""))) status = 429;
            throw this.errorFor(site, status, response);
        }
        var code = Number(res && (res.statusCode || res.status)) || 0;
        if (code >= 300) throw this.errorFor(site, code, res);
        var body = typeof res === "string" ? res : res && res.body;
        if (body && typeof body === "object") return JSON.stringify(body);
        if (typeof body !== "string" || !body.trim()) throw new Error(site.name + ": risposta vuota.");
        if (/<title[^>]*>\s*(?:Just a moment|Attention Required|Verify your age|Age verification)/i.test(body)) {
            throw new Error(site.name + ": il sito richiede una verifica nel browser.");
        }
        return body;
    }

    // Richieste sequenziali. Una scheda aperta due volte non raddoppia il traffico.
    async request(site, url, headers, payload) {
        // Il client codifica il corpo JSON. Qui lo serializziamo solo per distinguere
        // le richieste dirette allo stesso indirizzo con pagine o filtri diversi.
        var key = payload == null ? "GET " + url : "POST " + url + "\n" + JSON.stringify(payload);
        if (this._pending[key]) return this._pending[key];
        var self = this;
        var task = this._queue.then(function () {
            return self.read(site, url, headers, payload);
        });
        this._pending[key] = task;
        this._queue = task.then(function () {}, function () {});
        try {
            return await task;
        } finally {
            delete this._pending[key];
        }
    }

    async json(site, url, payload) {
        var headers = this.getHeaders(site === KORZ ? KORZ.base + "/" : "");
        if (site === KORZ && headers.Referer) headers["Origin"] = KORZ.base;
        headers["Accept"] = "application/json";
        if (payload != null) headers["Content-Type"] = "application/json";
        var body = await this.request(site, url, headers, payload);
        try {
            return JSON.parse(body);
        } catch (e) {
            throw new Error(site.name + ": risposta JSON non valida.");
        }
    }

    async html(site, url) {
        var headers = this.getHeaders(site.base + "/");
        headers["Accept"] = "text/html,application/xhtml+xml";
        return this.request(site, url, headers);
    }

    main(html, site) {
        // Il menu laterale di Asian Cams contiene migliaia di collegamenti.
        // Isolare il corpo evita anche i suggerimenti estranei alla ricerca.
        var start = html.search(/<main\b/i);
        var end = html.indexOf("</main>", start);
        if (start < 0 || end < start) throw new Error(site.name + ": pagina non riconosciuta.");
        return html.slice(start, end + 7);
    }

    absolute(site, value) {
        var url = String(value || "").trim();
        if (/^\/(?!\/)/.test(url)) url = site.base + url;
        if (url.indexOf(site.base + "/") !== 0 || /[\\\s#]|\/\.\.?(?:\/|$)/.test(url)) return "";
        return url;
    }

    videoSite(url) {
        for (var site of DIRECT) {
            var full = this.absolute(site, url);
            if (!full) continue;
            var path = full.slice(site.base.length);
            if (/%(?:2e|2f|5c|00)/i.test(path)) continue;
            var pattern = site.key === "kpm" ? /^\/[^/?#]+\/?$/ : /^\/video\/[^/?#]+\/?$/;
            if (pattern.test(path)) return site;
        }
        return null;
    }

    originOf(input) {
        var url = String(input || "").trim();
        // Mangayomi può togliere il dominio della fonte principale dalla scheda.
        if (/^\/(?!\/)/.test(url)) url = mangayomiSources[0].baseUrl + url;
        return url;
    }

    catalogDate(value) {
        // Usa il giorno pubblicato dal sito, non il fuso orario del dispositivo.
        var match = /^(\d{4})-(\d\d)-(\d\d)$/.exec(value) || /^(\d{4})年(\d{1,2})月(\d{1,2})日$/.exec(value);
        if (!match) return "";
        var year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
        var date = new Date(Date.UTC(year, month - 1, day));
        if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return "";
        return ("0" + day).slice(-2) + "/" + ("0" + month).slice(-2) + "/" + year;
    }

    catalogCard(site, item, mixed) {
        // Le griglie mostrano il nome, ma non il dominio. Non modificare l'oggetto
        // in cache: la stessa voce può riapparire nel filtro di una sola fonte.
        var name = item.name || "";
        if (mixed) {
            var tag = "[" + site.name.split(" · ")[0] + "]";
            if (name.indexOf(tag) !== 0) name = tag + " " + name;
        } else if (site === FORUM) {
            name = "98T · " + name;
        }
        // Korz include già il nome dell'autore all'inizio del titolo.
        if (item.author && site === SIFANG && item.name.toLowerCase().indexOf(item.author.toLowerCase()) < 0) {
            name += " · " + item.author;
        }
        if (item.published) name += " · " + item.published;
        var card = { name: name, link: item.link, imageUrl: item.imageUrl || "" };
        if (item.author) card.author = item.author;
        return card;
    }

    async directList(site, page, query, popular) {
        var path = page === 1 ? "/" : "/page/" + page + "/";
        path += query ? "?s=" + encodeURIComponent(query) : "?filter=" + (popular ? site.popular : "latest");
        var body = await this.html(site, site.base + path);
        var doc = new Document(this.main(body, site));
        // In assenza di risultati il sito mostra video casuali con le stesse
        // classi delle schede normali. Non inserirli nella ricerca, anche mista.
        if (query && doc.select(".notfound-videos").length) return { list: [], hasNextPage: false };
        var list = [], seen = {};
        var cards = doc.select("article.loop-video");
        for (var card of cards) {
            var anchor = card.selectFirst("a[href]");
            var link = this.absolute(site, this.attr(anchor, "href"));
            if (!link || seen[link] || this.videoSite(link) !== site) continue;
            var name = this.attr(anchor, "title") || this.text(card.selectFirst(".entry-header span"));
            if (!name || this.jav(name + " " + link + " " + this.attr(card, "class"))) continue;
            var img = card.selectFirst("img");
            var photo = this.absolute(site, this.attr(img, "data-src") || this.attr(img, "src"));
            seen[link] = true;
            list.push({ name: name, link: link, imageUrl: photo });
        }
        if (!cards.length && page === 1 && !query) throw new Error(site.name + ": elenco dei video non disponibile.");
        var prefix = site.base + "/page/" + (page + 1) + "/";
        var more = false;
        for (var anchor of doc.select(".pagination a[href]")) {
            var target = this.absolute(site, this.attr(anchor, "href"));
            if (target.split("?")[0] === prefix) {
                more = true;
                break;
            }
        }
        return { list: list, hasNextPage: !!list.length && more };
    }

    // Solo la sezione video visibile agli ospiti. Il campo is_public dei singoli
    // media indica l'anteprima: non è un'autorizzazione a leggere il post intero.
    korzPost(row) {
        if (!row || !Number.isInteger(row.id) || row.id < 1 || row.visibility !== 1 ||
            row.price !== 0 || row.is_unlocked !== true || !Array.isArray(row.media)) return null;
        if (row.status != null && row.status !== 2) return null;
        var text = String(row.content || "").trim();
        var author = String(row.creator_name || "").trim();
        if (this.jav(author + " " + text)) return null;
        var files = [], seen = {};
        for (var item of row.media) {
            if (!item || item.media_type !== 2 || item.source !== 2 || item.is_adult !== 0) continue;
            var id = String(item.stream_guid || "");
            if (!/^[a-f0-9-]{36}$/i.test(id) || seen[id]) continue;
            var master = String(item.file_path || "");
            if (!KORZ_HLS.test(master) || master.indexOf("/" + id + "/playlist.m3u8") < 0) continue;
            var image = String(item.thumbnail_path || "");
            if (!/^https:\/\/media\.myfans\.one\/[^\s\\?#]+\.(?:png|jpe?g|webp)$/i.test(image)) {
                // Stessa miniatura usata dal lettore di Korz in assenza di thumbnail_path.
                image = master.replace(/\/playlist\.m3u8$/, "/thumbnail.jpg");
            }
            seen[id] = true;
            files.push({ id: id, url: master, image: image });
        }
        if (!files.length) return null;
        var line = text.split(/[\r\n]+/)[0].replace(/\s+/g, " ").trim();
        var chars = Array.from(line);
        if (chars.length > 82) line = chars.slice(0, 81).join("") + "…";
        var label = author || "Korz";
        if (line && line !== author) label += " · " + line;
        var day = String(row.created_at || "");
        var when = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(day)
            ? Date.parse(day.replace(" ", "T") + "+08:00") : NaN;
        return {
            card: {
                name: label, link: KORZ.base + "/post_detail.php?id=" + row.id, imageUrl: files[0].image,
                author: author, published: when > 0 ? this.catalogDate(day.slice(0, 10)) : "",
            },
            author: author || KORZ.name, text: text, files: files, date: when > 0 ? String(when) : "",
        };
    }

    async korzPage(type, page) {
        var key = type + ":" + page;
        var cached = this._korz[key];
        if (cached && cached.until > Date.now()) return cached;
        var payload = { type: type, page: page, limit: KORZ_PAGE, media_filter: 2 };
        var result = await this.json(KORZ, KORZ.base + "/api/post/feed.php", payload);
        var data = result && result.status && result.data;
        if (!data || !Array.isArray(data.posts)) throw new Error("Korz: pagina della bacheca non disponibile.");
        // Korz risponde 200 anche se non riconosce il corpo, ma restituisce il tipo 1.
        if (data.page !== page || data.type !== type) {
            throw new Error("Korz: il sito ha restituito una bacheca o una pagina diversa da quella richiesta.");
        }
        var entries = [], seen = {};
        for (var row of data.posts) {
            var post = this.korzPost(row);
            if (!post || seen[post.card.link]) continue;
            seen[post.card.link] = true;
            entries.push({ card: post.card, terms: (post.author + " " + post.text).toLowerCase() });
        }
        var next = data.posts.length === KORZ_PAGE && page * KORZ_PAGE < Number(data.total);
        // Cache breve e limitata alla bacheca, senza URL di riproduzione.
        if (Object.keys(this._korz).length >= 6) this._korz = {};
        this._korz[key] = { entries: entries, more: next, until: Date.now() + 45000 };
        return this._korz[key];
    }

    async korzList(page, query, popular) {
        // Il sito cerca i creator, non i testi dei post. Per il testo si usano
        // al massimo due pagine consecutive della bacheca gratuita per richiesta.
        var count = query ? 2 : 1;
        var first = (page - 1) * count + 1;
        var needle = query.toLowerCase();
        var list = [], more = false;
        for (var i = 0; i < count; i++) {
            var block = await this.korzPage(popular ? 6 : 5, first + i);
            for (var entry of block.entries) {
                if (!needle || entry.terms.indexOf(needle) >= 0) list.push(entry.card);
            }
            more = block.more;
            if (!more) break;
        }
        return { list: list, hasNextPage: !!list.length && more };
    }

    async korzInfo(id) {
        var link = KORZ.base + "/post_detail.php?id=" + id;
        if (this._last && this._last.url === link && this._last.until > Date.now()) return this._last;
        var payload = { id: Number(id) };
        var result = await this.json(KORZ, KORZ.base + "/api/post/detail.php", payload);
        var row = result && result.status && result.data;
        var post = row && row.id === Number(id) && this.korzPost(row);
        if (!post || post.card.link !== link) throw new Error("Korz: il post non offre video pubblici gratuiti riproducibili.");
        var chapters = [];
        for (var file of post.files) {
            // Il frammento è un riferimento interno stabile: non va inviato al sito.
            var chapter = {
                name: post.files.length > 1 ? "Video " + (chapters.length + 1) + " · Korz" : "Guarda · Korz",
                url: link + "#video=" + file.id, thumbnailUrl: file.image,
            };
            if (post.date) chapter.dateUpload = post.date;
            chapters.push(chapter);
        }
        var detail = {
            name: post.card.name, link: link, imageUrl: post.card.imageUrl,
            author: post.author, description: post.text || post.author,
            genre: ["Korz", "Taiwan"], status: 1, chapters: chapters,
        };
        this._last = { url: link, until: Date.now() + 45000, detail: detail, files: post.files };
        return this._last;
    }

    async korzPlayer(id, videoId) {
        var info = await this.korzInfo(id);
        var file = info.files.find(function (item) {
            return item.id === videoId;
        });
        if (!file) throw new Error("Korz: video non più disponibile in questo post.");
        var headers = { "User-Agent": UA, "Referer": KORZ.base + "/" };
        // Il browser Tizen non può impostare Referer. L'app gestisce la master
        // e passa le intestazioni del video ad AVPlay quando è necessario.
        if (typeof Mly !== "undefined" && Mly && Mly.runtime) {
            return [this.video(file.url, "HLS · Korz", headers)];
        }
        return this.hlsPlayer(KORZ, file.url, headers);
    }

    sifangPath(page, query, popular) {
        if (popular) return "/";
        if (!query) return "/order/today/" + (page > 1 ? "page/" + page + "/" : "");
        if (/^\.{1,2}$|[\\/\u0000-\u001f]/.test(query)) throw new Error("SifangKTV: cerca un titolo, non un percorso.");
        // La scheda generale di ricerca mostra solo tre risultati. La sezione
        // Articoli del sito usa un percorso diverso, con paginazione propria.
        return "/search_contents/" + encodeURIComponent(query) + "/" + (page > 1 ? page + "/" : "");
    }

    sifangImage(doc) {
        // Immagine pubblicata dal sito per la condivisione. Attualmente è il logo:
        // i campi z-image-loader-url non contengono immagini standard per l'app.
        var image = this.attr(doc.selectFirst('meta[property="og:image"]'), "content");
        return this.absolute(SIFANG, image);
    }

    sifangByline(row, card) {
        // Autore e data sono nella riga del post, fuori dal link dell'immagine.
        // Le altre celle hanno le stesse classi, ma contengono visite e commenti.
        for (var cell of row.select(".xqbj-list-rows-bottom-tags-tag")) {
            if (/^\/author\/\d+\/$/.test(this.attr(cell, "href"))) {
                card.author = this.text(cell.selectFirst(".xqbj-list-rows-bottom-tags-text"));
            } else if (cell.select(".xqbj-icon-time").length) {
                for (var value of cell.select(".xqbj-list-rows-bottom-tags-text")) {
                    var date = this.catalogDate(this.text(value));
                    if (date) {
                        card.published = date;
                        break;
                    }
                }
            }
            if (card.author && card.published) break;
        }
    }

    async sifangList(page, query, popular) {
        // La classifica dei post nella home è unica, non va ripetuta a ogni pagina.
        if (popular && page > 1) return { list: [], hasNextPage: false };
        var url = SIFANG.base + this.sifangPath(page, query, popular);
        if (this._sifang && this._sifang.url === url && this._sifang.until > Date.now()) return this._sifang.rows;
        var html = await this.html(SIFANG, url);
        var doc = new Document(html);
        var cover = this.sifangImage(doc);
        var selector = popular ? "a.rank-card-two[href]" : ".meritvideo-list .xqbj-list-rows";
        var cards = doc.select(selector);
        if (!cards.length && !query && page === 1) throw new Error("SifangKTV: elenco non disponibile.");
        var list = [], seen = {};
        for (var row of cards) {
            var a = popular ? row : row.selectFirst(".xqbj-list-rows-image a[href]");
            var link = this.absolute(SIFANG, this.attr(a, "href"));
            if (!SIFANG_POST.test(link) || seen[link]) continue;
            // L'indicatore video è presente nei recenti ma non nella ricerca.
            if (!popular && !query && !a.select(".is-video").length) continue;
            var name = popular ? this.text(a.selectFirst(".rank-card-content-content-name")) : this.attr(a, "title");
            if (!name || this.jav(name)) continue;
            seen[link] = true;
            var card = { name: name, link: link, imageUrl: cover };
            if (!popular) this.sifangByline(row, card);
            list.push(card);
        }
        var more = false;
        if (!popular && list.length) {
            var next = SIFANG.base + this.sifangPath(page + 1, query, false);
            for (var a of doc.select(".van-pagination1 a[href]")) {
                if (this.absolute(SIFANG, this.attr(a, "href")) === next) {
                    more = true;
                    break;
                }
            }
        }
        var rows = { list: list, hasNextPage: more };
        this._sifang = { url: url, until: Date.now() + 45000, rows: rows };
        return rows;
    }

    sifangFiles(doc, postId) {
        // Solo la configurazione JSON pubblica del lettore di questo articolo.
        // Nessuna esecuzione di script della pagina e nessuna modifica agli URL.
        var files = [], seen = {};
        for (var player of doc.select(".text-content .dplayer[data-config]")) {
            if (this.attr(player, "data-post_id") !== postId) continue;
            var id = this.attr(player, "data-video_id");
            if (!/^\d{1,20}$/.test(id) || seen[id]) continue;
            var config;
            try {
                config = JSON.parse(this.attr(player, "data-config"));
            } catch (e) {
                continue;
            }
            var video = config && config.video;
            if (!video || video.type !== "hls" || typeof video.url !== "string" || !SIFANG_HLS.test(video.url)) continue;
            seen[id] = true;
            files.push({ id: id, url: video.url });
        }
        return files;
    }

    async sifangInfo(id) {
        var link = SIFANG.base + "/archives/" + id + "/";
        if (this._last && this._last.url === link && this._last.until > Date.now()) return this._last;
        var html = await this.html(SIFANG, link);
        var doc = new Document(html);
        var name = this.text(doc.selectFirst(".novel-title h1"));
        if (!name) throw new Error("SifangKTV: articolo non riconosciuto.");
        var author = this.text(doc.selectFirst(".novel-info .title h2"));
        var labels = ["SifangKTV", "Cina"];
        for (var a of doc.select(".tags-group2 a")) {
            var label = this.text(a);
            if (label && labels.indexOf(label) < 0) labels.push(label);
        }
        if (this.jav([name, author].concat(labels).join(" "))) throw new Error("Asian: contenuto JAV escluso.");
        var files = this.sifangFiles(doc, id);
        if (!files.length) throw new Error("SifangKTV: questo post non offre un video HLS diretto.");
        var cover = this.sifangImage(doc);
        var when = Date.parse(this.attr(doc.selectFirst('meta[property="article:published_time"]'), "content"));
        var chapters = [];
        for (var file of files) {
            // La libreria conserva soltanto il riferimento al post e al video,
            // non il collegamento temporaneo di riproduzione.
            var chapter = {
                name: files.length > 1 ? "Video " + (chapters.length + 1) + " · SifangKTV" : "Guarda · SifangKTV",
                url: link + "#video=" + file.id, thumbnailUrl: cover,
            };
            if (when > 0) chapter.dateUpload = String(when);
            chapters.push(chapter);
        }
        var detail = {
            name: name, link: link, imageUrl: cover, author: author || SIFANG.name,
            description: this.attr(doc.selectFirst('meta[property="og:description"]'), "content"),
            genre: labels, status: 1, chapters: chapters,
        };
        this._last = { url: link, until: Date.now() + 30000, detail: detail, files: files };
        return this._last;
    }

    async sifangPlayer(id, videoId) {
        var info = await this.sifangInfo(id);
        var file = info.files.find(function (item) {
            return item.id === videoId;
        });
        if (!file) throw new Error("SifangKTV: video non più presente nel post.");
        var headers = { "User-Agent": UA, "Referer": SIFANG.base + "/" };
        if (typeof Mly !== "undefined" && Mly && Mly.runtime) {
            return [this.video(file.url, "HLS · SifangKTV", headers)];
        }
        return this.hlsPlayer(SIFANG, file.url, headers);
    }

    forumPath(resource, id) {
        if (!/^jstrm:[A-Za-z0-9_-]+$/.test(id)) throw new Error("98T: identificativo non valido.");
        return API + "/" + resource + "/Porn/" + encodeURIComponent(id) + ".json";
    }

    forumId(url, resource) {
        var prefix = API + "/" + resource + "/Porn/";
        if (url.indexOf(prefix) !== 0) return "";
        var match = /^jstrm(?:%3A|:)([a-zA-Z0-9_-]+)\.json$/i.exec(url.slice(prefix.length));
        if (!match) throw new Error("98T: indirizzo non valido.");
        return "jstrm:" + match[1];
    }

    forumPoster(value) {
        return /^https:\/\/covers\.debrid\.in\/[^\s\\]+$/i.test(value || "") ? value : "";
    }

    async forumList(page, query) {
        var extra = [];
        if (query) extra.push("search=" + encodeURIComponent(query));
        if (page > 1) extra.push("skip=" + (page - 1) * FORUM_PAGE);
        var path = "/catalog/Porn/98tang_chinese" + (extra.length ? "/" + extra.join("&") : "") + ".json";
        var data = await this.json(FORUM, API + path);
        if (!data || !Array.isArray(data.metas)) throw new Error("98T: catalogo non riconosciuto.");
        var list = [], seen = {};
        for (var row of data.metas) {
            if (!row || !row.name || !row.id || seen[row.id] || row.type !== "Porn") continue;
            if (!/(?:^|·)\s*国产原创\s*$/.test(row.description || "") || this.jav(row.name)) continue;
            seen[row.id] = true;
            list.push({
                name: row.name,
                link: this.forumPath("meta", row.id),
                imageUrl: this.forumPoster(row.poster),
            });
        }
        return { list: list, hasNextPage: list.length > 0 && data.metas.length === FORUM_PAGE };
    }

    serverSetting() {
        try {
            return String(new SharedPreferences().get(SERVER_KEY) || "").trim();
        } catch (e) {
            return "";
        }
    }

    async browse(page, query, selected, popular) {
        page = Math.max(1, Math.floor(Number(page) || 1));
        var sites = DIRECT.concat([KORZ, SIFANG]);
        if (selected === FORUM.key || (!selected && !popular && this.serverState().url)) sites.push(FORUM);
        var groups = [], failed = [], more = false;
        for (var site of sites) {
            if (selected && selected !== site.key) continue;
            if (popular && !site.popular) continue;
            var key = site.key + ":" + (popular ? "pop" : "new") + ":" + query;
            if (page === 1) delete this._ends[key];
            if (page > (this._ends[key] || Infinity)) continue;
            try {
                var rows;
                if (site === FORUM) {
                    rows = await this.forumList(page, query);
                } else if (site === KORZ) {
                    rows = await this.korzList(page, query, popular);
                } else if (site === SIFANG) {
                    rows = await this.sifangList(page, query, popular);
                } else {
                    rows = await this.directList(site, page, query, popular);
                }
                groups.push({ site: site, items: rows.list });
                more = more || rows.hasNextPage;
                if (!rows.hasNextPage) this._ends[key] = page;
            } catch (e) {
                // Niente nuovi tentativi sulle pagine successive se l'accesso è negato.
                // Un aggiornamento dalla prima pagina consente una nuova verifica.
                if (e && (e.status === 401 || e.status === 403)) this._ends[key] = page;
                if (selected) throw e;
                failed.push(e);
            }
        }
        // Alterna le fonti rispettando la classifica o l'ordine di ciascun sito.
        var list = [], seen = {};
        var longest = groups.reduce(function (max, group) {
            return Math.max(max, group.items.length);
        }, 0);
        for (var i = 0; i < longest; i++) {
            for (var group of groups) {
                var item = group.items[i];
                if (item && !seen[item.link]) {
                    list.push(this.catalogCard(group.site, item, !selected));
                    seen[item.link] = true;
                }
            }
        }
        if (!list.length && failed.length) throw failed[0];
        return { list: list, hasNextPage: !!list.length && more };
    }

    async getPopular(page) {
        return this.browse(page, "", "", true);
    }

    async getLatestUpdates(page) {
        return this.browse(page, "", "", false);
    }

    async search(query, page, filters) {
        var source = "";
        for (var filter of filters || []) {
            if (filter && filter.type_name === "SelectFilter" && filter.name === "Fonte") {
                var choice = filter.values && filter.values[filter.state];
                if (choice) source = choice.value || "";
            }
        }
        return this.browse(page, String(query || "").trim(), source, false);
    }

    async directInfo(site, url) {
        if (this._last && this._last.url === url && this._last.until > Date.now()) return this._last;
        var html = await this.html(site, url);
        var main = this.main(html, site);
        var head = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i);
        var doc = new Document((head ? head[0] : "") + main);
        var title = this.text(doc.selectFirst(".entry-title"));
        if (!title) throw new Error(site.name + ": scheda non riconosciuta.");
        var authors = [], labels = [site.name];
        for (var link of doc.select("#video-actors a")) {
            var author = this.text(link);
            if (author && authors.indexOf(author) < 0) authors.push(author);
        }
        for (var tag of doc.select(".tags-list a")) {
            var label = this.text(tag);
            if (label && labels.indexOf(label) < 0) labels.push(label);
        }
        if (this.jav([title, url].concat(labels).join(" "))) throw new Error("Asian: contenuto JAV escluso.");
        var cover = this.attr(doc.selectFirst('meta[property="og:image"]'), "content");
        var date = this.attr(doc.selectFirst('meta[property="article:published_time"]'), "content");
        var frame = doc.selectFirst(".video-player iframe");
        var media = "";
        if (site.key === "kpm") {
            var markup = this.attr(frame, "srcdoc");
            if (markup) {
                var player = new Document(markup);
                media = this.attr(player.selectFirst('video source[type="video/mp4"]'), "src");
            }
        } else if (site.key === "kbj") {
            media = this.attr(frame, "src");
        } else if (site.key === "cams") {
            var file = /\bvar\s+cfg\s*=\s*\{\s*file\s*:\s*"([^"\r\n]+)"/.exec(main);
            if (file) media = file[1].replace(/\\\//g, "/");
        }
        var chapter = { name: "Guarda · " + site.name, url: url, thumbnailUrl: this.absolute(site, cover) };
        var when = Date.parse(date);
        if (when > 0) chapter.dateUpload = String(when);
        var detail = {
            name: title, link: url, imageUrl: chapter.thumbnailUrl,
            author: authors.join(", ") || site.name,
            description: site.name + (authors.length ? " · " + authors.join(", ") : ""),
            genre: labels, status: 1, chapters: [chapter],
        };
        // Non proporre un episodio se la scheda usa un altro lettore.
        if (site.key === "kbj" && !KBJ_EMBED.test(media)) {
            detail.chapters = [];
            detail.description = KBJ_NON_COMPATIBILE + "\n" + detail.description;
        }
        // Non conservare né il documento né la dichiarazione del player su disco.
        this._last = { url: url, until: Date.now() + 90000, detail: detail, media: media };
        return this._last;
    }

    async forumInfo(id) {
        var url = this.forumPath("meta", id);
        var data = await this.json(FORUM, url);
        var row = data && data.meta;
        if (!row || row.id !== id || !row.name || !/\bvia 98tang\b/i.test(row.description || "")) {
            throw new Error("98T: scheda non disponibile nella fonte richiesta.");
        }
        if (this.jav(row.name)) throw new Error("Asian: contenuto JAV escluso.");
        var image = this.forumPoster(row.poster);
        var size = /(?:^|\|)\s*([\d.]+\s*[KMGT]B?)\s*\|/i.exec(row.description);
        var description = "98T · Cina · 国产原创" + (size ? " · " + size[1] : "");
        // La consultazione non contatta il server e non avvia la rete P2P.
        var server = this.serverState();
        var chapters = [];
        if (server.url) {
            description += "\nRiproduzione P2P tramite il tuo server Stremio. Non è un MP4 diretto.";
            chapters.push({ name: "Guarda · Stremio P2P", url: this.forumPath("stream", id), thumbnailUrl: image });
        } else {
            description = "Solo catalogo. " + server.message + " Poi aggiorna questa scheda.\n" + description;
        }
        return {
            name: "98T · " + row.name, link: url, imageUrl: image,
            author: FORUM.name, description: description,
            genre: ["98T", "Cina", "国产原创"], status: 1, chapters: chapters,
        };
    }

    async getDetail(url) {
        var full = this.originOf(url);
        var post = /^https:\/\/korz\.one\/post_detail\.php\?id=([1-9]\d{0,14})$/.exec(full);
        if (post) return (await this.korzInfo(post[1])).detail;
        var sf = SIFANG_POST.exec(full);
        if (sf) return (await this.sifangInfo(sf[1])).detail;
        var id = this.forumId(full, "meta");
        if (id) return this.forumInfo(id);
        var site = this.videoSite(full);
        if (!site) throw new Error("Asian: indirizzo della scheda non riconosciuto.");
        var info = await this.directInfo(site, full);
        return info.detail;
    }

    video(url, quality, headers) {
        return { url: url, originalUrl: url, quality: quality, headers: headers };
    }

    async koreanPlayer(site, frame) {
        if (!KBJ_EMBED.test(frame)) throw new Error(KBJ_NON_COMPATIBILE);
        var html = await this.html(site, frame);
        var match = /\bsource\.src\s*=\s*["']([^"'\r\n]+)["']/.exec(html);
        var file = match ? match[1].replace(/\\\//g, "/") : "";
        if (!/^https:\/\/(?:hidden-kbj\.onlyfanleaks\.me|kbj\.31cek\.xyz)\/[^\s?#]+\.mp4(?:\?[^\s#]*)?$/i.test(file)) {
            throw new Error("Korean BJ: il lettore non ha indicato un MP4 riproducibile.");
        }
        return [this.video(file, "MP4 · Korean BJ", this.getHeaders("https://31cek.xyz/"))];
    }

    async hlsPlayer(site, master, headers) {
        var valid = site === KORZ ? KORZ_HLS : site === SIFANG ? SIFANG_HLS :
            /^https:\/\/peertube-playlists\.s3\.dataraid\.cc\/[^\s?#]+\.m3u8(?:\?[^\s#]*)?$/i;
        if (!valid.test(master)) throw new Error(site.name + ": playlist del lettore non disponibile.");
        var body = await this.request(site, master, headers);
        if (!/^#EXTM3U\b/.test(body.trim())) throw new Error(site.name + ": risposta HLS non valida.");
        var lines = body.split(/\r?\n/);
        var base = master.split("?")[0];
        var directory = base.slice(0, base.lastIndexOf("/") + 1);
        var origin = base.match(/^https:\/\/[^/]+/i)[0];
        var tracks = [], seen = {}, properties = "";
        // L'audio separato va lasciato associato alla playlist principale.
        if (/#EXT-X-MEDIA:.*TYPE=AUDIO/i.test(body) || (!/#EXT-X-STREAM-INF:/.test(body) && /#EXTINF:/.test(body))) {
            return [this.video(master, "HLS · " + site.name, headers)];
        }
        for (var raw of lines) {
            var line = raw.trim();
            if (line.indexOf("#EXT-X-STREAM-INF:") === 0) {
                properties = line;
                continue;
            }
            if (!properties || !line || line[0] === "#") continue;
            var dims = /RESOLUTION=(\d+)x(\d+)/i.exec(properties);
            var rate = /(?:[:,])BANDWIDTH=(\d+)/i.exec(properties);
            properties = "";
            var url = line;
            if (/^\/(?!\/)/.test(line)) url = origin + line;
            else if (!/^[a-z]+:/i.test(line) && line.indexOf("//") !== 0) url = directory + line;
            if (!valid.test(url) || seen[url]) continue;
            seen[url] = true;
            // Korz pubblica anche video verticali: 732x1280 è la sua variante 720p.
            var label = site === KORZ && /\/(\d+)p\/[^/]+\.m3u8$/i.exec(url);
            var height = label ? Number(label[1]) : (dims ? Number(dims[2]) : 0);
            tracks.push({ url: url, height: height, rate: rate ? Number(rate[1]) : 0 });
        }
        tracks.sort(function (a, b) {
            return b.height - a.height || b.rate - a.rate;
        });
        if (!tracks.length) throw new Error(site.name + ": nessuna variante HLS disponibile.");
        var videos = [];
        for (var track of tracks) {
            var quality = track.height ? track.height + "p" : "HLS";
            videos.push(this.video(track.url, quality + " · " + site.name, headers));
        }
        return videos;
    }

    serverState() {
        var value = this.serverSetting();
        if (!value) return {
            url: "",
            message: "Per guardare 98T inserisci l'indirizzo del tuo server Stremio nelle preferenze di Asian.",
        };
        var match = /^(https?):\/\/([a-z0-9.-]+):(\d{1,5})\/?$/i.exec(value);
        if (match && Number(match[3]) > 0 && Number(match[3]) <= 65535) {
            var host = match[2].toLowerCase();
            var lan = host === "localhost" || host === "127.0.0.1";
            if (/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host)) {
                var parts = host.split(".");
                lan = parts.length === 4 && parts.every(function (part) {
                    return /^(?:0|[1-9]\d{0,2})$/.test(part) && Number(part) < 256;
                });
            }
            var secure = match[1].toLowerCase() === "https" && /^[a-z0-9.-]+\.stremio\.rocks$/.test(host);
            if (lan || secure) return { url: value.replace(/\/$/, "") };
        }
        return {
            url: "",
            message: "Nelle preferenze di Asian correggi l'indirizzo del server Stremio: servono protocollo, indirizzo locale e porta, non il link di un add-on.",
        };
    }

    localServer() {
        // Ricontrolla la preferenza anche per gli episodi già salvati in libreria.
        var state = this.serverState();
        if (!state.url) throw new Error(state.message);
        return state.url;
    }

    // Il catalogo è pubblico. Solo il comando di riproduzione di 98T contatta
    // il server personale; non inviamo a TPB il suo indirizzo o dati di accesso.
    async forumPlayer(id) {
        var server = this.localServer();
        var data = await this.json(FORUM, this.forumPath("stream", id));
        var rows = data && data.streams;
        if (!Array.isArray(rows)) throw new Error("98T: elenco delle sorgenti non valido.");
        var stream = rows.find(function (row) {
            return row && /^[a-f0-9]{40}$/i.test(row.infoHash || "");
        });
        if (!stream) throw new Error("98T: torrent non disponibile per questa scheda.");
        var hash = stream.infoHash.toLowerCase();
        var sources = ["dht:" + hash];
        for (var value of stream.sources || []) {
            if (typeof value !== "string" || sources.indexOf(value) >= 0) continue;
            if (!/^tracker:udp:\/\/[a-z0-9.-]+\.[a-z]{2,24}:\d{1,5}\/announce$/i.test(value)) continue;
            if (/\.(?:local|internal|localhost):/i.test(value)) continue;
            sources.push(value);
        }
        // Protocollo del lettore Stremio: se l'addon non dà un indice, si chiede
        // al motore di individuare il file principale. Non si inventa un MP4.
        var fixed = Number.isInteger(stream.fileIdx) && stream.fileIdx >= 0;
        var payload = {
            torrent: { infoHash: hash },
            peerSearch: { min: 40, max: 200, sources: sources },
            guessFileIdx: fixed ? false : {},
        };
        var local = { key: "server", name: "Server Stremio" };
        var info = await this.json(local, server + "/" + hash + "/create", payload);
        var returned = info && info.torrent && info.torrent.infoHash;
        if (!info || typeof info !== "object" || Array.isArray(info) || info.error ||
            (returned && String(returned).toLowerCase() !== hash)) {
            throw new Error("98T: il server Stremio non ha accettato il torrent richiesto.");
        }
        var index = fixed ? stream.fileIdx : info.guessedFileIdx;
        if (!Number.isInteger(index) || index < 0) {
            throw new Error("98T: il server Stremio non ha ancora individuato un file video.");
        }
        var params = sources.map(function (source) {
            return "tr=" + encodeURIComponent(source);
        });
        var url = server + "/" + hash + "/" + index + "?" + params.join("&");
        return [this.video(url, "98T · Stremio P2P", {})];
    }

    async getVideoList(url) {
        var full = this.originOf(url);
        var post = /^https:\/\/korz\.one\/post_detail\.php\?id=([1-9]\d{0,14})#video=([0-9a-f-]{36})$/i.exec(full);
        if (post) return this.korzPlayer(post[1], post[2]);
        var sf = /^https:\/\/sfktv66\.com\/archives\/([1-9]\d{0,14})\/#video=(\d{1,20})$/.exec(full);
        if (sf) return this.sifangPlayer(sf[1], sf[2]);
        var id = this.forumId(full, "stream");
        if (id) return this.forumPlayer(id);
        var site = this.videoSite(full);
        if (!site) throw new Error("Asian: indirizzo dell'episodio non riconosciuto.");
        var info = await this.directInfo(site, full);
        if (site.key === "kbj") return this.koreanPlayer(site, info.media);
        if (site.key === "cams") return this.hlsPlayer(site, info.media, this.getHeaders(site.base + "/"));
        if (!/^https:\/\/koreanporn\.stream\/[^\s?#]+\.mp4(?:\?[^\s#]*)?$/i.test(info.media)) {
            throw new Error("Film coreani: MP4 non disponibile nel lettore di questa scheda.");
        }
        return [this.video(info.media, "MP4 · Film coreani", this.getHeaders(site.base + "/"))];
    }

    getFilterList() {
        var options = [{ type_name: "SelectOption", name: "Tutte le fonti attive", value: "" }];
        for (var site of DIRECT) {
            options.push({ type_name: "SelectOption", name: site.name, value: site.key });
        }
        var forumLabel = this.serverState().url ? "98T · Cina (Stremio P2P)" : "98T · Cina (solo catalogo)";
        options.push({ type_name: "SelectOption", name: forumLabel, value: FORUM.key });
        options.push({ type_name: "SelectOption", name: KORZ.name, value: KORZ.key });
        options.push({ type_name: "SelectOption", name: SIFANG.name, value: SIFANG.key });
        return [
            {
                type_name: "HeaderFilter",
                name: "Scegli una fonte e lascia vuota la ricerca per sfogliarla. Korz: cerca un autore o un testo tra i post gratuiti. Per 98T cerca anche in cinese. Solo 98T richiede Stremio per la riproduzione.",
            },
            { type_name: "SelectFilter", name: "Fonte", state: 0, values: options },
        ];
    }

    getSourcePreferences() {
        return [{
            key: SERVER_KEY,
            editTextPreference: {
                title: "98T · Server Stremio per la riproduzione",
                summary: "Senza server puoi sfogliare 98T solo dal filtro Fonte. Per riprodurre, configura il server e aggiorna la scheda.",
                value: "",
                dialogTitle: "Indirizzo del tuo server Stremio",
                dialogMessage: "Inserisci protocollo, indirizzo locale e porta del server, non il link dell’add-on. Tieni acceso il PC sulla stessa rete. Il P2P può condividere dati e rendere visibile il tuo IP ai partecipanti. Non inserire chiavi o link di installazione.",
            },
        }];
    }
}
