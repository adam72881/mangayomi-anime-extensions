const mangayomiSources = [
    {
        "name": "Sukebei Nyaa",
        "id": 9284011655,
        "lang": "all",
        "baseUrl": "https://sukebei.nyaa.si",
        "apiUrl": "",
        "iconUrl": "https://sukebei.nyaa.si/static/favicon.png",
        "typeSource": "torrent",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.0.1",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/all/sukebei.js",
    },
];

// Estensione torrent per Sukebei Nyaa (sukebei.nyaa.si).
// Mangayomi riconosce typeSource "torrent" e passa ogni URL restituito da
// getVideoList (magnet:? oppure file .torrent) al motore torrent integrato
// (mtorrentserver), che lo trasforma in streaming nel lettore.
// Funziona su Mangayomi PC / Android / iPhone; la TV Tizen non ha il motore torrent.

const DEFAULT_BASE = "https://sukebei.nyaa.si";
const PREF_BASE = "sukebei_base_url";
const PREF_CATEGORY = "sukebei_default_category";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const DMM = "https://awsimgsrc.dmm.co.jp/pics_dig/digital/video/";
const JAVDB = "https://javdb.com/search?f=all&q=";
const FC2DB = "https://fc2cmadb.com/articles/";

const CATEGORIES = [
    ["2_2", "Real Life - Videos"],
    ["0_0", "Tutto"],
    ["1_1", "Art - Anime"],
    ["2_1", "Real Life - Pictures"],
    ["1_2", "Art - Doujinshi"],
];

const SORTS = [
    ["", "Predefinito (più recenti)"],
    ["seeders", "Seeder"],
    ["id", "Data"],
    ["size", "Dimensione"],
];

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client();
        this._covers = {};
        this._views = {};
    }

    get supportsLatest() {
        return true;
    }

    // ---------- preferenze ----------

    pref(key) {
        try {
            var v = new SharedPreferences().get(key);
            if (v === null || v === undefined) return "";
            return String(v).trim();
        } catch (e) {
            return "";
        }
    }

    getBaseUrl() {
        var v = this.pref(PREF_BASE);
        if (!/^https?:\/\/[^\s\/]+/i.test(v)) return DEFAULT_BASE;
        return v.replace(/\/+$/, "");
    }

    defaultCategory() {
        var v = this.pref(PREF_CATEGORY);
        for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i][0] === v) return v;
        return "2_2";
    }

    fallbackIcon() {
        return this.getBaseUrl() + "/static/favicon.png";
    }

    // ---------- rete ----------

    headers(referer) {
        return {
            "User-Agent": UA,
            "Referer": referer || (this.getBaseUrl() + "/"),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9,it;q=0.8",
        };
    }

    async fetchText(url) {
        var res;
        try {
            res = await this.client.get(url, this.headers());
        } catch (e) {
            throw new Error("Sukebei Nyaa non risponde: controlla la connessione o l'indirizzo nelle preferenze.");
        }
        if (!res || res.statusCode !== 200) {
            throw new Error("Sukebei Nyaa: risposta HTTP " + (res ? res.statusCode : "?") + ".");
        }
        return String(res.body || "");
    }

    async tryText(url) {
        try {
            var res = await this.client.get(url, { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" });
            if (res && res.statusCode === 200) return String(res.body || "");
        } catch (e) {}
        return "";
    }

    // Controlla che un indirizzo sia davvero un'immagine (richiesta di 1 byte).
    async isImage(url) {
        if (!/^https?:\/\//i.test(url)) return false;
        var ok = function (res) {
            if (!res) return false;
            if (res.statusCode !== 200 && res.statusCode !== 206) return false;
            var h = res.headers || {};
            var ct = "";
            for (var k in h) if (String(k).toLowerCase() === "content-type") ct = String(h[k]).toLowerCase();
            return ct.indexOf("image/") === 0;
        };
        // HEAD: nessun corpo. Con GET alcuni host ignorano Range e mandano l'immagine
        // intera; se il corpo binario non è UTF-8 valido il ponte JS può fallire il JSON.
        var host = (/^https?:\/\/([^\/]+)/i.exec(url) || [])[1] || "";
        if (!this._noHead) this._noHead = {};
        try {
            var hres = this._noHead[host] ? null : await this.client.head(url, { "User-Agent": UA });
            if (hres && hres.statusCode === 405) this._noHead[host] = true;
            if (ok(hres)) return true;
            if (hres && (hres.statusCode === 404 || hres.statusCode === 410)) return false;
        } catch (e) {}
        try {
            var res = await this.client.get(url, { "User-Agent": UA, "Range": "bytes=0-0" });
            return ok(res);
        } catch (e) {
            return false;
        }
    }

    // ---------- utilità testo ----------

    decode(s) {
        return String(s || "")
            .replace(/&#x([0-9a-f]+);/gi, function (_, x) { try { return String.fromCodePoint(parseInt(x, 16)); } catch (e) { return _; } })
            .replace(/&#(\d+);/g, function (_, x) { try { return String.fromCodePoint(parseInt(x, 10)); } catch (e) { return _; } })
            .replace(/&quot;/g, '"')
            .replace(/&apos;/g, "'")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&nbsp;/g, " ")
            .replace(/&amp;/g, "&");
    }

    stripTags(s) {
        return this.decode(String(s || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")).trim();
    }

    absolute(href) {
        href = this.decode(String(href || "").trim());
        if (/^https?:\/\//i.test(href) || /^magnet:/i.test(href)) return href;
        if (href.indexOf("//") === 0) return "https:" + href;
        var base = this.getBaseUrl();
        return base + (href.charAt(0) === "/" ? href : "/" + href);
    }

    viewId(url) {
        var m = /\/(?:view|download)\/(\d+)/.exec(String(url || ""));
        return m ? m[1] : "";
    }

    // ---------- elenco ----------

    parseList(html) {
        var list = [];
        var tbody = /<tbody>([\s\S]*?)<\/tbody>/i.exec(html);
        var body = tbody ? tbody[1] : html;
        var rows = body.match(/<tr\b[\s\S]*?<\/tr>/gi) || [];
        for (var i = 0; i < rows.length; i++) {
            var row = rows[i];
            var a = /<a\s+href="(\/view\/\d+)"([^>]*)>([\s\S]*?)<\/a>/i.exec(row);
            if (!a) continue;
            var titleAttr = /title="([^"]*)"/i.exec(a[2]);
            var name = this.decode(titleAttr ? titleAttr[1] : this.stripTags(a[3])).trim();
            var torrent = /href="(\/download\/\d+\.torrent)"/i.exec(row);
            var magnet = /href="(magnet:\?[^"]+)"/i.exec(row);
            var cells = [];
            var tds = row.match(/<td\b[^>]*>[\s\S]*?<\/td>/gi) || [];
            for (var j = 0; j < tds.length; j++) cells.push(tds[j]);
            var size = "", date = "", ts = "", seeders = "", leechers = "";
            var nums = [];
            for (var k = 0; k < cells.length; k++) {
                var c = cells[k];
                var t = this.stripTags(c);
                if (!size && /^\d+(\.\d+)?\s*(Bytes?|[KMGT]iB)$/i.test(t)) size = t;
                var dm = /data-timestamp="(\d+)"/.exec(c);
                if (dm && !date) { ts = dm[1]; date = t; }
                if (/^text-center"?[^>]*>\s*\d+\s*<\/td>$/i.test(c.replace(/^<td\s+class="/i, "")) || (/class="text-center"/i.test(c) && /^\d+$/.test(t) && !dm)) nums.push(t);
            }
            if (nums.length >= 3) { seeders = nums[nums.length - 3]; leechers = nums[nums.length - 2]; }
            list.push({
                id: this.viewId(a[1]),
                name: name || "Torrent",
                link: this.absolute(a[1]),
                torrent: torrent ? this.absolute(torrent[1]) : "",
                magnet: magnet ? this.decode(magnet[1]) : "",
                size: size,
                date: date,
                timestamp: ts,
                seeders: seeders,
                leechers: leechers,
            });
        }
        // Sukebei usa <li class="next"> se c'e' una pagina successiva ("next disabled" sull'ultima).
        var pag = /<ul class="pagination">([\s\S]*?)<\/ul>/i.exec(html);
        // Due formati: elenco (<a rel="next" href=...>) e ricerca (<li class="next"><a href=...>).
        var hasNext = !!pag && (/<a\s+rel="next"\s+href=/i.test(pag[1]) || /<li class="next"[^>]*>\s*<a\s+href=/i.test(pag[1]));
        return { items: list, hasNextPage: hasNext && list.length > 0 };
    }

    listUrl(params) {
        var base = this.getBaseUrl();
        var q = ["f=0"];
        for (var i = 0; i < params.length; i++) if (params[i]) q.push(params[i]);
        return base + "/?" + q.join("&");
    }

    async browse(url) {
        var html = await this.fetchText(url);
        var parsed = this.parseList(html);
        var list = [];
        for (var i = 0; i < parsed.items.length; i++) {
            var it = parsed.items[i];
            list.push({ name: it.name, imageUrl: this.fallbackIcon(), link: it.link });
        }
        await this.fillCovers(parsed.items, list);
        return { list: list, hasNextPage: parsed.hasNextPage };
    }

    async getPopular(page) {
        return this.browse(this.listUrl(["c=" + this.defaultCategory(), "s=seeders", "o=desc", "p=" + (page || 1)]));
    }

    async getLatestUpdates(page) {
        return this.browse(this.listUrl(["c=" + this.defaultCategory(), "p=" + (page || 1)]));
    }

    async search(query, page, filters) {
        var cat = this.defaultCategory();
        var sort = "";
        var order = "desc";
        for (var f of filters || []) {
            if (!f) continue;
            if (f.type_name === "SelectFilter" && f.values && f.values[f.state]) {
                var v = f.values[f.state].value;
                if (f.name === "Categoria" && v) cat = v;
                if (f.name === "Ordina per" && v !== undefined) sort = v;
                if (f.name === "Direzione" && v) order = v;
            }
        }
        var q = String(query || "").trim();
        var params = ["c=" + cat];
        if (q) params.push("q=" + encodeURIComponent(q).replace(/%20/g, "+"));
        if (sort) { params.push("s=" + sort); params.push("o=" + order); }
        params.push("p=" + (page || 1));
        return this.browse(this.listUrl(params));
    }

    getFilterList() {
        var cats = [{ type_name: "SelectOption", name: "Predefinita (dalle preferenze)", value: "" }];
        for (var i = 0; i < CATEGORIES.length; i++) cats.push({ type_name: "SelectOption", name: CATEGORIES[i][1], value: CATEGORIES[i][0] });
        var sorts = [];
        for (var j = 0; j < SORTS.length; j++) sorts.push({ type_name: "SelectOption", name: SORTS[j][1], value: SORTS[j][0] });
        return [
            { type_name: "SelectFilter", name: "Categoria", state: 0, values: cats },
            { type_name: "SelectFilter", name: "Ordina per", state: 0, values: sorts },
            {
                type_name: "SelectFilter", name: "Direzione", state: 0, values: [
                    { type_name: "SelectOption", name: "Decrescente", value: "desc" },
                    { type_name: "SelectOption", name: "Crescente", value: "asc" },
                ],
            },
        ];
    }

    getSourcePreferences() {
        var entries = [], values = [];
        for (var i = 0; i < CATEGORIES.length; i++) { values.push(CATEGORIES[i][0]); entries.push(CATEGORIES[i][1] + " (" + CATEGORIES[i][0] + ")"); }
        return [
            {
                key: PREF_BASE,
                editTextPreference: {
                    title: "Indirizzo Sukebei Nyaa",
                    summary: "Cambialo se il sito usa un altro dominio (predefinito https://sukebei.nyaa.si)",
                    value: DEFAULT_BASE,
                    dialogTitle: "Indirizzo Sukebei Nyaa",
                    dialogMessage: "URL base, senza barra finale",
                },
            },
            {
                key: PREF_CATEGORY,
                listPreference: {
                    title: "Categoria predefinita",
                    summary: "Categoria usata in Popolari, Ultimi e nella ricerca (se il filtro Categoria resta su Predefinita)",
                    valueIndex: 0,
                    entries: entries,
                    entryValues: values,
                },
            },
        ];
    }

    // ---------- codici ----------

    extractCode(title) {
        var t = String(title || "").normalize ? String(title || "").normalize("NFKC") : String(title || "");
        var fc2 = /(?:^|[^A-Za-z0-9])FC[-_ ]?2[-_ ]?(?:PPV[-_ ]?)?(\d{5,8})(?!\d)/i.exec(t);
        if (fc2) return { type: "fc2", id: fc2[1], label: "FC2-" + fc2[1] };
        // Codici con prefisso numerico, es. 300MIUM-1514
        var m = /(?:^|[^A-Za-z0-9])(\d{3}[A-Za-z]{2,6})-(\d{3,5})(?!\d)/.exec(t);
        if (m) return { type: "jav", prefix: m[1].toUpperCase(), num: m[2], label: m[1].toUpperCase() + "-" + m[2] };
        // Codici classici: SSIS-123, IPX-484, HEYZO-0328, SNOS-098
        m = /(?:^|[^A-Za-z0-9])([A-Za-z]{2,7})-(\d{2,5})(?!\d)/.exec(t);
        if (m && !/^(HD|SD|FHD|UHD|VR|PART|VOL|EP|NO|ver)$/i.test(m[1])) return { type: "jav", prefix: m[1].toUpperCase(), num: m[2], label: m[1].toUpperCase() + "-" + m[2] };
        // Senza trattino: SSIS123
        m = /(?:^|[^A-Za-z0-9])([A-Za-z]{3,6})(\d{3,5})(?![A-Za-z0-9])/.exec(t);
        if (m && !/^(H264|H265|X264|X265|HEVC|MP4|MKV|WEB|FULLHD)$/i.test(m[1])) return { type: "jav", prefix: m[1].toUpperCase(), num: m[2], label: m[1].toUpperCase() + "-" + m[2] };
        // Studi senza censura: 091526-001 (Caribbean), 092926_01 / 092926_001 (1Pondo, 10musume...)
        m = /(?:^|[^\d])(\d{6}[-_]\d{2,3})(?!\d)/.exec(t);
        if (m) return { type: "date", label: m[1] };
        return null;
    }

    pad(n, w) {
        n = String(n);
        while (n.length < w) n = "0" + n;
        return n;
    }

    async coverFromCode(code) {
        if (!code) return "";
        var key = code.label.toUpperCase();
        if (this._covers[key] !== undefined) return this._covers[key];
        var found = "";
        try {
            if (code.type === "fc2") {
                found = await this.fc2Cover(code.id);
                if (!found) found = await this.javdbCover(["FC2-" + code.id], "FC2-" + code.id);
            } else if (code.type === "jav") {
                found = await this.dmmCover(code.prefix, code.num);
                if (!found) found = await this.javdbCover([code.label, code.prefix.replace(/^\d+/, "") + "-" + code.num], code.label);
            } else if (code.type === "date") {
                found = await this.javdbCover([code.label, code.label.replace("_", "-"), code.label.replace("-", "_")], code.label);
            }
        } catch (e) {
            found = "";
        }
        this._covers[key] = found;
        return found;
    }

    async dmmCover(prefix, num) {
        var p = prefix.toLowerCase();
        var cids = [];
        var widths = [5, 3, 4];
        for (var lead = 0; lead < 2; lead++) {
            for (var w = 0; w < widths.length; w++) {
                var cid = (lead ? "1" : "") + p + this.pad(num, widths[w]);
                if (cids.indexOf(cid) === -1) cids.push(cid);
            }
        }
        // Prima i due candidati più comuni, poi gli altri.
        var order = [cids[0], cids[3], cids[1], cids[4], cids[2], cids[5]];
        for (var i = 0; i < order.length; i++) {
            if (!order[i]) continue;
            var url = DMM + order[i] + "/" + order[i] + "pl.jpg";
            if (await this.isImage(url)) return url;
        }
        return "";
    }

    async javdbCover(queries, want) {
        var seen = {};
        var wanted = String(want || "").toUpperCase();
        var wantedAlt = wanted.replace(/^\d+/, "");
        for (var q = 0; q < queries.length; q++) {
            var query = queries[q];
            if (!query || seen[query]) continue;
            seen[query] = true;
            var html = await this.tryText(JAVDB + encodeURIComponent(query));
            if (!html) continue;
            var re = /<a\s+href="\/v\/[^"]+"[^>]*class="box"[^>]*>([\s\S]*?)<\/a>/gi;
            var m;
            while ((m = re.exec(html))) {
                var body = m[1];
                var strong = /<strong>([^<]+)<\/strong>/i.exec(body);
                var img = /(?:data-src|src)="(https?:\/\/[^"]+)"/i.exec(body);
                if (!strong || !img) continue;
                var code = this.decode(strong[1]).trim().toUpperCase();
                if (code === wanted || code === wantedAlt || this.sameNumberCode(code, wanted)) {
                    var url = this.decode(img[1]);
                    if (await this.isImage(url)) return url;
                }
            }
        }
        return "";
    }

    // Confronta codici ignorando zeri iniziali del numero (IRO-65 = IRO-065).
    sameNumberCode(a, b) {
        var ra = /^([A-Z0-9]+)-(\d+)$/.exec(a), rb = /^([A-Z0-9]+)-(\d+)$/.exec(b);
        if (!ra || !rb) return false;
        return ra[1] === rb[1] && parseInt(ra[2], 10) === parseInt(rb[2], 10);
    }

    async fc2Cover(id) {
        var html = await this.tryText(FC2DB + id);
        if (!html) return "";
        var m = /"image_url"\s*:\s*"([^"]+)"/.exec(html);
        if (!m) return "";
        var url = m[1].replace(/\\\//g, "/");
        // La miniatura w276 è piccola: prova l'originale.
        var full = url.replace(/^https?:\/\/contents-thumbnail\d*\.fc2\.com\/w\d+\//i, "https://");
        if (full !== url && /^https:\/\/storage\d*\.contents\.fc2\.com\//i.test(full) && await this.isImage(full)) return full;
        if (await this.isImage(url)) return url;
        return "";
    }

    // ---------- immagini nella descrizione ----------

    descriptionBlock(html) {
        var m = /id="torrent-description"[^>]*>([\s\S]*?)<\/div>/i.exec(html);
        return m ? m[1] : "";
    }

    descriptionCandidates(block) {
        var out = [];
        var push = function (u, kind) {
            u = String(u || "").trim();
            if (!/^https?:\/\//i.test(u)) return;
            for (var i = 0; i < out.length; i++) if (out[i].url === u) return;
            out.push({ url: u, kind: kind });
        };
        var raw = String(block || "");
        var m;
        // <img src="...">
        var reImg = /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
        while ((m = reImg.exec(raw))) {
            var tag = m[0];
            if (/\b(width|height)\s*=\s*["']?1["'\s>]/i.test(tag)) continue;
            push(this.decode(m[1]), "img");
        }
        var text = this.decode(raw);
        // Markdown ![alt](url)
        var reMd = /!\[[^\]]*\]\(\s*<?([^\s)>]+)>?(?:\s+"[^"]*")?\s*\)/g;
        while ((m = reMd.exec(text))) push(m[1], "img");
        // Link o URL scritti nel testo
        var reUrl = /https?:\/\/[^\s<>"'\)\]]+/g;
        while ((m = reUrl.exec(text))) {
            var u = m[0].replace(/[.,;:*]+$/, "");
            if (/\.(jpe?g|png|webp|gif)(\.html)?(\?.*)?$/i.test(u) || /^https?:\/\/(?:www\.)?imagetwist\.com\/[a-z0-9]+\/?$/i.test(u) || /\/preview$/i.test(u) || /\/image\/[A-Za-z0-9]+\/?$/i.test(u)) push(u, "url");
        }
        return out;
    }

    badImage(url) {
        return /(favicon|avatar|logo|badge|pixel|spacer|1x1|emoji|banner|bitcoin|donate|button)/i.test(url);
    }

    async resolveCandidate(c) {
        var url = c.url;
        if (this.badImage(url)) return "";
        if (await this.isImage(url)) return url;
        // Pagina di un host immagini: usa l'immagine dichiarata (og:image) o quella mostrata.
        var html = await this.tryText(url);
        if (!html) return "";
        var cands = [];
        var og = /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i.exec(html) ||
            /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i.exec(html);
        // Host tipo Chevereto: l'originale è nel link "storage".
        var storage = /(https?:\/\/[^\s"'<>]+\/Application\/storage\/[^\s"'<>]+\.(?:jpe?g|png|webp))/i.exec(html);
        if (storage) cands.push(this.decode(storage[1]));
        var shown = /<img[^>]+id=["']image["'][^>]+src=["']([^"']+)["']/i.exec(html) || /<img[^>]+class=["'][^"']*image[^"']*["'][^>]+src=["']([^"']+)["']/i.exec(html);
        if (shown) cands.push(this.decode(shown[1]));
        if (og) cands.push(this.decode(og[1]));
        for (var i = 0; i < cands.length; i++) {
            var cu = cands[i];
            if (cu.indexOf("//") === 0) cu = "https:" + cu;
            if (this.badImage(cu)) continue;
            if (await this.isImage(cu)) return cu;
        }
        return "";
    }

    async coverFromDescription(html) {
        var block = this.descriptionBlock(html);
        if (!block) return "";
        var cands = this.descriptionCandidates(block);
        var limit = Math.min(cands.length, 4);
        for (var i = 0; i < limit; i++) {
            var got = await this.resolveCandidate(cands[i]);
            if (got) return got;
        }
        return "";
    }

    async viewHtml(id) {
        if (this._views[id] !== undefined) return this._views[id];
        var html = "";
        try {
            html = await this.fetchText(this.getBaseUrl() + "/view/" + id);
        } catch (e) {
            html = "";
        }
        this._views[id] = html;
        return html;
    }

    // ---------- copertine in elenco ----------

    async mapLimit(items, limit, fn) {
        var self = this;
        var index = 0;
        async function worker() {
            while (index < items.length) {
                var i = index++;
                await fn(items[i], i);
            }
        }
        var workers = [];
        for (var w = 0; w < Math.min(limit, items.length); w++) workers.push(worker());
        await Promise.all(workers);
    }

    async fillCovers(items, list) {
        var self = this;
        // 1) Codici JAV / FC2 nel titolo.
        await this.mapLimit(items, 12, async function (it, i) {
            var code = self.extractCode(it.name);
            if (!code) return;
            var cover = await self.coverFromCode(code);
            if (cover) list[i].imageUrl = cover;
        });
        // 2) Senza codice (o codice senza copertina): immagine nella descrizione del torrent.
        var missing = [];
        for (var i = 0; i < items.length; i++) if (list[i].imageUrl === this.fallbackIcon()) missing.push(i);
        await this.mapLimit(missing, 12, async function (i) {
            var html = await self.viewHtml(items[i].id);
            if (!html) return;
            var cover = await self.coverFromDescription(html);
            if (cover) list[i].imageUrl = cover;
        });
    }

    // ---------- scheda ----------

    panelInfo(html) {
        var info = {};
        var body = /<div class="panel-body">([\s\S]*?)<!--\/\.panel-body -->/i.exec(html);
        var src = body ? body[1] : html;
        var re = /<div class="(?:col-md-offset-6 )?col-md-1">\s*([^<:]+):\s*<\/div>\s*<div class="col-md-5"([^>]*)>([\s\S]*?)<\/div>/gi;
        var m;
        while ((m = re.exec(src))) {
            var key = m[1].trim();
            var val = this.stripTags(m[3]).replace(/\s+/g, " ");
            if (key === "Date") {
                var ts = /data-timestamp="(\d+)"/.exec(m[2]);
                if (ts) val = this.romeDate(parseInt(ts[1], 10)) + " (ora italiana)";
            }
            info[key] = val;
        }
        return info;
    }

    romeDate(sec) {
        // Europe/Rome: CET (+1) oppure CEST (+2) dall'ultima domenica di marzo all'ultima di ottobre.
        var d = new Date(sec * 1000);
        var y = d.getUTCFullYear();
        var lastSunday = function (month) {
            var last = new Date(Date.UTC(y, month + 1, 0));
            return Date.UTC(y, month, last.getUTCDate() - last.getUTCDay(), 1);
        };
        var dst = d.getTime() >= lastSunday(2) && d.getTime() < lastSunday(9);
        var l = new Date(d.getTime() + (dst ? 2 : 1) * 3600000);
        var p = function (n) { return (n < 10 ? "0" : "") + n; };
        return p(l.getUTCDate()) + "/" + p(l.getUTCMonth() + 1) + "/" + l.getUTCFullYear() + " " + p(l.getUTCHours()) + ":" + p(l.getUTCMinutes());
    }

    descriptionText(block) {
        var t = String(block || "");
        t = t.replace(/<br\s*\/?>/gi, "\n");
        t = this.decode(t.replace(/<[^>]+>/g, ""));
        t = t.replace(/!\[[^\]]*\]\([^)]*\)/g, "");
        t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1");
        // Togli solo i marcatori markdown, non i trattini bassi dentro nomi di file o parole.
        t = t.replace(/\*\*/g, "").replace(/(^|\s)[*_](?=\S)/g, "$1").replace(/(\S)[*_](?=\s|$)/g, "$1");
        t = t.replace(/^#{1,6}\s*/gm, "").replace(/^>\s?/gm, "");
        t = t.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
        if (/^No description\.?$/i.test(t)) return "";
        return t;
    }

    fileList(html) {
        var m = /<div class="torrent-file-list[^"]*"[^>]*>([\s\S]*?)<!--\/\.panel -->/i.exec(html);
        if (!m) return [];
        var out = [];
        var re = /<i class="fa fa-file"><\/i>([\s\S]*?)<span class="file-size">\(([^)]+)\)<\/span>/gi;
        var f;
        while ((f = re.exec(m[1]))) out.push(this.stripTags(f[1]) + " (" + f[2] + ")");
        return out;
    }

    torrentLinks(html, id) {
        var torrent = /href="(\/download\/\d+\.torrent)"/i.exec(html);
        var magnet = /href="(magnet:\?[^"]+)"/i.exec(html);
        return {
            torrent: torrent ? this.absolute(torrent[1]) : (id ? this.getBaseUrl() + "/download/" + id + ".torrent" : ""),
            magnet: magnet ? this.decode(magnet[1]) : "",
        };
    }

    async getDetail(url) {
        var id = this.viewId(url);
        if (!id) throw new Error("Sukebei Nyaa: scheda non riconosciuta.");
        var html = await this.viewHtml(id);
        if (!html) throw new Error("Sukebei Nyaa: scheda non disponibile.");
        var titleM = /<h3 class="panel-title">([\s\S]*?)<\/h3>/i.exec(html);
        var name = titleM ? this.stripTags(titleM[1]).replace(/\s+/g, " ") : "";
        var info = this.panelInfo(html);
        var links = this.torrentLinks(html, id);

        var image = "";
        image = await this.coverFromDescription(html);
        if (!image) image = await this.coverFromCode(this.extractCode(name));
        if (!image) image = this.fallbackIcon();

        var lines = [];
        if (info["Category"]) lines.push("Categoria: " + info["Category"]);
        if (info["File size"]) lines.push("Dimensione: " + info["File size"]);
        if (info["Seeders"]) lines.push("Seeder: " + info["Seeders"]);
        if (info["Leechers"]) lines.push("Leecher: " + info["Leechers"]);
        if (info["Completed"]) lines.push("Completati: " + info["Completed"]);
        if (info["Date"]) lines.push("Data: " + info["Date"]);
        if (info["Submitter"]) lines.push("Uploader: " + info["Submitter"]);
        if (info["Info hash"]) lines.push("Infohash: " + info["Info hash"]);
        var files = this.fileList(html);
        if (files.length) {
            lines.push("");
            lines.push("File (" + files.length + "):");
            for (var i = 0; i < Math.min(files.length, 30); i++) lines.push("• " + files[i]);
            if (files.length > 30) lines.push("• … altri " + (files.length - 30));
        }
        var desc = this.descriptionText(this.descriptionBlock(html));
        if (desc) {
            lines.push("");
            lines.push(desc.length > 3000 ? desc.slice(0, 3000) + "…" : desc);
        }
        lines.push("");
        lines.push("Riproduzione: il torrent viene aperto dal motore torrent di Mangayomi (PC, Android, iPhone). Su rete P2P il tuo IP è visibile agli altri peer.");

        var dateUpload = "";
        var tsM = /data-timestamp="(\d+)"/.exec(html);
        if (tsM) dateUpload = String(parseInt(tsM[1], 10) * 1000);

        return {
            name: name || "Torrent",
            imageUrl: image,
            description: lines.join("\n"),
            genre: info["Category"] ? [info["Category"]] : [],
            author: info["Submitter"] || "",
            status: 1,
            chapters: [{
                name: "Torrent" + (info["File size"] ? " · " + info["File size"] : "") + (info["Seeders"] ? " · " + info["Seeders"] + " seeder" : ""),
                url: this.getBaseUrl() + "/view/" + id,
                dateUpload: dateUpload,
                scanlator: info["Submitter"] || "",
                thumbnailUrl: image,
            }],
        };
    }

    async getVideoList(url) {
        var s = String(url || "");
        if (/^magnet:\?/i.test(s)) return [{ url: s, originalUrl: s, quality: "Magnet" }];
        var id = this.viewId(s);
        var magnet = "", torrent = "";
        if (id) {
            var html = await this.viewHtml(id);
            var links = this.torrentLinks(html || "", id);
            magnet = links.magnet;
            torrent = links.torrent;
        } else if (/\.torrent(\?|$)/i.test(s)) {
            torrent = this.absolute(s);
        }
        // Un solo URL: il file .torrent. Contiene già i metadati, quindi il motore
        // non deve scaricarli dai peer (come fa con il magnet). Il magnet resta
        // solo se il file .torrent non è disponibile.
        var out = [];
        if (torrent) out.push({ url: torrent, originalUrl: torrent, quality: "Torrent (streaming)" });
        else if (magnet) out.push({ url: magnet, originalUrl: magnet, quality: "Magnet (streaming torrent)" });
        if (!out.length) throw new Error("Sukebei Nyaa: nessun link torrent trovato.");
        return out;
    }
}
