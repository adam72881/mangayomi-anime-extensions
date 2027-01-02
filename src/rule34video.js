const mangayomiSources = [
    {
        "name": "Rule34Video",
        "lang": "en",
        "baseUrl": "https://rule34video.com",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=rule34video.com",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.0.4",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/rule34video.js",
    },
];

const DEFAULT_BASE = "https://rule34video.com";
const PREF_BASE = "rule34video_base_url";
// Stesso User-Agent delle altre sorgenti video. Sulla TV Tizen Cookie, Referer e
// User-Agent messi qui vengono tolti: le pagine e le miniature rispondono anche
// senza. Il file in get_file no, finché non si segue il rimando al CDN.
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// Termini che indicano minori o un aspetto infantile. Il controllo non si disattiva.
// «loli» dentro «hololive» non conta: si guarda la parola intera.
// «childhood», «child-bearing», il cognome «Young», «childe», «cumshot»,
// «high school», «school uniform», «little witch» e «Aizawa Shota» (è il nome
// di un adulto) non sono questo elenco. Sul sito i tag loli, shota e underage
// non hanno una pagina; schoolgirl, young boy e little boy sì.
var CJK_MINOR = /未成年/;
var WORD_MINOR = /\b(underage|under-?aged|toddlers?|infants?|pre-?teens?|jailbait|minors?)\b/i;

function hasMinorMark(text) {
    var raw = String(text || "");
    if (!raw) return false;
    if (CJK_MINOR.test(raw)) return true;
    var s = raw.toLowerCase().replace(/[_\-./]+/g, " ").replace(/\s+/g, " ").trim();
    s = s.replace(/\bchild\s+bearing\b/g, " ");
    s = s.replace(/\baizawa\s+shota\b/g, " ");
    s = s.replace(/\bshota\s+aizawa\b/g, " ");
    return WORD_MINOR.test(s);
}

function assertAllowedText(text) {
    if (hasMinorMark(text)) {
        throw new Error("Ricerca rifiutata: il termine indica minori o un aspetto infantile.");
    }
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

function pageTitle(html) {
    var m = /<title[^>]*>([^<]{0,200})/i.exec(html || "");
    return m ? stripTags(m[1]) : "";
}

function attr(tag, name) {
    var re = new RegExp(name + "\\s*=\\s*\"([^\"]*)\"", "i");
    var m = re.exec(tag || "");
    if (m) return decodeEntities(m[1]);
    re = new RegExp(name + "\\s*=\\s*'([^']*)'", "i");
    m = re.exec(tag || "");
    return m ? decodeEntities(m[1]) : "";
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

function decodeURIComponentSafe(s) {
    try { return decodeURIComponent(s); } catch (e) { return s; }
}

function cleanName(text) {
    return String(text || "").replace(/\bverified\b/gi, " ").replace(/\s+/g, " ").trim();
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

function searchSlug(text) {
    return encodeURIComponent(String(text || "").trim()).replace(/%20/g, "+");
}

function clockSeconds(total) {
    var n = total || 0;
    if (n < 0) n = 0;
    var s = n % 60;
    var m = Math.floor(n / 60);
    var h = Math.floor(m / 60);
    m = m % 60;
    function pad(x) { return (x < 10 ? "0" : "") + x; }
    if (h) return h + ":" + pad(m) + ":" + pad(s);
    return m + ":" + pad(s);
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

function heightOfSource(url, label) {
    var lab = String(label || "").toLowerCase().replace(/\s+/g, "");
    if (lab === "4k" || lab === "2160p") return 2160;
    if (lab === "2k" || lab === "1440p") return 1440;
    var named = /^(\d{3,4})p$/.exec(lab);
    if (named) return parseInt(named[1], 10);
    var file = /_(\d{3,4})p?\.mp4/i.exec(String(url || ""));
    if (!file) return 0;
    var n = parseInt(file[1], 10);
    if (n === 240 || n === 360 || n === 480 || n === 720 || n === 1080 || n === 1440 || n === 2160) return n;
    return 0;
}

function qualityLabel(height, label) {
    var lab = String(label || "").toLowerCase().replace(/\s+/g, "");
    if (lab === "4k" || height >= 2000) return "4K";
    if (height >= 1440) return "1440p";
    if (height >= 1080) return "1080p";
    if (height >= 720) return "720p";
    if (height >= 480) return "480p";
    if (height >= 360) return "360p";
    if (height > 0) return height + "p";
    if (lab) return String(label);
    return "MP4";
}

function headerOf(res, name) {
    var headers = res && res.headers ? res.headers : null;
    if (!headers) return "";
    var want = String(name || "").toLowerCase();
    if (typeof headers.get === "function") {
        var v = headers.get(name);
        return v == null ? "" : String(v);
    }
    var keys = [];
    if (Array.isArray(headers)) {
        for (var i = 0; i < headers.length; i++) keys.push(headers[i]);
    } else {
        for (var k in headers) {
            if (String(k).toLowerCase() === want) {
                var val = headers[k];
                if (Array.isArray(val)) return val.join("\n");
                return val == null ? "" : String(val);
            }
        }
    }
    return "";
}

function cookiePair(res, name) {
    var raw = headerOf(res, "set-cookie");
    if (!raw) return "";
    var re = new RegExp("(?:^|[\\n,;]\\s*)" + name + "=([^;,\\s]+)", "i");
    var m = re.exec(raw);
    return m ? m[1] : "";
}

function splitList(text) {
    var out = [];
    var parts = String(text || "").split(",");
    for (var i = 0; i < parts.length; i++) {
        var name = cleanName(decodeEntities(parts[i]));
        if (name) out.push(name);
    }
    return out;
}

function jsonItems(body) {
    var data = null;
    try { data = JSON.parse(String(body || "")); } catch (e) { return []; }
    var items = data && data.items;
    if (!items || typeof items === "string") return [];
    return items;
}

function exactItem(items, name) {
    var want = String(name || "").trim().toLowerCase();
    if (!want) return null;
    for (var i = 0; i < items.length; i++) {
        var title = String(items[i].title || "").trim().toLowerCase();
        if (title === want && items[i].dir) return items[i];
    }
    return null;
}

function parseVideos(html) {
    var list = [];
    var seen = {};
    var re = /data-video-card-id="(\d+)"([\s\S]{0,5000}?)(?=data-video-card-id="|class="footer\b|id="footer")/gi;
    var m;
    while ((m = re.exec(html || ""))) {
        var id = m[1];
        if (seen[id]) continue;
        var chunk = m[2] || "";
        var head = chunk.substring(0, 900);
        // La pagina di un utente mette titolo e indirizzo sulla scheda.
        // Le liste del sito li mettono sul link con classe th.
        var link = attr(head, "data-url");
        var title = attr(head, "data-title");
        var a = /<a\b[^>]*class="[^"]*\b(?:th|ma-thumb)\b[^"]*"[^>]*>/i.exec(chunk);
        if (a) {
            if (!link) link = attr(a[0], "href");
            if (!title) title = attr(a[0], "title");
        }
        if (!link || link.indexOf("/video/") === -1) continue;
        seen[id] = true;
        if (!title) {
            var tm = /class="thumb_title"[^>]*>([\s\S]*?)<\/div>/i.exec(chunk);
            if (tm) title = stripTags(tm[1]);
        }
        var img = "";
        var im = /<img\b[^>]*>/i.exec(chunk);
        if (im) {
            img = attr(im[0], "data-rd-src");
            if (!img || img.indexOf("data:") === 0) {
                var src = attr(im[0], "src");
                if (src.indexOf("http") === 0) img = src;
            }
            if (!img || img.indexOf("data:") === 0) img = attr(im[0], "data-rd-jpg");
        }
        var dur = "";
        var rawDur = attr(head, "data-dur");
        if (rawDur && /^\d+$/.test(rawDur)) dur = clockSeconds(parseInt(rawDur, 10));
        if (!dur) {
            var dm = /class="time"[^>]*>([^<]+)/i.exec(chunk);
            if (dm) dur = stripTags(dm[1]);
        }
        var views = attr(head, "data-views");
        if (!views) {
            var vm = /video-views-count[\s\S]{0,240}?<\/div>/i.exec(chunk);
            if (vm) views = stripTags(vm[0]);
        }
        list.push({
            id: id,
            title: title,
            href: link,
            img: img,
            dur: dur,
            views: views,
        });
    }
    return list;
}

function parseModelCards(html) {
    var list = [];
    var seen = {};
    var re = /<a\b[^>]*href="([^"]*\/(?:models|categories)\/([^"\/?#]+)\/?)"[^>]*class="[^"]*\bitem\b[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
    var m;
    while ((m = re.exec(html || ""))) {
        var href = decodeEntities(m[1]);
        var slug = m[2];
        if (!slug || /^\d+$/.test(slug) || seen[href]) continue;
        seen[href] = true;
        var inner = m[3] || "";
        var name = "";
        var nm = /class="name"[^>]*>([\s\S]*?)<\/div>/i.exec(inner);
        if (nm) name = stripTags(nm[1].split(/<div\b/i)[0]);
        if (!name) name = slug.replace(/-/g, " ");
        var img = "";
        var im = /<img\b[^>]*>/i.exec(inner);
        if (im) {
            var src = attr(im[0], "src");
            if (src.indexOf("http") === 0) img = src;
        }
        var kind = href.indexOf("/categories/") !== -1 ? "category" : "model";
        list.push({ name: name, href: href, img: img, kind: kind });
    }
    return list;
}

function parseTagLinks(html) {
    var list = [];
    var seen = {};
    var re = /<a\b[^>]*href="([^"]*\/tags\/([^"\/?#]+)\/?)"[^>]*>([\s\S]*?)<\/a>/gi;
    var m;
    while ((m = re.exec(html || ""))) {
        var href = decodeEntities(m[1]);
        var slug = m[2];
        if (!slug || seen[slug]) continue;
        if (slug === "tags") continue;
        seen[slug] = true;
        var name = stripTags(m[3] || "");
        name = name.replace(/\s+[–\-]\s*[\d.,]+\s*[kmb]?\s*$/i, "").trim();
        if (!name || name.length > 80) continue;
        list.push({ name: name, href: href, img: "", kind: "tag" });
    }
    return list;
}

// Classifica dei personaggi: il primo di ogni serie ha un'immagine, gli altri no.
function parseCharacters(html) {
    var list = [], seen = {}, covers = {}, m;
    var top = /<a\b[^>]*href="([^"]*\/tags\/([^"\/?#]+)\/?)"[^>]*class="cs-top"[^>]*>([\s\S]*?)<\/a>/gi;
    while ((m = top.exec(html || ""))) {
        var photo = /<img\b[^>]*\bsrc="(https?:[^"]+)"/i.exec(m[3]);
        var name = /class="cs-top__n"[^>]*>([\s\S]*?)<\/b>/i.exec(m[3]);
        covers[m[2]] = { img: photo ? decodeEntities(photo[1]) : "", name: name ? stripTags(name[1]) : "" };
    }
    parseTagLinks(html).forEach(function (card) {
        var slug = (/\/tags\/([^\/?#]+)/.exec(card.href) || [])[1];
        var known = covers[slug];
        if (known) {
            card.img = known.img;
            if (known.name) card.name = known.name;
        }
        seen[slug] = true;
        list.push(card);
    });
    // Il nome del primo è dentro un riquadro lungo, che l'elenco dei tag scarta.
    Object.keys(covers).reverse().forEach(function (slug) {
        if (!seen[slug] && covers[slug].name) list.unshift({ name: covers[slug].name, href: "/tags/" + slug + "/", img: covers[slug].img, kind: "tag" });
    });
    return list;
}

function parseMembers(html) {
    var list = [];
    var seen = {};
    var re = /<a\b[^>]*class="[^"]*cp-pr__n[^"]*"[^>]*href="([^"]*\/members\/(\d+)\/?)"[^>]*>([\s\S]*?)<\/a>/i;
    // Ogni utente è un riquadro cp-pr: foto del profilo, poi nome.
    var blocks = String(html || "").split(/<div class="cp-pr"/);
    for (var i = 1; i < blocks.length; i++) {
        var m = re.exec(blocks[i]);
        if (!m || seen[m[2]]) continue;
        seen[m[2]] = true;
        var photo = /<img\b[^>]*\bsrc="([^"]+\/avatars\/[^"]+)"/i.exec(blocks[i]);
        list.push({
            name: stripTags(m[3] || ""),
            href: decodeEntities(m[1]),
            img: photo ? decodeEntities(photo[1]) : "",
            kind: "member",
            id: m[2],
        });
    }
    return list;
}

function hasNextPath(html, nextPath) {
    if (!nextPath) return false;
    return String(html || "").indexOf(nextPath) !== -1;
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
        this.session = "";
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

    rememberSession(res) {
        var token = cookiePair(res, "kt_acctoken");
        var php = cookiePair(res, "PHPSESSID");
        var parts = [];
        if (token) parts.push("kt_acctoken=" + token);
        if (php) parts.push("PHPSESSID=" + php);
        if (parts.length) this.session = parts.join("; ");
    }

    assertNotGate(code, body) {
        var title = pageTitle(body);
        var head = (title + "\n" + String(body || "").substring(0, 4000)).toLowerCase();
        var hasList = String(body || "").indexOf("data-video-card-id") !== -1 || String(body || "").indexOf("flashvars") !== -1;
        if (/just a moment|attention required|cf-browser-verification|checking your browser|verify you are human/.test(head) && !hasList) {
            throw new Error("Rule34Video ha mostrato un controllo del browser. L'estensione non lo aggira.");
        }
        if (/verify your age|age verification|confirm your age|i am 18|enter only if you are/.test(head) && !hasList) {
            throw new Error("Rule34Video chiede una verifica dell'età e la pagina non contiene i video. L'estensione non la aggira.");
        }
        if ((code === 403 || code === 503) && !hasList) {
            throw new Error("Rule34Video non risponde (" + code + ").");
        }
    }

    async getHtml(url) {
        var res = await this.client.get(url, this.headers());
        this.rememberSession(res);
        var code = res && res.statusCode ? res.statusCode : 0;
        var body = res && res.body ? String(res.body) : "";
        this.assertNotGate(code, body);
        if (code && code !== 200 && code !== 404) {
            throw new Error("Rule34Video non risponde (" + code + ").");
        }
        return { code: code || 200, body: body };
    }

    async getJson(path, query) {
        var url = this.getBaseUrl() + path + "?q=" + encodeURIComponent(query);
        var res = await this.client.get(url, {
            "User-Agent": UA,
            "Accept": "application/json,text/plain,*/*",
            "Referer": this.getBaseUrl() + "/",
        });
        this.rememberSession(res);
        var code = res && res.statusCode ? res.statusCode : 0;
        if (code && code !== 200) return [];
        return jsonItems(res && res.body);
    }

    isMissing(page) {
        if (!page || page.code === 404) return true;
        return /not found|\b404\b/i.test(pageTitle(page.body));
    }

    videoItem(v) {
        var bits = [];
        if (v.dur) bits.push(v.dur);
        if (v.views) bits.push(v.views);
        var item = {
            name: v.title || "Video",
            imageUrl: v.img ? absUrl(this.getBaseUrl(), v.img) : "",
            link: absUrl(this.getBaseUrl(), v.href),
        };
        if (bits.length) item.description = bits.join(" · ");
        return item;
    }

    keepVideo(v) {
        if (!v || !v.href) return false;
        var slug = "";
        var sm = /\/video\/\d+\/([^\/?#]+)/i.exec(v.href);
        if (sm) slug = decodeURIComponentSafe(sm[1]).replace(/-/g, " ");
        if (hasMinorMark(v.title) || hasMinorMark(slug)) return false;
        return true;
    }

    async videoListing(url) {
        var page = await this.getHtml(url);
        var all = parseVideos(page.body);
        var list = [];
        for (var i = 0; i < all.length; i++) {
            if (!this.keepVideo(all[i])) continue;
            list.push(this.videoItem(all[i]));
        }
        return { list: list, body: page.body, rawCount: all.length };
    }

    async videoListingFilled(buildUrl, page) {
        var current = page || 1;
        var parsed = await this.videoListing(buildUrl(current));
        var extra = 0;
        var next = this.nextOf(buildUrl(current), parsed.body);
        while (!parsed.list.length && next && extra < 3) {
            extra++;
            current++;
            parsed = await this.videoListing(buildUrl(current));
            next = this.nextOf(buildUrl(current), parsed.body);
        }
        return { list: parsed.list, hasNextPage: !!next };
    }

    nextOf(url, html) {
        var path = String(url || "").replace(/^https?:\/\/[^\/]+/i, "");
        var q = path.indexOf("?");
        var base = q === -1 ? path : path.substring(0, q);
        var query = q === -1 ? "" : path.substring(q);
        if (/\/members\/\d+\/videos\/?/.test(base)) {
            var cur = 1;
            var fm = /[?&]from_videos=(\d+)/.exec(query);
            if (fm) cur = parseInt(fm[1], 10);
            var n = cur + 1;
            if (String(html || "").indexOf("from_videos=" + n) === -1) return "";
            return "from_videos=" + n;
        }
        var page = 1;
        var pm = /\/(\d+)\/$/.exec(base);
        if (pm) {
            page = parseInt(pm[1], 10);
            base = base.substring(0, base.length - pm[0].length) + "/";
        }
        if (base.charAt(base.length - 1) !== "/") base += "/";
        var nextPath = base + (page + 1) + "/";
        if (!hasNextPath(html, nextPath)) return "";
        return nextPath;
    }

    queryString(params) {
        var keys = ["sort_by", "flag1", "flag2", "duration_from", "duration_to", "is_hd", "post_date_from", "from_videos"];
        var parts = [];
        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            if (params && params[k]) parts.push(k + "=" + encodeURIComponent(params[k]));
        }
        return parts.length ? "?" + parts.join("&") : "";
    }

    listUrl(path, page, params) {
        var p = path;
        if (p.charAt(0) !== "/") p = "/" + p;
        var extra = {};
        var src = params || {};
        for (var k in src) extra[k] = src[k];
        if (/\/members\/\d+\/videos\/?$/.test(p.replace(/\/+$/, "") + "/")) {
            if (p.charAt(p.length - 1) !== "/") p += "/";
            if ((page || 1) > 1) extra.from_videos = String(page);
            return this.getBaseUrl() + p + this.queryString(extra);
        }
        if (p.charAt(p.length - 1) !== "/") p += "/";
        if ((page || 1) > 1) p += page + "/";
        return this.getBaseUrl() + p + this.queryString(extra);
    }

    async getPopular(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        var self = this;
        return this.videoListingFilled(function (p) {
            return self.listUrl("/most-popular/", p, { sort_by: "video_viewed" });
        }, page || 1);
    }

    async getLatestUpdates(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        var self = this;
        return this.videoListingFilled(function (p) {
            return self.listUrl("/latest-updates/", p, { sort_by: "post_date" });
        }, page || 1);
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
        var path = "/tags/";
        if (kind === "model") path = "/models/";
        else if (kind === "category") path = "/categories/";
        else if (kind === "character") path = "/top-characters/";
        else if (kind === "member") path = "/members/";
        var url = this.listUrl(path, kind === "member" ? 1 : n, null);
        // /members/ da sola ora è una pagina di presentazione: l'elenco è view=all.
        if (kind === "member") url += "?view=all&sort=subscribers" + (n > 1 ? "&page=" + n : "");
        var res = await this.getHtml(url);
        var cards = [];
        if (kind === "model" || kind === "category") cards = parseModelCards(res.body);
        else if (kind === "member") cards = parseMembers(res.body);
        else if (kind === "character") cards = parseCharacters(res.body);
        else cards = parseTagLinks(res.body);
        if (kind === "model") {
            var only = [];
            for (var i = 0; i < cards.length; i++) if (cards[i].kind === "model") only.push(cards[i]);
            cards = only;
        }
        if (kind === "category") {
            var cats = [];
            for (var c = 0; c < cards.length; c++) if (cards[c].kind === "category") cats.push(cards[c]);
            cards = cats;
        }
        var next = "";
        if (kind === "member") next = String(res.body || "").indexOf("page=" + (n + 1)) !== -1 ? "1" : "";
        else next = this.nextOf(url, res.body);
        return { list: this.filterCards(cards), hasNextPage: !!next };
    }

    sortOf(sezione, ordine, periodo) {
        var order = ordine || "";
        if (!order) {
            if (sezione === "votati") order = "rating";
            else if (sezione === "visti" || sezione === "popolari") order = "video_viewed";
            else order = "post_date";
        }
        var period = periodo || "all";
        if (sezione === "visti" && order === "video_viewed") {
            if (period === "today") return "video_viewed_today";
            if (period === "week") return "video_viewed_week";
            if (period === "month") return "video_viewed_month";
            return "video_viewed";
        }
        if (sezione === "votati" && order === "rating") {
            if (period === "today") return "rating_today";
            if (period === "week") return "rating_week";
            if (period === "month") return "rating_month";
            return "rating";
        }
        if (sezione === "popolari" && !ordine) return "video_viewed";
        return order;
    }

    filterParams(filters, sezione, ordine, periodo) {
        var dur = this.filterValue(filters, "Durata");
        var from = "";
        var to = "";
        if (dur && dur.indexOf("-") !== -1) {
            var bits = dur.split("-");
            from = bits[0] || "";
            to = bits[1] || "";
            // «0-60» sul sito è solo duration_to: zero non è un minimo.
            if (from === "0") from = "";
        }
        return {
            sort_by: this.sortOf(sezione, ordine, periodo),
            flag1: this.filterValue(filters, "Tipo"),
            flag2: this.filterValue(filters, "Chi carica"),
            duration_from: from,
            duration_to: to,
            is_hd: this.filterValue(filters, "Qualità"),
            post_date_from: this.filterValue(filters, "Caricati"),
        };
    }

    async entityVideos(kind, slug, params, page) {
        var label = decodeURIComponentSafe(slug).replace(/-/g, " ");
        if (hasMinorMark(slug) || hasMinorMark(label)) {
            throw new Error("Questa pagina è esclusa: il nome indica minori o un aspetto infantile.");
        }
        var path = "/tags/" + slug + "/";
        if (kind === "model") path = "/models/" + slug + "/";
        else if (kind === "category") path = "/categories/" + slug + "/";
        else if (kind === "member") path = "/members/" + slug + "/videos/";
        var self = this;
        return this.videoListingFilled(function (p) {
            return self.listUrl(path, p, params || {});
        }, page || 1);
    }

    async exactByApi(kind, name) {
        var path = "/tags_json.php";
        if (kind === "model") path = "/models_json.php";
        else if (kind === "category") path = "/categories_json.php";
        var hit = exactItem(await this.getJson(path, name), name);
        return hit ? String(hit.dir) : "";
    }

    async exactMember(name) {
        var url = this.getBaseUrl() + "/members/?q=" + encodeURIComponent(name);
        var page = await this.getHtml(url);
        var cards = parseMembers(page.body);
        var want = String(name || "").trim().toLowerCase();
        for (var i = 0; i < cards.length; i++) {
            if (String(cards[i].name || "").trim().toLowerCase() === want) return cards[i].id;
        }
        return "";
    }

    // Modello, poi tag, poi categoria, poi utente. Un nome solo è quella pagina.
    // Jackerman è un modello; Velvet Pleasure solo un utente; futanari solo un tag.
    async exactEntity(text) {
        var name = String(text || "").trim();
        if (!name || hasMinorMark(name)) return null;
        var self = this;
        var kinds = ["model", "tag", "category"];
        var found = await pool(kinds, 3, function (kind) { return self.exactByApi(kind, name); });
        for (var i = 0; i < kinds.length; i++) {
            if (found[i]) return { kind: kinds[i], slug: found[i] };
        }
        var member = await this.exactMember(name);
        if (member) return { kind: "member", slug: member };
        return null;
    }

    async openKind(kind, name, params, page, schede) {
        assertAllowedText(name);
        if (kind === "member") {
            var cards = [];
            var url = this.getBaseUrl() + "/members/?q=" + encodeURIComponent(name);
            if ((page || 1) > 1) url += "&page=" + page;
            var res = await this.getHtml(url);
            cards = parseMembers(res.body);
            var want = String(name || "").trim().toLowerCase();
            var exact = "";
            for (var i = 0; i < cards.length; i++) {
                if (String(cards[i].name || "").trim().toLowerCase() === want) { exact = cards[i].id; break; }
            }
            if (!schede && exact) return this.entityVideos("member", exact, params, page);
            if (!schede && cards.length === 1) return this.entityVideos("member", cards[0].id, params, page);
            var next = String(res.body).indexOf("page=" + ((page || 1) + 1)) !== -1;
            return { list: this.filterCards(cards), hasNextPage: next };
        }
        var slug = await this.exactByApi(kind === "character" ? "tag" : kind, name);
        if (!schede && slug) return this.entityVideos(kind === "character" ? "tag" : kind, slug, params, page);
        var items = await this.getJson(kind === "model" ? "/models_json.php" : (kind === "category" ? "/categories_json.php" : "/tags_json.php"), name);
        var list = [];
        for (var j = 0; j < items.length; j++) {
            var title = items[j].title || items[j].dir;
            var dir = items[j].dir;
            if (!dir || hasMinorMark(title) || hasMinorMark(dir)) continue;
            var href = "/tags/" + dir + "/";
            if (kind === "model") href = "/models/" + dir + "/";
            if (kind === "category") href = "/categories/" + dir + "/";
            if (!schede && String(title).trim().toLowerCase() === String(name).trim().toLowerCase()) {
                return this.entityVideos(kind === "character" ? "tag" : kind, dir, params, page);
            }
            list.push(this.directoryItem({ name: title, href: href, img: "" }));
        }
        if (!schede && list.length === 1) {
            var only = /\/(?:models|tags|categories)\/([^\/]+)/.exec(list[0].link);
            if (only) return this.entityVideos(kind === "character" ? "tag" : kind, only[1], params, page);
        }
        return { list: list, hasNextPage: false };
    }

    queryTarget(query) {
        var s = String(query || "").trim();
        if (!s) return null;
        var low = s.toLowerCase();
        if (s.charAt(0) === "@") return { kind: "member", name: s.substring(1).trim() };
        if (s.charAt(0) === "#") return { kind: "tag", name: s.substring(1).trim() };
        if (low.indexOf("utente:") === 0) return { kind: "member", name: s.substring(7).trim() };
        if (low.indexOf("artista:") === 0) return { kind: "model", name: s.substring(8).trim() };
        if (low.indexOf("modello:") === 0) return { kind: "model", name: s.substring(8).trim() };
        if (low.indexOf("personaggio:") === 0) return { kind: "character", name: s.substring(12).trim() };
        if (low.indexOf("tag:") === 0) return { kind: "tag", name: s.substring(4).trim() };
        if (low.indexOf("categoria:") === 0) return { kind: "category", name: s.substring(10).trim() };
        var video = /\/video\/(\d+)/i.exec(s);
        if (video) return { kind: "video", slug: video[1] };
        var member = /\/members\/(\d+)/i.exec(s);
        if (member) return { kind: "member", slug: member[1] };
        var model = /\/models\/([^\/?#]+)/i.exec(s);
        if (model && !/^\d+$/.test(model[1])) return { kind: "model", slug: model[1] };
        var tag = /\/tags\/([^\/?#]+)/i.exec(s);
        if (tag) return { kind: "tag", slug: tag[1] };
        var cat = /\/categories\/([^\/?#]+)/i.exec(s);
        if (cat) return { kind: "category", slug: cat[1] };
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

    async search(query, page, filters) {
        var text = String(query == null ? "" : query).trim();
        if (text) assertAllowedText(text);
        var n = page || 1;
        var sezione = this.filterValue(filters, "Sezione") || "recenti";
        var mostra = this.filterValue(filters, "Mostra") || "video";
        var ordine = this.filterValue(filters, "Ordine");
        var periodo = this.filterValue(filters, "Periodo") || "all";
        var params = this.filterParams(filters, sezione, ordine, periodo);
        var target = this.queryTarget(text);
        var self = this;

        if (target) {
            if (target.kind === "video") {
                var one = await this.getDetail(this.getBaseUrl() + "/video/" + target.slug + "/");
                return {
                    list: [{ name: one.name, imageUrl: one.imageUrl, link: one.link, author: one.author || "", description: one.description || "" }],
                    hasNextPage: false,
                };
            }
            if (target.slug) return this.entityVideos(target.kind, target.slug, params, n);
            return this.openKind(target.kind, target.name, params, n, mostra === "schede");
        }

        if (text && (sezione === "artisti" || sezione === "utenti" || sezione === "tag" || sezione === "categorie" || sezione === "personaggi")) {
            var kind = "tag";
            if (sezione === "artisti") kind = "model";
            else if (sezione === "utenti") kind = "member";
            else if (sezione === "categorie") kind = "category";
            else if (sezione === "personaggi") kind = "character";
            return this.openKind(kind, text, params, n, mostra === "schede");
        }

        if (text) {
            var exact = await this.exactEntity(text);
            if (exact) return this.entityVideos(exact.kind, exact.slug, params, n);
            return this.videoListingFilled(function (p) {
                return self.listUrl("/search/" + searchSlug(text) + "/", p, params);
            }, n);
        }

        if (sezione === "popolari") return this.videoListingFilled(function (p) { return self.listUrl("/most-popular/", p, params); }, n);
        if (sezione === "visti") return this.videoListingFilled(function (p) { return self.listUrl("/most-popular/", p, params); }, n);
        if (sezione === "votati") return this.videoListingFilled(function (p) { return self.listUrl("/top-rated/", p, params); }, n);
        if (sezione === "artisti") return this.directory("model", n);
        if (sezione === "utenti") return this.directory("member", n);
        if (sezione === "tag") return this.directory("tag", n);
        if (sezione === "categorie") return this.directory("category", n);
        if (sezione === "personaggi") return this.directory("character", n);
        return this.videoListingFilled(function (p) { return self.listUrl("/latest-updates/", p, params); }, n);
    }

    pushGenre(genre, name) {
        var n = cleanName(name);
        if (!n || hasMinorMark(n)) return;
        for (var i = 0; i < genre.length; i++) {
            if (genre[i].toLowerCase() === n.toLowerCase()) return;
        }
        genre.push(n);
    }

    flashValue(html, key) {
        var re = new RegExp(key + "\\s*:\\s*'([^']*)'");
        var m = re.exec(html || "");
        return m ? decodeEntities(m[1]) : "";
    }

    metaByIcon(html, icon) {
        var re = new RegExp(icon + "[\\s\\S]{0,220}?<span>([^<]+)</span>", "i");
        var m = re.exec(html || "");
        return m ? stripTags(m[1]) : "";
    }

    uploaderOf(html) {
        var m = /Uploaded by[\s\S]{0,700}?<a\b[^>]*class="[^"]*video_meta_pill[^"]*"[^>]*>([\s\S]*?)<\/a>/i.exec(html || "");
        if (!m) return "";
        return cleanName(stripTags(m[1]));
    }

    rejectMinor(title, names) {
        if (hasMinorMark(title)) {
            throw new Error("Questo video è escluso: titolo, tag o personaggi indicano minori.");
        }
        for (var i = 0; i < names.length; i++) {
            if (hasMinorMark(names[i])) {
                throw new Error("Questo video è escluso: titolo, tag o personaggi indicano minori.");
            }
        }
    }

    async getDetail(url) {
        var full = absUrl(this.getBaseUrl(), String(url || ""));
        var path = full.replace(/^https?:\/\/[^\/]+/i, "");
        var member = /\/members\/(\d+)/i.exec(path);
        if (member) return this.entityDetail("member", member[1]);
        var model = /\/models\/([^\/?#]+)/i.exec(path);
        if (model && !/^\d+$/.test(model[1])) return this.entityDetail("model", model[1]);
        var tag = /\/tags\/([^\/?#]+)/i.exec(path);
        if (tag) return this.entityDetail("tag", tag[1]);
        var cat = /\/categories\/([^\/?#]+)/i.exec(path);
        if (cat) return this.entityDetail("category", cat[1]);
        return this.videoDetail(full);
    }

    async entityDetail(kind, slug) {
        var label = decodeURIComponentSafe(slug).replace(/-/g, " ");
        if (hasMinorMark(slug) || hasMinorMark(label)) {
            throw new Error("Questa pagina è esclusa: il nome indica minori o un aspetto infantile.");
        }
        var params = { sort_by: kind === "member" ? "" : "post_date" };
        var path = "/tags/" + slug + "/";
        if (kind === "model") path = "/models/" + slug + "/";
        else if (kind === "category") path = "/categories/" + slug + "/";
        else if (kind === "member") path = "/members/" + slug + "/videos/";
        var firstUrl = this.listUrl(path, 1, params);
        var first = await this.getHtml(firstUrl);
        if (this.isMissing(first)) throw new Error("Questa pagina non esiste più su Rule34Video.");
        var title = pageTitle(first.body).replace(/\s*[-|].*$/, "").trim() || label;
        if (hasMinorMark(title)) throw new Error("Questa pagina è esclusa: il nome indica minori o un aspetto infantile.");
        var pages = [first.body];
        var cursor = firstUrl;
        var body = first.body;
        var guard = 0;
        while (guard < 3 && this.nextOf(cursor, body)) {
            guard++;
            var nextUrl = this.listUrl(path, guard + 1, params);
            var got = await this.getHtml(nextUrl);
            if (!got || !parseVideos(got.body).length) break;
            pages.push(got.body);
            cursor = nextUrl;
            body = got.body;
        }
        var chapters = [];
        var seen = {};
        var cover = "";
        for (var a = 0; a < pages.length; a++) {
            var videos = parseVideos(pages[a]);
            for (var b = 0; b < videos.length; b++) {
                var v = videos[b];
                if (!this.keepVideo(v)) continue;
                if (seen[v.id]) continue;
                seen[v.id] = true;
                if (!cover && v.img) cover = absUrl(this.getBaseUrl(), v.img);
                var ch = {
                    name: "Episodio " + (chapters.length + 1),
                    url: absUrl(this.getBaseUrl(), v.href),
                };
                if (this.hasApi("stableEpisodeIds")) ch.id = "video:" + v.id;
                if (this.hasApi("episodes")) {
                    if (v.title && v.title.trim()) ch.name = v.title.trim();
                    if (v.dur) ch.duration = String(v.dur);
                }
                if (v.img) ch.thumbnailUrl = absUrl(this.getBaseUrl(), v.img);
                chapters.push(ch);
            }
        }
        var h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(first.body);
        var name = h1 ? stripTags(h1[1]) : title;
        return {
            name: name || title,
            link: this.getBaseUrl() + path.replace(/\/+$/, "/"),
            imageUrl: cover,
            description: chapters.length ? (chapters.length + " video in questa scheda.") : "Nessun video.",
            genre: [],
            status: 0,
            chapters: chapters,
        };
    }

    async videoDetail(full) {
        var page = await this.getHtml(full);
        if (this.isMissing(page)) throw new Error("Questo video non esiste più su Rule34Video.");
        var html = page.body;
        var h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
        var title = h1 ? stripTags(h1[1]) : (this.flashValue(html, "video_title") || pageTitle(html));
        var artist = this.uploaderOf(html);
        var models = splitList(this.flashValue(html, "video_models"));
        var categories = splitList(this.flashValue(html, "video_categories"));
        var tags = splitList(this.flashValue(html, "video_tags"));
        var names = [artist];
        var i;
        for (i = 0; i < models.length; i++) names.push(models[i]);
        for (i = 0; i < categories.length; i++) names.push(categories[i]);
        for (i = 0; i < tags.length; i++) names.push(tags[i]);
        this.rejectMinor(title, names);
        var views = this.metaByIcon(html, "custom-eye");
        var dur = this.metaByIcon(html, "custom-time");
        if (!dur) dur = clockFromSchema(html);
        var about = "";
        var desc = /class="vp-desc[^"]*"[^>]*>([\s\S]*?)<\/div>/i.exec(html);
        if (desc) about = stripTags(desc[1]);
        var head = [];
        if (dur && !this.hasApi("episodes")) head.push("Durata " + dur);
        if (views) head.push(views + " visualizzazioni");
        if (artist) head.push(artist);
        var description = head.join(" · ");
        if (about) description = description ? (description + "\n\n" + about) : about;
        var genre = [];
        this.pushGenre(genre, artist);
        for (i = 0; i < models.length; i++) this.pushGenre(genre, models[i]);
        for (i = 0; i < categories.length; i++) this.pushGenre(genre, categories[i]);
        for (i = 0; i < tags.length; i++) this.pushGenre(genre, tags[i]);
        var image = this.flashValue(html, "preview_url");
        if (!image) {
            var og = /property="og:image"[^>]*content="([^"]+)"/i.exec(html) || /content="([^"]+)"[^>]*property="og:image"/i.exec(html);
            if (og) image = decodeEntities(og[1]);
        }
        var when = "";
        var uploaded = /"uploadDate"\s*:\s*"([^"]+)"/i.exec(html);
        if (uploaded) {
            var ms = Date.parse(uploaded[1]);
            if (ms) when = String(ms);
        }
        // Un solo episodio, chiamato «Episodio 1» e nient'altro: un numero nel titolo
        // diventerebbe per Mangayomi un episodio mancante. Niente simili e niente
        // altri video: quelli di chi ha caricato si aprono toccando il suo genere.
        var chapter = { name: "Episodio 1", url: full };
        if (this.hasApi("episodes")) {
            chapter.name = "Guarda";
            if (dur) chapter.duration = dur;
        }
        var videoId = (full.match(/\/video\/(\d+)(?:\/|$)/) || [])[1];
        if (this.hasApi("stableEpisodeIds") && videoId) chapter.id = "video:" + videoId;
        if (image) chapter.thumbnailUrl = absUrl(this.getBaseUrl(), image);
        if (when) chapter.dateUpload = when;
        var detail = {
            name: title || "Video",
            link: full,
            imageUrl: image ? absUrl(this.getBaseUrl(), image) : "",
            description: description || "Nessuna descrizione.",
            genre: genre,
            status: 1,
            chapters: [chapter],
        };
        if (artist) detail.author = artist;
        return detail;
    }

    sourceList(html) {
        var block = "";
        var bm = /var flashvars = \{([\s\S]*?)\};/.exec(html || "");
        if (bm) block = bm[1];
        var urls = [];
        var re = /(video_url|video_alt_url\d*)\s*:\s*'([^']+)'/g;
        var m;
        var texts = {};
        var tm;
        var tre = /(video_url|video_alt_url\d*)_text\s*:\s*'([^']*)'/g;
        while ((tm = tre.exec(block))) texts[tm[1]] = tm[2];
        while ((m = re.exec(block))) {
            var key = m[1];
            var url = m[2];
            if (!url || url.indexOf("http") !== 0) continue;
            if (url.indexOf("_preview") !== -1) continue;
            var label = texts[key] || "";
            urls.push({
                url: url,
                label: label,
                height: heightOfSource(url, label),
            });
        }
        urls.sort(function (a, b) { return b.height - a.height; });
        var out = [];
        var seen = {};
        for (var i = 0; i < urls.length; i++) {
            if (seen[urls[i].url]) continue;
            seen[urls[i].url] = true;
            out.push(urls[i]);
        }
        return out;
    }

    async playableUrl(fileUrl, referer) {
        var headers = this.headers(referer);
        if (this.session) headers.Cookie = this.session;
        var client = new Client({ followRedirects: false });
        var res = null;
        try {
            res = await client.head(fileUrl, headers);
        } catch (e) {
            res = null;
        }
        var code = res && res.statusCode ? res.statusCode : 0;
        if (!res || code === 405 || code === 400 || code === 501) {
            res = await client.get(fileUrl, headers);
            code = res && res.statusCode ? res.statusCode : 0;
        }
        var loc = headerOf(res, "location");
        if (loc && (code === 301 || code === 302 || code === 303 || code === 307 || code === 308)) {
            var abs = resolveRef(fileUrl, loc);
            if (abs.indexOf("http") === 0) return { url: abs, direct: true };
        }
        if (code === 200) return { url: fileUrl, direct: false };
        return { url: fileUrl, direct: false };
    }

    async getVideoList(url) {
        var full = absUrl(this.getBaseUrl(), String(url || ""));
        var page = await this.getHtml(full);
        if (this.isMissing(page)) throw new Error("Questo video non esiste più su Rule34Video.");
        var html = page.body;
        var title = this.flashValue(html, "video_title");
        if (!title) {
            var h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
            if (h1) title = stripTags(h1[1]);
        }
        var names = splitList(this.flashValue(html, "video_models"))
            .concat(splitList(this.flashValue(html, "video_categories")))
            .concat(splitList(this.flashValue(html, "video_tags")));
        names.unshift(this.uploaderOf(html));
        this.rejectMinor(title, names);
        var sources = this.sourceList(html);
        if (!sources.length) throw new Error("Rule34Video non ha dato l'indirizzo del video.");
        var self = this;
        var resolved = await pool(sources, 4, function (src) { return self.playableUrl(src.url, full); });
        var out = [];
        for (var i = 0; i < sources.length; i++) {
            var play = resolved[i] || { url: sources[i].url, direct: false };
            var itemHeaders = { "User-Agent": UA, "Referer": full };
            // Il get_file risponde solo col cookie di sessione. Il CDN firmato no:
            // sulla TV, che non può impostare Cookie, si usa quell'indirizzo.
            if (!play.direct && self.session) itemHeaders.Cookie = self.session;
            out.push({
                url: play.url,
                originalUrl: play.url,
                quality: qualityLabel(sources[i].height, sources[i].label),
                headers: itemHeaders,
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
                name: "Popolari è Più visti di sempre. Recenti sono gli ultimi caricati. Più visti e Più votati usano oggi, settimana, mese e sempre. Tipo, durata, qualità e data di caricamento sono quelli del sito. Il periodo vale quando l'ordine resta quello della sezione. Artisti, tag, categorie e utenti: senza testo è l'elenco; con un nome si aprono i suoi video. Cercare quel nome, anche senza @, apre la pagina: è quello che fa Mangayomi toccando un genere. Personaggi è la classifica del sito (ogni nome è un tag). For you è solo per chi ha l'account, quindi non c'è. I video che indicano minori non compaiono e la ricerca di quei termini viene rifiutata.",
            },
            {
                type_name: "SelectFilter",
                name: "Sezione",
                state: 0,
                values: opt([
                    ["recenti", "Recenti"],
                    ["popolari", "Popolari"],
                    ["visti", "Più visti"],
                    ["votati", "Più votati"],
                    ["artisti", "Artisti"],
                    ["utenti", "Utenti"],
                    ["tag", "Tag"],
                    ["categorie", "Categorie"],
                    ["personaggi", "Personaggi"],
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
                name: "Tipo",
                state: 0,
                values: opt([
                    ["", "Tutti"],
                    ["2109", "Straight"],
                    ["192", "Gay"],
                    ["15", "Futa"],
                    ["4747", "Music"],
                    ["1821", "Iwara"],
                ]),
            },
            {
                type_name: "SelectFilter",
                name: "Ordine",
                state: 0,
                values: opt([
                    ["", "Della sezione"],
                    ["post_date", "Più recenti"],
                    ["video_viewed", "Più visti"],
                    ["rating", "Più votati"],
                    ["duration", "Più lunghi"],
                    ["pseudo_rand", "Casuale"],
                ]),
            },
            {
                type_name: "SelectFilter",
                name: "Periodo",
                state: 0,
                values: opt([
                    ["all", "Sempre"],
                    ["month", "Questo mese"],
                    ["week", "Questa settimana"],
                    ["today", "Oggi"],
                ]),
            },
            {
                type_name: "SelectFilter",
                name: "Durata",
                state: 0,
                values: opt([
                    ["", "Tutte"],
                    ["0-60", "Sotto 1 minuto"],
                    ["60-300", "Da 1 a 5 minuti"],
                    ["300-1200", "Da 5 a 20 minuti"],
                    ["1200-", "Oltre 20 minuti"],
                ]),
            },
            {
                type_name: "SelectFilter",
                name: "Qualità",
                state: 0,
                values: opt([
                    ["", "Tutte"],
                    ["1", "720p e oltre"],
                    ["2", "1080p e oltre"],
                    ["3", "4K"],
                ]),
            },
            {
                type_name: "SelectFilter",
                name: "Caricati",
                state: 0,
                values: opt([
                    ["", "Sempre"],
                    ["1", "Ultime 24 ore"],
                    ["2", "Ultimi 2 giorni"],
                    ["3", "Ultima settimana"],
                    ["4", "Ultimo mese"],
                    ["5", "Ultimi 3 mesi"],
                    ["6", "Ultimo anno"],
                ]),
            },
            {
                type_name: "SelectFilter",
                name: "Chi carica",
                state: 0,
                values: opt([
                    ["", "Tutti"],
                    ["1", "Solo verificati"],
                    ["2", "Solo non verificati"],
                ]),
            },
        ];
    }

    getSourcePreferences() {
        return [
            {
                key: PREF_BASE,
                editTextPreference: {
                    title: "Dominio Rule34Video",
                    summary: "Cambialo se il sito cambia indirizzo (es. https://rule34video.com)",
                    value: DEFAULT_BASE,
                    dialogTitle: "Dominio Rule34Video",
                    dialogMessage: "URL base, senza slash finale",
                },
            },
        ];
    }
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
