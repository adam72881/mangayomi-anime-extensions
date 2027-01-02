const mangayomiSources = [
    {
        "name": "AnimeWorld",
        "lang": "it",
        "baseUrl": "https://www.animeworld.ac",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=animeworld.ac",
        "typeSource": "single",
        "isNsfw": false,
        "itemType": 1,
        "version": "1.5.4",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/animeworld.js",
    },
];

const DEFAULT_BASE = "https://www.animeworld.ac";
const PREF_BASE = "animeworld_base_url";
const UA =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

// id numerico del form /filter (name="genre") -> etichetta italiana.
// Verificati sulla pagina live: /filter?genre=<id> insieme a sort, status e dub.
const GENRES = [
    ["3", "Arti Marziali"], ["5", "Avanguardia"], ["2", "Avventura"], ["1", "Azione"],
    ["47", "Bambini"], ["4", "Commedia"], ["6", "Demoni"], ["7", "Drammatico"],
    ["8", "Ecchi"], ["9", "Fantasy"], ["10", "Gioco"], ["11", "Harem"],
    ["43", "Hentai"], ["13", "Horror"], ["49", "Isekai"], ["14", "Josei"],
    ["16", "Magia"], ["18", "Mecha"], ["19", "Militari"], ["21", "Mistero"],
    ["20", "Musicale"], ["22", "Parodia"], ["23", "Polizia"], ["24", "Psicologico"],
    ["46", "Romantico"], ["26", "Samurai"], ["28", "Sci-Fi"], ["27", "Scolastico"],
    ["29", "Seinen"], ["25", "Sentimentale"], ["30", "Shoujo"], ["31", "Shoujo Ai"],
    ["32", "Shounen"], ["33", "Shounen Ai"], ["37", "Soprannaturale"],
    ["34", "Slice of Life"], ["35", "Spazio"], ["36", "Sport"], ["12", "Storico"],
    ["38", "Superpoteri"], ["39", "Thriller"], ["40", "Vampiri"], ["48", "Veicoli"],
    ["41", "Yaoi"], ["42", "Yuri"],
];

// name="sort" sulla pagina /filter (radio 0-7).
const SORTS = [
    ["0", "Standard"],
    ["1", "Ultime aggiunte"],
    ["2", "Lista A-Z"],
    ["3", "Lista Z-A"],
    ["4", "Più vecchi"],
    ["5", "Più recenti"],
    ["6", "Più visti"],
    ["7", "Meglio valutati"],
];

// name="status" sulla pagina /filter.
// In Mangayomi: 0 ongoing, 1 complete, 3 canceled, 5 unknown.
const STATUSES = [
    ["0", "In corso"],
    ["1", "Finito"],
    ["2", "Non rilasciato"],
    ["3", "Droppato"],
];

const LATEST_SEEN = "animeworld_latest_seen";

// Valore di un attributo scritto nel tag, con le poche entità usate dal sito.
var ATTRIBUTES = {};

function tagAttribute(tag, name) {
    var re = ATTRIBUTES[name] || (ATTRIBUTES[name] = new RegExp("\\s" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')"));
    var m = tag.match(re);
    var value = m ? (m[1] != null ? m[1] : m[2]) : "";
    return value.indexOf("&") === -1 ? value : value.replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
        .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

// Una serie lunga ha più di 900 episodi, che pesano quanto il resto della pagina.
// Chiederli uno per uno al documento costava quasi un secondo: si leggono dal testo
// e si tolgono prima di costruire il documento.
function splitEpisodes(html) {
    var rows = [], rest = [], from = 0, at = 0;
    while ((at = html.indexOf("<li", at)) !== -1) {
        var open = html.indexOf(">", at);
        if (open === -1) break;
        if (!/\sclass\s*=\s*["'](?:[^"']*\s)?episode(?:\s[^"']*)?["']/.test(html.slice(at, open + 1))) { at = open; continue; }
        var end = html.indexOf("</li>", open);
        var link = html.indexOf("<a", open), close = link === -1 ? -1 : html.indexOf(">", link);
        if (end === -1 || close === -1 || close > end) { at = open; continue; }
        rows.push({ tag: html.slice(link, close + 1), text: html.slice(close + 1, end).replace(/<[^>]*>/g, "").trim() });
        rest.push(html.slice(from, at));
        from = at = end + 5;
    }
    rest.push(html.slice(from));
    return { rows: rows, html: rest.join("") };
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
    }

    getPreference(key) {
        return new SharedPreferences().get(key);
    }

    getBaseUrl() {
        var v = this.getPreference(PREF_BASE);
        return (v && v.length ? v : DEFAULT_BASE).replace(/\/+$/, "");
    }

    headers(referer) {
        return {
            "User-Agent": UA,
            "Referer": referer || this.getBaseUrl() + "/",
        };
    }

    // Un errore del sito non è un elenco vuoto e non va interpretato come JSON.
    checkedBody(res) {
        var code = Number(res && (res.statusCode || res.status)) || 0;
        if (code === 429) throw new Error("AnimeWorld: troppe richieste (HTTP 429). Riprova più tardi.");
        if (code >= 400) throw new Error("AnimeWorld ha risposto con errore HTTP " + code + ".");
        if (!res || res.body == null) throw new Error("AnimeWorld: risposta vuota.");
        return res.body;
    }

    async page(path) {
        var url = path.indexOf("http") === 0 ? path : this.getBaseUrl() + path;
        return this.checkedBody(await this.client.get(url, this.headers()));
    }

    async doc(path) {
        var html = await this.page(path);
        return { doc: new Document(html), html: html };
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

    hasNext(html, page) {
        var raw = html ? String(html) : "";
        var m = raw.match(/paginationMaxPage\s*=\s*parseInt\("(\d+)"\)/);
        if (m) return Number(page) < parseInt(m[1], 10);
        var next = String(Number(page) + 1);
        return new RegExp("[?&]page=" + next + "(?:&|\"|')").test(raw);
    }

    parseList(pageDoc, page) {
        var doc = pageDoc.doc || pageDoc;
        var html = pageDoc.html || "";
        var list = [];
        for (var item of doc.select("div.film-list div.item")) {
            var poster = item.selectFirst("a.poster");
            var nameEl = item.selectFirst("a.name");
            var a = poster || nameEl;
            if (!a) continue;
            var link = a.getHref;
            if (!link) continue;
            var name = nameEl ? nameEl.text.trim() : "";
            var img = item.selectFirst("img");
            var imageUrl = img ? img.attr("src") || img.attr("data-src") || "" : "";
            if (!name && img) name = img.attr("alt") || "";
            if (!name) continue;
            list.push({ name: name, imageUrl: imageUrl, link: link });
        }
        return { list: list, hasNextPage: list.length > 0 && this.hasNext(html, page) };
    }

    // I valori iniziali non devono trasformare Popolari in una ricerca vuota.
    activeFilters(filters) {
        if (!this.hasApi("filtersOnLists", 135) || !Array.isArray(filters)) return false;
        return filters.some(function (filter) {
            if (!filter) return false;
            if (filter.type_name === "SelectFilter") return Number(filter.state) > 0;
            if (filter.type_name === "TextFilter") return !!String(filter.state || "").trim();
            return filter.type_name === "GroupFilter" && Array.isArray(filter.state) &&
                filter.state.some(function (choice) { return choice && choice.state === true; });
        });
    }

    async getPopular(page, filters) {
        if (this.activeFilters(filters)) return this.search("", page, filters);
        return this.parseList(await this.doc("/filter?sort=6&page=" + page), page);
    }

    // sort=5 è «Più recenti» (data di uscita). sort=3 è Lista Z-A, non le novità.
    // Come «Ultimi Episodi» della home: /updated elenca gli episodi dal più nuovo.
    // Il link porta all'episodio: si tiene quello della serie, una volta sola
    // (anche tra pagine diverse). «/filter?sort=5» ordinava le serie per data di
    // uscita e non combaciava con la home.
    async getLatestUpdates(page, filters) {
        if (this.activeFilters(filters)) return this.search("", page, filters);
        var parsed = this.parseList(await this.doc("/updated?page=" + page), page);
        var shown = page > 1 ? this.readStore(LATEST_SEEN).split(" ") : [];
        var seen = {};
        for (var k = 0; k < shown.length; k++) if (shown[k]) seen[shown[k]] = true;
        var list = [];
        for (var i = 0; i < parsed.list.length; i++) {
            var item = parsed.list[i];
            var m = String(item.link).match(/\/play\/[^\/?#]+/);
            var series = m ? m[0] : item.link;
            if (seen[series]) continue;
            seen[series] = true;
            shown.push(series);
            list.push({ name: item.name, imageUrl: item.imageUrl, link: series });
        }
        this.writeStore(LATEST_SEEN, shown.slice(-400).join(" "));
        return { list: list, hasNextPage: parsed.hasNextPage };
    }

    readStore(key) {
        try { return String(new SharedPreferences().getString(key, "") || ""); } catch (e) { return ""; }
    }

    writeStore(key, value) {
        try { new SharedPreferences().setString(key, value); } catch (e) {}
    }

    genreFor(text) {
        var key = String(text).trim().toLowerCase();
        for (var i = 0; i < GENRES.length; i++) {
            if (GENRES[i][1].toLowerCase() === key) return GENRES[i][0];
        }
        return "";
    }

    async search(query, page, filters) {
        var sort = this.filterValue(filters, "Ordine");
        var status = this.filterValue(filters, "Stato");
        var genre = this.filterValue(filters, "Genere");
        var dub = this.filterValue(filters, "Lingua");
        // La ricerca del sito guarda i titoli: «azione» trovava 4 anime. Se il testo
        // è il nome di un genere si apre quel genere.
        if (!genre && query) {
            var asGenre = this.genreFor(query);
            if (asGenre) {
                genre = asGenre;
                query = "";
            }
        }
        if ((!filters || !filters.length) && !genre) {
            if (query && query.length)
                return this.parseList(
                    await this.doc("/search?keyword=" + encodeURIComponent(query) + "&page=" + page),
                    page,
                );
            return this.getPopular(page);
        }

        var q = [];
        if (query && query.length) q.push("keyword=" + encodeURIComponent(query));
        if (sort !== "") q.push("sort=" + encodeURIComponent(sort));
        if (status !== "") q.push("status=" + encodeURIComponent(status));
        if (genre !== "") q.push("genre=" + encodeURIComponent(genre));
        if (dub !== "") q.push("dub=" + encodeURIComponent(dub));
        q.push("page=" + page);
        return this.parseList(await this.doc("/filter?" + q.join("&")), page);
    }

    async getDetail(url) {
        var page = await this.page(url);
        // Le date di AniList arrivano mentre si legge il resto della pagina.
        var alId = (page.match(/href=["'][^"']*anilist\.co\/anime\/(\d+)/) || [])[1] || "";
        var dates = alId ? this.anilistEpisodes(alId) : null;
        var split = splitEpisodes(page);
        var doc = new Document(split.html);
        var info = doc.selectFirst("div.widget.info");

        var description = "";
        var descEl = info ? info.selectFirst("div.desc") : doc.selectFirst("div.desc");
        if (descEl) description = descEl.text.trim();

        var genre = [];
        var genreRoot = info || doc;
        for (var g of genreRoot.select('a[href*="/genre/"]')) {
            var t = g.text.trim();
            if (t && genre.indexOf(t) === -1) genre.push(t);
        }

        // Lo stato di pubblicazione sta nel widget (a[href*="status="]),
        // non nel primo dl.meta né nel menu «segna come».
        var status = 5;
        var st = info ? info.selectFirst('a[href*="status="]') : null;
        if (st) {
            var href = st.attr("href") || "";
            var code = "";
            var cm = href.match(/status=(\d+)/);
            if (cm) code = cm[1];
            var label = st.text.trim();
            if (code === "0" || label === "In corso") status = 0;
            else if (code === "1" || label === "Finito" || label === "Terminato") status = 1;
            else if (code === "3" || label === "Droppato") status = 3;
        }

        var chapters = [];
        var seen = {};
        var stable = this.hasApi("stableEpisodeIds");
        for (var r = 0; r < split.rows.length; r++) {
            var tag = split.rows[r].tag, href = tagAttribute(tag, "href");
            if (!href) continue;
            var num = tagAttribute(tag, "data-episode-num") || tagAttribute(tag, "data-num") || split.rows[r].text;
            var id = tagAttribute(tag, "data-id"), key = id || href;
            if (seen[key]) continue;
            seen[key] = true;
            var episode = { name: "Episodio " + num, url: href, _n: parseFloat(num) };
            if (stable && id) episode.id = "aw:" + key;
            chapters.push(episode);
        }
        chapters.reverse();

        var cover = doc.selectFirst("div.thumb img");
        var coverUrl = cover ? cover.attr("src") || "" : "";
        var extra = dates ? await dates : {};
        for (var e = 0; e < chapters.length; e++) {
            var ch = chapters[e];
            var info2 = extra[ch._n] || {};
            if (info2.date) ch.dateUpload = info2.date;
            if (info2.title) ch.name += " - " + info2.title;
            var thumb = info2.thumb || coverUrl;
            if (/^https?:\/\//.test(thumb)) ch.thumbnailUrl = thumb;
            delete ch._n;
        }

        return {
            link: url,
            imageUrl: this.hasApi("episodes") && /^https?:\/\//.test(coverUrl) ? coverUrl : undefined,
            description: description || "Nessuna descrizione disponibile.",
            genre: genre,
            status: status,
            chapters: chapters,
        };
    }

    // AnimeWorld non ha date né miniature degli episodi. AniList (id nella pagina)
    // dà la data di uscita (anime recenti) e, per molti anime già usciti, titolo e
    // miniatura degli episodi. Se non risponde, gli episodi restano come prima; se è
    // lento non trattiene la scheda, e alla prossima apertura i dati sono già pronti.
    async anilistEpisodes(id) {
        var cache = this.hasApi("cache") ? mangayomi.cache : null, key = "anilist:" + id;
        try {
            var known = cache && cache.get(key);
            if (known) return JSON.parse(known);
        } catch (e) {}
        var job = this.fetchAnilist(id).then(function (out) {
            if (cache && Object.keys(out).length) cache.set(key, JSON.stringify(out), 21600000);
            return out;
        });
        if (typeof setTimeout !== "function") return job;
        return Promise.race([job, new Promise(function (resolve) {
            setTimeout(function () { resolve({}); }, 2000);
        })]);
    }

    async fetchAnilist(id) {
        var out = {};
        try {
            var res = await this.client.post(
                "https://graphql.anilist.co",
                { "Content-Type": "application/json", "Accept": "application/json" },
                {
                    query: "query($id:Int){Media(id:$id,type:ANIME){streamingEpisodes{title thumbnail}} " +
                        "Page(perPage:50){airingSchedules(mediaId:$id,sort:EPISODE_DESC,notYetAired:false){episode airingAt}}}",
                    variables: { id: parseInt(id, 10) },
                },
            );
            var data = JSON.parse(res.body).data || {};
            var sched = (data.Page && data.Page.airingSchedules) || [];
            for (var i = 0; i < sched.length; i++) {
                var n = sched[i].episode;
                (out[n] = out[n] || {}).date = String(sched[i].airingAt * 1000);
            }
            var eps = (data.Media && data.Media.streamingEpisodes) || [];
            for (var j = 0; j < eps.length; j++) {
                var m = String(eps[j].title || "").match(/^Episode\s+(\d+)\s*-\s*(.+)$/i);
                if (!m) continue;
                var k = parseInt(m[1], 10);
                out[k] = out[k] || {};
                out[k].title = m[2].trim();
                if (eps[j].thumbnail) out[k].thumb = eps[j].thumbnail;
            }
        } catch (e) {}
        return out;
    }

    async getVideoList(url) {
        var raw = String(url);
        try { raw = decodeURIComponent(raw); } catch (e) {}
        raw = raw.split("?")[0].split("#")[0].replace(/\/+$/, "");
        var parts = raw.split("/").filter(function (s) {
            return s.length > 0;
        });
        var code = parts[parts.length - 1];
        if (!code) throw new Error("Impossibile ricavare l'ID episodio da " + url);

        var referer = this.getBaseUrl() + "/play/" + parts.slice(-2).join("/");
        var h = this.headers(referer);
        var res = await this.client.get(
            this.getBaseUrl() + "/api/episode/info?id=" + encodeURIComponent(code) + "&alt=0",
            h,
        );
        var json = JSON.parse(this.checkedBody(res));

        var grabber = json && json.grabber;
        var stream = "";
        if (typeof grabber === "string") stream = grabber;
        else if (grabber && typeof grabber === "object")
            stream =
                grabber.src || grabber.url || grabber["1080p"] ||
                grabber["720p"] || grabber["480p"] || "";
        if (!stream) throw new Error("Nessuno stream trovato per questo episodio");

        return [{ url: stream, originalUrl: stream, quality: "AnimeWorld", headers: h }];
    }

    options(pairs, anyLabel) {
        var out = [];
        if (anyLabel) out.push({ type_name: "SelectOption", name: anyLabel, value: "" });
        for (var i = 0; i < pairs.length; i++) {
            out.push({
                type_name: "SelectOption",
                name: pairs[i][1],
                value: pairs[i][0],
            });
        }
        return out;
    }

    getFilterList() {
        return [
            {
                type_name: "HeaderFilter",
                name: "Ordine, stato, lingua e genere si combinano, anche con il testo. «Più recenti» sono le uscite più nuove; «Ultime aggiunte» quelle appena caricate.",
            },
            {
                type_name: "SelectFilter",
                name: "Ordine",
                state: 0,
                values: this.options(SORTS),
            },
            {
                type_name: "SelectFilter",
                name: "Stato",
                state: 0,
                values: this.options(STATUSES, "Tutti"),
            },
            {
                type_name: "SelectFilter",
                name: "Lingua",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "Qualsiasi", value: "" },
                    { type_name: "SelectOption", name: "Sub ITA", value: "0" },
                    { type_name: "SelectOption", name: "Doppiato", value: "1" },
                ],
            },
            {
                type_name: "SelectFilter",
                name: "Genere",
                state: 0,
                values: this.options(GENRES, "Tutti"),
            },
        ];
    }

    getSourcePreferences() {
        return [
            {
                key: PREF_BASE,
                editTextPreference: {
                    title: "Dominio AnimeWorld",
                    summary:
                        "Cambialo quando il sito cambia indirizzo (es. https://www.animeworld.ac)",
                    value: DEFAULT_BASE,
                    dialogTitle: "Dominio AnimeWorld",
                    dialogMessage: "URL base, senza slash finale",
                },
            },
        ];
    }
}
