const mangayomiSources = [
    {
        "name": "SimpCity",
        "lang": "en",
        "baseUrl": "https://simpcity.cr",
        "apiUrl": "",
        "iconUrl": "https://simpcity.cr/data/assets/logo/favicon.png",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.2.0",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/simpcity.js",
    },
];

const BASE = "https://simpcity.cr";
const UA =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

// Indirizzi verificati nelle sezioni e sottosezioni del forum.
const SECTIONS = [
    ["/forums/simpcity-news-rules-and-faq.6/", "SimpCity News, Rules and FAQ"],
    ["/forums/verified-models.66/", "Verified Models"],
    ["/forums/requests.7/", "Requests"],
    ["/forums/premium-site-requests.89/", "Premium Site Requests"],
    ["/forums/who-is-this.165/", "Who is this?"],
    ["/forums/onlyfans.8/", "OnlyFans"],
    ["/forums/patreon.9/", "Patreon"],
    ["/forums/manyvids.45/", "ManyVids"],
    ["/forums/celebrities.41/", "Celebrities"],
    ["/forums/instagram.12/", "Instagram"],
    ["/forums/reddit.14/", "Reddit"],
    ["/forums/tiktok.10/", "TikTok"],
    ["/forums/twitch.11/", "Twitch"],
    ["/forums/youtube.13/", "YouTube"],
    ["/forums/professional-modelling-sites.63/", "Professional Modelling Sites"],
    ["/forums/suicide-girls.49/", "Suicide Girls"],
    ["/forums/xxx-porn.50/", "XXX / Porn"],
    ["/forums/asians.48/", "Asians"],
    ["/forums/premium-asians.161/", "Premium Asians"],
    ["/forums/asmr.47/", "ASMR"],
    ["/forums/cam-girls.46/", "Cam Girls"],
    ["/forums/hotwives-qos.96/", "Hotwives + QoS"],
    ["/forums/other.18/", "Other"],
    ["/forums/megathreads.126/", "Megathreads"],
    ["/forums/vtubers.172/", "VTubers"],
    ["/forums/transgender.36/", "Transgender"],
    ["/forums/trans-general-discussion.40/", "Trans General Discussion"],
    ["/forums/trans-model-discussion.121/", "Trans Model Discussion"],
    ["/forums/trans-requests.39/", "Trans Requests"],
    ["/forums/trans-reviews.64/", "Trans Reviews"],
    ["/forums/close-friends.26/", "Close Friends"],
    ["/forums/cosplayers.92/", "Cosplayers"],
    ["/forums/onlyfans-patreon.34/", "Onlyfans & Patreon"],
    ["/forums/privacy.94/", "Privacy"],
    ["/forums/suicide-girls-brasil.33/", "Suicide Girls Brasil"],
    ["/forums/famosas.27/", "Famosas"],
    ["/forums/youtubers-streamers.38/", "Youtubers & Streamers"],
    ["/forums/vip.81/", "VIP"],
    ["/forums/trans.42/", "Trans"],
    ["/forums/pedidos.28/", "Pedidos"],
    ["/forums/bate-papo-tutoriais-ajuda.31/", "Bate-papo | Tutoriais | Ajuda"],
    ["/forums/ai-media.187/", "AI Media"],
    ["/forums/workflows-guides-discussion.191/", "Workflows, Guides + Discussion"],
    ["/forums/animated-requests.52/", "Animated Requests"],
    ["/forums/3d.54/", "3D"],
    ["/forums/games.91/", "Games"],
    ["/forums/hentai.53/", "Hentai"],
    ["/forums/general-discussion.15/", "General Discussion"],
    ["/forums/model-discussion.120/", "Model Discussion"],
    ["/forums/reviews.55/", "Reviews"],
    ["/forums/helping-the-community.35/", "Helping the Community"],
    ["/forums/help-support-suggestions.60/", "Help | Support | Suggestions"],
];

// I due tab dell'app restano Popolari e Recenti. Le altre viste si scelgono in Ricerca.
const NAVIGATION = [
    ["home", "Home"],
    ["trending", "Trending"],
    ["latest", "Ultimi aggiornamenti"],
    ["/forums/megathreads.126/", "Megathreads"],
    ["/forums/onlyfans.8/", "OnlyFans"],
    ["/forums/instagram.12/", "Instagram"],
    ["/forums/tiktok.10/", "TikTok"],
    ["/forums/reddit.14/", "Reddit"],
    ["sections", "Altre sezioni"],
];

// Nomi dei campi e valori del modulo «Filters» delle sezioni del forum.
const SECTION_ORDER = [
    ["last_post_date", "Ultimo messaggio"],
    ["post_date", "Discussioni più nuove"],
    ["view_count", "Più visualizzazioni"],
    ["reply_count", "Più risposte"],
    ["first_post_reaction_score", "Più reazioni al primo messaggio"],
    ["title", "Titolo A-Z"],
];

const SECTION_DAYS = [
    ["-1", "Sempre"], ["7", "7 giorni"], ["14", "14 giorni"], ["30", "30 giorni"],
    ["60", "2 mesi"], ["90", "3 mesi"], ["182", "6 mesi"], ["365", "1 anno"],
];

const HOME_SIZE = 6;
const THREAD_TTL = 10 * 60 * 1000;

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client();
        this.clearSession();
    }

    get supportsLatest() {
        return true;
    }

    onTv() {
        try { return typeof Mly !== "undefined" && !!(Mly && Mly.runtime); } catch (e) { return false; }
    }

    getHeaders(url) {
        return { "User-Agent": UA, "Referer": BASE + "/" };
    }

    // L'accesso avviene sul sito. Non si salvano password o cookie nelle preferenze.
    clearSession() {
        this._next = null;
        this._thread = null;
        this._home = null;
        this._covers = {};
        this._posters = {};
        this._sizes = {};
        this._tags = {};
    }

    loginError() {
        this.clearSession();
        var help = this.onTv()
            ? "Premi «Accesso», entra su SimpCity, poi torna indietro e riprova."
            : "Apri la WebView, accedi a SimpCity e torna qui per riprovare.";
        return new Error("SimpCity richiede l'accesso. " + help);
    }

    checkError() {
        var where = this.onTv() ? "«Accesso»" : "la WebView";
        return new Error("SimpCity richiede una verifica. Apri " + where + ", completala e poi riprova.");
    }

    forumPath(value) {
        var s = String(value || "").trim();
        if (s.indexOf(BASE + "/") === 0) s = s.slice(BASE.length);
        if (s.charAt(0) !== "/" || s.charAt(1) === "/" || /[\\\x00-\x1f]/.test(s)) return "";
        return s.split("#")[0];
    }

    headerOf(res, name) {
        var h = res && res.headers;
        if (!h) return "";
        if (typeof h.get === "function") return h.get(name) || "";
        var keys = Object.keys(h);
        for (var i = 0; i < keys.length; i++) {
            if (keys[i].toLowerCase() === name) {
                var value = h[keys[i]];
                return Array.isArray(value) ? String(value[0] || "") : String(value || "");
            }
        }
        return "";
    }

    async page(path, form, redirected, referer) {
        var local = this.forumPath(path);
        if (!local) throw new Error("Indirizzo del forum non valido.");
        var headers = this.getHeaders();
        headers["Accept"] = "text/html,application/xhtml+xml";
        if (form) {
            headers["Content-Type"] = "application/x-www-form-urlencoded; charset=UTF-8";
            headers["Origin"] = BASE;
            headers["Referer"] = BASE + (this.forumPath(referer) || "/search/");
        }
        var res;
        try {
            res = form ? await this.client.post(BASE + local, headers, form)
                : await this.client.get(BASE + local, headers);
        } catch (e) {
            throw new Error("Connessione a SimpCity non riuscita. Controlla la rete e riprova.");
        }
        var html = res && res.body != null ? String(res.body) : "";
        var code = Number(res && (res.statusCode || res.status)) || 0;
        if (code >= 300 && code < 400) {
            var to = this.forumPath(this.headerOf(res, "location"));
            if (to.indexOf("/captcha") === 0) throw this.checkError();
            if (to.indexOf("/login") === 0) throw this.loginError();
            if (!redirected && to && to !== local && /^\/(?:search|whats-new|threads|forums|tags)\//.test(to)) {
                return this.page(to, null, true);
            }
            throw new Error("SimpCity non ha restituito una destinazione valida.");
        }
        if (code === 429) throw new Error("Troppe richieste a SimpCity. Attendi qualche minuto e riprova.");
        if (code === 404) throw new Error("La pagina non esiste più su SimpCity.");
        if (code === 401 || /\bdata-logged-in="false"|\bdata-template="login"/i.test(html)) {
            throw this.loginError();
        }
        if (code === 403) {
            this.clearSession();
            throw new Error("SimpCity non consente l'accesso a questa pagina.");
        }
        if (code >= 400) throw new Error("SimpCity ha risposto con errore " + code + ".");
        if (!/\bdata-logged-in="true"/i.test(html)) {
            throw this.checkError();
        }
        var doc = new Document(html);
        if (/\bdata-template="error"/i.test(html)) {
            throw new Error("SimpCity non ha potuto completare la richiesta. Controlla l'accesso e riprova.");
        }
        return doc;
    }

    threadPath(value) {
        var path = this.forumPath(value);
        var m = path.match(/^\/threads\/([^/?#]+?\.\d+|\d+)(?:\/|\?|$)/);
        return m ? "/threads/" + m[1] + "/" : "";
    }

    imageUrl(value) {
        var s = String(value || "").trim().replace(/&amp;/g, "&");
        if (s.indexOf("//") === 0) return "https:" + s;
        // Le vecchie copertine dello stesso CDN sono disponibili anche su HTTPS.
        if (s.indexOf("http://simp6.cuckcapital.cr/") === 0) return "https:" + s.slice(5);
        if (s.indexOf("/") === 0) return BASE + s;
        return /^https?:\/\/[^\s]+$/i.test(s) ? s : "";
    }

    // Nel forum src può essere un PNG trasparente. La foto è nello stile dell'immagine.
    thumbnail(img) {
        if (!img) return "";
        var style = img.attr("style") || "";
        var m = style.match(/background-image\s*:\s*url\(\s*['"]?([^'"\)]+)['"]?\s*\)/i);
        return this.imageUrl(m && m[1]) || this.imageUrl(img.attr("src"));
    }

    coverUrl(doc) {
        var og = doc.selectFirst('meta[property="og:image"]');
        var cover = og && this.imageUrl(og.attr("content"));
        if (cover) return cover;
        for (var img of doc.select("article.message-body img.bbImage")) {
            var image = this.thumbnail(img);
            if (image) return image;
        }
        return "";
    }

    rememberImage(store, key, value) {
        if (!value || !key) return;
        var keys = Object.keys(store);
        if (keys.length >= 150 && !store[key]) delete store[keys[0]];
        store[key] = value;
    }

    async cardCover(item) {
        var url = item.imageUrl || this._covers[item.link];
        if (!url) {
            // Il riquadro in home è l'avatar di chi ha risposto, non la copertina.
            var doc = await this.page(item.link);
            url = this.coverUrl(doc);
        }
        this.rememberImage(this._covers, item.link, url);
        return url || "";
    }

    homeCards(doc) {
        var list = [];
        var seen = {};
        for (var row of doc.select("div.node")) {
            var section = row.selectFirst("h3.node-title a");
            var a = row.selectFirst("a.node-extra-title");
            if (!section || !a) continue;
            var link = this.threadPath(a.attr("href"));
            var name = String(a.attr("title") || a.text || "").trim();
            var label = String(section.text || "").trim();
            if (!link || !name || seen[link]) continue;
            seen[link] = true;
            list.push({ name: label ? label + " · " + name : name, imageUrl: "", link: link });
        }
        return list;
    }

    async home(page) {
        var n = Math.max(1, parseInt(page, 10) || 1);
        if (n === 1 || !this._home || Date.now() - this._home.time > 120000) {
            var rows = this.homeCards(await this.page("/"));
            if (!rows.length) throw new Error("Nessuna discussione visibile nella home di SimpCity.");
            this._home = { time: Date.now(), rows: rows };
        }
        var items = this._home.rows;
        var start = (n - 1) * HOME_SIZE;
        var list = [];
        for (var i = start; i < Math.min(start + HOME_SIZE, items.length); i++) {
            var item = items[i];
            list.push({ name: item.name, link: item.link, imageUrl: await this.cardCover(item) });
        }
        return { list: list, hasNextPage: start + HOME_SIZE < items.length };
    }

    threadCards(doc) {
        var list = [];
        var seen = {};
        for (var row of doc.select("div.structItem--thread")) {
            var a = row.selectFirst('div.structItem-title a[href*="/threads/"]');
            if (!a) continue;
            var link = this.threadPath(a.attr("href"));
            var name = String(a.text || "").trim();
            if (!link || !name || seen[link]) continue;
            seen[link] = true;
            var img = row.selectFirst("a.dcThumbnail img");
            list.push({ name: name, imageUrl: this.thumbnail(img), link: link });
        }
        return list;
    }

    nextPath(doc) {
        var next = doc.selectFirst("a.pageNav-jump--next");
        return next ? this.forumPath(next.attr("href")) : "";
    }

    pageNumber(path, n) {
        if (/\/page-\d+(?=\?|$)/.test(path)) return path.replace(/\/page-\d+(?=\?|$)/, "/page-" + n);
        if (/[?&]page=\d+/.test(path)) return path.replace(/([?&])page=\d+/, "$1page=" + n);
        return "";
    }

    // Recenti e ricerca generano URL diversi a ogni sessione. La pagina
    // successiva viene dal forum, non da un numero di risultato salvato nel codice.
    async listing(key, page, first, parse) {
        var n = Math.max(1, parseInt(page, 10) || 1);
        var prev = this._next;
        var sequential = n > 1 && prev && prev.key === key && prev.page === n;
        var shown = sequential ? prev.shown.slice() : [];
        var doc;
        if (sequential) {
            doc = await this.page(prev.path);
        } else {
            doc = await first();
            if (n > 1) {
                var target = this.pageNumber(this.nextPath(doc), n);
                if (!target) return { list: [], hasNextPage: false };
                doc = await this.page(target);
            }
        }
        var items = parse ? parse.call(this, doc) : this.threadCards(doc);
        var list = [];
        for (var i = 0; i < items.length; i++) {
            if (shown.indexOf(items[i].link) >= 0) continue;
            items[i].imageUrl = await this.cardCover(items[i]);
            list.push(items[i]);
            shown.push(items[i].link);
        }
        var path = this.nextPath(doc);
        this._next = path ? { key: key, page: n + 1, path: path, shown: shown.slice(-400) } : null;
        return { list: list, hasNextPage: !!path && items.length > 0 };
    }

    async getPopular(page) {
        var self = this;
        return this.listing("trending", page, function () {
            return self.page("/search-forums/trending/");
        });
    }

    async getLatestUpdates(page) {
        var self = this;
        return this.listing("latest", page, function () {
            return self.page("/whats-new/posts/");
        });
    }

    filterValue(filters, name) {
        if (!filters || !filters.length) return "";
        for (var i = 0; i < filters.length; i++) {
            var f = filters[i];
            if (!f || f.type_name !== "SelectFilter" || f.name !== name) continue;
            var opt = f.values && f.values[f.state];
            return opt && opt.value != null ? String(opt.value) : "";
        }
        return "";
    }

    searchCards(doc) {
        var list = [];
        var seen = {};
        for (var row of doc.select("div.contentRow")) {
            var title = row.selectFirst('h3.contentRow-title a[href*="/threads/"]');
            if (!title) continue;
            var link = this.threadPath(title.attr("href"));
            var name = String(title.text || "").trim();
            if (!link || !name || seen[link]) continue;
            seen[link] = true;
            var img = row.selectFirst("a.dcThumbnail img");
            // Due discussioni omonime possono appartenere a sezioni diverse.
            var section = row.selectFirst('div.contentRow-minor a[href*="/forums/"]');
            var label = section ? String(section.text || "").trim() : "";
            if (label && name.toLowerCase() !== label.toLowerCase()) name += " · " + label;
            list.push({ name: name, imageUrl: this.thumbnail(img), link: link });
        }
        return list;
    }

    async submitSearch(query, section, onlyTitle, order) {
        var doc = await this.page(section || "/search/");
        var form = doc.selectFirst('form[action="/search/search"]');
        var token = form && form.selectFirst('input[name="_xfToken"]');
        if (!token || !token.attr("value")) throw this.loginError();
        var params = [
            "keywords=" + encodeURIComponent(query),
            "order=" + encodeURIComponent(order),
            "_xfToken=" + encodeURIComponent(token.attr("value")),
        ];
        if (onlyTitle) params.push("c%5Btitle_only%5D=1");
        if (section) {
            // La barra di ricerca della sezione fornisce l'ambito in formato JSON.
            var scope = "";
            var id = (section.match(/\.(\d+)\/$/) || [])[1];
            for (var opt of form.select('select[name="constraints"] option')) {
                var value = opt.attr("value") || "";
                var parsed = null;
                try { parsed = JSON.parse(value); } catch (e) { continue; }
                var nodes = parsed && parsed.c && parsed.c.nodes;
                if (nodes && String(nodes[0]) === id) {
                    scope = value;
                    break;
                }
            }
            if (!scope) throw new Error("SimpCity non presenta la ricerca in questa sezione.");
            params.push("constraints=" + encodeURIComponent(scope));
        } else {
            params.push("search_type=");
        }
        return this.page(form.attr("action"), params.join("&"), false, section || "/search/");
    }

    async sectionPage(section, order, days) {
        var doc = await this.page(section);
        if (!order && !days) return doc;
        var path = "";
        for (var menu of doc.select("div.menu--wide")) {
            var actual = this.forumPath(menu.attr("data-href"));
            if (actual === section + "filters") { path = actual; break; }
        }
        if (!path) {
            throw new Error("Questa sezione non offre il modulo di ordinamento del forum.");
        }
        var filters = await this.page(path);
        var form = filters.selectFirst('form[action="' + path + '"]');
        var token = form && form.selectFirst('input[name="_xfToken"]');
        if (!token || !token.attr("value")) throw this.loginError();
        var params = ["_xfToken=" + encodeURIComponent(token.attr("value")), "apply=1"];
        var values = { order: order, last_days: days, direction: order === "title" ? "asc" : "desc" };
        for (var key in values) {
            if (!values[key]) continue;
            var select = form.selectFirst('select[name="' + key + '"]');
            var option = select && select.selectFirst('option[value="' + values[key] + '"]');
            if (!option) throw new Error("Il filtro selezionato non è disponibile in questa sezione.");
            params.push(key + "=" + encodeURIComponent(values[key]));
        }
        return this.page(path, params.join("&"), false, section);
    }

    tagPath(text) {
        var key = String(text || "").trim().replace(/^#/, "").toLowerCase();
        var known = this._tags["tag:" + key];
        if (known) return known;
        var path = this.forumPath(key);
        if (/^\/tags\/[^/?#]+\/$/.test(path)) return path;
        var slug = key.replace(/\s+/g, "-");
        if (!/^[a-z0-9][a-z0-9_-]*$/.test(slug)) {
            throw new Error("Usa il nome del tag nel forum o incolla il suo collegamento.");
        }
        return "/tags/" + encodeURIComponent(slug) + "/";
    }

    async search(query, page, filters) {
        var text = String(query || "").trim();
        var nav = this.filterValue(filters, "Navigazione") || "home";
        var section = this.filterValue(filters, "Sezione");
        var scope = this.filterValue(filters, "Cerca in");
        var order = this.filterValue(filters, "Ordine ricerca") || "date";
        var sort = this.filterValue(filters, "Ordine sezione");
        var days = this.filterValue(filters, "Periodo sezione");
        var self = this;
        if (nav.indexOf("/forums/") === 0) section = nav;
        else if (nav === "trending" || nav === "latest") section = "";
        if (scope === "tag" || text.charAt(0) === "#") {
            if (!text) throw new Error("Scrivi il tag che desideri cercare.");
            var tag = this.tagPath(text);
            return this.listing(tag, page, function () { return self.page(tag); }, this.searchCards);
        }
        if (nav === "sections" && !section) {
            throw new Error("Scegli una voce nel filtro Sezione.");
        }
        if (text) {
            var key = JSON.stringify([text, section, scope, order]);
            return this.listing(key, page, function () {
                return self.submitSearch(text, section, scope === "title", order);
            }, this.searchCards);
        }
        if (section) {
            return this.listing(JSON.stringify([section, sort, days]), page, function () {
                return self.sectionPage(section, sort, days);
            });
        }
        if (nav === "trending") return this.getPopular(page);
        if (nav === "latest") return this.getLatestUpdates(page);
        return this.home(page);
    }

    threadInfo(doc) {
        var heading = doc.selectFirst("h1.p-title-value");
        var title = doc.selectFirst('meta[property="og:title"]');
        var name = title ? String(title.attr("content") || "").trim() : "";
        if (!name && heading) name = String(heading.text || "").trim();
        var section = "";
        for (var crumb of doc.select('ul.p-breadcrumbs a[href*="/forums/"]')) {
            var label = String(crumb.text || "").trim();
            if (label) section = label;
        }

        var genre = [];
        var known = {};
        function addTag(label) {
            var t = String(label || "").trim().replace(/\s+/g, " ");
            var key = t.toLowerCase();
            if (!key || known[key]) return;
            known[key] = true;
            genre.push(t);
        }
        // Mangayomi rende ogni elemento di genre come un'etichetta della scheda.
        for (var tag of doc.select("a.tagItem")) {
            addTag(tag.text);
            var real = this.forumPath(tag.attr("href"));
            if (/^\/tags\/[^/?#]+\/$/.test(real)) {
                var key = "tag:" + String(tag.text || "").trim().toLowerCase();
                this._tags[key] = real;
            }
        }
        addTag(section);
        if (heading) {
            for (var badge of heading.select("a.labelLink span.label")) {
                var prefix = String(badge.text || "").trim();
                if (prefix && name.indexOf(prefix) === 0 && name.length > prefix.length) {
                    name = name.slice(prefix.length).trim();
                }
                if (!/^megathread!?$/i.test(prefix) || !/^megathreads$/i.test(section)) addTag(prefix);
            }
        }
        return {
            name: name,
            section: section,
            genre: genre,
            cover: this.coverUrl(doc),
        };
    }

    // I collegamenti alle pagine appartengono alla discussione, non ai post citati.
    threadPages(doc, thread) {
        var last = 1;
        var path = "";
        for (var a of doc.select("a.pageNavSimple-el--last, li.pageNav-page a, a.pageNav-jump--next")) {
            var link = this.forumPath(a.attr("href"));
            if (this.threadPath(link) !== thread) continue;
            var m = link.match(/\/page-(\d+)(?:\?|$)/);
            if (m && Number(m[1]) > last) {
                last = Number(m[1]);
                path = link;
            }
        }
        return { last: last, path: path };
    }

    externalCollection(url) {
        var found = String(url || "").match(/^https:\/\/(?:[a-z0-9-]+\.)?(bunkr|filester|cyberdrop|cyberfile|turbo|gofile)\.[a-z]+\//i);
        if (!found) return "";
        return found[1].charAt(0).toUpperCase() + found[1].slice(1).toLowerCase();
    }

    postPlayers(body, other) {
        var selector = "iframe.saint-iframe, a.link--external";
        var ignored = {};
        var previews = {};
        for (var quote of body.select(".bbCodeBlock--quote")) {
            for (var quoted of quote.select(selector)) {
                var old = quoted.attr("src") || quoted.attr("href");
                if (old) ignored[old] = true;
            }
        }
        for (var box of body.select(".bbCodeBlock--unfurl")) {
            var link = box.selectFirst("a.link--external");
            var img = box.selectFirst("img.bbCodeBlockUnfurl-image");
            if (link && img) previews[link.attr("href")] = this.thumbnail(img);
        }
        var links = [];
        for (var node of body.select(selector)) {
            var raw = node.attr("src") || node.attr("href");
            if (!raw || ignored[raw]) continue;
            var player = this.player(raw);
            if (!player) {
                var host = this.externalCollection(raw);
                if (host && other.indexOf(host) < 0) other.push(host);
                continue;
            }
            if (ignored[player.key]) continue;
            ignored[player.key] = true;
            player.preview = previews[raw] || "";
            links.push(player);
        }
        return links;
    }

    postVideos(doc, page, cover, other) {
        var videos = [];
        var row = 0;
        for (var post of doc.select("article.message--post")) {
            row++;
            var body = post.selectFirst("article.message-body .bbWrapper");
            if (!body) continue;
            var links = this.postPlayers(body, other || []);
            if (!links.length) continue;
            var date = post.selectFirst("time.u-dt");
            var timestamp = date ? parseInt(date.attr("data-timestamp"), 10) : 0;
            var postId = parseInt((String(post.attr("id") || "").match(/js-post-(\d+)/) || [])[1], 10);
            var thumb = "";
            var images = body.select("img.bbImage");
            if (images.length === 1) thumb = this.thumbnail(images[0]);
            for (var i = 0; i < links.length; i++) {
                videos.push({
                    player: links[i],
                    timestamp: timestamp > 0 ? timestamp : 0,
                    post: postId || 0,
                    page: page,
                    row: row,
                    position: i,
                    thumb: links[i].preview || thumb || cover,
                });
            }
        }
        return videos;
    }

    pageData(doc, page) {
        var ids = [];
        for (var post of doc.select("article.message--post")) {
            ids.push(post.attr("id") || "");
        }
        if (!ids.length) throw new Error("Nessun messaggio leggibile a pagina " + page + ".");
        var other = [];
        var videos = this.postVideos(doc, page, "", other);
        return { ids: ids, videos: videos, other: other };
    }

    samePosts(before, after) {
        if (!before || !after || !before.ids.length || after.ids.length < before.ids.length) return false;
        for (var i = 0; i < before.ids.length; i++) {
            if (!before.ids[i] || before.ids[i] !== after.ids[i]) return false;
        }
        return true;
    }

    // Una sola discussione in memoria, senza cookie, token, HTML o URL firmati.
    // Si rileggono la prima pagina, l'ultima nota e le eventuali pagine nuove.
    // Se gli ID si sono spostati, si rilegge anche la parte intermedia.
    async readThread(thread, first, pages) {
        var now = Date.now();
        var previous = this._thread;
        var next = { path: thread, time: now, last: pages.last, data: {} };
        next.data[1] = this.pageData(first, 1);
        var reuse = previous && previous.path === thread && now >= previous.time &&
            now - previous.time < THREAD_TTL && previous.last <= pages.last &&
            this.samePosts(previous.data[1], next.data[1]);
        for (var p = pages.last; p > 1; p--) {
            if (reuse && p < previous.last && previous.data[p]) {
                next.data[p] = previous.data[p];
                continue;
            }
            try {
                var doc = await this.page(this.pageNumber(pages.path, p));
                next.data[p] = this.pageData(doc, p);
            } catch (e) {
                throw new Error("Pagina " + p + " di " + pages.last + ": " + e.message);
            }
            if (reuse && p === previous.last) {
                reuse = this.samePosts(previous.data[p], next.data[p]);
            }
        }
        // La validità decorre dalla prima lettura, non si prolunga a ogni apertura.
        if (reuse) next.time = previous.time;
        next.albums = reuse && previous.albums ? previous.albums : {};
        this._thread = next;
        return next;
    }

    sizeLabel(bytes) {
        var mib = Number(bytes) / 1048576;
        if (!isFinite(mib) || mib <= 0) return "";
        return mib >= 1024 ? (mib / 1024).toFixed(2).replace(".", ",") + " GiB"
            : mib.toFixed(1).replace(".", ",") + " MiB";
    }

    albumTime(text) {
        var value = String(text || "").trim();
        var m = value.match(/^(\d\d):(\d\d):(\d\d) (\d\d)\/(\d\d)\/(\d{4})$/);
        if (m) return Date.UTC(+m[6], +m[5] - 1, +m[4], +m[1], +m[2], +m[3]) / 1000;
        return Math.floor(Date.parse(value) / 1000) || 0;
    }

    // Il sito fornisce l'indice completo in modalità avanzata, anche sopra le 20 pagine.
    // Si leggono i dati senza eseguire gli script presenti nella pagina.
    bunkrIndex(html, album) {
        var start = html.indexOf("window.albumFiles = [");
        var end = start < 0 ? -1 : html.indexOf("];", start);
        if (end < 0) return null;
        var data = html.slice(start, end);
        var expected = (data.match(/\{\s*id:\s*\d+/g) || []).length;
        var pattern = /\bslug:\s*"([\w-]+)"\s*,\s*type:\s*"([^"]*)"\s*,\s*extension:\s*"[^"]*"\s*,\s*size:\s*(\d+)\s*,\s*timestamp:\s*"([^"]*)"\s*,\s*thumbnail:\s*"((?:[^"\\]|\\.)*)"/g;
        var files = [], count = 0, m;
        while ((m = pattern.exec(data))) {
            count++;
            if (!/^video\//i.test(m[2])) continue;
            var player = this.player(album.origin + "/f/" + m[1]);
            if (!player) continue;
            files.push({
                player: player, size: this.sizeLabel(m[3]), time: this.albumTime(m[4]),
                thumb: this.imageUrl(m[5].replace(/\\\//g, "/")),
            });
        }
        // Se il formato cambia, controlla la griglia anziché restituire un elenco troncato.
        return count && count === expected ? files : null;
    }

    albumGrid(html, album) {
        var doc = new Document(html);
        var bunkr = album.name === "Bunkr";
        var cards = doc.select(bunkr ? "div.theItem" : "div.file-item");
        if (!cards.length) throw new Error(album.name + " non ha restituito la griglia dell'album.");
        var last = 1;
        if (bunkr) {
            for (var link of doc.select("a")) {
                var page = String(link.attr("href") || "").match(/^\?page=(\d+)$/);
                if (page) last = Math.max(last, Number(page[1]));
            }
        } else {
            var load = doc.selectFirst('[id="loadAllPagesBtn"]');
            if (load) last = Math.max(1, parseInt(load.attr("data-total"), 10) || 1);
        }
        var files = [];
        for (var item of cards) {
            var href = "", img = "", time = 0, size = "";
            if (bunkr) {
                if (!item.selectFirst("span.type-Video")) continue;
                var a = item.selectFirst('a[href*="/f/"]');
                href = a && a.attr("href");
                var date = item.selectFirst("span.theDate");
                time = this.albumTime(date && date.text);
                var cover = item.selectFirst("img.grid-images_box-img");
                img = cover && cover.attr("src");
                var weight = item.selectFirst("p.theSize");
                size = weight ? String(weight.text || "").trim() : "";
            } else {
                if (item.attr("data-type") !== "videos") continue;
                var path = String(item.attr("onclick") || "").match(/window\.location\.href\s*=\s*['"](\/d\/[\w-]+)['"]/);
                href = path && path[1];
                time = this.albumTime(item.attr("data-date"));
                size = this.sizeLabel(item.attr("data-size"));
                var preview = item.selectFirst("div.file-preview img");
                img = preview && preview.attr("src");
            }
            var player = href && this.player(album.origin + href);
            if (!player || player.album) continue;
            if (img && img.charAt(0) === "/" && img.charAt(1) !== "/") img = album.origin + img;
            files.push({ player: player, size: size, time: time, thumb: this.imageUrl(img) });
        }
        return { files: files, last: last };
    }

    async readAlbum(source) {
        var album = this.player(source.url);
        var bunkr = album.name === "Bunkr";
        var files = [];
        try {
            if (bunkr) {
                var html = "";
                try {
                    html = await this.bunkrPage(album, "?advanced=1");
                } catch (e) {
                    // Se la risposta completa è troppo grande, la griglia resta paginata.
                    if (e.status !== 0 && !(e.status >= 500 && e.status < 600)) throw e;
                }
                var index = this.bunkrIndex(html, album);
                if (index !== null) return { files: index };
            }
            var last = 1;
            for (var n = 1; n <= last; n++) {
                var query = n === 1 ? "" : "?page=" + n;
                var body = bunkr ? await this.bunkrPage(album, query)
                    : await this.external(album, album.url + query);
                var grid = this.albumGrid(body, album);
                if (n === 1) last = grid.last;
                for (var i = 0; i < grid.files.length; i++) files.push(grid.files[i]);
            }
            return { files: files };
        } catch (e) {
            // Un album mancante non deve impedire l'apertura dell'intera discussione.
            return { files: files, failed: true, status: e.status || 0 };
        }
    }

    // Uno stesso album può comparire in molti messaggi e su più domini.
    // Si legge una sola volta; le risposte incomplete non entrano in memoria.
    async expandAlbums(videos, cache) {
        var posts = {}, keys = [], output = [], blocked = {};
        var report = { videos: output, read: 0, missing: 0, failed: 0, limited: false };
        for (var i = 0; i < videos.length; i++) {
            var video = videos[i], player = video.player;
            if (!player.album) {
                output.push(video);
                continue;
            }
            var old = posts[player.key];
            if (!old) keys.push(player.key);
            if (!old || this.videoOrder(video, old) < 0) posts[player.key] = video;
        }
        var self = this;
        async function load(key) {
            var source = posts[key].player;
            if (cache[key]) return cache[key];
            if (blocked[source.name]) return { files: [], failed: true, status: 429 };
            var result = await self.readAlbum(source);
            if (result.status === 429) blocked[source.name] = true;
            if (!result.failed) cache[key] = result;
            return result;
        }
        // Limita il carico sia sul dispositivo sia sui due servizi esterni.
        for (var start = 0; start < keys.length; start += 3) {
            var batch = keys.slice(start, start + 3);
            var results = await Promise.all(batch.map(load));
            for (var n = 0; n < results.length; n++) {
                var parent = posts[batch[n]], album = results[n];
                if (!album.failed) report.read++;
                else if (!album.files.length && (album.status === 404 || album.status === 410)) report.missing++;
                else report.failed++;
                if (album.status === 429) report.limited = true;
                for (var k = 0; k < album.files.length; k++) {
                    var file = album.files[k];
                    output.push({
                        player: file.player, timestamp: parent.timestamp || file.time,
                        page: parent.page, row: parent.row, post: parent.post, position: parent.position,
                        fileTime: file.time, fileIndex: k, size: file.size,
                        thumb: file.thumb || parent.thumb,
                    });
                }
            }
        }
        return report;
    }

    // Ordina i messaggi per pubblicazione e i video dello stesso album per caricamento.
    videoOrder(a, b) {
        return b.timestamp - a.timestamp || b.post - a.post || b.page - a.page ||
            b.row - a.row || a.position - b.position || (b.fileTime || 0) - (a.fileTime || 0) ||
            (a.fileIndex || 0) - (b.fileIndex || 0);
    }

    dateLabel(seconds) {
        if (!seconds) return "";
        var d = new Date(seconds * 1000);
        if (!isFinite(d.getTime())) return "";
        function two(n) { return (n < 10 ? "0" : "") + n; }
        return two(d.getDate()) + "/" + two(d.getMonth() + 1) + "/" + d.getFullYear();
    }

    chaptersFor(videos, cover) {
        videos.sort(this.videoOrder);
        var seen = {}, chapters = [];
        for (var i = 0; i < videos.length; i++) {
            var video = videos[i];
            var link = video.player.url, key = video.player.key;
            var previous = seen[key];
            if (previous) {
                if (video.size && !previous.size) previous.size = video.size;
                if (video.fileIndex != null && video.thumb) previous.thumb = video.thumb;
                continue;
            }
            var item = {
                url: link, name: video.player.name, timestamp: video.timestamp,
                size: video.size || this._sizes[link], thumb: this._posters[link] || video.thumb,
            };
            seen[key] = item;
            chapters.push(item);
        }
        for (var k = 0; k < chapters.length; k++) {
            var entry = chapters[k], date = this.dateLabel(entry.timestamp);
            var ch = {
                url: entry.url,
                name: "Video " + (chapters.length - k) + " · " + entry.name +
                    (entry.size ? " · " + entry.size : "") + (date ? " · " + date : ""),
            };
            if (entry.timestamp) ch.dateUpload = String(entry.timestamp * 1000);
            if (entry.thumb || cover) ch.thumbnailUrl = entry.thumb || cover;
            chapters[k] = ch;
        }
        return chapters;
    }

    async getDetail(url) {
        var thread = this.threadPath(url);
        if (!thread) throw new Error("Indirizzo della discussione SimpCity non riconosciuto.");
        var doc = await this.page(thread);
        var info = this.threadInfo(doc);
        var pages = this.threadPages(doc, thread);
        var current = await this.readThread(thread, doc, pages);
        var data = current.data;
        var cover = info.cover || this._covers[thread] || "";
        this.rememberImage(this._covers, thread, cover);
        var videos = [];
        var other = [];
        var hosts = [];
        for (var p = pages.last; p > 0; p--) {
            for (var i = 0; i < data[p].videos.length; i++) {
                videos.push(data[p].videos[i]);
            }
            for (var j = 0; j < data[p].other.length; j++) {
                var unsupported = data[p].other[j];
                if (other.indexOf(unsupported) < 0) other.push(unsupported);
            }
        }
        var report = await this.expandAlbums(videos, current.albums);
        for (var item of report.videos) {
            if (hosts.indexOf(item.player.name) < 0) hosts.push(item.player.name);
        }
        var chapters = this.chaptersFor(report.videos, cover);
        var lines = [];
        if (info.section) lines.push(info.section);
        lines.push(chapters.length + " video riconosciuti · " + pages.last + (pages.last === 1 ? " pagina" : " pagine"));
        if (chapters.length) {
            var latest = this.dateLabel(Number(chapters[0].dateUpload) / 1000);
            if (latest) lines.push("Ultimo video pubblicato il " + latest);
            lines.push("Lettori: " + hosts.join(", "));
        } else {
            lines.push("Nessun video dei lettori supportati nei messaggi visibili con questo account.");
        }
        if (report.read) lines.push("Album letti: " + report.read + ".");
        if (report.missing) lines.push("Album non più disponibili: " + report.missing + ".");
        if (report.failed) lines.push("Album non letti o incompleti: " + report.failed + ".");
        if (report.limited) lines.push("Il servizio ha limitato le richieste. Riprova più tardi.");
        if (other.length) lines.push("Alcuni link o album non sono gestiti: " + other.join(", ") + ".");
        return {
            name: info.name,
            link: thread,
            imageUrl: cover || undefined,
            description: lines.join("\n"),
            genre: info.genre,
            status: 0,
            chapters: chapters,
        };
    }

    // Si memorizza l'indirizzo del lettore, mai il collegamento temporaneo del CDN.
    player(value) {
        var url = String(value || "").trim().replace(/&amp;/g, "&");
        if (url.indexOf(BASE + "https://") === 0) url = url.slice(BASE.length);
        if (url.indexOf(BASE + "/https://") === 0) url = url.slice(BASE.length + 1);
        var link = url.split("#")[0].split("?")[0].replace(/\/+$/, "");
        var path = link.match(/^https:\/\/([a-z0-9.]+)\/([a-z]+)\/([\w.%-]+)$/i);
        if (!path || /^(?:\.|%2e){1,2}$/i.test(path[3]) || /%2f|%5c/i.test(path[3])) return null;
        var host = path[1].toLowerCase(), kind = path[2], id = path[3];
        var name, album = false;
        if (/^bunkr\.(?:by|si|fi|cr|pk|ws|site|sx|black|ac|ci|ps|ph|ru)$/.test(host) && /^[afv]$/.test(kind)) {
            name = "Bunkr";
            album = kind === "a";
            if (album && !/^[\w-]+$/.test(id)) return null;
            // Come in GoFile, l'identificativo resta identico tra i domini di Bunkr.
            // Conserva anche il nome completo nei vecchi collegamenti /v/nome-codice.mp4.
            if (host !== "bunkr.by") host = "bunkr.si";
            kind = album ? "a" : "f";
        } else if (/^filester\.(?:gg|me|sh|si)$/.test(host) && /^[df]$/.test(kind)) {
            name = "Filester";
            album = kind === "f";
        } else if (host === "turbo.cr" && /^(?:embed|v|d)$/.test(kind) && /^[\w-]+$/.test(id)) {
            name = "Turbo";
            kind = "embed";
        } else if (host === "cyberdrop.cr" && /^[ef]$/.test(kind) && /^[\w.-]+$/.test(id)) {
            name = "Cyberdrop";
            kind = "e";
        } else {
            return null;
        }
        var origin = "https://" + host;
        return {
            name: name, origin: origin, url: origin + "/" + kind + "/" + id,
            album: album, key: name + ":" + kind + ":" + id,
        };
    }

    mediaHeaders(player) {
        return { "Referer": player.url, "Origin": player.origin, "User-Agent": UA };
    }

    async external(player, url, data) {
        var page = url.split("?")[0] === player.url;
        var headers = page ? this.getHeaders() : this.mediaHeaders(player);
        headers["Accept"] = page ? "text/html,application/xhtml+xml" : "application/json";
        if (data) headers["Content-Type"] = "application/json";
        var res;
        try {
            res = data ? await this.client.post(url, headers, data) : await this.client.get(url, headers);
        } catch (e) {
            var offline = new Error(player.name + " non risponde. Controlla la connessione e riprova.");
            offline.status = 0;
            throw offline;
        }
        var code = Number(res && (res.statusCode || res.status)) || 0;
        if (code >= 400) {
            var message = player.name + " ha risposto con errore " + code + ".";
            if (code === 404 || code === 410) message = "Il contenuto non è più disponibile su " + player.name + ".";
            if (code === 429) message = "Troppe richieste a " + player.name + ". Riprova più tardi.";
            var failure = new Error(message);
            failure.status = code;
            throw failure;
        }
        var body = res && res.body != null ? String(res.body) : "";
        if (page) return body;
        try { return JSON.parse(body); } catch (e) {
            throw new Error(player.name + " non ha restituito i dati di riproduzione.");
        }
    }

    // Un secondo dominio verificato solo se il primo è irraggiungibile o in errore server.
    // Non si riprovano sull'altro dominio file rimossi, accessi negati o limiti di richieste.
    async bunkrPage(player, query) {
        try {
            return await this.external(player, player.url + (query || ""));
        } catch (e) {
            if (e.status !== 0 && !(e.status >= 500 && e.status < 600)) throw e;
            var alternate = player.origin === "https://bunkr.si" ? "https://bunkr.by" : "https://bunkr.si";
            player.url = alternate + player.url.slice(player.origin.length);
            player.origin = alternate;
            return this.external(player, player.url + (query || ""));
        }
    }

    jsValue(html, name) {
        var match = html.match(new RegExp("\\bvar\\s+" + name + "\\s*=\\s*(\"(?:[^\"\\\\]|\\\\.)*\")"));
        if (!match) return "";
        try { return String(JSON.parse(match[1]) || ""); } catch (e) { return ""; }
    }

    async turbo(player) {
        var html = await this.external(player, player.url);
        var poster = html.match(/\bdata-poster=["']([^"']+)["']/i);
        if (poster) this.rememberImage(this._posters, player.url, this.imageUrl(poster[1]));
        var match = html.match(/\bconst\s+vvid\s*=\s*['"]([\w-]+)['"]/);
        if (!match) throw new Error("Turbo non ha restituito l'identificativo del filmato.");
        var data = await this.external(player, player.origin + "/api/sign?v=" + encodeURIComponent(match[1]));
        return data && data.success ? data.url : "";
    }

    // Come nel lettore Bunkr: la firma viene emessa dal servizio indicato nella pagina.
    async bunkr(player) {
        var html = await this.bunkrPage(player);
        var file = this.jsValue(html, "jsCDN");
        var service = this.jsValue(html, "signUrl");
        var type = this.jsValue(html, "jsType");
        var poster = this.imageUrl(this.jsValue(html, "videoCoverUrl"));
        this.rememberImage(this._posters, player.url, poster);
        if (!/^video\//i.test(type)) throw new Error("Questa pagina di Bunkr non contiene un file video disponibile.");
        var match = file.match(/^https:\/\/[a-z0-9.-]+\.cdn\.cr(\/[^?#\s]+)$/i);
        if (!match || !/^https:\/\/[a-z0-9.-]+\.cdn\.cr\/sign$/i.test(service)) {
            throw new Error("Bunkr non ha restituito le informazioni del lettore.");
        }
        var path = match[1];
        try { path = decodeURIComponent(path); } catch (e) {}
        var data = await this.external(player, service + "?path=" + encodeURIComponent(path));
        if (!data || !data.token || !data.ex) return "";
        return file + "?token=" + encodeURIComponent(data.token) + "&ex=" + encodeURIComponent(data.ex);
    }

    async filester(player) {
        var slug = player.url.split("/").pop();
        var data = await this.external(player, player.origin + "/v2/api/public/view", { file_slug: slug });
        if (!data || !data.success || !data.file || !data.token || !data.server) return "";
        var server = String(data.server).replace(/\/+$/, "");
        if (!/^https:\/\/[a-z0-9.-]+\.cdn\.cr$/i.test(server)) return "";
        return server + "/v2/" + data.file + "?token=" + encodeURIComponent(data.token);
    }

    async cyberdrop(player) {
        var slug = player.url.split("/").pop();
        var info = await this.external(player,
            "https://api.cyberdrop.cr/api/file/info/" + encodeURIComponent(slug));
        if (!info || !/^video\//i.test(String(info.type || ""))) {
            throw new Error("Questo elemento di Cyberdrop non è un video disponibile.");
        }
        if (!/^https:\/\/api\.cyberdrop\.cr\//i.test(String(info.auth_url || ""))) {
            throw new Error("Cyberdrop non ha restituito l'indirizzo del lettore.");
        }
        this.rememberImage(this._posters, player.url, this.imageUrl(info.thumbnail_url));
        var size = this.sizeLabel(info.size);
        if (size) this._sizes[player.url] = size;
        var result = await this.external(player, info.auth_url);
        return result && result.url ? result.url : "";
    }

    async getVideoList(url) {
        var raw = String(url || "");
        if (raw.indexOf("%3A") >= 0 || raw.indexOf("%3a") >= 0) {
            try { raw = decodeURIComponent(raw); } catch (e) {}
        }
        var player = this.player(raw);
        if (!player) throw new Error("Lettore di SimpCity non riconosciuto.");
        if (player.album) throw new Error("Apri la scheda della discussione e scegli un video dell'album.");
        var file;
        if (player.name === "Turbo") file = await this.turbo(player);
        else if (player.name === "Bunkr") file = await this.bunkr(player);
        else if (player.name === "Filester") file = await this.filester(player);
        else if (player.name === "Cyberdrop") file = await this.cyberdrop(player);
        if (!file || !/^https:\/\/[^\s]+$/i.test(file)) {
            throw new Error(player.name + " non ha dato un indirizzo video valido.");
        }
        // Questi lettori offrono il file originale, non un elenco di risoluzioni.
        return [{
            url: file,
            originalUrl: file,
            quality: player.name + " · Originale" + (this._sizes[player.url] ? " · " + this._sizes[player.url] : ""),
            headers: this.mediaHeaders(player),
        }];
    }

    options(pairs, anyLabel) {
        var out = [];
        if (anyLabel) out.push({ type_name: "SelectOption", name: anyLabel, value: "" });
        for (var i = 0; i < pairs.length; i++) {
            out.push({ type_name: "SelectOption", name: pairs[i][1], value: pairs[i][0] });
        }
        return out;
    }

    getFilterList() {
        return [
            {
                type_name: "SelectFilter",
                name: "Navigazione",
                state: 0,
                values: this.options(NAVIGATION),
            },
            {
                type_name: "HeaderFilter",
                name: "Senza testo, Home mostra l'ultima discussione di ogni sezione attiva. Per le altre categorie seleziona Altre sezioni e poi Sezione.",
            },
            {
                type_name: "SelectFilter",
                name: "Sezione",
                state: 0,
                values: this.options(SECTIONS, "Tutto il forum"),
            },
            {
                type_name: "SelectFilter",
                name: "Ordine sezione",
                state: 0,
                values: this.options(SECTION_ORDER, "Come sul sito"),
            },
            {
                type_name: "SelectFilter",
                name: "Periodo sezione",
                state: 0,
                values: this.options(SECTION_DAYS, "Come sul sito"),
            },
            {
                type_name: "HeaderFilter",
                name: "Ordine e periodo della sezione si applicano senza testo. Per i tag di tutto il forum cerca #tag o scegli Tag esatto.",
            },
            {
                type_name: "SelectFilter",
                name: "Cerca in",
                state: 0,
                values: this.options([["all", "Titoli e messaggi"], ["title", "Solo titoli"], ["tag", "Tag esatto"]]),
            },
            {
                type_name: "SelectFilter",
                name: "Ordine ricerca",
                state: 0,
                values: this.options([["date", "Data"], ["relevance", "Pertinenza"]]),
            },
        ];
    }

    getSourcePreferences() {
        return [];
    }
}
