const mangayomiSources = [
    {
        "name": "NoodleMagazine",
        "lang": "en",
        "baseUrl": "https://noodlemagazine.com",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=noodlemagazine.com",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.0.8",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/noodlemagazine.js",
    },
];

const BASE = "https://noodlemagazine.com";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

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

    getHeaders(referer) {
        return {
            "User-Agent": UA,
            "Referer": referer || (BASE + "/"),
        };
    }

    async fetchText(url) {
        var urls = [url];
        if (url.indexOf("range=recent") >= 0) urls.push(BASE + "/now");
        var last = "";
        for (var u = 0; u < urls.length; u++) {
            var heads = [this.getHeaders(), { "User-Agent": UA }];
            for (var h = 0; h < heads.length; h++) {
                var res = null;
                try { res = await this.client.get(urls[u], heads[h]); } catch (e) {
                    var response = e && (e.response || e);
                    if (Number(response && (response.statusCode || response.status)) === 429) throw new Error("NoodleMagazine: troppe richieste (HTTP 429). Riprova più tardi.");
                    last = (e && e.message) ? String(e.message) : "errore";
                    continue;
                }
                var body = "";
                if (typeof res === "string") body = res;
                else if (res && res.body != null) body = String(res.body);
                var code = res && (res.statusCode || res.status);
                if (Number(code) === 429) throw new Error("NoodleMagazine: troppe richieste (HTTP 429). Riprova più tardi.");
                var ok = body.indexOf("item_link") >= 0 || body.indexOf("list_videos") >= 0;
                if (ok) return body;
                if (code != null && code !== "" && Number(code) >= 400) last = "HTTP " + code;
                else last = body ? "pagina senza video" : "risposta vuota";
            }
        }
        var hint = /host lookup|socket|handshake|network|failed host|connection|timed out|dns/i.test(last)
            ? " Prova dal Wi-Fi: in rete mobile l'operatore spesso blocca questo sito."
            : "";
        throw new Error("NoodleMagazine non risponde (" + last.slice(0, 90) + ")." + hint);
    }

    // Come Gofile: solo l'età e la parola minorenne. Loli, shota, scuola, child e kid restano visibili.
    blockedTitle(s) {
        var raw = String(s || "");
        var words = ["未成年", "看图说话", "儿歌", "绘本"];
        for (var z = 0; z < words.length; z++) if (raw.indexOf(words[z]) !== -1) return true;
        var t = raw.toLowerCase().replace(/&#0*39;|&apos;/g, "'").replace(/&amp;/g, " ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
        if (!t) return false;
        var re = [
            /\bunderage\b/, /\bunder age\b/, /\bminors?\b/,
            /\bpreteen\b/, /\bpre teen\b/, /\bjailbait\b/,
            /\babg\b/,
            /(^|\s)1[0-7]\s?(yo|y o|years? old)\b/,
            /(^|\s)age 1[0-7]\b/,
            /(^|\s)[1-9]\s?(yo|y o)\b/
        ];
        for (var i = 0; i < re.length; i++) if (re[i].test(t)) return true;
        return false;
    }

    jsonObject(s) {
        if (!s || s.charAt(0) !== "{") return "";
        var depth = 0, str = false, esc = false;
        for (var i = 0; i < s.length; i++) {
            var c = s.charAt(i);
            if (str) {
                if (esc) esc = false;
                else if (c === "\\") esc = true;
                else if (c === '"') str = false;
                continue;
            }
            if (c === '"') str = true;
            else if (c === "{") depth++;
            else if (c === "}") {
                depth--;
                if (depth === 0) return s.slice(0, i + 1);
            }
        }
        return "";
    }

    decode(s) {
        return String(s || "")
            .replace(/&#x([0-9a-f]+);/gi, function (_, n) { return String.fromCharCode(parseInt(n, 16)); })
            .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(parseInt(n, 10)); })
            .replace(/&quot;/g, '"')
            .replace(/&#39;|&apos;/g, "'")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">");
    }

    abs(url) {
        var s = String(url || "");
        if (s.indexOf("//") === 0) return "https:" + s;
        if (s.indexOf("http") === 0) return s;
        if (s.charAt(0) === "/") return BASE + s;
        return BASE + "/" + s;
    }

    cards(html) {
        // Senza risultati il sito mostra «Watching now»: non sono la ricerca.
        if (/data-i18n="nothing_found"/.test(String(html || ""))) return { list: [], hasNextPage: false };
        var parts = String(html || "").split('class="item"');
        var list = [];
        var raw = 0;
        for (var i = 1; i < parts.length; i++) {
            var b = parts[i];
            var href = (b.match(/href="(\/watch\/[^"]+)"/) || [])[1];
            if (!href) continue;
            raw++;
            var title = this.decode((b.match(/data-video-title-text>([^<]*)</) || [])[1] || (b.match(/\balt="([^"]*)"/) || [])[1] || "");
            var base = this.decode((b.match(/data-video-title-base="([^"]*)"/) || [])[1] || "");
            if (this.blockedTitle(title) || this.blockedTitle(base)) continue;
            var img = (b.match(/data-src="(https?:\/\/[^"]+)"/) || b.match(/data-src="(\/\/[^"]+)"/) || [])[1] || "";
            list.push({ name: title || "Video", imageUrl: this.abs(img), link: href });
        }
        return { list: list, hasNextPage: raw >= 16 };
    }

    pageUrl(url, page) {
        var p = (page || 1) - 1;
        if (p <= 0) return url;
        return url + (url.indexOf("?") >= 0 ? "&" : "?") + "p=" + p;
    }

    async listAt(url, page) {
        var html = await this.fetchText(this.pageUrl(url, page));
        return this.cards(html);
    }

    filteredList(filters) {
        return this.hasApi("filtersOnLists", 135) && Array.isArray(filters) &&
            (!!this.selectValue(filters, "Categoria") || (this.selectValue(filters, "Ordine") || "month") !== "month");
    }

    async getPopular(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        return this.listAt(BASE + "/home?range=month", page || 1);
    }

    async getLatestUpdates(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        return this.listAt(BASE + "/now", page || 1);
    }

    selectValue(filters, name) {
        try {
            for (var i = 0; i < (filters || []).length; i++) {
                var f = filters[i];
                if (f && f.type_name === "SelectFilter" && f.name === name && f.values && typeof f.state === "number") {
                    var v = f.values[f.state];
                    return v && v.value ? v.value : "";
                }
            }
        } catch (e) {}
        return "";
    }

    async search(query, page, filters) {
        var q = String(query == null ? "" : query).trim();
        var watch = q.match(/noodlemagazine\.com\/(watch\/-?\d+_\d+)/i) || q.match(/^\/?(watch\/-?\d+_\d+)/i);
        if (watch) return { list: [{ name: "Video", imageUrl: "", link: "/" + watch[1] }], hasNextPage: false };
        var cat = this.selectValue(filters, "Categoria");
        if ((q && this.blockedTitle(q)) || (cat && this.blockedTitle(cat))) throw new Error("Questa ricerca è esclusa: indica minori");
        var range = this.selectValue(filters, "Ordine") || "month";
        var words = [];
        if (q) words.push(q);
        if (cat) words.push(cat);
        var url;
        if (words.length) url = BASE + "/video/" + encodeURIComponent(words.join(" ")).replace(/%20/g, "+");
        else if (range === "trending") url = BASE + "/popular/trending";
        else url = BASE + "/home?range=" + range;
        return this.listAt(url, page || 1);
    }

    async getDetail(url) {
        var path = String(url || "");
        var id = (path.match(/watch\/(-?\d+_\d+)/) || [])[1];
        if (!id) throw new Error("Questo non è un video di NoodleMagazine");
        var html = await this.fetchText(BASE + "/watch/" + id);
        var title = this.decode((html.match(/property="og:title"\s+content="([^"]*)"/) || html.match(/<title>([^<]*)/) || [])[1] || "");
        title = title.replace(/\s*[-|]\s*Noodlemagazine.*$/i, "").trim();
        var base = this.decode((html.match(/data-video-title-base="([^"]*)"/) || [])[1] || "");
        if (this.blockedTitle(title) || this.blockedTitle(base)) throw new Error("Contenuto non disponibile");
        var img = (html.match(/property="og:image"\s+content="([^"]*)"/) || [])[1] || "";
        var chapter = { name: "Video", url: "/watch/" + id, scanlator: "", thumbnailUrl: this.abs(img) };
        if (this.hasApi("stableEpisodeIds")) chapter.id = "noodle:" + id;
        if (this.hasApi("episodes")) {
            // Non mostrare la data di apertura come se fosse la data di pubblicazione.
            var upload = html.match(/"uploadDate"\s*:\s*"([^"]+)"/i);
            var timestamp = upload && Date.parse(upload[1]);
            if (timestamp > 0) chapter.dateUpload = String(timestamp);
        } else {
            chapter.dateUpload = String(Date.now());
        }
        var seconds = parseInt((html.match(/property="video:duration"\s+content="(\d+)"/) || [])[1], 10) || 0;
        var two = function (n) { return (n < 10 ? "0" : "") + n; };
        var duration = !seconds ? "" : (seconds >= 3600 ? Math.floor(seconds / 3600) + ":" + two(Math.floor(seconds / 60) % 60)
            : String(Math.floor(seconds / 60))) + ":" + two(seconds % 60);
        var views = this.decode((html.match(/<span>\s*([^<]{1,12}?)\s*<span data-i18n="views">/) || [])[1] || "").trim();
        if (duration && this.hasApi("episodes")) chapter.duration = duration;
        var facts = [];
        if (duration && !chapter.duration) facts.push("Durata " + duration);
        if (views) facts.push(views + " visualizzazioni");
        var genre = [];
        this.decode((html.match(/property="video:tag"\s+content="([^"]*)"/) || [])[1] || "").split(",").forEach(function (tag) {
            tag = tag.trim();
            if (tag && genre.length < 15 && genre.indexOf(tag) < 0) genre.push(tag);
        });
        return {
            name: title || id,
            imageUrl: this.abs(img),
            description: facts.join(" · "),
            genre: genre,
            status: 1,
            chapters: [chapter],
        };
    }

    async getVideoList(url) {
        var id = (String(url || "").match(/watch\/(-?\d+_\d+)/) || [])[1];
        if (!id) throw new Error("Questo non è un video di NoodleMagazine");
        var page = BASE + "/watch/" + id;
        var html = await this.fetchText(page);
        var title = this.decode((html.match(/property="og:title"\s+content="([^"]*)"/) || [])[1] || "");
        if (this.blockedTitle(title)) throw new Error("Contenuto non disponibile");
        var start = html.indexOf("window.playlist = ");
        var data = null;
        if (start >= 0) {
            var rest = html.slice(start + "window.playlist = ".length);
            var json = this.jsonObject(rest);
            if (json) { try { data = JSON.parse(json); } catch (e) { data = null; } }
        }
        var sources = (data && data.sources) || [];
        var headers = this.getHeaders(page);
        var out = [];
        for (var i = 0; i < sources.length; i++) {
            var src = sources[i];
            if (!src || !src.file) continue;
            var q = parseInt(src.label, 10);
            out.push({ url: src.file, originalUrl: src.file, quality: (q ? q + "p" : (src.label || "video")), headers: headers, _q: q || 0 });
        }
        out.sort(function (a, b) { return b._q - a._q; });
        for (var j = 0; j < out.length; j++) delete out[j]._q;
        if (!out.length) {
            var mp4 = (html.match(/content="(https:\/\/noodlemagazine\.com\/videofile\/[^"]+\.mp4)"/) || [])[1];
            if (mp4) out.push({ url: mp4, originalUrl: mp4, quality: "720p", headers: headers });
        }
        if (!out.length) throw new Error("NoodleMagazine non ha dato l'indirizzo del video");
        return out;
    }

    getFilterList() {
        return [
            {
                type_name: "HeaderFilter",
                name: "Popolari è il mese, Recenti sono gli ultimi. In ricerca, senza testo, l'ordine sceglie la pagina e la categoria cerca quel tema. Con una parola cerchi, e se hai scelto una categoria la aggiunge. Un link /watch/ si apre subito. I titoli che indicano minori non compaiono.",
            },
            {
                type_name: "SelectFilter",
                name: "Categoria",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "— tutte —", value: "" },
                    { type_name: "SelectOption", name: "Amateur", value: "amateur" },
                    { type_name: "SelectOption", name: "Anale", value: "anal" },
                    { type_name: "SelectOption", name: "Asiatiche", value: "asian" },
                    { type_name: "SelectOption", name: "Giapponese", value: "japanese" },
                    { type_name: "SelectOption", name: "Coreane", value: "korean" },
                    { type_name: "SelectOption", name: "Cinesi", value: "chinese" },
                    { type_name: "SelectOption", name: "MILF", value: "milf" },
                    { type_name: "SelectOption", name: "Lesbiche", value: "lesbian" },
                    { type_name: "SelectOption", name: "Pompino", value: "blowjob" },
                    { type_name: "SelectOption", name: "Tette grosse", value: "big tits" },
                    { type_name: "SelectOption", name: "In pubblico", value: "public" },
                    { type_name: "SelectOption", name: "All'aperto", value: "outdoor" },
                    { type_name: "SelectOption", name: "BDSM", value: "bdsm" },
                    { type_name: "SelectOption", name: "Massaggio", value: "massage" },
                    { type_name: "SelectOption", name: "POV", value: "pov" },
                    { type_name: "SelectOption", name: "Trio", value: "threesome" },
                    { type_name: "SelectOption", name: "Creampie", value: "creampie" },
                    { type_name: "SelectOption", name: "Squirt", value: "squirt" },
                    { type_name: "SelectOption", name: "Hentai", value: "hentai" },
                    { type_name: "SelectOption", name: "Cosplay", value: "cosplay" },
                    { type_name: "SelectOption", name: "Gangbang", value: "gangbang" },
                ],
            },
            {
                type_name: "SelectFilter",
                name: "Ordine",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "Del mese", value: "month" },
                    { type_name: "SelectOption", name: "Recenti", value: "recent" },
                    { type_name: "SelectOption", name: "Oggi", value: "day" },
                    { type_name: "SelectOption", name: "Settimana", value: "week" },
                    { type_name: "SelectOption", name: "Di tendenza", value: "trending" },
                    { type_name: "SelectOption", name: "Esplora", value: "explore" },
                ],
            },
        ];
    }
}
