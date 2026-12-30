const mangayomiSources = [
    {
        "name": "SimpCity",
        "lang": "en",
        "baseUrl": "https://simpcity.cr",
        "apiUrl": "",
        "iconUrl": "https://raw.githubusercontent.com/adam72881/mangayomi-anime-extensions/main/icons/simpcity.png",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.7.1",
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
    ["watched", "Discussioni seguite"],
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
const PROGRESS_TTL = 60 * 60 * 1000;
const FORUM_GAP = 2000;
const BATCH_INTERVAL = 12000;
const LAST_FORUM_KEY = "simpcity_last_forum_request";
const BATCH_KEY = "simpcity_last_extra_pages";
const RETRY_KEY = "simpcity_pause_until";
const PROGRESS_KEY = "simpcity_progress_v1";
const ORDER_KEY = "simpcity_video_order";

class DefaultExtension extends MProvider {
    hasApi(name, minBuild) {
        if (typeof mangayomi === "undefined" || !mangayomi ||
            typeof mangayomi.has !== "function" || !mangayomi.has(name)) return false;
        // Le build precedenti espongono gli stessi flag ma non tutte le correzioni.
        return !minBuild || (/^\d+$/.test(String(mangayomi.build)) && Number(mangayomi.build) >= minBuild);
    }

    constructor() {
        super();
        this.client = new Client({ verifyCertificates: true });
        this._queue = Promise.resolve();
        this._pending = {};
        this._paused = 0;
        this._nextCall = 0;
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

    getImageHeaders(url) {
        // Niente sessione o indirizzo della discussione su domini esterni.
        return String(url || "").indexOf(BASE + "/") === 0 ? this.getHeaders() : {};
    }

    // La build 135 gestisce i campi e il salvataggio sicuro della sessione.
    supportsLogin() {
        return !this.onTv();
    }

    getLoginFields() {
        return [
            { key: "username", label: "Nome utente o email", type: "text" },
            { key: "password", label: "Password", type: "password" },
        ];
    }

    // Il metodo chiamato dall'app è login(fields). Mantieni l'intera operazione
    // sulla stessa coda del forum, senza riutilizzare pagine anonime già lette.
    async login(fields) {
        var self = this;
        var task = this._queue.then(function () { return self.loginSource(fields); });
        this._queue = task.then(function () {}, function () {});
        return task;
    }

    async loginSource(fields) {
        var username = String(fields && fields.username || "").trim();
        var password = String(fields && fields.password || "");
        if (!username || !password) throw new Error("SimpCity: inserisci nome utente o email e password.");

        var client = new Client({ followRedirects: false, verifyCertificates: true });
        var cookies = Object.create(null), self = this;
        // L'app aggiunge alle richieste i cookie salvati (WebView o accesso precedente).
        // Con una sessione del forum già presente /login rimanda alla home e il modulo
        // non arriva mai. Un cookie vuoto con lo stesso nome impedisce all'app di
        // aggiungere quello salvato: il modulo si apre senza sessione. I cookie
        // anti-bot (DDoS-Guard) restano. Vale per tutta la procedura: anche l'invio e la
        // conferma non devono riprendere la sessione salvata di un altro account.
        function cookieHeader() {
            var parts = Object.keys(cookies).map(function (key) { return key + "=" + cookies[key]; });
            var names = Object.keys(cookies);
            for (var blank of ["xf_user", "xf_session"]) {
                if (names.indexOf(blank) < 0) parts.push(blank + "=");
            }
            return parts.join("; ");
        }
        // Il bridge può unire più Set-Cookie. Non dividere alla virgola di
        // Expires, né ai segni '=' interni; non salvare Path, Domain o altri attributi.
        function updateCookies(headers) {
            for (var key of Object.keys(headers || {})) {
                if (key.toLowerCase() !== "set-cookie") continue;
                var values = [].concat(headers[key]);
                for (var value of values) {
                    for (var part of String(value).split(/,(?=\s*[^\s;,=]+=)|[\r\n]+/)) {
                        var pair = /^\s*([a-z0-9_-]+)=([^;,\s]*)/i.exec(part);
                        if (!pair || !/(?:^|_)(?:csrf|session|user)$/i.test(pair[1])) continue;
                        var expires = /;\s*expires=([^;]+)/i.exec(part);
                        if (!pair[2] || /;\s*max-age\s*=\s*(?:0+|-\d+)\b/i.test(part) || (expires && Date.parse(expires[1]) <= Date.now())) {
                            delete cookies[pair[1]];
                        } else {
                            cookies[pair[1]] = pair[2];
                        }
                    }
                }
            }
        }
        var verification = "SimpCity richiede un controllo aggiuntivo. Completa la verifica sul sito prima di riprovare.";
        // La build 135 mostra la verifica solo se riceve questo codice. La pagina
        // deve essere quella ufficiale, mai un indirizzo contenuto nella risposta.
        if (!this.onTv() && this.hasApi("login", 135) && this.hasApi("webview", 135)) {
            verification = "NEEDS_USER_VERIFICATION " + BASE + "/ " + verification;
        }
        async function send(path, body) {
            await self.waitForum();
            var stage = body ? "invio del modulo" : (path === "/" ? "conferma dell’accesso" : "apertura del modulo");
            var headers = self.getHeaders();
            headers.Accept = "text/html,application/xhtml+xml";
            if (cookieHeader()) headers.Cookie = cookieHeader();
            if (body) {
                headers["Content-Type"] = "application/x-www-form-urlencoded; charset=UTF-8";
                headers.Origin = BASE;
                headers.Referer = BASE + "/login";
            }
            var res;
            try {
                res = body ? await client.post(BASE + "/login/login", headers, body, 9000, { retry: false })
                    : await client.get(BASE + path, headers, 9000, { retry: false });
            } catch (e) {
                var response = e && (e.response || e);
                var failure = Number(response && (response.statusCode || response.status)) || 0;
                var reason = String(e && e.message || e);
                if (failure === 429) throw self.pauseForum(response);
                if (/cloudflare (?:verification required|browser check)|NEEDS_USER_VERIFICATION/i.test(reason)) {
                    throw new Error(verification);
                }
                if (/timeout|timed out/i.test(reason)) throw new Error("SimpCity: timeout durante la fase di " + stage + ".");
                if (failure < 400) throw new Error("SimpCity: connessione non riuscita durante la fase di " + stage + ".");
                res = response;
            }
            var status = Number(res && (res.statusCode || res.status)) || 0;
            var html = String(res && res.body || "");
            if (status === 429) throw self.pauseForum(res);
            if (/challenge/i.test(self.headerOf(res, "cf-mitigated")) ||
                /<title[^>]*>\s*(?:Just a moment|Attention Required)|data-template=["'](?:login_two_step|captcha)/i.test(html)) {
                throw new Error(verification);
            }
            if (status === 401 && body) throw new Error("LOGIN_FAILED");
            if (status < 200 || status >= 400) {
                var message = "SimpCity: errore durante la fase di " + stage + (status ? " (HTTP " + status + ")." : ".");
                if (!body && path !== "/") message += " Nome utente e password non sono stati inviati.";
                // Il messaggio breve dell’app può essere generico: nel registro
                // riportare solo la fase e lo stato, mai credenziali, URL o cookie.
                if (typeof console !== "undefined" && typeof console.warn === "function") console.warn(message);
                throw new Error(message);
            }
            updateCookies(res.headers);
            if (status < 300) return { html: html };
            var to = self.forumPath(self.headerOf(res, "location"));
            if (/^\/(?:captcha|login\/two-step|two-step)(?:[/?]|$)/i.test(to)) throw new Error(verification);
            if (!to) throw new Error("SimpCity: reindirizzamento di accesso non valido.");
            return { to: to };
        }

        var form = await send("/login");
        if (form.to === "/login/") form = await send("/login/");
        if (form.to || /<html\b[^>]*\sdata-logged-in\s*=\s*["']true["']/i.test(form.html)) {
            throw new Error("SimpCity: modulo di accesso non disponibile. Se hai già una sessione, esci prima di cambiare account.");
        }
        var input = new Document(form.html).selectFirst('input[name="_xfToken"]');
        var token = input && input.attr("value");
        if (!token) throw new Error("SimpCity: modulo di accesso incompleto. Riprova più tardi.");
        var body = [
            "login=" + encodeURIComponent(username),
            "password=" + encodeURIComponent(password),
            "remember=1",
            "_xfToken=" + encodeURIComponent(token),
        ].join("&");
        var result = await send("/login/login", body);
        // XenForo può rispondere con un redirect. Conferma sulla home dello
        // stesso forum con un GET: non inoltrare mai password o URL esterni.
        if (result.to && !/^\/login(?:[/?]|$)/i.test(result.to)) result = await send("/");
        if (!result.html || !/<html\b[^>]*\sdata-logged-in\s*=\s*["']true["']/i.test(result.html)) {
            throw new Error("LOGIN_FAILED");
        }
        if (!Object.keys(cookies).some(function (k) { return /(?:^|_)(?:session|user)$/i.test(k); })) {
            throw new Error("SimpCity: il sito non ha restituito una sessione da salvare.");
        }
        this.clearSession();
        return { cookies: cookieHeader() };
    }

    async logout() {
        this.clearSession();
        this.writeStore(PROGRESS_KEY, "");
    }

    // Solo stato della schermata. Password e cookie non vanno nelle preferenze.
    clearSession() {
        this._next = null;
        this._home = null;
        this._viewer = "";
        this._threads = [];
        this._details = {};
        this._covers = {};
        this._posters = {};
        this._sizes = {};
        this._tags = {};
        this._metadata = {};
        this._thumbnails = {};
        this._aliases = {};
    }

    readStore(key) {
        try { return String(new SharedPreferences().getString(key, "") || ""); } catch (e) { return ""; }
    }

    writeStore(key, value) {
        try { new SharedPreferences().setString(key, value); } catch (e) {}
    }

    // La pausa è comune alle schede e alle nuove istanze del provider. Nessun tentativo automatico.
    pausedUntil() {
        var stored = Number(this.readStore(RETRY_KEY));
        if (isFinite(stored) && stored > this._paused) this._paused = stored;
        return this._paused > Date.now() ? this._paused : 0;
    }

    limitError() {
        var seconds = Math.max(1, Math.ceil((this._paused - Date.now()) / 1000));
        var wait = seconds >= 60 ? Math.ceil(seconds / 60) + " min" : seconds + " s";
        var error = new Error("SimpCity ha limitato le richieste. Riprova tra " + wait + ".");
        error.status = 429;
        return error;
    }

    pauseForum(response) {
        var now = Date.now();
        var value = String(this.headerOf(response, "retry-after") || "").trim();
        var until = /^\d+$/.test(value) ? now + Number(value) * 1000 : Date.parse(value);
        // In assenza di un intervallo del server si usa una pausa prudenziale locale.
        if (!isFinite(until) || until <= now) until = now + 120000;
        this._paused = Math.max(until, this.pausedUntil());
        this.writeStore(RETRY_KEY, String(this._paused));
        return this.limitError();
    }

    async waitForum() {
        if (this.pausedUntil()) throw this.limitError();
        // Anche quando Mangayomi ricrea il provider, non ripartire immediatamente a raffica.
        var now = Date.now();
        var last = Number(this.readStore(LAST_FORUM_KEY));
        if (last > 0 && last <= now) this._nextCall = Math.max(this._nextCall, last + FORUM_GAP);
        var delay = Math.min(FORUM_GAP, this._nextCall - now);
        if (delay > 0 && typeof setTimeout === "function") {
            await new Promise(function (resolve) {
                try { setTimeout(resolve, delay); } catch (e) { resolve(); }
            });
        }
        if (this.pausedUntil()) throw this.limitError();
        // Alcune versioni del motore mobile non hanno timer o li eseguono subito.
        if (delay > 0 && Date.now() + 100 < this._nextCall) this._noTimer = true;
        var sent = Date.now();
        this._nextCall = sent + FORUM_GAP;
        this.writeStore(LAST_FORUM_KEY, String(sent));
    }

    // Una sola richiesta alla volta al forum, anche se l'app apre contemporaneamente più viste.
    async page(path, form, redirected, referer) {
        var self = this, key = form ? "" : this.forumPath(path);
        if (key && this._pending[key]) return this._pending[key];
        // Le richieste già in coda quando arriva il captcha non partono più.
        var queued = Date.now();
        var task = this._queue.then(function () {
            if (self._captchaAt && queued <= self._captchaAt && self._captchaError) throw self._captchaError;
            return self.requestForum(path, form, redirected, referer);
        });
        this._queue = task.then(function () {}, function () {});
        if (key) this._pending[key] = task;
        try { return await task; } finally {
            if (key && this._pending[key] === task) delete this._pending[key];
        }
    }

    loginError() {
        var expired = !!this._viewer;
        this.clearSession();
        this.writeStore(PROGRESS_KEY, "");
        if (this.supportsLogin()) {
            var prefix = expired && this.hasApi("login") ? "NOT_LOGGED_IN: " : "";
            return new Error(prefix + "SimpCity: premi «Accedi» nelle impostazioni dell’estensione e riprova.");
        }
        return new Error("SimpCity richiede l'accesso. Premi «Accesso», entra su SimpCity, poi torna indietro e riprova.");
    }

    // Il captcha del forum arriva come redirect a /captcha?id=...: se l'app segue
    // il redirect, la risposta finale è 200 e l'indirizzo finale è nella richiesta.
    captchaTarget(res, html) {
        var candidates = [];
        var req = res && res.request;
        if (req && req.url) candidates.push(String(req.url));
        var location = this.headerOf(res, "location");
        if (location) candidates.push(location.indexOf("/") === 0 ? BASE + location : location);
        for (var c of candidates) {
            var path = this.forumPath(c);
            if (path.indexOf("/captcha") === 0) return BASE + path;
        }
        var text = String(html || "");
        if (/\bdata-template=["']captcha["']/i.test(text) || /<form[^>]+action=["'][^"']*\/captcha/i.test(text) ||
            /<title[^>]*>[^<]*captcha/i.test(text)) {
            return "";
        }
        return null;
    }

    // Non cancella sessione né progressi: il captcha lo risolve Adam nella pagina dell'app.
    captchaError(target, local) {
        var url = target || (BASE + (local || "/"));
        if (url.indexOf(BASE + "/") !== 0) url = BASE + "/";
        var message = "SimpCity chiede di completare un captcha. Aprilo, completalo e poi riprova.";
        if (!this.onTv() && this.hasApi("webview")) {
            return new Error("NEEDS_USER_VERIFICATION " + url + " " + message);
        }
        return new Error(message);
    }

    checkError() {
        this.clearSession();
        if (!this.onTv() && this.hasApi("webview")) {
            return new Error("SimpCity richiede una verifica interattiva che questa schermata non può completare.");
        }
        var where = this.onTv() ? "«Accesso»" : "la WebView";
        return new Error("SimpCity richiede una verifica. Apri " + where + ", completala e poi riprova.");
    }

    // XenForo scrive data-logged-in sull'elemento <html>, con apici singoli o doppi.
    loggedInPage(html) {
        return /\bdata-logged-in\s*=\s*["']?true\b/i.test(String(html || ""));
    }

    // Solo una pagina di controllo riconoscibile è una verifica.
    challengePage(res, html) {
        var text = String(html || "");
        if (/challenge/i.test(this.headerOf(res, "cf-mitigated"))) return true;
        if (/ddos-guard|ddosguard|checking your browser|_cf_chl_opt|cf-browser-verification|challenge-platform/i.test(text)) return true;
        if (/<title[^>]*>\s*(?:Just a moment|Attention Required)/i.test(text)) return true;
        return /\bdata-template=["'](?:captcha|login_two_step)["']/i.test(text);
    }

    // Dice cosa è arrivato, senza cookie né indirizzi, per capire il problema.
    unknownPageError(res, html, code) {
        var text = String(html || "");
        var title = ((text.match(/<title[^>]*>([^<]*)/i) || [])[1] || "").replace(/\s+/g, " ").trim().slice(0, 60);
        var template = (text.match(/\bdata-template=["']([\w-]{1,40})["']/i) || [])[1] || "";
        var type = this.headerOf(res, "content-type").split(";")[0].trim().slice(0, 40);
        var parts = ["HTTP " + (code || 0)];
        parts.push(text ? text.length + " caratteri" : "pagina vuota");
        if (type) parts.push("tipo " + type);
        if (title) parts.push("titolo \u00ab" + title + "\u00bb");
        if (template) parts.push("modello " + template);
        var error = new Error("SimpCity ha restituito una pagina non riconosciuta (" + parts.join(", ") + "). Riprova tra poco.");
        error.status = code || 0;
        return error;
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

    async requestForum(path, form, redirected, referer, retried) {
        var local = this.forumPath(path);
        if (!local) throw new Error("Indirizzo del forum non valido.");
        await this.waitForum();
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
            var response = e && (e.response || e);
            var status = Number(response && (response.statusCode || response.status)) || 0;
            // Il numero 429 nel link di un post non è uno stato HTTP.
            var message = String(e && e.message || e || "");
            var tooMany = /(?:^|\bHTTP(?:\/[\d.]+)?\s+|\bstatus(?:\s*code)?\s*[:=]?\s*)429\b/i;
            if (status === 429 || (!status && tooMany.test(message))) {
                throw this.pauseForum(response);
            }
            var network = new Error("Connessione a SimpCity non riuscita. Controlla la rete e riprova.");
            network.status = 0;
            throw network;
        }
        var html = res && res.body != null ? String(res.body) : "";
        var code = Number(res && (res.statusCode || res.status)) || 0;
        if (code >= 300 && code < 400) {
            var to = this.forumPath(this.headerOf(res, "location"));
            if (to.indexOf("/captcha") === 0) {
                this._captchaAt = Date.now();
                this._captchaError = this.captchaError(BASE + to, local);
                throw this._captchaError;
            }
            if (to.indexOf("/login") === 0) throw this.loginError();
            if (!redirected && to && to !== local && /^\/(?:search|whats-new|threads|forums|tags|watched)\//.test(to)) {
                return this.requestForum(to, null, true);
            }
            throw new Error("SimpCity non ha restituito una destinazione valida.");
        }
        if (code === 429) throw this.pauseForum(res);
        if (code === 404 || code >= 500) {
            var error = new Error(code === 404 ? "La pagina non esiste più su SimpCity."
                : "SimpCity non risponde correttamente (" + code + ").");
            error.status = code;
            throw error;
        }
        if (code === 401 || /\bdata-logged-in="false"|\bdata-template="login"/i.test(html)) {
            throw this.loginError();
        }
        if (code === 403) {
            this.clearSession();
            throw new Error("SimpCity non consente l'accesso a questa pagina.");
        }
        if (code >= 400) throw new Error("SimpCity ha risposto con errore " + code + ".");
        var captcha = code < 300 ? this.captchaTarget(res, html) : null;
        if (captcha !== null) {
            this._captchaAt = Date.now();
            this._captchaError = this.captchaError(captcha, local);
            throw this._captchaError;
        }
        if (!this.loggedInPage(html)) {
            // Una risposta 2xx senza l'attributo non è per forza una verifica:
            // può essere vuota o incompleta per un momento. Si riprova una volta.
            if (!retried && !form) {
                return this.requestForum(path, form, redirected, referer, true);
            }
            if (/\bdata-logged-in\s*=\s*["']?false/i.test(html) || /\bdata-template=["']login["']/i.test(html)) {
                throw this.loginError();
            }
            if (this.challengePage(res, html)) throw this.checkError();
            throw this.unknownPageError(res, html, code);
        }
        var doc = new Document(html);
        if (/\bdata-template="error"/i.test(html)) {
            throw new Error("SimpCity non ha potuto completare la richiesta. Controlla l'accesso e riprova.");
        }
        // Solo l'identificativo numerico nel menu del visitatore, mai quello degli autori dei post.
        var viewer = "";
        for (var avatar of doc.select("a.p-navgroup-link--user span")) {
            var id = avatar.attr("data-user-id");
            if (/^[1-9]\d*$/.test(id)) { viewer = String(id); break; }
        }
        if (this._viewer && this._viewer !== viewer) {
            this.clearSession();
            this.writeStore(PROGRESS_KEY, "");
            if (viewer) this._viewer = viewer;
            throw new Error("La sessione di SimpCity è cambiata. Riapri la scheda.");
        }
        this._viewer = viewer;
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

    // Il ponte QuickJS può restituire un Element vuoto invece di null.
    // Distinguilo da un nodo reale anche se il nodo reale non contiene testo.
    present(root, selector) {
        var item = root && root.selectFirst && root.selectFirst(selector);
        return item && item.outerHtml !== "" ? item : null;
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

    // Memorizza solo la miniatura pubblica senza parametri e l'ID numerico.
    // Non riaprire una discussione per una copertina: la coda serve ai messaggi.
    cardCover(item) {
        var url = item.imageUrl || this._covers[item.link] || "";
        if (this.hasApi("cache", 138) && mangayomi.cache && !this.onTv()) {
            var id = this.forumId(item.link);
            if (id) {
                var key = "cover:" + id;
                if (!url) url = mangayomi.cache.get(key) || "";
                else if (/^https:\/\/[a-z0-9.-]+\/[^?#\s]+$/i.test(url)) mangayomi.cache.set(key, url, 10 * 60000);
            }
        }
        this.rememberImage(this._covers, item.link, url);
        return url;
    }

    async getCover(url) {
        var path = this.threadPath(url);
        return path ? this.cardCover({ link: path }) || null : null;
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
            var img = row.selectFirst("a.dcThumbnail img");
            list.push({ name: label ? label + " · " + name : name, imageUrl: this.thumbnail(img), link: link });
        }
        return list;
    }

    async home(page) {
        var n = Math.max(1, parseInt(page, 10) || 1);
        if (!this._home || Date.now() - this._home.time > 120000) {
            var rows = this.homeCards(await this.page("/"));
            if (!rows.length) throw new Error("Nessuna discussione visibile nella home di SimpCity.");
            this._home = { time: Date.now(), rows: rows };
        }
        var items = this._home.rows;
        var start = (n - 1) * HOME_SIZE;
        var list = [];
        for (var i = start; i < Math.min(start + HOME_SIZE, items.length); i++) {
            var item = items[i];
            list.push({ name: item.name, link: item.link, imageUrl: this.cardCover(item) });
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
            items[i].imageUrl = this.cardCover(items[i]);
            list.push(items[i]);
            shown.push(items[i].link);
        }
        var path = this.nextPath(doc);
        this._next = path ? { key: key, page: n + 1, path: path, shown: shown.slice(-400) } : null;
        return { list: list, hasNextPage: !!path && items.length > 0 };
    }

    filterListing(filters) {
        if (!this.hasApi("filtersOnLists", 135) || !Array.isArray(filters)) return false;
        var nav = this.filterValue(filters, "Navigazione") || "home";
        if (this.filterValue(filters, "Cerca in") === "tag") return false;
        if (nav === "home" || nav === "sections") return !!this.filterValue(filters, "Sezione");
        return nav === "watched" || nav === "latest" || nav === "trending" || nav.indexOf("/forums/") === 0;
    }

    async getPopular(page, filters) {
        if (this.filterListing(filters)) return this.search("", page, filters);
        var self = this;
        return this.listing("trending", page, function () {
            return self.page("/search-forums/trending/");
        });
    }

    async getLatestUpdates(page, filters) {
        if (this.filterListing(filters)) return this.search("", page, filters);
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
        // Accetta anche il collegamento a un messaggio o a una pagina della stessa discussione.
        var direct = this.threadPath(text);
        if (direct) {
            if (Number(page) > 1) return { list: [], hasNextPage: false };
            var info = this.threadInfo(await this.page(direct));
            if (!info.name) throw new Error("Titolo della discussione non leggibile.");
            var card = { name: info.name, imageUrl: info.cover, link: direct };
            card.imageUrl = this.cardCover(card);
            return { list: [card], hasNextPage: false };
        }
        if (/^https?:\/\//i.test(text) && !/^\/tags\//.test(this.forumPath(text))) {
            throw new Error("Incolla il collegamento di una discussione di SimpCity.");
        }
        var nav = this.filterValue(filters, "Navigazione") || "home";
        var section = this.filterValue(filters, "Sezione");
        var scope = this.filterValue(filters, "Cerca in");
        var order = this.filterValue(filters, "Ordine ricerca") || "date";
        var sort = this.filterValue(filters, "Ordine sezione");
        var days = this.filterValue(filters, "Periodo sezione");
        var self = this;
        if (nav === "watched" && !text) {
            return this.listing("watched", page, function () { return self.page("/watched/threads"); });
        }
        if (nav.indexOf("/forums/") === 0) section = nav;
        else if (nav === "trending" || nav === "latest" || nav === "watched") section = "";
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

    // Filester usa lo stesso percorso anche per gli archivi. Considera
    // soltanto i dati del singolo file, mai il testo libero del messaggio.
    attachmentLabel(player, value) {
        if (!player || player.name !== "Filester" || player.album) return "";
        var name = String(value || "").trim().replace(/\s*\|\s*filester(?:\.[a-z]+)?\s*$/i, "");
        var ext = name.match(/\.(zip|rar|7z|tar|gz|bz2|xz|pdf|png|jpe?g|webp|gif|avif|mp3|flac|wav|txt|exe|apk|iso)(?:[?#].*)?$/i);
        if (!ext) return "";
        return (/^(?:zip|rar|7z|tar|gz|bz2|xz)$/i.test(ext[1]) ? "Archivio " : "File ") + ext[1].toUpperCase() + " · Filester";
    }

    forumPreviews() {
        return this.discussionEnabled() && this.hasApi("forumPreviews", 140);
    }

    goonboxId(value) {
        var match = /^https:\/\/(?:www\.)?goonbox\.cr\/img\/([a-z0-9_-]{1,128})\/?(?:[?#][^\s]*)?$/i.exec(value || "");
        return match ? match[1] : "";
    }

    postPlayers(body, other) {
        // Sono pertinenti anche i messaggi privi della classe link--external.
        var selector = "iframe[src], a[href], video";
        function target(node) {
            var raw = node.attr("src") || node.attr("href");
            if (!raw && node.localName === "video") {
                var source = node.selectFirst("source");
                raw = source && source.attr("src");
            }
            return raw || "";
        }
        var ignored = {};
        var previews = {}, titles = {};
        for (var quote of body.select(".bbCodeBlock--quote")) {
            for (var quoted of quote.select(selector)) {
                var old = target(quoted);
                if (old) ignored[old] = true;
            }
        }
        var hidden = 'script, style, template, [hidden], [aria-hidden="true"], .u-hidden, .is-hidden, ' +
            '.bbCodeSpoiler, .bbCodeInlineSpoiler, .bbCodeBlock--spoiler, .bbCodeBlock--hide, .bbCodeBlock--hidden';
        for (var wrapper of body.select(hidden)) {
            var tag = String(wrapper.localName || "");
            var concealed = /^(script|style|template)$/.test(tag) || wrapper.hasAttr("hidden") || wrapper.attr("aria-hidden") === "true" ||
                /(?:^|\s)(?:u-hidden|is-hidden|bbCode(?:Inline)?Spoiler|bbCodeBlock--(?:spoiler|hide|hidden))(?:\s|$)/.test(wrapper.className);
            if (!concealed) continue;
            var candidates = [wrapper].concat(Array.from(wrapper.select(selector)));
            for (var child of candidates) {
                var hiddenUrl = target(child);
                if (hiddenUrl) ignored[hiddenUrl] = true;
            }
        }
        for (var box of body.select(".bbCodeBlock--unfurl")) {
            var link = box.selectFirst("a[href]");
            var img = box.selectFirst("img.bbCodeBlockUnfurl-image");
            if (link && img) previews[link.attr("href")] = this.thumbnail(img);
            if (link) titles[link.attr("href")] = link.text;
        }
        var links = [];
        for (var node of body.select(selector)) {
            var raw = target(node);
            if (!raw || ignored[raw]) continue;
            var player = this.player(raw);
            if (!player) {
                var host = this.externalCollection(raw);
                if (host && other.indexOf(host) < 0) other.push(host);
                continue;
            }
            if (ignored[player.key]) continue;
            ignored[player.key] = true;
            var preview = node.localName === "video" ? this.imageUrl(node.attr("poster"))
                : this.thumbnail(this.present(node, "img"));
            player.preview = previews[raw] || preview || "";
            if (player.name === "Filester" && !player.album) {
                var known = this.previewDetails(player);
                player.attachment = this.attachmentLabel(player, player.url) || this.attachmentLabel(player, node.attr("title")) ||
                    this.attachmentLabel(player, node.text) || this.attachmentLabel(player, titles[raw]) || known.attachment || "";
            }
            links.push(player);
        }
        return links;
    }

    postVideos(doc, page, cover, other) {
        var videos = [];
        var row = 0;
        for (var post of doc.select("article.message--post")) {
            row++;
            var body = this.present(post, "article.message-body .bbWrapper");
            if (!body) continue;
            var links = this.postPlayers(body, other || []).filter(function (item) { return !item.attachment; });
            if (!links.length) continue;
            var date = post.selectFirst("time.u-dt");
            var timestamp = date ? parseInt(date.attr("data-timestamp"), 10) : 0;
            var postId = parseInt((String(post.attr("id") || "").match(/js-post-(\d+)/) || [])[1], 10);
            var thumb = "";
            var images = body.select("img.bbImage");
            if (images.length === 1 && (links.length === 1 || !this.forumPreviews())) thumb = this.thumbnail(images[0]);
            for (var i = 0; i < links.length; i++) {
                videos.push({
                    player: links[i],
                    timestamp: timestamp > 0 ? timestamp : 0,
                    post: postId || 0,
                    page: page,
                    row: row,
                    position: i,
                    thumb: links[i].preview || thumb || (this.forumPreviews() ? "" : cover),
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
        if (!ids.length) {
            var missing = new Error("Nessun messaggio leggibile a pagina " + page + ".");
            missing.status = 422;
            throw missing;
        }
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

    threadLimit() {
        // Include la prima pagina: nessuna scansione senza limite su telefono o TV.
        // Ridotto da 6 a 4 sul telefono: aprire più discussioni di fila faceva
        // scattare il captcha del forum.
        return this.onTv() ? 3 : 4;
    }

    recentThread(path) {
        var now = Date.now();
        for (var i = 0; i < this._threads.length; i++) {
            var item = this._threads[i];
            var age = now - item.time;
            if (item.path === path && age >= 0 && age < (item.complete ? THREAD_TTL : PROGRESS_TTL)) {
                return item;
            }
        }
        return null;
    }

    // L'archivio compatto si può riaprire solo dopo una risposta autenticata dello stesso account.
    // Niente HTML, testi dei messaggi, credenziali, miniature firmate o indirizzi di streaming.
    progressList() {
        if (!this._viewer) return [];
        var saved;
        try { saved = JSON.parse(this.readStore(PROGRESS_KEY) || "null"); } catch (e) { return []; }
        if (!saved || saved.viewer !== this._viewer || !Array.isArray(saved.items)) return [];
        var now = Date.now();
        return saved.items.filter(function (item) {
            var age = item && now - item.time;
            return item && age >= 0 && age < (item.complete ? THREAD_TTL : PROGRESS_TTL);
        });
    }

    forumId(path) {
        return (path.match(/(?:\.|\/)(\d+)\/$/) || [])[1] || "";
    }

    loadProgress(path) {
        var id = this.forumId(path);
        if (!id || !this._viewer) return null;
        var entries = this.progressList();
        for (var i = 0; i < entries.length; i++) {
            var old = entries[i];
            if (old.id !== id || !old.data || !old.data[1]) continue;
            var data = {};
            for (var p in old.data) {
                var saved = old.data[p];
                if (!Array.isArray(saved.ids) || !Array.isArray(saved.videos) || !Array.isArray(saved.other)) return null;
                var videos = [];
                for (var v = 0; v < saved.videos.length; v++) {
                    var row = saved.videos[v];
                    var player = row && this.player(row[0]);
                    if (!player) return null;
                    videos.push({ player: player, timestamp: row[1], post: row[2], page: Number(p),
                        row: row[3], position: row[4], thumb: row[5] || "" });
                }
                data[p] = { ids: saved.ids, videos: videos, other: saved.other };
            }
            return {
                path: path, last: old.last, data: data, time: old.time, complete: old.complete,
                checked: Number(old.checked) || 0, limited: !!old.limited, albums: {},
            };
        }
        return null;
    }

    saveProgress(current) {
        this._threads = this._threads.filter(function (item) { return item.path !== current.path; });
        this._threads.unshift(current);
        this._threads.length = Math.min(this._threads.length, this.onTv() ? 2 : 4);
        var id = this.forumId(current.path);
        if (!id || !this._viewer) return;
        var entry = {
            id: id, last: current.last, time: current.time, complete: current.complete,
            checked: current.checked, limited: !!current.limited, data: {},
        };
        for (var p in current.data) {
            var page = current.data[p];
            var rows = page.videos.map(function (video) {
                var image = /^https:\/\/[^?#\s]+$/.test(video.thumb || "") ? video.thumb : "";
                return [video.player.url, video.timestamp, video.post, video.row, video.position, image];
            });
            entry.data[p] = { ids: page.ids, other: page.other, videos: rows };
        }
        var records = this.progressList().filter(function (item) { return item.id !== id; });
        records.unshift(entry);
        var storage = { viewer: this._viewer, items: records.slice(0, this.onTv() ? 2 : 4) };
        var raw = JSON.stringify(storage);
        while (raw.length > 800000 && storage.items.length > 1) {
            storage.items.pop();
            raw = JSON.stringify(storage);
        }
        // Se una discussione è molto grande, conserva i riferimenti ai lettori prima delle immagini.
        if (raw.length > 800000) {
            for (var number in entry.data) {
                for (var row of entry.data[number].videos) row.length = 5;
            }
            raw = JSON.stringify(storage);
        }
        if (raw.length <= 800000) {
            this.writeStore(PROGRESS_KEY, raw);
        }
    }

    recentlyChecked(item, now) {
        return item && !item.limited && item.checked > 0 && now >= item.checked &&
            now - item.checked < BATCH_INTERVAL;
    }

    // Soltanto una lettura delle pagine intermedie per intervallo, anche tra istanze.
    // L'istante è condiviso, non i dati della discussione o dell'account.
    startExtraPages() {
        var now = Date.now();
        var last = Math.max(this._lastBatch || 0, Number(this.readStore(BATCH_KEY)) || 0);
        if (last > 0 && now >= last && now - last < BATCH_INTERVAL) return false;
        this._lastBatch = now;
        this.writeStore(BATCH_KEY, String(now));
        return true;
    }

    async readThread(thread, first, pages) {
        var previous = this.recentThread(thread) || this.loadProgress(thread);
        var now = Date.now();
        var next = { path: thread, time: now, last: pages.last, data: {}, albums: {}, errors: [] };
        next.data[1] = this.pageData(first, 1);
        var reuse = previous && previous.last <= pages.last && this.samePosts(previous.data[1], next.data[1]);
        if (reuse) {
            for (var number in previous.data) {
                if (Number(number) > 1) next.data[number] = previous.data[number];
            }
            next.albums = previous.albums || {};
            next.time = previous.time;
        }
        // Prima l'ultima pagina, poi quelle mancanti a ritroso. Alla riapertura di una
        // discussione completa si ricontrollano solo i confini e le pagine nuove.
        var check = reuse && (previous.complete || previous.last < pages.last) ? previous.last : 0;
        // In una nuova istanza la prima richiesta serve ancora a confermare l'account.
        // Se l'ultima scansione è recente e i riferimenti coincidono, non avviarne un'altra.
        next.recent = !!(reuse && previous.last === pages.last && this.recentlyChecked(previous, now));
        var remaining = next.recent ? 0 : this.threadLimit() - 1;
        var extra = false;
        for (var p = pages.last; p > 1 && remaining > 0; p--) {
            if (p !== check && next.data[p]) continue;
            if (p !== pages.last && !extra) {
                if (!this.startExtraPages()) break;
                extra = true;
            }
            if (Date.now() - now > 10500 || (this._noTimer && remaining <= this.threadLimit() - 3)) break;
            remaining--;
            try {
                var doc = await this.page(this.pageNumber(pages.path, p));
                var fresh = this.pageData(doc, p);
                if (p === check && previous.data[p] && !this.samePosts(previous.data[p], fresh)) {
                    // Se le pagine si sono spostate, non mescolare due numerazioni diverse.
                    for (var old in next.data) {
                        if (Number(old) > 1 && Number(old) < p) delete next.data[old];
                    }
                    next.albums = {};
                    next.time = now;
                }
                next.data[p] = fresh;
            } catch (e) {
                if (e.status === 429) {
                    next.limited = true;
                    break;
                }
                // Non si nascondono scadenza della sessione, verifiche o accesso negato.
                if (e.status !== 0 && e.status !== 404 && e.status !== 422 && !(e.status >= 500)) throw e;
                next.errors.push(p);
                if (e.status === 0 || e.status >= 500) break;
            }
        }
        next.count = Object.keys(next.data).length;
        next.complete = next.count === pages.last;
        if (next.complete && (!reuse || !previous.complete)) next.time = Date.now();
        // La semplice riapertura non fa slittare in avanti la finestra di ripresa.
        next.checked = next.recent ? previous.checked : Date.now();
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
            // Il campo name è il nome pubblico del file. Non si deduplica in base al solo titolo.
            var record = data.slice(Math.max(0, data.lastIndexOf("\n{", m.index)), m.index);
            var alias = record.match(/\bname:\s*"([\w.%-]+)"\s*,\s*original:/);
            if (alias) player.alias = "Bunkr:f:" + alias[1];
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
                if (!this.present(item, "span.type-Video")) continue;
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
    async expandAlbums(videos, cache, offline) {
        var posts = {}, keys = [], output = [], blocked = {};
        var report = { videos: output, read: 0, missing: 0, failed: 0, deferred: 0, limited: false };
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
            if (offline) return { files: [], deferred: true };
            if (blocked[source.name]) return { files: [], failed: true, status: 429 };
            var result = await self.readAlbum(source);
            if (result.status === 429) blocked[source.name] = true;
            if (!result.failed) cache[key] = result;
            return result;
        }
        // Limita il carico sia sul dispositivo sia sui due servizi esterni.
        var batchSize = this.onTv() ? 1 : 2;
        for (var start = 0; start < keys.length; start += batchSize) {
            var batch = keys.slice(start, start + batchSize);
            var results = await Promise.all(batch.map(load));
            for (var n = 0; n < results.length; n++) {
                var parent = posts[batch[n]], album = results[n];
                if (album.deferred) report.deferred++;
                else if (!album.failed) report.read++;
                else if (!album.files.length && (album.status === 404 || album.status === 410)) report.missing++;
                else report.failed++;
                if (album.status === 429) report.limited = true;
                for (var k = 0; k < album.files.length; k++) {
                    var file = album.files[k];
                    output.push({
                        player: file.player, timestamp: file.time || parent.timestamp,
                        page: parent.page, row: parent.row, post: parent.post, position: parent.position,
                        fileTime: file.time, fileIndex: k, size: file.size,
                        thumb: file.thumb || parent.thumb,
                    });
                }
            }
        }
        return report;
    }

    // Gli album usano il caricamento del singolo file, i collegamenti la data del messaggio.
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

    oldestFirst() {
        try {
            var choice = new SharedPreferences().get(ORDER_KEY);
            return choice === "oldest" || String(choice) === "1";
        } catch (e) { return false; }
    }

    // Niente pagine della discussione o link di riproduzione in cache.
    // La durata breve permette di condividere le anteprime tra i due pannelli.
    previewDetails(player) {
        var hit = this._metadata[player.key];
        if (hit && (!hit.until || hit.until > Date.now())) return hit;
        if (this.hasApi("cache", 138) && mangayomi.cache && !this.onTv()) {
            var saved = mangayomi.cache.get("preview:" + player.key);
            if (saved) {
                try { return JSON.parse(saved) || {}; } catch (e) {}
            }
        }
        return {};
    }

    storePreview(player, info) {
        if (!info.thumb && !info.duration && !info.resolution && !info.size && !info.attachment) return;
        var ttl = 5 * 60000;
        var old = Object.keys(this._metadata);
        if (old.length >= 160) delete this._metadata[old[0]];
        this._metadata[player.key] = Object.assign({ until: Date.now() + ttl }, info);
        if (this.hasApi("cache", 138) && mangayomi.cache && !this.onTv()) {
            var safe = Object.assign({}, info);
            if (!/^https:\/\/[a-z0-9.-]+\/[^?#\s]+$/i.test(safe.thumb || "")) delete safe.thumb;
            if (Object.keys(safe).length) mangayomi.cache.set("preview:" + player.key, JSON.stringify(safe), ttl);
        }
    }

    // La pagina /img/ è un lettore HTML. L'app pubblica di Goonbox legge
    // l'oggetto image dall'API; non dedurre l'indirizzo CDN dall'ID.
    async photoPreview(id) {
        var res = await this.client.get("https://goonbox.cr/api/images/" + id,
            { "Accept": "application/json", "User-Agent": UA });
        if (!res || res.statusCode !== 200) return "";
        var data = JSON.parse(String(res.body || "null"));
        if (!data || data.is_deleted || !data.image) return "";
        for (var value of [data.image.medium_url, data.image.thumb_url, data.image.original_url]) {
            var src = String(value || "").trim().replace(/&amp;/g, "&");
            if (src.indexOf("//") === 0) src = "https:" + src;
            else if (src.charAt(0) === "/") src = "https://goonbox.cr" + src;
            if (/^https:\/\/[a-z0-9.-]+\/[^\s\\]+$/i.test(src)) return src;
        }
        return "";
    }

    // Per una miniatura basta la griglia iniziale: non aprire i singoli file
    // né le altre pagine dell'album. È la vista a richiederla quando è visibile.
    async albumPreview(album) {
        var html = await this.external(album, album.url);
        var files = this.albumGrid(html, album).files;
        for (var file of files) {
            if (file.thumb) return { thumb: file.thumb };
        }
        return {};
    }

    async getThumbnail(url) {
        if (this.onTv() || !this.hasApi("episodes", 138)) return null;
        var id = this.forumPreviews() && this.goonboxId(url);
        var player = id ? { key: "Goonbox:" + id } : this.player(url);
        if (!player || player.direct || player.folder) return null;
        if (player.album && !(player.name === "Filester" && this.hasApi("forumMedia", 141))) return null;
        // Il lettore memorizza già la foto. Se la richiede di nuovo dopo
        // un errore, non riproporre lo stesso indirizzo non più valido.
        var hit = player.album || (id && this.hasApi("forumMedia", 141)) ? {} : this.previewDetails(player);
        if (hit.attachment || this.attachmentLabel(player, player.url)) return null;
        if (hit.thumb) return hit.thumb;
        if (this._thumbnails[player.key]) return this._thumbnails[player.key];
        var task = id ? this.photoPreview(id).then(function (thumb) { return { thumb: thumb }; })
            : player.album ? this.albumPreview(player) : this.previewInfo(player);
        var self = this;
        this._thumbnails[player.key] = task.then(function (info) {
            if (!player.album && (!id || !self.hasApi("forumMedia", 141))) self.storePreview(player, info);
            return info.attachment ? null : info.thumb || null;
        });
        try { return await this._thumbnails[player.key]; }
        finally { delete this._thumbnails[player.key]; }
    }

    // I metadati sono facoltativi: mai aprire il forum o avviare video per ricavarli.
    async previewInfo(player) {
        var info = {};
        if (player.name === "Cyberdrop") {
            var slug = player.url.split("/").pop();
            var details = await this.external(player,
                "https://api.cyberdrop.cr/api/file/info/" + encodeURIComponent(slug));
            if (details && /^video\//i.test(details.type || "")) {
                info.thumb = this.imageUrl(details.thumbnail_url);
                info.size = this.sizeLabel(details.size);
            }
            return info;
        }
        var page = this.player(player.url);
        if (page.name === "Turbo") page.url = page.url.replace("/embed/", "/v/");
        var html = await this.external(page, page.url);
        var doc = new Document(html);
        var meta = doc.selectFirst('meta[property="og:image"]');
        if (meta) info.thumb = this.imageUrl(meta.attr("content"));
        if (page.name === "Filester") {
            var title = (html.match(/<title>([^<]*)<\/title>/i) || [])[1] || "";
            var attachment = this.attachmentLabel(page, title);
            if (attachment) return { attachment: attachment };
        }
        if (page.name === "Turbo") {
            var poster = html.match(/\bdata-poster=["']([^"']+)["']/i);
            if (poster) info.thumb = this.imageUrl(/^\/(?!\/)/.test(poster[1]) ? page.origin + poster[1] : poster[1]) || info.thumb;
            for (var field of doc.select("div.metarow span")) {
                var value = String(field.text || "").trim();
                if (/^\d+:[0-5]\d(?::[0-5]\d)?$/.test(value)) info.duration = value;
                if (/^\d{2,5}[×x]\d{2,5}$/.test(value)) info.resolution = value;
                if (/^[\d.,]+\s*[KMG]i?B$/i.test(value)) info.size = value;
            }
        } else {
            var size = html.match(/>\s*([\d.,]+\s*[KMG]i?B)\s*</i);
            if (size) info.size = size[1];
            if (page.name === "Bunkr") {
                var id = this.jsValue(html, "jsSlug");
                if (/^[\w-]+$/.test(id)) this._aliases[player.key] = "Bunkr:f:" + id;
                info.thumb = this.imageUrl(this.jsValue(html, "videoCoverUrl")) || info.thumb;
            }
        }
        return info;
    }

    async updatePreviews(videos) {
        videos.sort(this.videoOrder);
        var budget = this.onTv() ? 1 : 3;
        var blocked = {};
        for (var i = 0; i < videos.length && budget; i++) {
            var video = videos[i], player = video.player;
            if (video.fileIndex != null || player.direct || player.folder || blocked[player.name]) continue;
            if (this.forumPreviews() && video.thumb) continue;
            if (Object.keys(this.previewDetails(player)).length) continue;
            if (this.pausedUntil()) break;
            budget--;
            try {
                var data = await this.previewInfo(player);
                this.storePreview(player, data);
            } catch (e) {
                // Un problema con le anteprime non invalida il resto della scheda.
                blocked[player.name] = true;
            }
        }
    }

    chaptersFor(videos, cover, perPage) {
        videos.sort(this.videoOrder);
        var seen = {}, aliases = {}, chapters = [];
        for (var row of videos) {
            if (row.player.alias) aliases[row.player.alias] = row.player.key;
        }
        for (var i = 0; i < videos.length; i++) {
            var video = videos[i], player = video.player, link = player.url;
            var key = aliases[player.key] || this._aliases[player.key] || player.key;
            var details = video.fileIndex == null && !player.folder ? this.previewDetails(player) : this._metadata[player.key] || {};
            if (!Object.keys(details).length) details = this._metadata[key] || {};
            if (details.attachment || player.attachment) continue;
            var previous = seen[key];
            if (previous) {
                if (video.size && !previous.size) previous.size = video.size;
                if (video.fileIndex != null) {
                    if (video.thumb) previous.thumb = video.thumb;
                    if (video.fileTime) previous.timestamp = video.fileTime;
                    previous.url = player.url;
                }
                continue;
            }
            var item = {
                key: key, url: link, name: player.name, timestamp: video.timestamp, order: i, post: video.post, page: video.page,
                folder: player.folder, resolution: details.resolution, duration: details.duration,
                size: video.size || details.size || this._sizes[link],
                thumb: this._posters[link] || details.thumb || video.thumb,
            };
            seen[key] = item;
            chapters.push(item);
        }
        chapters.sort(function (a, b) { return b.timestamp - a.timestamp || a.order - b.order; });
        var counts = {}, total = 0;
        for (var part of chapters) {
            if (part.folder) continue;
            total++;
            if (perPage) counts[part.page] = (counts[part.page] || 0) + 1;
        }
        for (var k = 0; k < chapters.length; k++) {
            var entry = chapters[k], date = this.dateLabel(entry.timestamp);
            var parts = entry.folder ? [entry.name === "Pixeldrain" ? "Apri Pixeldrain" : "Cartella Gofile", "Pagina " + entry.page]
                : perPage ? ["Video " + counts[entry.page]--, "Pagina " + entry.page, entry.name]
                : ["Video " + total--, entry.name];
            var ch = { url: entry.url };
            if (entry.folder) ch.kind = "folder";
            if (this.hasApi("stableEpisodeIds") && entry.key) ch.id = "sc:" + entry.key;
            if (entry.post && this.discussionEnabled()) {
                ch.postId = String(entry.post);
                ch.postUrl = this.postUrl(entry.post);
            }
            if (this.hasApi("episodes")) {
                if (entry.resolution) ch.resolution = String(entry.resolution);
                if (entry.duration) ch.duration = String(entry.duration);
                if (entry.size) ch.downloadSize = String(entry.size);
            } else {
                if (entry.resolution) parts.push(entry.resolution);
                if (entry.duration) parts.push(entry.duration);
                if (entry.size) parts.push(entry.size);
                if (date) parts.push(date);
            }
            ch.name = parts.join(" · ");
            if (entry.timestamp) ch.dateUpload = String(entry.timestamp * 1000);
            var preview = entry.thumb || (this.hasApi("episodes", 138) && !this.onTv() ? "" : cover);
            if (preview) ch.thumbnailUrl = preview;
            chapters[k] = ch;
        }
        return this.oldestFirst() ? chapters.reverse() : chapters;
    }

    discussionEnabled() {
        return this.hasApi("forumPosts") && !this.onTv();
    }

    postUrl(id) {
        return BASE + "/posts/" + id + "/";
    }

    // Il lettore riceve testo, non HTML. Conserva i capoversi del messaggio.
    forumText(html) {
        var markup = String(html || "")
            // Testo di ripiego dentro <video>/<audio> e lettori incorporati.
            .replace(/<(video|audio)\b[\s\S]*?<\/\1>/gi, "")
            .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "")
            .replace(/<(?:img|source|track)\b[^>]*>/gi, "")
            .replace(/<br\b[^>]*>|<\/(?:div|p|li|h[1-6]|blockquote)>/gi, "\n");
        var text = /[<&]/.test(markup) ? new Document("<div>" + markup + "</div>").body.text : markup;
        text = String(text || "")
            .replace(/Your browser (?:is not able to|does not support the|doesn't support)[^.\n]*\./gi, "")
            .replace(/Click here to load [\w.-]+ media\.?/gi, "");
        return text.replace(/[ \t\u00a0]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    }

    forumDate(timestamp) {
        if (!timestamp) return "";
        var d = new Date(timestamp * 1000);
        if (!isFinite(d.getTime())) return "";
        var months = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
        return d.getDate() + " " + months[d.getMonth()] + " " + d.getFullYear();
    }

    // Le anteprime usano il titolo della pagina, mai la descrizione o i parametri del link.
    linkLabel(href, label, preview) {
        var parts = String(href || "").match(/^https?:\/\/(?:www\.)?([a-z0-9.-]+)([^?#]*)/i);
        if (!parts) return "";
        var host = parts[1].toLowerCase();
        var path = parts[2].replace(/\/+$/, "");
        var name = String(label || "").replace(/\s+/g, " ").trim();
        if (this.threadPath(href)) {
            if (!name || /^(?:https?:|www\.)/i.test(name)) {
                name = path.replace(/^\/threads\//, "").replace(/\.\d+(?:\/.*)?$/, "").replace(/[-_]+/g, " ");
                if (!name || /^\d+$/.test(name)) name = "Discussione";
            }
            return name.slice(0, 72);
        }
        var collection = this.externalCollection(href);
        if (collection && /^\/(?:a|d)\//.test(path)) return "Album " + collection;
        if (!name || /^(?:login\b|log in\b|sign in\b|accedi\b|welcome back|https?:|www\.)/i.test(name) ||
            name.toLowerCase() === host) return (host + path).slice(0, 72);
        return name.slice(0, 60) + (preview && name.toLowerCase().indexOf(host) < 0 ? " · " + host : "");
    }

    forumBlocks(body, media) {
        var html = String(body.innerHtml || ""), blocks = [], self = this;
        var hidden = "script, style, template, [hidden], .u-hidden, .is-hidden, .bbCodeSpoiler, " +
            ".bbCodeInlineSpoiler, .bbCodeBlock--spoiler, .bbCodeBlock--hide, .bbCodeBlock--hidden";
        var selector = hidden + ", .bbCodeBlock--quote, .bbCodeBlock--unfurl, iframe[src], video, audio, a";
        var start = 0, end = 0, pending = "";
        function textBlock(text) {
            if (!text) return;
            var last = blocks[blocks.length - 1];
            if (last && last.type === "text") last.text += "\n" + text;
            else blocks.push({ type: "text", text: text });
        }
        function photoBlock(href, wrapper) {
            var img = self.present(wrapper, "img.bbImage") || self.present(wrapper, "img.bbCodeBlockUnfurl-image") ||
                self.present(wrapper, "img");
            var src = self.thumbnail(img);
            var title = self.linkLabel(href, "", false);
            if (self.forumPreviews()) {
                var block = { type: "photo", url: href, title: title };
                if (src) block.thumbnailUrl = src;
                blocks.push(block);
            } else if (src) blocks.push({ type: "image", url: src });
            else blocks.push({ type: "link", url: href, title: title });
        }
        function flush() {
            var text = self.forumText(pending);
            pending = "";
            // Anche nel testo senza tag due URL possono essere incollati.
            var pattern = /https:\/\/(?:www\.)?goonbox\.cr\/img\/[a-z0-9_-]{1,128}?(?=https?:\/\/|[\s.,;:!\)\]]|$)/gi;
            var match, cursor = 0;
            while ((match = pattern.exec(text))) {
                textBlock(text.slice(cursor, match.index).trim());
                photoBlock(match[0], null);
                cursor = pattern.lastIndex;
            }
            textBlock(text.slice(cursor).trim());
        }
        function addInline(fragment) { pending += fragment; }
        function addBlock(block) {
            flush();
            blocks.push(block);
        }
        function addMedia(item) {
            if (item.type === "video" || item.type === "link" || item.type === "folder") addBlock(item);
            else {
                var album = { type: "link", url: item.url, title: "Album " + item.name };
                if (item.thumbnailUrl) album.thumbnailUrl = item.thumbnailUrl;
                addBlock(album);
            }
        }
        // innerHtml e outerHtml sono serializzati dallo stesso parser. I figli di
        // un blocco già consumato (es. un video citato) non vanno emessi due volte.
        for (var node of body.select(selector)) {
            var markup = node.outerHtml;
            var offset = markup ? html.indexOf(markup, start) : -1;
            if (offset < 0) continue;
            start = offset + 1;
            if (offset < end) continue;
            addInline(html.slice(end, offset));
            end = offset + markup.length;
            var classes = String(node.className || "").split(/\s+/);
            if (node.hasAttr("hidden") || classes.indexOf("u-hidden") >= 0 || classes.indexOf("is-hidden") >= 0 ||
                classes.indexOf("bbCodeSpoiler") >= 0 || classes.indexOf("bbCodeInlineSpoiler") >= 0 ||
                classes.indexOf("bbCodeBlock--spoiler") >= 0 || classes.indexOf("bbCodeBlock--hide") >= 0 ||
                classes.indexOf("bbCodeBlock--hidden") >= 0 || node.localName === "script" || node.localName === "style" ||
                node.localName === "template") {
                // I video nascosti non ricompaiono in fondo al messaggio.
                var inner = [];
                try { if (node.select) inner = Array.from(node.select("a, iframe, video, source")); } catch (e) { inner = []; }
                var refs = [node.attr("href") || "", node.attr("src") || ""];
                for (var hid of inner) refs.push(hid.attr("href") || hid.attr("src") || "");
                var markupHidden = String(node.outerHtml || ""), attrMatch;
                var attrPattern = /\s(?:href|src)="([^"]*)"/g;
                while ((attrMatch = attrPattern.exec(markupHidden))) refs.push(attrMatch[1]);
                for (var ref of refs) {
                    var hp = ref && self.player(ref);
                    if (hp) media.delete(hp.key);
                }
                continue;
            }
            if (node.localName === "video" || node.localName === "audio") {
                var src = node.attr("src") || "";
                var sourceNode = node.selectFirst("source");
                if (!src && sourceNode) src = sourceNode.attr("src") || "";
                var direct = this.player(src);
                if (direct && media.get(direct.key)) {
                    var dv = media.get(direct.key);
                    media.delete(direct.key);
                    addMedia(dv);
                }
                continue;
            }
            if (classes.indexOf("bbCodeBlock--unfurl") >= 0) {
                var uLink = this.present(node, "a[href]") || this.present(node, "a");
                var uHref = uLink ? (uLink.attr("href") || "") : "";
                if (this.goonboxId(uHref)) {
                    flush();
                    photoBlock(uHref, node);
                    continue;
                }
                var uPlayer = uHref ? this.player(uHref) : null;
                if (uPlayer && media.get(uPlayer.key)) {
                    var uv = media.get(uPlayer.key);
                    media.delete(uPlayer.key);
                    addMedia(uv);
                    continue;
                }
                var uUrl = /^\/(?!\/)/.test(uHref) ? BASE + uHref : uHref;
                var shown = this.linkLabel(uUrl, uLink && uLink.text, true);
                if (shown) addBlock({ type: "link", url: uUrl, title: shown });
                continue;
            }
            if (classes.indexOf("bbCodeBlock--quote") >= 0) {
                var quoted = this.present(node, ".bbCodeBlock-expandContent") || node;
                if (this.present(quoted, hidden)) continue;
                var quote = quoted.innerHtml != null ? this.forumText(String(quoted.innerHtml)) : String(quoted.text || "").trim();
                quote = quote.replace(/\s*Click to expand\s*(?:\.{3}|…)?\s*$/i, "").trim();
                if (quote) addBlock({ type: "quote", author: node.attr("data-quote") || "", text: quote });
                continue;
            }
            if (node.localName !== "a" && node.localName !== "iframe") continue;
            var href = node.attr("href") || node.attr("src") || "";
            if (node.localName === "a" && this.goonboxId(href)) {
                flush();
                photoBlock(href, node);
                continue;
            }
            var player = this.player(href);
            if (player) {
                var item = media.get(player.key);
                if (item) {
                    media.delete(player.key);
                    addMedia(item);
                }
                continue;
            }
            if (node.localName !== "a") continue;
            var label = String(node.text || "").replace(/\s+/g, " ").trim();
            var absolute = /^\/(?!\/)/.test(href) ? BASE + href : href.replace(/&amp;/g, "&");
            var short = this.linkLabel(absolute, label, false);
            if (!short) {
                addInline(this.escapeText(label));
                continue;
            }
            // Conserva le parole di una frase sulla stessa riga. Un collegamento
            // autonomo resta apribile, senza aprire l'album in anticipo.
            var ownLine = !this.forumText(pending.split(/<br\b[^>]*>|<\/p>/i).pop()) &&
                /^(?:\s*<\/(?:span|b|i|strong)>)*\s*(?:$|<br|<\/(?:p|div)>|<a\b)/i.test(html.slice(end));
            if (ownLine || /^Album /.test(short)) {
                var link = { type: "link", url: absolute, title: short };
                if (this.threadPath(absolute)) link.text = short;
                addBlock(link);
            } else {
                addInline(this.escapeText(short));
            }
        }
        addInline(html.slice(end));
        flush();
        // Video trovati da postPlayers ma non dal percorso dei blocchi (es. segnaposto del lettore).
        for (var rest of media.values()) addMedia(rest);
        media.clear();
        return blocks;
    }

    escapeText(text) {
        return String(text || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    forumPost(post, page, row) {
        var body = this.present(post, "article.message-body .bbWrapper");
        var match = /^(?:js-)?post-([1-9]\d*)$/.exec(post.attr("id") || post.attr("data-content") || "");
        if (!body || !match) return null;
        var id = match[1], date = post.selectFirst("time.u-dt");
        var stamp = date && date.attr("data-timestamp");
        var timestamp = /^[1-9]\d{0,10}$/.test(stamp) ? Number(stamp) : 0;
        var user = post.selectFirst(".message-name .username");
        var avatar = this.thumbnail(post.selectFirst(".message-avatar img"));
        var images = body.select("img.bbImage");
        var thumb = images.length === 1 ? this.thumbnail(images[0]) : "";
        var media = new Map(), videos = [];
        // Stessi lettori e ID della scheda Video. Nessuna apertura di album o
        // richiesta a un host esterno durante la lettura di una discussione.
        var players = this.postPlayers(body, []);
        if (players.length > 1 && this.forumPreviews()) thumb = "";
        for (var player of players) {
            if (player.attachment) {
                media.set(player.key, { type: "link", title: player.attachment, url: player.url });
            } else if (player.folder) {
                media.set(player.key, { type: "folder", url: player.url,
                    title: player.name === "Pixeldrain" ? "Apri Pixeldrain" : "Apri cartella Gofile",
                    thumbnailUrl: player.preview || thumb });
            } else if (player.album) {
                media.set(player.key, { type: "album", name: player.name, url: player.url,
                    thumbnailUrl: player.preview || thumb });
            } else {
                videos.push({ player: player, post: id, page: page, row: row,
                    position: videos.length, timestamp: timestamp, thumb: player.preview || thumb });
            }
        }
        var episodes = this.chaptersFor(videos, "");
        for (var episode of episodes) {
            var source = this.player(episode.url);
            if (!source) continue;
            var block = { type: "video", episodeId: episode.id, episode: episode,
                url: episode.url, title: episode.name || source.name };
            if (episode.thumbnailUrl) block.thumbnailUrl = episode.thumbnailUrl;
            media.set(source.key, block);
        }
        var blocks = this.forumBlocks(body, media), text = [], quote = null, visible = [];
        for (var block of blocks) {
            if (block.text && (block.type === "text" || block.type === "link")) text.push(block.text);
            if (block.type === "quote" && !quote) quote = { author: block.author, text: block.text };
            if (block.type === "video") visible.push(block.episode);
        }
        if (!blocks.length) return null;
        var portrait = avatar.indexOf(BASE + "/") === 0 ? avatar.split(/[?#]/)[0] : "";
        return {
            id: id, author: post.attr("data-author") || (user && user.text) || "",
            avatar: portrait, avatarUrl: portrait, date: this.forumDate(timestamp), url: this.postUrl(id),
            dateUpload: timestamp ? String(timestamp * 1000) : "",
            text: text.join("\n"), quote: quote, episodes: visible, blocks: blocks, originalUrl: this.postUrl(id),
        };
    }

    // La 138 richiede sempre pagina + 1. Il cursore contiene anche la vera
    // pagina di continuazione, così non si rilegge la prima ad ogni scorrimento.
    // Nella 139 i numeri sono quelli del forum e "goto" indica un salto esplicito.
    async getForumPosts(url, page, cursor) {
        if (!this.discussionEnabled()) return null;
        var thread = this.threadPath(url);
        if (!thread) throw new Error("Indirizzo della discussione SimpCity non riconosciuto.");
        var requested = page == null ? 1 : page;
        var c = String(cursor == null ? "" : cursor);
        var valid = /^[1-9]\d{0,6}$/;
        var modern = this.hasApi("forumCursor", 139);
        var descending = this.hasApi("forumPosts", 138) && !this.oldestFirst();
        var previous = /^sc:([1-9]\d{0,6}):([1-9]\d{0,6}):([1-9]\d{0,6})$/.exec(c);
        if (!valid.test(String(requested)) ||
            (c && !valid.test(c) && !(modern && c === "goto") && !(previous && !modern))) {
            throw new Error("Pagina della discussione non valida.");
        }
        requested = Number(requested);
        var number = requested, doc = null, last = 0;
        if (previous && Number(previous[1]) === requested) {
            number = Number(previous[2]);
            last = Number(previous[3]);
            if (number > last) throw new Error("Pagina della discussione non valida.");
        } else if (valid.test(c) && (modern || !this.hasApi("forumPosts", 138))) {
            number = Number(c);
        } else if (descending && !c && requested === 1) {
            doc = await this.page(thread);
            last = this.threadPages(doc, thread).last;
            number = last;
            if (number > 1) doc = null;
        }
        var posts = [], seen = new Set(), next = 0;
        for (var loaded = 0; loaded < 3; loaded++) {
            if (!doc) doc = await this.page(number === 1 ? thread : thread + "page-" + number);
            last = Math.max(number, last, this.threadPages(doc, thread).last);
            for (var article of doc.select("article.message--post")) {
                var post = this.forumPost(article, number, posts.length + 1);
                if (!post || seen.has(post.id)) continue;
                seen.add(post.id);
                posts.push(post);
            }
            next = descending ? number - 1 : number + 1;
            if (next > last || next < 1) next = 0;
            // La 138 non ha un pulsante di continuazione su una pagina vuota.
            if (modern || posts.length || !next || !this.hasApi("forumPosts", 138) || loaded === 2) break;
            number = next;
            doc = null;
        }
        if (descending) posts.reverse();
        var continuation = !next ? "" : modern || !this.hasApi("forumPosts", 138)
            ? String(next) : "sc:" + (requested + 1) + ":" + next + ":" + last;
        return { posts: posts, page: modern ? number : requested, totalPages: last, pagesTotal: last,
            hasNextPage: !!next, cursor: continuation };
    }

    progressiveEnabled() {
        return !this.onTv() && this.hasApi("episodesAutoContinue", 139) &&
            this.hasApi("partialEpisodes", 139) && this.hasApi("episodeResume", 139) &&
            typeof mangayomi.episodeResume === "function";
    }

    // Il cursore contiene solo numeri, non titoli, cookie o link di riproduzione.
    // Gli intervalli mantengono i buchi quando il forum aggiunge altre pagine.
    threadCursor(thread, raw) {
        var id = this.forumId(thread);
        if (!raw) return { v: 1, t: id, u: "", last: 1, ranges: [] };
        var state;
        try { state = JSON.parse(raw); } catch (e) {}
        var invalid = new Error("Punto di ripresa della discussione non valido.");
        if (!state || state.v !== 1 || state.t !== id || !/^\d*$/.test(state.u) ||
            !Number.isInteger(state.last) || state.last < 1 || state.last > 9999999 ||
            !Array.isArray(state.ranges)) throw invalid;
        var end = 0;
        for (var r of state.ranges) {
            if (!Array.isArray(r) || r.length !== 2 || !Number.isInteger(r[0]) ||
                !Number.isInteger(r[1]) || r[0] <= end || r[0] > r[1] || r[1] > state.last) throw invalid;
            end = r[1];
        }
        return { v: 1, t: id, u: state.u, last: state.last, ranges: state.ranges };
    }

    markThreadPage(state, number) {
        var ranges = state.ranges.concat([[number, number]]);
        ranges.sort(function (a, b) { return a[0] - b[0]; });
        state.ranges = [];
        for (var r of ranges) {
            var prev = state.ranges[state.ranges.length - 1];
            if (prev && r[0] <= prev[1] + 1) prev[1] = Math.max(prev[1], r[1]);
            else state.ranges.push(r);
        }
    }

    unreadThreadPage(state) {
        var n = state.last;
        for (var i = state.ranges.length - 1; i >= 0; i--) {
            var range = state.ranges[i];
            if (range[1] < n) break;
            n = range[0] - 1;
        }
        return n;
    }

    refreshBatchKey(thread) {
        if (!this.hasApi("cache", 139) || !mangayomi.cache ||
            typeof mangayomi.cache.get !== "function" || typeof mangayomi.cache.remove !== "function" ||
            typeof mangayomi.cache.set !== "function") return "";
        return "simpcity:aggiorna:" + this.forumId(thread);
    }

    async getEpisodes(url, page, cursor) {
        // Sulla 138 e sulla TV resta valido l'elenco restituito da getDetail.
        if (!this.progressiveEnabled()) return null;
        var thread = this.threadPath(url);
        if (!thread) throw new Error("Indirizzo della discussione SimpCity non riconosciuto.");
        var opening = page == null || Number(page) === 1;
        if (!opening && !cursor) throw new Error("Aggiorna la scheda per riprendere il caricamento.");
        // Un aggiornamento della 139 può chiedere la stessa pagina una seconda
        // volta, da un nuovo contesto JS e senza il cursore che ha ricevuto la scheda.
        var key = opening && !cursor && this.refreshBatchKey(thread);
        if (key) {
            var pending = mangayomi.cache.get(key);
            if (pending) {
                mangayomi.cache.remove(key);
                return JSON.parse(pending);
            }
        }
        var state = this.threadCursor(thread, cursor);
        var target = opening ? state.last : this.unreadThreadPage(state);
        if (!target) return { episodes: [], hasNextPage: false, cursor: cursor,
            autoContinue: true, pagesDone: state.last, pagesTotal: state.last };
        var self = this, videos = [], other = [], info, hosts = [];
        async function read(number) {
            if (self.pausedUntil()) throw self.limitError();
            var doc = await self.page(number === 1 ? thread : thread + "page-" + number);
            var viewer = String(self._viewer || "");
            if (state.u && state.u !== viewer) {
                if (!opening || !viewer) throw new Error("L'account di SimpCity è cambiato. Aggiorna la scheda.");
                state.ranges = [];
            }
            state.u = viewer;
            var data = self.pageData(doc, number);
            if (opening && !info) {
                info = self.threadInfo(doc);
                info.cover = self.cardCover({ link: thread, imageUrl: info.cover });
                var pages = self.threadPages(doc, thread);
                state.last = Math.max(number, pages.last);
                // Primo passaggio dalla 138: recupera le pagine ancora valide dello
                // stesso visitatore. Gli album non espansi vanno invece completati.
                if (!cursor && number === 1 && viewer) {
                    var old = self.loadProgress(thread);
                    if (old && old.last <= state.last && self.samePosts(old.data[1], data)) {
                        for (var k of Object.keys(old.data)) {
                            var p = Number(k), saved = old.data[k];
                            if (!Number.isInteger(p) || p <= 1 || p >= old.last ||
                                saved.videos.some(function (v) { return v.player.album; })) continue;
                            for (var row of saved.videos) videos.push(row);
                            self.markThreadPage(state, p);
                        }
                    }
                }
            }
            // Una pagina composta solo da testo avanza, una pagina non leggibile no.
            for (var video of data.videos) videos.push(video);
            for (var value of data.other) if (other.indexOf(value) < 0) other.push(value);
            self.markThreadPage(state, number);
        }
        // All'apertura leggi il confine già noto e l'eventuale nuova ultima pagina.
        // A ogni continuazione si legge invece una sola pagina, la prima mancante.
        await read(target);
        if (opening && target < state.last) await read(state.last);
        var report = await this.expandAlbums(videos, {}, false);
        // In caso di errore conserva i video validi ma non dichiarare completata
        // la pagina: la 139 propone di riprenderla dallo stesso punto.
        var pageError = report.limited ? "Il servizio degli album ha limitato le richieste (429). Riprova più tardi."
            : report.failed ? "SimpCity: lettura incompleta degli album. Riprova questa pagina." : "";
        for (var item of report.videos) {
            if (hosts.indexOf(item.player.name) < 0) hosts.push(item.player.name);
        }
        if (opening && !pageError) await this.updatePreviews(report.videos);
        var chapters = this.chaptersFor(report.videos, info && info.cover || "", true);
        var done = 0;
        for (var range of state.ranges) done += range[1] - range[0] + 1;
        var more = done < state.last;
        var next = JSON.stringify(state);
        var result = {
            episodes: chapters, hasNextPage: more, cursor: next, partial: more,
            pagesDone: done, pagesTotal: state.last, oldestFirst: this.oldestFirst(),
            autoContinue: true, nextDelayMs: done >= 40 ? 6000 : 5000,
        };
        if (pageError) result.pageError = pageError;
        if (opening) {
            // Senza stato in ingresso non conosciamo le pagine già lette. Il campo
            // cursor basta alla prima apertura; non si deve azzerare un salvataggio
            // esistente con resumeCursor se la seconda chiamata usa un altro motore.
            if (cursor) result.resumeCursor = next;
            var labels = info.genre.slice(), lines = [];
            for (var name of hosts) if (labels.indexOf(name) < 0) labels.push(name);
            if (info.section) lines.push(info.section);
            if (report.missing) lines.push("Album non più disponibili: " + report.missing + ".");
            if (other.length) lines.push("Alcuni link o album non sono gestiti: " + other.join(", ") + ".");
            if (!chapters.length && !more && !cursor) lines.push("Nessun video riconosciuto nei messaggi visibili con questo account.");
            result.header = { name: info.name, link: thread, imageUrl: info.cover || undefined,
                description: lines.join("\n") || "Discussione SimpCity", genre: labels, status: 0,
                hasDiscussion: this.discussionEnabled() };
        }
        return result;
    }

    async progressiveThread(url) {
        var cursor = mangayomi.episodeResume(url);
        var key = this.refreshBatchKey(this.threadPath(url));
        // Una vera riapertura deve sempre controllare le novità sul sito.
        if (key) mangayomi.cache.remove(key);
        var first = await this.getEpisodes(url, 1, cursor);
        var detail = first.header;
        delete first.header;
        if (key && cursor) {
            // Una sola consegna, solo in memoria e per meno della pausa fra pagine.
            var batch = JSON.stringify(first);
            if (batch.length < 512 * 1024) mangayomi.cache.set(key, batch, 3500);
        }
        detail.episodePage = first;
        return detail;
    }

    async getDetail(url) {
        var thread = this.threadPath(url);
        if (!thread) throw new Error("Indirizzo della discussione SimpCity non riconosciuto.");
        if (this._details[thread]) return this._details[thread];
        var task = this.progressiveEnabled() ? this.progressiveThread(url) : this.openThread(thread);
        this._details[thread] = task;
        try { return await task; } finally {
            if (this._details[thread] === task) delete this._details[thread];
        }
    }

    async openThread(thread) {
        var old = this.recentThread(thread);
        var pause = this.pausedUntil();
        if (old && (pause || this.recentlyChecked(old, Date.now()))) {
            return this.presentThread(old, true, !!pause);
        }
        if (pause) throw this.limitError();
        var doc;
        try {
            doc = await this.page(thread);
        } catch (e) {
            if (old && e.status === 429) return this.presentThread(old, true, true);
            throw e;
        }
        var info = this.threadInfo(doc);
        var current = await this.readThread(thread, doc, this.threadPages(doc, thread));
        current.info = info;
        this.rememberImage(this._covers, thread, info.cover);
        this.saveProgress(current);
        return this.presentThread(current, !!current.limited, !!current.limited);
    }

    async presentThread(current, offline, limited) {
        var info = current.info;
        var cover = info.cover || this._covers[current.path] || "";
        var videos = [], other = [], hosts = [];
        var numbered = Object.keys(current.data).map(Number).sort(function (a, b) { return b - a; });
        for (var p of numbered) {
            var page = current.data[p];
            for (var video of page.videos) videos.push(video);
            for (var host of page.other) {
                if (other.indexOf(host) < 0) other.push(host);
            }
        }
        var report = await this.expandAlbums(videos, current.albums, offline);
        for (var item of report.videos) {
            if (hosts.indexOf(item.player.name) < 0) hosts.push(item.player.name);
        }
        if (!offline && !current.recent) await this.updatePreviews(report.videos);
        var chapters = this.chaptersFor(report.videos, cover);
        var lines = [], compact = this.hasApi("episodes");
        if (info.section && !compact) lines.push(info.section);
        lines.push(compact ? chapters.length + " video · " + current.count + "/" + current.last + " pagine"
            : chapters.length + " video riconosciuti · Pagine lette: " + current.count + " di " + current.last);
        if (limited) lines.push(this.limitError().message);
        if (current.errors.length) lines.push("Pagine non aggiornate: " + current.errors.join(", ") + ".");
        if (!current.complete && !limited) {
            var lastBatch = Math.max(current.checked || 0, this._lastBatch || 0, Number(this.readStore(BATCH_KEY)) || 0);
            var seconds = Math.ceil((lastBatch + BATCH_INTERVAL - Date.now()) / 1000);
            if (seconds > 0 && seconds <= BATCH_INTERVAL / 1000) {
                lines.push("Elenco parziale. Aggiorna la scheda tra " + seconds + " s per continuare.");
            } else {
                lines.push("Elenco parziale. Aggiorna la scheda per continuare.");
            }
        }
        if (chapters.length && !compact) {
            var latest = Math.max(Number(chapters[0].dateUpload) || 0, Number(chapters[chapters.length - 1].dateUpload) || 0);
            if (latest) lines.push("Video più recente: " + this.dateLabel(latest / 1000));
            lines.push("Lettori: " + hosts.join(", "));
        } else if (!chapters.length && current.complete && !report.failed && !report.deferred) {
            lines.push("Nessun video riconosciuto nei messaggi visibili con questo account.");
        }
        if (report.read && !compact) lines.push("Album letti: " + report.read + ".");
        if (report.missing) lines.push("Album non più disponibili: " + report.missing + ".");
        if (report.failed) lines.push("Album non letti o incompleti: " + report.failed + ".");
        if (report.deferred) lines.push("Album da leggere al prossimo aggiornamento: " + report.deferred + ".");
        if (report.limited) lines.push("Il servizio degli album ha limitato le richieste. Riprova più tardi.");
        if (other.length) lines.push("Alcuni link o album non sono gestiti: " + other.join(", ") + ".");
        var labels = info.genre.slice();
        for (var name of hosts) {
            if (labels.indexOf(name) < 0) labels.push(name);
        }
        var detail = {
            name: info.name, link: current.path, imageUrl: cover || undefined,
            description: lines.join("\n"), genre: labels, status: 0, chapters: chapters,
        };
        if (this.discussionEnabled()) detail.hasDiscussion = true;
        return detail;
    }

    // Si memorizza l'indirizzo del lettore, mai il collegamento temporaneo del CDN.
    // Un file visibile nel messaggio non è un iframe da interrogare. Non
    // aprire servizi di conferma, link di login o indirizzi locali come video.
    directClip(value) {
        const url = String(value || "").trim().replace(/&amp;/g, "&");
        const file = /^https:\/\/((?:[a-z\d-]+\.)+[a-z]{2,})\/(?:[^\s\\?#]*\/)?[^\s\\/?#]+\.(mp4|webm|m4v|m3u8)$/i.exec(url);
        if (!file || url.length > 2048 || /[<>"\x00-\x20]|%(?:2f|5c|0d|0a)|\/(?:\.|%2e){1,2}\//i.test(url)) return null;
        const host = file[1].toLowerCase();
        if (/(?:^|\.)(?:localhost|local|internal|home|lan|arpa|onion)$/.test(host)) return null;
        if (/(?:^|\.)(?:simpcity\.cr|socialmediagirls\.com)$/.test(host)) return null;
        // I link ai lettori restano di competenza del relativo servizio.
        if (/(?:^|\.)(?:bunkr|filester|gofile|turbo|cyberdrop|pixeldrain)\.[a-z]+$/.test(host)) return null;
        const kind = file[2].toLowerCase();
        const name = kind === "m3u8" ? "HLS" : kind.toUpperCase();
        return { url, key: "file:" + url, name, direct: true };
    }

    async directStreams(clip) {
        // Le richieste di riproduzione esterne non ereditano l'account del forum.
        const headers = { "User-Agent": UA };
        const stream = (url, quality) => ({ url, originalUrl: clip.url, quality, headers });
        if (clip.name !== "HLS") return [stream(clip.url, clip.name + " · Originale")];
        const response = await this.client.get(clip.url, headers);
        if (!response || response.statusCode !== 200) {
            const status = response && response.statusCode;
            throw new Error("Playlist HLS non disponibile" + (status ? " (HTTP " + status + ")" : "") + ".");
        }
        const body = String(response.body || "").trim();
        if (!/^#EXTM3U(?:\s|$)/.test(body)) throw new Error("Il collegamento non restituisce una playlist HLS.");
        // Non separare le tracce audio o i sottotitoli dalla playlist originale.
        if (/^#EXT-X-MEDIA:/m.test(body)) return [stream(clip.url, "HLS · Automatica")];
        if (!/^#EXT-X-STREAM-INF:/m.test(body)) {
            if (/^#EXTINF:/m.test(body)) return [stream(clip.url, "HLS · Originale")];
            throw new Error("La playlist HLS non contiene filmati.");
        }
        const variants = new Map();
        const lines = body.split(/\r?\n/).map(row => row.trim());
        const origin = clip.url.split("/").slice(0, 3).join("/");
        const directory = clip.url.slice(0, clip.url.lastIndexOf("/") + 1);
        for (let n = 0; n + 1 < lines.length; n++) {
            if (!lines[n].startsWith("#EXT-X-STREAM-INF:")) continue;
            const height = Number((/\bRESOLUTION=\d+x(\d+)/i.exec(lines[n]) || [])[1]) || 0;
            const rate = Number((/[:,]BANDWIDTH=(\d+)/i.exec(lines[n]) || [])[1]) || 0;
            const raw = lines[n + 1];
            if (!raw || raw.startsWith("#") || raw.startsWith("//")) continue;
            const url = /^https:\/\//i.test(raw) ? raw : raw[0] === "/" ? origin + raw : directory + raw;
            const item = this.directClip(url);
            if (!item || item.name !== "HLS") continue;
            variants.set(url, { url, height, rate });
        }
        // Se il server usa URL relativi complessi, il lettore HLS nativo
        // gestisce direttamente la master senza riscrivere gli indirizzi.
        if (!variants.size) return [stream(clip.url, "HLS · Automatica")];
        return Array.from(variants.values()).sort((a, b) => b.height - a.height || b.rate - a.rate)
            .map(row => stream(row.url, row.height ? row.height + "p" : "HLS"));
    }

    player(value) {
        var url = String(value || "").trim().replace(/&amp;/g, "&");
        if (url.indexOf(BASE + "https://") === 0) url = url.slice(BASE.length);
        if (url.indexOf(BASE + "/https://") === 0) url = url.slice(BASE.length + 1);
        var link = url.split("#")[0].split("?")[0].replace(/\/+$/, "");
        var path = link.match(/^https:\/\/([a-z0-9.]+)\/([a-z]+)\/([\w.%-]+)$/i);
        if (!path || /^(?:\.|%2e){1,2}$/i.test(path[3]) || /%2f|%5c/i.test(path[3])) return this.directClip(url);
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
        } else if ((host === "gofile.io" || host === "www.gofile.io") && kind === "d" && /^[a-z0-9][\w-]{0,127}$/i.test(id) &&
                   this.discussionEnabled() && this.hasApi("forumFolders", 140)) {
            name = "Gofile";
            host = "gofile.io";
        } else if (host === "pixeldrain.com" && /^[ul]$/.test(kind) && /^[a-z0-9]{1,128}$/i.test(id) &&
                   this.discussionEnabled() && this.hasApi("forumMedia", 141) && this.hasApi("forumFolders", 140)) {
            name = "Pixeldrain";
        } else if (host === "turbo.cr" && /^(?:embed|v|d)$/.test(kind) && /^[\w-]+$/.test(id)) {
            name = "Turbo";
            kind = "embed";
        } else if (host === "cyberdrop.cr" && /^[ef]$/.test(kind) && /^[\w.-]+$/.test(id)) {
            name = "Cyberdrop";
            kind = "e";
        } else {
            return this.directClip(url);
        }
        var origin = "https://" + host;
        return {
            name: name, origin: origin, url: origin + "/" + kind + "/" + id,
            album: album, folder: name === "Gofile" || name === "Pixeldrain", key: name + ":" + kind + ":" + id,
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
        var known = this.attachmentLabel(player, player.url) || this.previewDetails(player).attachment;
        if (known) throw new Error(known + ": questo file non è un video.");
        var slug = player.url.split("/").pop();
        var data = await this.external(player, player.origin + "/v2/api/public/view", { file_slug: slug });
        var label = this.attachmentLabel(player, data && data.file);
        if (label) {
            this.storePreview(player, { attachment: label });
            throw new Error(label + ": questo file non è un video.");
        }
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
        if (player && player.direct) return this.directStreams(player);
        if (!player) throw new Error("Lettore di SimpCity non riconosciuto.");
        if (player.folder) throw new Error("Apri la cartella con l’estensione Gofile e scegli un video.");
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
                name: this.hasApi("filtersOnLists", 135) ? "Per altre categorie scegli Altre sezioni, poi Sezione."
                    : "Senza testo, Home mostra l'ultima discussione di ogni sezione attiva. Per le altre categorie seleziona Altre sezioni e poi Sezione.",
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
                name: this.hasApi("filtersOnLists", 135) ? "Per i tag del forum cerca #tag."
                    : "Ordine e periodo della sezione si applicano senza testo. Per i tag di tutto il forum cerca #tag o scegli Tag esatto.",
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
        return [{
            key: ORDER_KEY,
            listPreference: {
                title: "Ordine degli episodi",
                summary: "Per gli album si usa la data del video, se disponibile. Per i link singoli si usa il messaggio.",
                valueIndex: 0,
                entries: ["Più recenti prima", "Più vecchi prima"],
                entryValues: ["newest", "oldest"],
            },
        }];
    }
}
