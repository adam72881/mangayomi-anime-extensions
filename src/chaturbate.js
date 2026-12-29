const mangayomiSources = [
    {
        "name": "Chaturbate",
        "lang": "en",
        "baseUrl": "https://chaturbate.com",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=chaturbate.com",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.3.10",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/chaturbate.js",
    },
];

// Dirette di Chaturbate. Tutto dalle API JSON che usa il sito stesso:
//   elenco  /api/ts/roomlist/room-list/?limit=&offset=&genders=&hashtags=&keywords=&new_cams=
//   diretta /api/chatvideocontext/<nome>/  → hls_source quando la stanza è pubblica
const BASE = "https://chaturbate.com";
const PER_PAGE = 60;
const PAUSE_KEY = "chaturbate_retry_at";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

const GENDERS = [
    ["f", "Ragazze"],
    ["c", "Coppie"],
    ["t", "Trans"],
    ["m", "Uomini"],
    ["", "Tutti"],
];

const HASHTAGS = [
    ["", "Tutti"],
    ["italian", "Italiane (#italian)"],
    ["squirt", "Squirt"],
    ["bigboobs", "Tette grandi"],
    ["lovense", "Lovense (giocattolo interattivo)"],
    ["milf", "MILF"],
    ["mature", "Mature"],
    ["asian", "Asiatiche"],
    ["latina", "Latine"],
    ["ebony", "Ebony"],
    ["bigass", "Sedere grande"],
    ["curvy", "Curvy"],
    ["bbw", "BBW"],
    ["smalltits", "Tette piccole"],
    ["petite", "Minute"],
    ["hairy", "Pelose"],
    ["anal", "Anal"],
    ["feet", "Piedi"],
    ["lesbian", "Lesbiche"],
    ["blonde", "Bionde"],
    ["redhead", "Rosse"],
    ["tattoo", "Tatuate"],
    ["natural", "Naturali"],
    ["bdsm", "BDSM"],
    ["domination", "Dominazione"],
    ["cosplay", "Cosplay"],
    ["ohmibod", "OhMiBod"],
];

const STATUS_TEXT = {
    public: "In diretta adesso",
    private: "In show privato",
    hidden: "In show privato",
    group: "In show di gruppo",
    away: "Assente un momento",
    offline: "Offline",
};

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

    // Copertine e miniature: Mangayomi usa queste intestazioni per le immagini.
    getHeaders(url) {
        return { "User-Agent": UA };
    }

    supportsVerification() {
        return !this.onTv() && this.hasApi("webview") && this.hasApi("login") &&
            Number(mangayomi.apiVersion) >= 4 && Number(mangayomi.build) >= 135;
    }

    headers(origin) {
        var headers = {
            "Referer": (origin || BASE) + "/",
            "Accept": "application/json",
            "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
        };
        // Quando la sessione è gestita dall'app non sovrascrivere lo User-Agent
        // che ha salvato insieme ai cookie della pagina di verifica.
        if (!this.supportsVerification()) headers["User-Agent"] = UA;
        return headers;
    }

    // La sessione è gestita dall'app. Un controllo esplicito del sito o un
    // limite di richieste interrompe la lettura, anche se esiste un altro dominio.
    hosts() {
        var first = this._host || BASE;
        var other = first === BASE ? "https://it.chaturbate.com" : BASE;
        return [first, other];
    }

    // path = "/api/…". check(data) facoltativo: false = risposta non buona su
    // questo indirizzo (es. seguite senza login), si prova l'altro.
    async json(path, check) {
        var until = this._pause || 0;
        try {
            until = Math.max(until, Number(new SharedPreferences().getString(PAUSE_KEY, "")) || 0);
        } catch (e) {}
        if (until > Date.now()) throw this.rateError(until);
        var hosts = this.hosts();
        var lastError = null, lastData;
        for (var i = 0; i < hosts.length; i++) {
            try {
                var data = await this.jsonFrom(hosts[i] + path, hosts[i]);
                lastData = data;
                if (check && data && !check(data)) continue;
                this._host = hosts[i];
                return data;
            } catch (e) {
                if (!e.retryHost) throw e;
                lastError = e;
            }
        }
        if (lastData !== undefined) return lastData;
        throw lastError;
    }

    rateError(until) {
        var seconds = Math.max(1, Math.ceil((until - Date.now()) / 1000));
        return new Error("Chaturbate: troppe richieste (HTTP 429). Riprova tra " + seconds + " s.");
    }

    pause(res) {
        var headers = (res && res.headers) || {};
        var value = String(headers["retry-after"] || headers["Retry-After"] || "").trim();
        var until = /^\d+$/.test(value) ? Date.now() + Number(value) * 1000 : Date.parse(value);
        if (!isFinite(until) || until <= Date.now()) until = Date.now() + 60000;
        this._pause = Math.max(this._pause || 0, until);
        try { new SharedPreferences().setString(PAUSE_KEY, String(this._pause)); } catch (e) {}
        return this.rateError(this._pause);
    }

    accessPage() {
        if (this.hasApi("webview")) return "Apri il sito ufficiale";
        return this.onTv() ? "Premi «Accesso»" : "Tocca Webview";
    }

    verificationError(origin, fallback) {
        if (!this.supportsVerification()) return new Error(fallback);
        // Più schede possono incontrare lo stesso controllo assieme. Limita solo
        // gli avvisi: ogni nuova richiesta deve comunque essere accettata dal sito.
        var key = "cb_verification_prompt", now = Date.now(), ttl = 15000;
        var until = this._promptUntil || 0;
        var cache = this.hasApi("cache") && mangayomi.cache;
        if (cache) {
            try { until = Math.max(until, Number(cache.get(key)) || 0); } catch (e) {}
        }
        if (until > now) {
            var seconds = Math.ceil((until - now) / 1000);
            return new Error("Chaturbate: verifica ancora richiesta. Se hai chiuso la pagina, riprova tra " + seconds + " s.");
        }
        this._promptUntil = now + ttl;
        if (cache) {
            try { cache.set(key, String(this._promptUntil), ttl); } catch (e) {}
        }
        // L'app apre solo il sito ufficiale e riprova se la sessione cambia.
        // Non passare alla finestra URL letti dalla risposta o parametri next.
        var host = origin === "https://it.chaturbate.com" ? origin : BASE;
        return new Error("NEEDS_USER_VERIFICATION " + host + "/");
    }

    async jsonFrom(url, origin) {
        var res;
        try {
            res = await this.client.get(url, this.headers(origin));
        } catch (e) {
            res = e && (e.response || e);
            if (!res || !(res.statusCode || res.status)) {
                var code = String(e && e.message || "").match(/\b(?:HTTP(?:\/[\d.]+)?\s+|status(?:\s*code)?\s*[:=]?\s*)(401|403|404|429|451)\b/i);
                if (code) res = { statusCode: Number(code[1]) };
                else {
                    var network = new Error("Chaturbate non risponde. Controlla la rete e tocca Riprova.");
                    network.retryHost = true;
                    throw network;
                }
            }
        }
        var status = Number(res && (res.statusCode || res.status)) || 0;
        if (status === 429) throw this.pause(res);
        if (status === 404) return null;
        var raw = typeof res === "string" ? res : res && res.body;
        var body = typeof raw === "object" && raw ? JSON.stringify(raw) : String(raw || "");
        var isJson = /^\s*[\[{]/.test(body);
        // Le normali risposte JSON possono contenere titoli di stanze con
        // parole simili: controlliamo gli errori del sito, non i titoli.
        if ((!isJson && /verify your age|age[ _-]?verif|visitors in italy|yoti|agekey|face ?scan|age_gate|agegate/i.test(body.slice(0, 200000))) ||
            (isJson && /"(?:code|error|detail|status)"\s*:\s*"[^"]*(?:age[ _-]?verif|verify your age|age_gate)|"user_age_gated"\s*:\s*true/i.test(body.slice(0, 2000)))) {
            throw this.verificationError(origin, this.erroreEta());
        }
        if (!isJson && /<title>\s*(just a moment|attention required)|cf-chl-|checking your browser/i.test(body)) {
            throw this.verificationError(origin, this.erroreControllo());
        }
        if (status === 301 || status === 302) {
            var where = String(res.headers && (res.headers.location || res.headers.Location) || "");
            if (/^(?:https:\/\/(?:it\.)?chaturbate\.com)?\/\?next=/.test(where)) {
                throw this.verificationError(origin, "Chaturbate chiede di continuare sul sito. " +
                    this.accessPage() + " e completa la verifica richiesta.");
            }
        }
        if (status === 401) throw new Error("Chaturbate richiede l'accesso. " + this.accessPage() + " e accedi sul sito.");
        if (status === 403 || status === 451) throw new Error("Chaturbate: accesso negato dal sito (HTTP " + status + ").");
        if (status >= 300) {
            var problem = new Error("Chaturbate ha risposto con errore HTTP " + status + ". Tocca Riprova.");
            problem.retryHost = status >= 500;
            throw problem;
        }
        try {
            return isJson && typeof raw === "object" ? raw : JSON.parse(body);
        } catch (e) {
            throw new Error("Chaturbate ha restituito una risposta non valida. Riprova più tardi.");
        }
    }

    pick(filters, name, fallback) {
        var value = fallback;
        (filters || []).forEach(function (f) {
            if (!f || f.type_name !== "SelectFilter" || f.name !== name) return;
            var opt = (f.values || [])[f.state || 0];
            if (opt) value = opt.value;
        });
        return value;
    }

    async rooms(page, opts) {
        page = Math.max(1, parseInt(page, 10) || 1);
        var url = "/api/ts/roomlist/room-list/?limit=" + PER_PAGE + "&offset=" + ((page - 1) * PER_PAGE);
        if (opts.gender && !opts.follow) url += "&genders=" + opts.gender;
        if (opts.hashtag) url += "&hashtags=" + encodeURIComponent(opts.hashtag);
        if (opts.keywords) url += "&keywords=" + encodeURIComponent(opts.keywords);
        if (opts.newCams) url += "&new_cams=true";
        // Stanze seguite: stessa lista con follow=true (offline=true per quelle
        // non in diretta). Funziona solo con l'accesso fatto nella Webview: i
        // cookie della Webview passano all'estensione. Senza accesso il sito
        // ignora follow e manda la lista normale, con is_following falso.
        if (opts.follow) url += "&follow=true" + (opts.offline ? "&offline=true" : "");
        // Seguite: se su un indirizzo il login non risulta (is_following falso),
        // si prova l'altro.
        var data = await this.json(url, opts.follow ? function (d) {
            var r = (d && d.rooms) || [];
            return !r.length || r.some(function (x) { return x.is_following; });
        } : null);
        var rooms = (data && data.rooms) || [];
        if (opts.follow && page === 1) {
            if (rooms.length && !rooms.some(function (r) { return r.is_following; })) {
                throw new Error("Per vedere le stanze che segui serve l'accesso. " + this.accessPage() + ", accedi e riprova.");
            }
            if (!rooms.length) {
                throw new Error(opts.offline ? "Non segui ancora nessuna stanza." : "Nessuna delle stanze che segui è in diretta adesso. Prova «Le mie seguite (offline)».");
            }
        }
        // Solo le stanze che si aprono (diretta pubblica); le seguite offline restano tutte.
        var self = this, details = this.hasApi("episodes");
        var list = rooms.filter(function (r) {
            return r && r.username && (!opts.follow || r.is_following) &&
                (opts.offline || !r.current_show || r.current_show === "public");
        }).map(function (r) {
            var viewers = r.num_users ? " · " + r.num_users + " spettatori" : "";
            if (details && opts.offline && r.current_show !== "public") {
                viewers = " · " + self.roomLabel(r.current_show);
            }
            return {
                name: r.username + viewers,
                imageUrl: r.img || "https://thumb.live.mmcdn.com/riw/" + r.username + ".jpg",
                link: "/" + r.username + "/",
            };
        });
        var total = (data && data.total_count) || 0;
        return { list: list, hasNextPage: rooms.length >= PER_PAGE && (!total || page * PER_PAGE < total) };
    }

    setting(key) {
        try { return new SharedPreferences().get(key); } catch (e) { return null; }
    }

    // L'app della TV espone Mly. Sul telefono questo nome non c'è: il resto
    // dell'estensione resta com'è (Webview, più qualità, partenza da 1080p).
    onTv() {
        try { return typeof Mly !== "undefined" && !!(Mly && Mly.runtime); } catch (e) { return false; }
    }

    erroreEta() {
        if (this.hasApi("webview")) return "Chaturbate richiede una verifica dell’età. Questa schermata non può completarla.";
        if (this.onTv()) return "Chaturbate chiede la verifica dell'età o l'accesso. Premi «Accesso»: la pagina si apre in questa app. Completa Yoti (anche con il QR del telefono) oppure entra nel tuo account, poi premi Indietro. Resta salvato. La verifica non si aggira.";
        return "Chaturbate chiede la verifica dell'età (obbligatoria in Italia). Tocca Webview, scegli un metodo (Yoti, Face Scan o AgeKey) e completala, poi torna qui e tocca Riprova. Dopo un po' di inattività il sito la chiede di nuovo.";
    }

    erroreControllo() {
        if (this.hasApi("webview")) return "Chaturbate richiede una verifica interattiva sul sito.";
        if (this.onTv()) return "Chaturbate chiede un controllo del browser. Premi «Accesso», completalo nella pagina e premi Indietro. Resta salvato. Il controllo non si aggira.";
        return "Chaturbate chiede una verifica. Tocca Webview, superala e poi tocca Riprova.";
    }

    // Popolari: le camgirl in diretta, prima quelle con più spettatori; oppure,
    // se l'hai scelto nelle impostazioni, le stanze che segui.
    async getPopular(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        if (this.setting("cb_popular_follow") === true) return this.rooms(page, { follow: true });
        return this.rooms(page, { gender: "f" });
    }

    // Recenti: le camgirl nuove sul sito.
    async getLatestUpdates(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        return this.rooms(page, { gender: "f", newCams: true });
    }

    async search(query, page, filters) {
        var text = String(query || "").trim();
        // Un link o un nome incollato: apre direttamente quella stanza.
        var m = text.match(/chaturbate\.com\/([A-Za-z0-9_]+)/i);
        if (m) {
            return { list: [{ name: m[1], imageUrl: "https://thumb.live.mmcdn.com/riw/" + m[1] + ".jpg", link: "/" + m[1] + "/" }], hasNextPage: false };
        }
        var gender = this.pick(filters, "Genere", "f");
        var hashtag = this.pick(filters, "Hashtag", "");
        var show = this.pick(filters, "Mostra", "");
        return this.rooms(page, {
            gender: gender,
            hashtag: hashtag,
            keywords: text,
            newCams: show === "new",
            follow: show === "follow" || show === "follow_off",
            offline: show === "follow_off",
        });
    }

    user(url) {
        var raw = String(url || "").trim().split(/[?#]/)[0];
        var m = raw.match(/^(?:(?:https?:\/\/)?(?:[a-z]+\.)?chaturbate\.com\/|\/?)([A-Za-z0-9_]+)\/?$/i);
        return m ? m[1] : "";
    }

    async context(user) {
        if (!user) throw new Error("Link di Chaturbate non riconosciuto.");
        var ctx = await this.json("/api/chatvideocontext/" + user + "/");
        if (!ctx) throw new Error("La stanza «" + user + "» non esiste più su Chaturbate.");
        return ctx;
    }

    roomLabel(status, hasStream) {
        if (status === "public") return hasStream === false ? "Flusso non disponibile" : "Diretta";
        if (status === "private" || status === "hidden") return "Privata";
        if (status === "group") return "Di gruppo";
        if (status === "away") return "In pausa";
        if (status === "offline") return "Offline";
        if (status === "ended") return "Diretta terminata";
        return "Stato non disponibile";
    }

    async getDetail(url) {
        var user = this.user(url);
        if (!user) throw new Error("Link di Chaturbate non riconosciuto.");
        var ctx = await this.context(user);
        var status = String(ctx.room_status || "offline");
        var live = status === "public" && !!ctx.hls_source;
        // Un solo utilizzo, in memoria: aprendo subito la diretta non serve
        // richiedere di nuovo il contesto appena ricevuto per la scheda.
        this._firstPlay = live ? { user: user, time: Date.now(), src: String(ctx.hls_source) } : null;
        var native = this.hasApi("episodes");
        var label = this.roomLabel(ctx.room_status, live);
        var statusText = STATUS_TEXT[status] || "Offline";
        var lines = [native ? (live ? "In diretta adesso" : label) : statusText];
        if (ctx.room_title) lines.push(String(ctx.room_title).replace(/<[^>]+>/g, "").trim());
        if (ctx.num_viewers && (live || !native)) lines.push(ctx.num_viewers + " spettatori");
        var image = "https://thumb.live.mmcdn.com/riw/" + user + ".jpg";
        var chapter = { name: live ? "▶ Diretta" : "Diretta (" + statusText.toLowerCase() + ")", url: "/" + user + "/" };
        if (image) chapter.thumbnailUrl = image;
        if (native) {
            chapter.kind = "live";
            chapter.name = label;
        }
        if (this.hasApi("stableEpisodeIds")) chapter.id = "live:" + String(user).toLowerCase();
        return {
            name: user,
            imageUrl: image,
            link: "/" + user + "/",
            description: lines.join(this.hasApi("episodes") ? "\n" : "\n\n"),
            genre: ["Diretta"],
            status: live ? 0 : 5,
            chapters: [chapter],
        };
    }

    async liveSource(user) {
        var ctx = await this.context(user);
        if (ctx.room_status !== "public" || !ctx.hls_source) {
            var st = this.hasApi("episodes") ? this.roomLabel(ctx.room_status, false) : STATUS_TEXT[ctx.room_status] || "offline";
            throw new Error(user + " non è in diretta pubblica adesso (" + st.toLowerCase() + ").");
        }
        return String(ctx.hls_source);
    }

    async getVideoList(url) {
        var user = this.user(url);
        if (!user) throw new Error("Link di Chaturbate non riconosciuto.");
        var first = this._firstPlay;
        this._firstPlay = null;
        var src = first && first.user === user && Date.now() - first.time < 6000
            ? first.src : await this.liveSource(user);
        var headers = { "Referer": BASE + "/" + user + "/", "Origin": BASE, "User-Agent": UA };
        var response;
        try {
            response = await this.client.get(src, headers);
        } catch (e) {
            response = e && (e.response || e);
            if (!response || !(response.statusCode || response.status)) {
                throw new Error("Chaturbate: la playlist della diretta non risponde. Tocca Riprova.");
            }
        }
        var status = Number(response && (response.statusCode || response.status)) || 0;
        if (status === 429) throw this.pause(response);
        if (status >= 300) throw new Error("Chaturbate: playlist non disponibile (HTTP " + status + ").");
        var master = String(response && response.body || "").trim();
        if (!/^#EXTM3U(?:\s|$)/.test(master)) throw new Error("Chaturbate: playlist della diretta non valida.");
        var base = response.url || response.finalUrl || (response.request && response.request.url) || src;
        var variants = this.variants(master, String(base));
        if (!variants.length) {
            if (!/#EXTINF:/.test(master)) throw new Error("Chaturbate: nessuna qualità disponibile nella playlist.");
            // Una playlist senza varianti è già il flusso. Il primo indirizzo
            // è stato consumato: ne serve uno nuovo da aprire nel lettore.
            var fresh = await this.liveSource(user);
            return [{ url: fresh, originalUrl: fresh, quality: "Diretta", headers: headers }];
        }
        if (this.onTv()) {
            variants = [variants[0]];
        } else {
            // Come nelle versioni precedenti il telefono parte al massimo da
            // 1080p, con le qualità superiori comunque disponibili nel lettore.
            var start = variants.filter(function (v) { return v.height > 0 && v.height <= 1080; })[0];
            if (start) variants = [start].concat(variants.filter(function (v) { return v !== start; }));
        }
        return variants.map(function (v) {
            var label = v.height ? v.height + "p" + (v.fps >= 50 ? Math.round(v.fps) : "") : "Diretta";
            var item = { url: v.url, originalUrl: v.url, quality: label, headers: headers };
            if (v.audio) item.audios = [{ file: v.audio, label: "Audio" }];
            return item;
        });
    }

    // I percorsi senza slash iniziale partono dalla cartella del master,
    // non dalla radice del dominio. La query di ogni variante resta intatta.
    playlistUrl(value, base) {
        var link = String(value || "").trim();
        if (!link || /[\s\\]/.test(link)) return "";
        if (/^https?:\/\//i.test(link)) return link;
        if (/^[a-z][\w+.-]*:/i.test(link)) return "";
        var source = String(base || "").split(/[?#]/)[0];
        var match = source.match(/^(https?:)\/\/([^/]+)(\/.*)?$/i);
        if (!match) return "";
        if (link.indexOf("//") === 0) return match[1] + link;
        if (link.charAt(0) === "?") return source + link;
        var path = link.split(/[?#]/)[0];
        var query = link.slice(path.length);
        if (path.charAt(0) !== "/") path = (match[3] || "/").replace(/[^/]*$/, "") + path;
        var pieces = path.slice(1).split("/"), out = [];
        for (var part of pieces) {
            if (part === "..") out.pop();
            else if (part !== ".") out.push(part);
        }
        return match[1] + "//" + match[2] + "/" + out.join("/") + query;
    }

    // Le qualità del file principale della diretta, dalla più alta: indirizzo del
    // video e dell'audio (#EXT-X-MEDIA TYPE=AUDIO dello stesso gruppo).
    variants(master, src) {
        var audios = {}, seen = {};
        var am = /#EXT-X-MEDIA:([^\n]*TYPE=AUDIO[^\n]*)/g, a;
        while ((a = am.exec(master)) !== null) {
            var g = (a[1].match(/GROUP-ID="([^"]+)"/) || ["", ""])[1];
            var u = (a[1].match(/URI="([^"]+)"/) || ["", ""])[1];
            if (g && u && (!audios[g] || /DEFAULT=YES/.test(a[1]))) audios[g] = this.playlistUrl(u, src);
        }
        var lines = master.split(/\r?\n/);
        var out = [];
        for (var i = 0; i < lines.length; i++) {
            if (lines[i].indexOf("#EXT-X-STREAM-INF:") !== 0) continue;
            var info = lines[i];
            var next = (lines[i + 1] || "").trim();
            if (!next || next.charAt(0) === "#") continue;
            var media = this.playlistUrl(next, src);
            if (!media || seen[media]) continue;
            seen[media] = true;
            var res = info.match(/RESOLUTION=\d+x(\d+)/);
            out.push({
                height: res ? parseInt(res[1], 10) : 0,
                fps: parseFloat((info.match(/FRAME-RATE=([\d.]+)/) || ["", "0"])[1]) || 0,
                bandwidth: parseInt((info.match(/BANDWIDTH=(\d+)/) || ["", "0"])[1], 10) || 0,
                url: media,
                audio: audios[(info.match(/AUDIO="([^"]+)"/) || ["", ""])[1]] || "",
            });
        }
        out.sort(function (x, y) { return y.height - x.height || y.fps - x.fps || y.bandwidth - x.bandwidth; });
        return out;
    }

    getFilterList() {
        var options = function (pairs) {
            return pairs.map(function (p) { return { type_name: "SelectOption", name: p[1], value: p[0] }; });
        };
        return [
            {
                type_name: "HeaderFilter",
                name: "Cerca una stanza o incolla il link. Le dirette pubbliche si aprono nel lettore. Per «Le mie seguite» serve l'accesso al sito.",
            },
            { type_name: "SelectFilter", name: "Genere", state: 0, values: options(GENDERS) },
            { type_name: "SelectFilter", name: "Hashtag", state: 0, values: options(HASHTAGS) },
            {
                type_name: "SelectFilter",
                name: "Mostra",
                state: 0,
                values: options([
                    ["", "Tutte"],
                    ["new", "Solo nuove"],
                    ["follow", "Le mie seguite (in diretta)"],
                    ["follow_off", "Le mie seguite (offline)"],
                ]),
            },
        ];
    }

    getSourcePreferences() {
        return [
            {
                key: "cb_popular_follow",
                switchPreferenceCompat: {
                    title: "Popolari = le stanze che segui",
                    summary: "Lascia disattivato per le dirette pubbliche. Per le seguite serve l'accesso al sito. " + this.accessPage() + " se richiesto.",
                    value: false,
                },
            },
        ];
    }
}
