const mangayomiSources = [
    {
        "name": "Pervertium",
        "lang": "en",
        "baseUrl": "https://www.pervertium.com",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=pervertium.com",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.0.6",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/pervertium.js",
    },
];

const BASE = "https://www.pervertium.com";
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
        var res;
        try { res = await this.client.get(url, this.getHeaders()); } catch (e) {
            var response = e && (e.response || e);
            if (Number(response && (response.statusCode || response.status)) === 429) throw new Error("Pervertium: troppe richieste (HTTP 429). Riprova più tardi.");
            throw new Error("Pervertium non risponde: forse è bloccato dall'operatore");
        }
        var body = "";
        if (typeof res === "string") body = res;
        else if (res && res.body != null) body = String(res.body);
        var code = res && (res.statusCode || res.status);
        if (Number(code) === 429) throw new Error("Pervertium: troppe richieste (HTTP 429). Riprova più tardi.");
        if (code != null && code !== "" && Number(code) >= 400 && body.indexOf("item") < 0) {
            throw new Error("Pervertium non risponde: forse è bloccato dall'operatore");
        }
        if (!body) throw new Error("Pervertium non risponde: forse è bloccato dall'operatore");
        return body;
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

    mainList(html) {
        var s = String(html || "");
        var keys = [
            "list_videos_common_videos_list_items",
            "list_videos_latest_videos_list_items",
            "list_videos_videos_list_search_result",
            "list_videos_inner_videos_list"
        ];
        for (var i = 0; i < keys.length; i++) {
            var at = s.indexOf(keys[i]);
            if (at < 0) continue;
            var end = s.indexOf("_pagination", at + keys[i].length);
            return end > at ? s.slice(at, end) : s.slice(at, at + 80000);
        }
        return s;
    }

    cards(html) {
        var whole = String(html || "");
        // Senza risultati il sito mostra solo consigli: non sono la ricerca.
        if (/_items"[^>]*>\s*<div class="empty-content"/i.test(whole)) return { list: [], hasNextPage: false };
        var parts = this.mainList(whole).split('class="item');
        var list = [];
        var raw = 0;
        for (var i = 1; i < parts.length; i++) {
            var b = parts[i];
            var href = (b.match(/href="(https?:\/\/[^"]+\/videos\/\d+\/[^"]+)"/) || b.match(/href="(\/videos\/\d+\/[^"]+)"/) || [])[1];
            if (!href || href.indexOf("/albums/") >= 0) continue;
            raw++;
            var title = this.decode((b.match(/\btitle="([^"]*)"/) || b.match(/\balt="([^"]*)"/) || [])[1] || "");
            if (this.blockedTitle(title)) continue;
            var img = (b.match(/data-original="(https?:\/\/[^"]+)"/) || b.match(/data-webp="(https?:\/\/[^"]+)"/) || [])[1] || "";
            list.push({ name: title || "Video", imageUrl: img, link: href });
        }
        var more = /class="next"><a/i.test(html) || /from(?:_videos|_inner)?:\d+/i.test(html);
        return { list: list, hasNextPage: more || raw >= 20 };
    }

    filteredList(filters) {
        return this.hasApi("filtersOnLists", 135) && Array.isArray(filters) &&
            (!!this.selectValue(filters, "Categoria") || this.selectValue(filters, "Ordine") === "latest");
    }

    async getPopular(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        page = page || 1;
        var url = BASE + "/most-popular/" + (page > 1 ? page + "/" : "");
        return this.cards(await this.fetchText(url));
    }

    async getLatestUpdates(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        page = page || 1;
        var url = BASE + "/last-updates/" + (page > 1 ? page + "/" : "");
        return this.cards(await this.fetchText(url));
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
        page = page || 1;
        var q = String(query == null ? "" : query).trim();
        var watch = q.match(/pervertium\.com\/videos\/(\d+)\//i);
        if (watch) return { list: [{ name: "Video", imageUrl: "", link: BASE + "/videos/" + watch[1] + "/" }], hasNextPage: false };
        if (q && this.blockedTitle(q)) throw new Error("Questa ricerca è esclusa: indica minori");
        var cat = this.selectValue(filters, "Categoria");
        var order = this.selectValue(filters, "Ordine") || "popular";
        if (q && cat) q = q + " " + cat.replace(/-/g, " ");
        if (q) {
            var enc = encodeURIComponent(q).replace(/%20/g, "-");
            var url = page <= 1
                ? BASE + "/search/" + enc + "/"
                : BASE + "/search/" + enc + "/?mode=async&function=get_block&block_id=list_videos_videos_list_search_result&q=" + enc + "&from_videos=" + page + "&from_albums=" + page;
            return this.cards(await this.fetchText(url));
        }
        if (cat) {
            var sort = order === "latest" ? "post_date" : "video_viewed";
            var curl = BASE + "/categories/" + cat + "/?mode=async&function=get_block&block_id=list_videos_inner_videos_list&sort_by=" + sort + "&from_inner=" + page;
            return this.cards(await this.fetchText(curl));
        }
        if (order === "latest") return this.getLatestUpdates(page);
        return this.getPopular(page);
    }

    async getDetail(url) {
        var full = String(url || "");
        if (full.indexOf("http") !== 0) full = BASE + (full.charAt(0) === "/" ? full : "/" + full);
        var html = await this.fetchText(full);
        var title = this.decode((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "");
        title = title.replace(/<[^>]+>/g, "").trim();
        if (!title) title = this.decode((html.match(/video_title:\s*'([^']*)'/) || [])[1] || "");
        if (this.blockedTitle(title)) throw new Error("Contenuto non disponibile");
        var img = (html.match(/preview_url:\s*'(https?:\/\/[^']+)'/) || [])[1] || "";
        var chapter = { name: "Video", url: full, scanlator: "", thumbnailUrl: img };
        var videoId = (full.match(/\/videos\/(\d+)(?:\/|$)/) || [])[1];
        if (this.hasApi("stableEpisodeIds") && videoId) chapter.id = "pervertium:" + videoId;
        if (this.hasApi("episodes")) {
            // Non mostrare la data di apertura come se fosse la data di pubblicazione.
            var upload = html.match(/"uploadDate"\s*:\s*"([^"]+)"/i);
            var timestamp = upload && Date.parse(upload[1]);
            if (timestamp > 0) chapter.dateUpload = String(timestamp);
        } else {
            chapter.dateUpload = String(Date.now());
        }
        var self = this;
        var read = function (re) { return self.decode((html.match(re) || [])[1] || "").trim(); };
        var duration = read(/icon-time"[^>]*><\/i>\s*<em>([\d:]+)<\/em>/);
        var views = read(/icon-view"[^>]*><\/i>\s*<em>([^<]+)<\/em>/);
        var votes = read(/class="voters"[^>]*>\s*([\d.]+%)\s*</);
        if (duration && this.hasApi("episodes")) chapter.duration = duration;
        var facts = [];
        if (duration && !chapter.duration) facts.push("Durata " + duration);
        if (votes) facts.push("Voto " + votes);
        if (views) facts.push(views + " visualizzazioni");
        var genre = [];
        (read(/video_categories:\s*'([^']*)'/) + "," + read(/video_tags:\s*'([^']*)'/)).split(",").forEach(function (tag) {
            tag = tag.trim();
            if (tag && genre.length < 15 && genre.indexOf(tag) < 0) genre.push(tag);
        });
        return {
            name: title || "Video",
            imageUrl: img,
            description: facts.join(" · "),
            genre: genre,
            status: 1,
            chapters: [chapter],
        };
    }

    async getVideoList(url) {
        var full = String(url || "");
        if (full.indexOf("http") !== 0) full = BASE + (full.charAt(0) === "/" ? full : "/" + full);
        var html = await this.fetchText(full);
        var title = this.decode((html.match(/video_title:\s*'([^']*)'/) || [])[1] || "");
        if (this.blockedTitle(title)) throw new Error("Contenuto non disponibile");
        var headers = this.getHeaders(full);
        var found = [];
        var re = /video_(?:alt_url\d*|url):\s*'(https?:\/\/[^']+)'/g;
        var m;
        while ((m = re.exec(html))) found.push(m[1]);
        if (!found.length) throw new Error("Pervertium non ha dato l'indirizzo del video");
        var hd = /is-hd|video_url_hd|720/.test(html);
        return found.map(function (file, i) {
            return {
                url: file,
                originalUrl: file,
                quality: found.length === 1 ? (hd ? "HD" : "Video") : ("File " + (i + 1)),
                headers: headers,
            };
        });
    }

    getFilterList() {
        return [
            {
                type_name: "HeaderFilter",
                name: "Popolari sono i più visti, Recenti gli ultimi. In ricerca, senza testo, categoria e ordine scelgono la pagina. Con una parola cerchi. Un link del video si apre subito. I titoli che indicano minori non compaiono.",
            },
            {
                type_name: "SelectFilter",
                name: "Ordine",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "Più visti", value: "popular" },
                    { type_name: "SelectOption", name: "Ultimi", value: "latest" },
                ],
            },
            {
                type_name: "SelectFilter",
                name: "Categoria",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "— tutte —", value: "" },
                    { type_name: "SelectOption", name: "Amateur", value: "amateur" },
                    { type_name: "SelectOption", name: "Anale", value: "anal" },
                    { type_name: "SelectOption", name: "Asiatiche", value: "japanese1" },
                    { type_name: "SelectOption", name: "BBW", value: "bbw" },
                    { type_name: "SelectOption", name: "BDSM", value: "bdsm" },
                    { type_name: "SelectOption", name: "Bizarre", value: "bizarre" },
                    { type_name: "SelectOption", name: "Compilation", value: "compilations" },
                    { type_name: "SelectOption", name: "Dildo e toys", value: "dildos-toys" },
                    { type_name: "SelectOption", name: "Fetish", value: "fetish" },
                    { type_name: "SelectOption", name: "Fisting", value: "fisting" },
                    { type_name: "SelectOption", name: "Gay / sissy", value: "males" },
                    { type_name: "SelectOption", name: "Hardcore", value: "hardcore" },
                    { type_name: "SelectOption", name: "Inserimenti", value: "insertions" },
                    { type_name: "SelectOption", name: "Inserimenti estremi", value: "extreme-insertions" },
                    { type_name: "SelectOption", name: "Lesbiche", value: "lesbian" },
                    { type_name: "SelectOption", name: "Mature", value: "mature" },
                    { type_name: "SelectOption", name: "All'aperto", value: "outdoor" },
                    { type_name: "SelectOption", name: "Pissing", value: "pissing" },
                    { type_name: "SelectOption", name: "Prolapse", value: "prolapse" },
                    { type_name: "SelectOption", name: "Scat", value: "scat" },
                    { type_name: "SelectOption", name: "Solo", value: "masturbation" },
                    { type_name: "SelectOption", name: "Swallowing", value: "swallow" },
                    { type_name: "SelectOption", name: "Trans", value: "shemales" },
                    { type_name: "SelectOption", name: "Webcam", value: "webcams" },
                ],
            },
        ];
    }
}
