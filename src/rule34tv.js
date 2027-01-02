const mangayomiSources = [
    {
        "name": "Rule34TV",
        "lang": "en",
        "baseUrl": "https://rule34tv.com",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=rule34tv.com",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.0.5",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/rule34tv.js",
    },
];

const DEFAULT_BASE = "https://rule34tv.com";
const PREF_BASE = "rule34tv_base_url";
// Stesso User-Agent delle altre sorgenti video. Sulla TV Tizen Cookie, Referer e
// User-Agent vengono tolti: le pagine, le miniature e i segmenti di questo sito
// rispondono anche senza. Li mandiamo lo stesso dove la piattaforma li accetta.
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// Il sito non ha un ordinamento per voti, per durata, una durata minima né un ordine casuale.
// Hot ha solo la finestra temporale. Ricerca, artista, serie e tag hanno latest e views.

function b64decode(input) {
    var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    var s = String(input || "").replace(/[^A-Za-z0-9+/=]/g, "");
    var out = "";
    for (var i = 0; i < s.length; i += 4) {
        var a = chars.indexOf(s.charAt(i));
        var b = chars.indexOf(s.charAt(i + 1));
        var cch = s.charAt(i + 2);
        var dch = s.charAt(i + 3);
        var c = cch === "=" || cch === "" ? -1 : chars.indexOf(cch);
        var d = dch === "=" || dch === "" ? -1 : chars.indexOf(dch);
        if (a < 0 || b < 0) break;
        out += String.fromCharCode((a << 2) | (b >> 4));
        if (c >= 0) out += String.fromCharCode(((b & 15) << 4) | (c >> 2));
        if (d >= 0 && c >= 0) out += String.fromCharCode(((c & 3) << 6) | d);
    }
    return out;
}

// Come fa video-detail.js del sito: toglie 16 caratteri per lato, rovescia, base64.
function decodePlayerSource(value) {
    var s = String(value || "");
    if (s.length < 32) return "";
    var mid = s.substring(16, s.length - 16);
    var rev = mid.split("").reverse().join("");
    var raw = "";
    try { raw = b64decode(rev); } catch (e) { return ""; }
    var m = /https?:\/\/[^\s"'<>]+/.exec(raw);
    return m ? m[0] : "";
}

function decodeEntities(s) {
    return String(s || "")
        .replace(/&quot;/g, '"')
        .replace(/&#0?39;|&apos;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&nbsp;/g, " ")
        .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(parseInt(n, 10)); })
        .replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCharCode(parseInt(h, 16)); })
        .replace(/&amp;/g, "&");
}

function stripTags(html) {
    return decodeEntities(String(html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function stripIcons(html) {
    return String(html || "").replace(/<span[^>]*material-symbols[^>]*>[\s\S]*?<\/span>/gi, " ");
}

function pageTitle(html) {
    var m = /<title[^>]*>([^<]{0,200})/i.exec(html || "");
    return m ? stripTags(m[1]) : "";
}

// Termini che indicano minori o un aspetto infantile. Il controllo non si disattiva.
// «loli» dentro «hololive» non conta: si guarda la parola intera, non un pezzo di un'altra.
// «childhood friend», «child-bearing» e il cognome «Young» non sono questo elenco.
var CJK_MINOR = /未成年/;
var WORD_MINOR = /\b(underage|toddlers?|infants?|pre-?teens?|jailbait|minors?)\b/i;

function hasMinorMark(text) {
    var raw = String(text || "");
    if (!raw) return false;
    if (CJK_MINOR.test(raw)) return true;
    var s = raw.toLowerCase().replace(/[_\-./]+/g, " ").replace(/\s+/g, " ").trim();
    s = s.replace(/\bchild\s+bearing\b/g, " ");
    return WORD_MINOR.test(s);
}

function assertAllowedText(text) {
    if (hasMinorMark(text)) {
        throw new Error("Ricerca rifiutata: il termine indica minori o un aspetto infantile.");
    }
}

function slugify(text) {
    return String(text || "")
        .trim()
        .toLowerCase()
        .replace(/['’]/g, "")
        .replace(/&/g, " and ")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function absUrl(base, href) {
    href = decodeEntities(String(href || "").trim());
    if (!href) return "";
    if (href.indexOf("http") === 0) return href;
    if (href.indexOf("//") === 0) return "https:" + href;
    if (href.charAt(0) === "/") return base + href;
    return base + "/" + href;
}

function originOf(url) {
    var m = /^(https?:\/\/[^\/?#]+)/i.exec(String(url || ""));
    return m ? m[1] : "";
}

function resolveRef(base, rel) {
    rel = String(rel || "").trim();
    if (!rel) return "";
    if (rel.indexOf("http") === 0) return rel;
    if (rel.indexOf("//") === 0) return "https:" + rel;
    var origin = originOf(base);
    if (rel.charAt(0) === "/") return origin + rel;
    var dir = String(base || "").split("?")[0];
    var cut = dir.lastIndexOf("/");
    return dir.substring(0, cut + 1) + rel;
}

function qualityLabel(height) {
    var h = height || 0;
    if (h >= 2160) return "4K";
    if (h >= 1440) return "1440p";
    if (h >= 1080) return "1080p";
    if (h >= 720) return "720p";
    if (h >= 480) return "480p";
    if (h >= 360) return "360p";
    if (h > 0) return h + "p";
    return "HLS";
}

function attr(tag, name) {
    var re = new RegExp(name + "\\s*=\\s*\"([^\"]*)\"", "i");
    var m = re.exec(tag || "");
    return m ? decodeEntities(m[1]) : "";
}

function classText(block, className) {
    var cleaned = stripIcons(block || "");
    var re = new RegExp("class=\"[^\"]*" + className + "[^\"]*\"[^>]*>([\\s\\S]*?)</span>", "i");
    var m = re.exec(cleaned);
    if (!m) return "";
    return stripTags(m[1]);
}

function parseVideos(html) {
    var list = [];
    var re = /<article\b([^>]*)>([\s\S]*?)<\/article>/gi;
    var m;
    while ((m = re.exec(html || ""))) {
        var open = m[1] || "";
        var body = m[2] || "";
        if (open.indexOf("post-card") === -1) continue;
        var href = "";
        var hm = /<a\b[^>]*href="([^"]*\/video\/[^"]+)"/i.exec(body);
        if (hm) href = decodeEntities(hm[1]);
        // Alcune schede non hanno la pagina del video: il sito le apre solo in un popup
        // e la firma del file scade. Senza una pagina da rileggere non si possono
        // controllare i tag, quindi quelle schede non entrano nell'elenco.
        if (!href) continue;
        var title = "";
        var tm = /post-card__title[\s\S]*?<a\b[^>]*>([\s\S]*?)<\/a>/i.exec(body);
        if (tm) title = stripTags(tm[1]);
        if (!title) title = attr(body, "title");
        var img = "";
        var im = /<img\b[^>]*class="[^"]*post-card__image[^"]*"[^>]*>/i.exec(body);
        if (im) img = attr(im[0], "src");
        if (!img) {
            var im2 = /<img\b[^>]*src="(https?:[^"]+)"/i.exec(body);
            if (im2) img = decodeEntities(im2[1]);
        }
        list.push({
            title: title,
            href: href,
            img: img,
            views: classText(body, "post-card__stat--views"),
            dur: classText(body, "post-card__stat--length"),
            artist: classText(body, "post-card__artist-name"),
            featured: open.indexOf("featured-video-card") !== -1,
        });
    }
    return list;
}

function parseArtistCards(html, wantSeries) {
    var list = [];
    var re = /<a\b[^>]*class="([^"]*artist-card[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
    var m;
    while ((m = re.exec(html || ""))) {
        var cls = m[1] || "";
        var isSeries = cls.indexOf("series-card") !== -1;
        if (wantSeries && !isSeries) continue;
        if (!wantSeries && isSeries) continue;
        var tag = m[0];
        var href = attr(tag, "href");
        if (!href) continue;
        if (wantSeries && href.indexOf("/categories/") === -1) continue;
        if (!wantSeries && href.indexOf("/model/") === -1) continue;
        var name = classText(m[2], "artist-card__name") || attr(tag, "title");
        var img = "";
        var im = /<img\b[^>]*>/i.exec(m[2]);
        if (im) img = attr(im[0], "src");
        list.push({ name: name, href: href, img: img });
    }
    return list;
}

function parseTagCards(html) {
    var list = [];
    var seen = {};
    var re = /<a\b[^>]*href="([^"]*\/tags\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    var m;
    while ((m = re.exec(html || ""))) {
        var href = decodeEntities(m[1]);
        if (!href || seen[href]) continue;
        if (/\/tags\/?$/.test(href)) continue;
        seen[href] = true;
        var inner = m[2] || "";
        var name = "";
        var tm = /search-card-title[^>]*>([\s\S]*?)<\//i.exec(inner);
        if (tm) name = stripTags(tm[1]);
        if (!name) {
            var h3 = /<h3[^>]*>([\s\S]*?)<\/h3>/i.exec(inner);
            if (h3) name = stripTags(h3[1]);
        }
        if (!name) name = stripTags(inner);
        if (name.charAt(0) === "#") name = name.substring(1).trim();
        if (!name) continue;
        list.push({ name: name, href: href, img: "" });
    }
    return list;
}

function hasNextPage(html) {
    return /pagination-next"\s+href\s*=/.test(html || "");
}

function lastPageNumber(html) {
    var max = 1;
    var re = /[?&](?:amp;)?[a-z_]*page=(\d+)/gi;
    var m;
    while ((m = re.exec(html || ""))) {
        var n = parseInt(m[1], 10);
        if (n > max) max = n;
    }
    return max;
}

function videoIdOf(href) {
    var m = /\/video\/([^\/?#]+)/i.exec(String(href || ""));
    return m ? m[1] : "";
}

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
    }

    get supportsLatest() {
        return true;
    }

    getBaseUrl() {
        try {
            var v = new SharedPreferences().get(PREF_BASE);
            if (v && String(v).trim()) return String(v).trim().replace(/\/+$/, "");
        } catch (e) {}
        return DEFAULT_BASE;
    }

    headers(referer) {
        return {
            "User-Agent": UA,
            "Referer": referer || (this.getBaseUrl() + "/"),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9,it;q=0.8",
        };
    }

    getHeaders(url) {
        return {
            "User-Agent": UA,
            "Referer": this.getBaseUrl() + "/",
        };
    }

    assertNotGate(code, body) {
        var title = pageTitle(body);
        var head = (title + "\n" + String(body || "").substring(0, 4000)).toLowerCase();
        if (/just a moment|attention required|cf-browser-verification|checking your browser|verify you are human/.test(head) && String(body || "").indexOf("post-card") === -1) {
            throw new Error("Rule34TV ha mostrato un controllo del browser. L'estensione non lo aggira.");
        }
        if (/verify your age|age verification|confirm your age|verifica dell'età/.test(head) && String(body || "").indexOf("post-card") === -1 && String(body || "").indexOf("player-wrap") === -1) {
            throw new Error("Rule34TV chiede una verifica dell'età. L'estensione non la aggira.");
        }
        if (code === 403 || code === 503) {
            throw new Error("Rule34TV non risponde (" + code + ").");
        }
    }

    async getHtml(url) {
        var res = await this.client.get(url, this.headers());
        var code = res && res.statusCode ? res.statusCode : 0;
        var body = res && res.body ? String(res.body) : "";
        this.assertNotGate(code, body);
        if (code && code !== 200 && code !== 404) {
            throw new Error("Rule34TV non risponde (" + code + ").");
        }
        return { code: code || 200, body: body };
    }

    isMissing(page) {
        if (!page || page.code === 404) return true;
        return /not found|\b404\b/i.test(pageTitle(page.body));
    }

    videoItem(v) {
        var bits = [];
        if (v.artist) bits.push(v.artist);
        if (v.dur) bits.push(v.dur);
        if (v.views) bits.push(v.views);
        var item = {
            name: v.title || "Video",
            imageUrl: v.img || "",
            link: absUrl(this.getBaseUrl(), v.href),
        };
        if (v.artist) item.author = v.artist;
        if (bits.length) item.description = bits.join(" · ");
        return item;
    }

    keepVideo(v) {
        if (!v || !v.href) return false;
        if (hasMinorMark(v.title) || hasMinorMark(v.artist)) return false;
        return true;
    }

    async videoListing(url, featuredOnly, skipFeatured) {
        var page = await this.getHtml(url);
        var all = parseVideos(page.body);
        var list = [];
        for (var i = 0; i < all.length; i++) {
            var v = all[i];
            if (featuredOnly && !v.featured) continue;
            if (skipFeatured && v.featured) continue;
            if (!this.keepVideo(v)) continue;
            list.push(this.videoItem(v));
        }
        return { list: list, hasNextPage: featuredOnly ? false : hasNextPage(page.body), rawCount: all.length };
    }

    // Se una pagina è tutta esclusa, si legge la successiva (poche volte) così l'elenco non resta vuoto.
    async videoListingFilled(buildUrl, page, featuredOnly, skipFeatured) {
        var current = page || 1;
        var parsed = await this.videoListing(buildUrl(current), featuredOnly, skipFeatured);
        var extra = 0;
        while (!parsed.list.length && parsed.hasNextPage && extra < 3) {
            extra++;
            current++;
            parsed = await this.videoListing(buildUrl(current), featuredOnly, skipFeatured);
        }
        return { list: parsed.list, hasNextPage: parsed.hasNextPage };
    }

    hotUrl(period, page) {
        var p = period || "alltime";
        if (p !== "day" && p !== "week" && p !== "month" && p !== "alltime") p = "alltime";
        var url = this.getBaseUrl() + "/popular?sort=" + p;
        if (page > 1) url += "&page=" + page;
        return url;
    }

    latestUrl(page) {
        var url = this.getBaseUrl() + "/";
        if (page > 1) url += "?page=" + page;
        return url;
    }

    async getPopular(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        var self = this;
        var n = page || 1;
        return this.videoListingFilled(function (p) { return self.hotUrl("alltime", p); }, n, false, false);
    }

    async getLatestUpdates(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        var self = this;
        var n = page || 1;
        return this.onlyNew(n, await this.videoListingFilled(function (p) { return self.latestUrl(p); }, n, false, n === 1));
    }

    // Sul sito la pagina 2 dei recenti ripete quasi tutta la prima (28 video su 36):
    // ogni pagina porta solo i video che le precedenti non avevano.
    onlyNew(page, rows) {
        var shared = this.hasApi("cache") && mangayomi.cache, shown = {};
        if (page > 1) {
            try { shown = (shared ? JSON.parse(shared.get("recenti") || "null") : this._shown) || {}; } catch (e) {}
        }
        rows.list = rows.list.filter(function (item) { return !(shown[item.link] < page); });
        rows.list.forEach(function (item) { shown[item.link] = page; });
        this._shown = shown;
        if (shared) {
            try { shared.set("recenti", JSON.stringify(shown), 1800000); } catch (e) {}
        }
        return rows;
    }

    directoryItem(card) {
        return {
            name: card.name || "Senza nome",
            imageUrl: card.img ? absUrl(this.getBaseUrl(), card.img) : "",
            link: absUrl(this.getBaseUrl(), card.href),
        };
    }

    filterCards(cards) {
        var out = [];
        for (var i = 0; i < cards.length; i++) {
            if (hasMinorMark(cards[i].name) || hasMinorMark(cards[i].href)) continue;
            out.push(this.directoryItem(cards[i]));
        }
        return out;
    }

    async directory(kind, page) {
        var n = page || 1;
        var path = kind === "series" ? "/categories" : (kind === "tag" ? "/tags" : "/models");
        var url = this.getBaseUrl() + path;
        if (n > 1) url += "?page=" + n;
        var res = await this.getHtml(url);
        var cards = kind === "tag" ? parseTagCards(res.body) : parseArtistCards(res.body, kind === "series");
        return { list: this.filterCards(cards), hasNextPage: hasNextPage(res.body) };
    }

    async searchDirectory(kind, query, page) {
        var tab = kind === "series" ? "series" : (kind === "tag" ? "tags" : "artists");
        var param = kind === "series" ? "series_page" : (kind === "tag" ? "tags_page" : "artists_page");
        var url = this.getBaseUrl() + "/search?q=" + encodeURIComponent(query) + "&tab=" + tab;
        if (page > 1) url += "&" + param + "=" + page;
        var res = await this.getHtml(url);
        var cards = kind === "tag" ? parseTagCards(res.body) : parseArtistCards(res.body, kind === "series");
        return { list: this.filterCards(cards), hasNextPage: hasNextPage(res.body) };
    }

    entityPath(kind, slug) {
        if (kind === "series") return "/categories/" + slug;
        if (kind === "tag") return "/tags/" + slug;
        return "/model/" + slug;
    }

    async entityVideos(kind, slug, sort, page) {
        if (hasMinorMark(slug) || hasMinorMark(slug.replace(/-/g, " "))) {
            throw new Error("Questa pagina è esclusa: il nome indica minori o un aspetto infantile.");
        }
        var order = sort === "views" ? "views" : "latest";
        var self = this;
        return this.videoListingFilled(function (p) {
            var url = self.getBaseUrl() + self.entityPath(kind, slug) + "?sort=" + order;
            if (p > 1) url += "&page=" + p;
            return url;
        }, page || 1, false, false);
    }

    async resolveEntity(kind, name) {
        assertAllowedText(name);
        var slug = slugify(name);
        if (!slug) return "";
        if (hasMinorMark(slug) || hasMinorMark(name)) {
            throw new Error("Questa pagina è esclusa: il nome indica minori o un aspetto infantile.");
        }
        var direct = await this.getHtml(this.getBaseUrl() + this.entityPath(kind, slug));
        if (!this.isMissing(direct) && parseVideos(direct.body).length) return slug;
        var found = await this.searchDirectory(kind, name, 1);
        var want = String(name || "").trim().toLowerCase();
        var exact = "";
        for (var i = 0; i < found.list.length; i++) {
            if (String(found.list[i].name || "").trim().toLowerCase() === want) {
                exact = found.list[i].link;
                break;
            }
        }
        if (!exact && found.list.length === 1) exact = found.list[0].link;
        if (!exact) return "";
        var m = /\/(?:model|categories|tags)\/([^\/?#]+)/i.exec(exact);
        return m ? m[1] : "";
    }

    async openEntity(kind, name, sort, page) {
        var slug = await this.resolveEntity(kind, name);
        if (!slug) {
            return this.searchDirectory(kind, name, page);
        }
        return this.entityVideos(kind, slug, sort, page);
    }

    queryTarget(query) {
        var s = String(query || "").trim();
        if (!s) return null;
        var low = s.toLowerCase();
        if (s.charAt(0) === "@") return { kind: "artist", name: s.substring(1).trim() };
        if (s.charAt(0) === "#") return { kind: "tag", name: s.substring(1).trim() };
        if (low.indexOf("artista:") === 0) return { kind: "artist", name: s.substring(8).trim() };
        if (low.indexOf("serie:") === 0) return { kind: "series", name: s.substring(6).trim() };
        if (low.indexOf("tag:") === 0) return { kind: "tag", name: s.substring(4).trim() };
        var video = /\/video\/([^\/?#]+)/i.exec(s);
        if (video) return { kind: "video", slug: video[1] };
        var model = /\/model\/([^\/?#]+)/i.exec(s);
        if (model) return { kind: "artist", slug: model[1] };
        var series = /\/categories\/([^\/?#]+)/i.exec(s);
        if (series && series[1] !== "") return { kind: "series", slug: series[1] };
        var tag = /\/tags\/([^\/?#]+)/i.exec(s);
        if (tag) return { kind: "tag", slug: tag[1] };
        return null;
    }

    filterValue(filters, name) {
        var arr = filters || [];
        for (var i = 0; i < arr.length; i++) {
            var f = arr[i];
            if (!f || f.type_name !== "SelectFilter" || f.name !== name) continue;
            var idx = typeof f.state === "number" ? f.state : 0;
            var values = f.values || [];
            var v = values[idx];
            return v && v.value ? String(v.value) : "";
        }
        return "";
    }

    // Artista, poi serie, poi tag: lo slug del nome deve essere proprio quella pagina.
    async exactEntity(text) {
        var slug = slugify(text);
        if (!slug || hasMinorMark(slug) || hasMinorMark(slug.replace(/-/g, " "))) return null;
        var base = this.getBaseUrl();
        var kinds = ["artist", "series", "tag"];
        var self = this;
        var pages = await pool(kinds, 3, function (kind) {
            return self.getHtml(base + self.entityPath(kind, slug));
        });
        var hits = [];
        for (var i = 0; i < kinds.length; i++) {
            var page = pages[i];
            if (!page || self.isMissing(page)) continue;
            if (!parseVideos(page.body).length) continue;
            hits.push(kinds[i]);
        }
        if (!hits.length) return null;
        // Una sola pagina: è quella (Femdom68 è solo un artista, «high heels» solo un tag).
        // Se lo stesso nome è serie e anche un artista omonimo (iwara), vale il catalogo.
        if (hits.length === 1) return { kind: hits[0], slug: slug };
        if (hits.indexOf("series") !== -1) return { kind: "series", slug: slug };
        if (hits.indexOf("tag") !== -1) return { kind: "tag", slug: slug };
        return { kind: "artist", slug: slug };
    }

    async search(query, page, filters) {
        var text = String(query == null ? "" : query).trim();
        if (text) assertAllowedText(text);
        var n = page || 1;
        var sezione = this.filterValue(filters, "Sezione") || "recenti";
        var mostra = this.filterValue(filters, "Mostra") || "video";
        var ordine = this.filterValue(filters, "Ordine") || "latest";
        var periodo = this.filterValue(filters, "Periodo Hot") || "day";
        var target = this.queryTarget(text);
        var self = this;

        if (target) {
            if (target.kind === "video") {
                var one = await this.getDetail(this.getBaseUrl() + "/video/" + target.slug);
                return {
                    list: [{ name: one.name, imageUrl: one.imageUrl, link: one.link, author: one.author || "", description: one.description || "" }],
                    hasNextPage: false,
                };
            }
            if (target.slug) return this.entityVideos(target.kind, target.slug, ordine, n);
            return this.openEntity(target.kind, target.name, ordine, n);
        }

        if (text && (sezione === "artisti" || sezione === "serie" || sezione === "tag")) {
            var kind = sezione === "serie" ? "series" : (sezione === "tag" ? "tag" : "artist");
            if (mostra === "schede") return this.searchDirectory(kind, text, n);
            return this.openEntity(kind, text, ordine, n);
        }

        if (text) {
            // Il nome semplice, senza @, è la pagina dell'artista, della serie o del tag
            // quando il sito ce l'ha. È quello che Mangayomi cerca toccando un genere.
            var exact = await this.exactEntity(text);
            if (exact) return this.entityVideos(exact.kind, exact.slug, ordine, n);
            return this.videoListingFilled(function (p) {
                var url = self.getBaseUrl() + "/search?q=" + encodeURIComponent(text) + "&tab=videos&sort=" + (ordine === "views" ? "views" : "latest");
                if (p > 1) url += "&videos_page=" + p;
                return url;
            }, n, false, false);
        }

        if (sezione === "evidenza") {
            if (n > 1) return { list: [], hasNextPage: false };
            return this.videoListing(this.getBaseUrl() + "/", true, false);
        }
        if (sezione === "hot") {
            return this.videoListingFilled(function (p) { return self.hotUrl(periodo, p); }, n, false, false);
        }
        if (sezione === "artisti") return this.directory("artist", n);
        if (sezione === "serie") return this.directory("series", n);
        if (sezione === "tag") return this.directory("tag", n);
        return this.getLatestUpdates(n);
    }

    // La sezione va fino al titolo successivo di pagina. Gli h3 delle schede
    // (post-card__title) non chiudono la sezione, altrimenti i simili restano fuori.
    sectionOf(html, heading) {
        var src = String(html || "");
        var re = new RegExp("<h[23][^>]*>(?:(?!</h[23]>)[\\s\\S])*" + heading + "(?:(?!</h[23]>)[\\s\\S])*</h[23]>", "i");
        var m = re.exec(src);
        if (!m) return "";
        var rest = src.substring(m.index + m[0].length);
        var end = rest.search(/<h[23][^>]*class="[^"]*post-(?:section|aside)-title|id="comment-|id="video-popup"/i);
        if (end > 0) return rest.substring(0, end);
        return rest;
    }

    chipNames(block, seriesOnly) {
        var out = [];
        var re = /<a\b[^>]*class="([^"]*tag-chip[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
        var m;
        while ((m = re.exec(block || ""))) {
            var isSeries = m[1].indexOf("tag-chip--series") !== -1;
            if (seriesOnly && !isSeries) continue;
            if (!seriesOnly && isSeries) continue;
            var name = stripTags(m[2]);
            if (name.charAt(0) === "#") name = name.substring(1).trim();
            if (name) out.push(name);
        }
        return out;
    }

    async getDetail(url) {
        var full = absUrl(this.getBaseUrl(), String(url || ""));
        var path = full.replace(/^https?:\/\/[^\/]+/i, "");
        if (/\/model\/[^\/?#]+/i.test(path)) return this.entityDetail("artist", path);
        if (/\/categories\/[^\/?#]+/i.test(path)) return this.entityDetail("series", path);
        if (/\/tags\/[^\/?#]+/i.test(path)) return this.entityDetail("tag", path);
        return this.videoDetail(full);
    }

    async entityDetail(kind, path) {
        var slug = "";
        var m = /\/(?:model|categories|tags)\/([^\/?#]+)/i.exec(path);
        if (m) slug = m[1];
        if (hasMinorMark(slug) || hasMinorMark(decodeURIComponentSafe(slug).replace(/-/g, " "))) {
            throw new Error("Questa pagina è esclusa: il nome indica minori o un aspetto infantile.");
        }
        var order = "latest";
        var firstUrl = this.getBaseUrl() + this.entityPath(kind, slug) + "?sort=" + order;
        var first = await this.getHtml(firstUrl);
        if (this.isMissing(first)) throw new Error("Questa pagina non esiste più su Rule34TV.");
        var title = pageTitle(first.body).replace(/\s*[-|].*$/, "").trim() || slug;
        if (hasMinorMark(title)) throw new Error("Questa pagina è esclusa: il nome indica minori o un aspetto infantile.");
        var last = lastPageNumber(first.body);
        if (last > 12) last = 12;
        var pages = [first.body];
        var jobs = [];
        for (var p = 2; p <= last; p++) jobs.push(firstUrl + "&page=" + p);
        var self = this;
        var rest = await pool(jobs, 4, function (u) { return self.getHtml(u); });
        for (var i = 0; i < rest.length; i++) {
            if (rest[i] && rest[i].body) pages.push(rest[i].body);
        }
        var chapters = [];
        var seen = {};
        var cover = "";
        for (var a = 0; a < pages.length; a++) {
            var videos = parseVideos(pages[a]);
            for (var b = 0; b < videos.length; b++) {
                var v = videos[b];
                if (!this.keepVideo(v)) continue;
                var id = videoIdOf(v.href);
                if (!id || seen[id]) continue;
                seen[id] = true;
                if (!cover && v.img) cover = v.img;
                // Solo «Episodio N»: un numero nel titolo (77133, 2026…) diventa
                // per Mangayomi il numero dell'episodio e fa comparire «episodi mancanti».
                var ch = { name: "Episodio " + (chapters.length + 1), url: absUrl(this.getBaseUrl(), v.href) };
                if (this.hasApi("stableEpisodeIds")) ch.id = "video:" + id;
                if (this.hasApi("episodes")) {
                    if (v.title && v.title.trim()) ch.name = v.title.trim();
                    if (v.dur) ch.duration = String(v.dur);
                }
                if (v.img) ch.thumbnailUrl = v.img;
                chapters.push(ch);
            }
        }
        var h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(first.body);
        var name = h1 ? stripTags(stripIcons(h1[1])) : title;
        return {
            name: name || title,
            link: this.getBaseUrl() + this.entityPath(kind, slug),
            imageUrl: cover,
            description: chapters.length ? (chapters.length + " video in questa scheda.") : "Nessun video.",
            genre: [],
            status: 0,
            chapters: chapters,
        };
    }

    pushGenre(genre, name) {
        var n = String(name || "").replace(/\bverified\b/gi, " ").replace(/\s+/g, " ").trim();
        if (!n || hasMinorMark(n)) return;
        for (var i = 0; i < genre.length; i++) {
            if (genre[i].toLowerCase() === n.toLowerCase()) return;
        }
        genre.push(n);
    }

    async videoDetail(full) {
        var page = await this.getHtml(full);
        if (this.isMissing(page)) throw new Error("Questo video non esiste più su Rule34TV.");
        var html = page.body;
        var h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
        var title = h1 ? stripTags(h1[1]) : pageTitle(html);
        var artistBlock = stripIcons(this.sectionOf(html, "Artist") || html);
        var artist = "";
        var am = /model-card__name[^>]*>([\s\S]*?)<\/span>/i.exec(artistBlock);
        if (am) artist = stripTags(am[1]).replace(/\bverified\b/gi, " ").replace(/\s+/g, " ").trim();
        var series = this.chipNames(this.sectionOf(html, "Series"), true);
        var tags = this.chipNames(this.sectionOf(html, "Tags"), false);
        if (hasMinorMark(title) || hasMinorMark(artist)) {
            throw new Error("Questo video è escluso: titolo, tag o serie indicano minori.");
        }
        for (var i = 0; i < series.length; i++) {
            if (hasMinorMark(series[i])) throw new Error("Questo video è escluso: titolo, tag o serie indicano minori.");
        }
        for (var t = 0; t < tags.length; t++) {
            if (hasMinorMark(tags[t])) throw new Error("Questo video è escluso: titolo, tag o serie indicano minori.");
        }
        var meta = /class="post-meta\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i.exec(html);
        var metaHtml = meta ? meta[1] : "";
        var views = "";
        var vm = /visibility[\s\S]{0,80}<b>([^<]+)<\/b>/i.exec(metaHtml);
        if (vm) views = stripTags(vm[1]);
        var dur = "";
        var dm = /schedule[\s\S]{0,80}<b>([^<]+)<\/b>/i.exec(metaHtml);
        if (dm) dur = stripTags(dm[1]);
        if (!dur) dur = clockFromSchema(html);
        var about = "";
        var desc = /id="desc-clamp"[^>]*>([\s\S]*?)<\/div>/i.exec(html);
        if (desc) about = stripTags(desc[1]);
        var head = [];
        if (dur && !this.hasApi("episodes")) head.push("Durata " + dur);
        if (views) head.push(views + " visualizzazioni");
        if (artist) head.push(artist);
        var description = head.join(" · ");
        if (about) description = description ? (description + "\n\n" + about) : about;
        var genre = [];
        this.pushGenre(genre, artist);
        for (var s = 0; s < series.length; s++) this.pushGenre(genre, series[s]);
        for (var g = 0; g < tags.length; g++) this.pushGenre(genre, tags[g]);
        var og = /property="og:image"[^>]*content="([^"]+)"/i.exec(html) || /content="([^"]+)"[^>]*property="og:image"/i.exec(html);
        var image = og ? decodeEntities(og[1]) : "";
        var when = "";
        var time = /datetime="([^"]+)"/i.exec(html);
        if (time) {
            var ms = Date.parse(time[1]);
            if (ms) when = String(ms);
        }
        // Un solo episodio, chiamato «Episodio 1» e nient'altro: il titolo del video
        // è già il nome della scheda. I simili e gli altri video dell'artista non
        // stanno qui; quelli dell'artista si aprono toccando il suo genere.
        var chapter = { name: "Episodio 1", url: full };
        if (this.hasApi("episodes")) {
            chapter.name = "Guarda";
            if (dur) chapter.duration = dur;
        }
        var videoId = videoIdOf(full);
        if (this.hasApi("stableEpisodeIds") && videoId) chapter.id = "video:" + videoId;
        if (image) chapter.thumbnailUrl = image;
        if (when) chapter.dateUpload = when;
        var chapters = [chapter];
        var detail = {
            name: title || "Video",
            link: full,
            imageUrl: image,
            description: description || "Nessuna descrizione.",
            genre: genre,
            status: 1,
            chapters: chapters,
        };
        if (artist) detail.author = artist;
        return detail;
    }

    playlistEntries(text, fallbackUrl) {
        var lines = String(text || "").split(/\r?\n/);
        var items = [];
        var pending = null;
        for (var i = 0; i < lines.length; i++) {
            var line = lines[i].replace(/^\s+|\s+$/g, "");
            if (line.indexOf("#EXT-X-STREAM-INF") === 0) {
                var res = /RESOLUTION=(\d+)x(\d+)/i.exec(line);
                var bw = /BANDWIDTH=(\d+)/i.exec(line);
                pending = {
                    height: res ? parseInt(res[2], 10) : 0,
                    bandwidth: bw ? parseInt(bw[1], 10) : 0,
                };
                continue;
            }
            if (!line || line.charAt(0) === "#") continue;
            if (pending) {
                items.push({
                    url: resolveRef(fallbackUrl, line),
                    height: pending.height,
                    bandwidth: pending.bandwidth,
                });
                pending = null;
            }
        }
        if (!items.length) return [{ url: fallbackUrl, quality: "HLS", height: 0 }];
        items.sort(function (a, b) {
            if (b.height !== a.height) return b.height - a.height;
            return b.bandwidth - a.bandwidth;
        });
        var out = [];
        var seen = {};
        for (var j = 0; j < items.length; j++) {
            if (!items[j].url || seen[items[j].url]) continue;
            seen[items[j].url] = true;
            out.push({ url: items[j].url, quality: qualityLabel(items[j].height), height: items[j].height });
        }
        return out.length ? out : [{ url: fallbackUrl, quality: "HLS", height: 0 }];
    }

    async getVideoList(url) {
        var full = absUrl(this.getBaseUrl(), String(url || ""));
        var detailHtml = await this.getHtml(full);
        if (this.isMissing(detailHtml)) throw new Error("Questo video non esiste più su Rule34TV.");
        var html = detailHtml.body;
        var h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
        var title = h1 ? stripTags(h1[1]) : "";
        var series = this.chipNames(this.sectionOf(html, "Series"), true);
        var tags = this.chipNames(this.sectionOf(html, "Tags"), false);
        if (hasMinorMark(title)) throw new Error("Questo video è escluso: titolo, tag o serie indicano minori.");
        for (var i = 0; i < series.length; i++) {
            if (hasMinorMark(series[i])) throw new Error("Questo video è escluso: titolo, tag o serie indicano minori.");
        }
        for (var t = 0; t < tags.length; t++) {
            if (hasMinorMark(tags[t])) throw new Error("Questo video è escluso: titolo, tag o serie indicano minori.");
        }
        var source = "";
        var sm = /data-source="([^"]+)"/i.exec(html);
        if (sm) source = decodePlayerSource(sm[1]);
        if (!source) {
            var pm = /data-primary="([^"]+)"/i.exec(html);
            if (pm) source = decodePlayerSource(pm[1]);
        }
        if (!source) {
            if (/data-player-mode="iframe"/i.test(html)) {
                throw new Error("Questo video è incorporato da un altro sito e Rule34TV non dà un file.");
            }
            throw new Error("Rule34TV non ha dato l'indirizzo del video.");
        }
        var playlist = await this.client.get(source, this.headers(full));
        var code = playlist && playlist.statusCode ? playlist.statusCode : 0;
        var body = playlist && playlist.body ? String(playlist.body) : "";
        if (code && code !== 200) throw new Error("La playlist del video non risponde (" + code + ").");
        if (body.indexOf("#EXTM3U") === -1) throw new Error("Rule34TV non ha dato una playlist video.");
        var entries = this.playlistEntries(body, source);
        var headers = { "User-Agent": UA, "Referer": full };
        var out = [];
        for (var e = 0; e < entries.length; e++) {
            out.push({
                url: entries[e].url,
                originalUrl: entries[e].url,
                quality: entries[e].quality,
                headers: headers,
            });
        }
        return out;
    }

    getFilterList() {
        function opt(pairs) {
            var out = [];
            for (var i = 0; i < pairs.length; i++) {
                out.push({ type_name: "SelectOption", name: pairs[i][1], value: pairs[i][0] });
            }
            return out;
        }
        return [
            {
                type_name: "HeaderFilter",
                name: "Popolari è Hot di sempre. Recenti sono gli ultimi caricati. In evidenza è la fascia della home (solo la prima pagina). Hot usa i periodi del sito. Artisti, Serie e Tag: senza testo è l'elenco; con un nome si aprono i suoi video, a pagine. Cercare il nome di un artista, di una serie o di un tag (anche senza @) apre quella pagina: è quello che fa Mangayomi toccando un genere. Il sito non ha compilation, playlist, più votati, durata minima né ordine casuale. I video che indicano minori non compaiono e la ricerca di quei termini viene rifiutata.",
            },
            {
                type_name: "SelectFilter",
                name: "Sezione",
                state: 0,
                values: opt([
                    ["recenti", "Recenti"],
                    ["evidenza", "In evidenza"],
                    ["hot", "Hot"],
                    ["artisti", "Artisti"],
                    ["serie", "Serie"],
                    ["tag", "Tag"],
                ]),
            },
            {
                type_name: "SelectFilter",
                name: "Mostra",
                state: 0,
                values: opt([
                    ["video", "Video"],
                    ["schede", "Schede (elenco)"],
                ]),
            },
            {
                type_name: "SelectFilter",
                name: "Ordine",
                state: 0,
                values: opt([
                    ["latest", "Più recenti"],
                    ["views", "Più visti"],
                ]),
            },
            {
                type_name: "SelectFilter",
                name: "Periodo Hot",
                state: 0,
                values: opt([
                    ["day", "Ultimi 3 giorni"],
                    ["week", "Ultimi 7 giorni"],
                    ["month", "Ultimo mese"],
                    ["alltime", "Sempre"],
                ]),
            },
        ];
    }

    getSourcePreferences() {
        return [
            {
                key: PREF_BASE,
                editTextPreference: {
                    title: "Dominio Rule34TV",
                    summary: "Cambialo se il sito cambia indirizzo (es. https://rule34tv.com)",
                    value: DEFAULT_BASE,
                    dialogTitle: "Dominio Rule34TV",
                    dialogMessage: "URL base, senza slash finale",
                },
            },
        ];
    }
}

function clockFromSchema(html) {
    var m = /"duration"\s*:\s*"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?"/i.exec(html || "");
    if (!m || (!m[1] && !m[2] && !m[3])) return "";
    var h = parseInt(m[1] || "0", 10);
    var min = parseInt(m[2] || "0", 10);
    var s = parseInt(m[3] || "0", 10);
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    if (h) return pad(h) + ":" + pad(min) + ":" + pad(s);
    return pad(min) + ":" + pad(s);
}

function decodeURIComponentSafe(s) {
    try { return decodeURIComponent(s); } catch (e) { return s; }
}

function pool(items, limit, fn) {
    var out = new Array(items.length);
    var next = 0;
    function worker() {
        if (next >= items.length) return Promise.resolve();
        var idx = next++;
        return fn(items[idx], idx).then(function (value) {
            out[idx] = value;
            return worker();
        });
    }
    var jobs = [];
    var n = limit < items.length ? limit : items.length;
    for (var i = 0; i < n; i++) jobs.push(worker());
    return Promise.all(jobs).then(function () { return out; });
}
