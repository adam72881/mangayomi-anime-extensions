const mangayomiSources = [
    {
        "name": "PandaTV",
        "lang": "ko",
        "baseUrl": "https://www.pandalive.co.kr",
        "apiUrl": "https://api.pandalive.co.kr",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=pandalive.co.kr",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.0.6",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/pandatv.js",
    },
];

// Dirette di PandaTV (pandalive.co.kr). API pubbliche del sito, controllate dal vivo:
//   elenco   POST /v1/live          orderBy, onlyNewBj, onlyRealTimeYN, limit, offset
//   profilo  POST /v1/member/bj     userId = id del BJ (quello nell'indirizzo /play/…)
//   diretta  POST /v1/live/play     action=watch e userId = idx numerico del profilo
//   categorie GET /v1/config/app    categoryNew (codice e nome usati dal sito)
// L'elenco non filtra per parola né per categoria: la categoria sta su ogni diretta
// e la ricerca si fa su quell'elenco. Non si mandano cookie, password né token di
// verifica. 19+, fan, pagamento e password restano chiuse.
const SITE = "https://www.pandalive.co.kr";
const API = "https://api.pandalive.co.kr";
const PER_PAGE = 24;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// Stessi termini di rule34tv.js. Il controllo non si disattiva.
// «loli» dentro «hololive» non conta: si guarda la parola intera.
// «childhood friend», «child-bearing» e il cognome «Young» non sono questo elenco.
// In più le stesse parole in coreano: il sito è in coreano e quella lista non le ha.
var CJK_MINOR = /未成年/;
var HANGUL_MINOR = /미성년/;
var WORD_MINOR = /\b(underage|toddlers?|infants?|pre-?teens?|jailbait|minors?)\b/i;

// Categorie pubblicate dal sito in categoryNew. «Tutte» non è un codice.
var CATEGORIES = [
    ["", "Tutte"],
    ["ind", "Personali"],
    ["music", "Musica"],
    ["game", "Giochi"],
    ["sports", "Sport"],
    ["etc", "Altro"],
    ["talk", "Talk"],
    ["eat", "Mangiate"],
    ["edu", "Istruzione"],
    ["shop", "Shopping"],
    ["adt", "Adulti"],
];

// Ordini della pagina LIVE del sito, con gli stessi parametri.
// user = 시청순 (spettatori), hot = 인기순, new = 최신순,
// liveplus = LIVE+ (onlyRealTimeYN), newbj = NEW BJ.
var SORTS = [
    ["user", "Più spettatori"],
    ["hot", "In evidenza del sito"],
    ["new", "Più recenti"],
    ["liveplus", "LIVE+ (senza ritardo)"],
    ["newbj", "NEW BJ"],
];

function hasMinorMark(text) {
    var raw = String(text || "");
    if (!raw) return false;
    if (CJK_MINOR.test(raw) || HANGUL_MINOR.test(raw)) return true;
    var s = raw.toLowerCase().replace(/[_\-./]+/g, " ").replace(/\s+/g, " ").trim();
    s = s.replace(/\bchild\s+bearing\b/g, " ");
    return WORD_MINOR.test(s);
}

function categoryName(code) {
    var key = String(code || "");
    if (key === "all") return "Tutte";
    for (var i = 0; i < CATEGORIES.length; i++) {
        if (CATEGORIES[i][0] === key) return CATEGORIES[i][1];
    }
    return key || "Altro";
}

function sortParams(sort) {
    if (sort === "liveplus") return { orderBy: "hot", onlyNewBj: "N", onlyRealTimeYN: "Y" };
    if (sort === "newbj") return { orderBy: "user", onlyNewBj: "Y", onlyRealTimeYN: "N" };
    if (sort === "hot") return { orderBy: "hot", onlyNewBj: "N", onlyRealTimeYN: "N" };
    if (sort === "new") return { orderBy: "new", onlyNewBj: "N", onlyRealTimeYN: "N" };
    return { orderBy: "user", onlyNewBj: "N", onlyRealTimeYN: "N" };
}

function formBody(fields) {
    var parts = [];
    var keys = Object.keys(fields || {});
    for (var i = 0; i < keys.length; i++) {
        var value = fields[keys[i]];
        if (value === undefined || value === null) continue;
        parts.push(encodeURIComponent(keys[i]) + "=" + encodeURIComponent(String(value)));
    }
    return parts.join("&");
}

function userFrom(text) {
    var s = String(text || "").trim();
    var m = s.match(/pandalive\.co\.kr\/(?:[a-z]{2}\/)?(?:live\/)?(?:play|channel)(?:\/u)?\/([A-Za-z0-9_]+)/i);
    if (m) return m[1];
    m = s.match(/^(?:\/)?(?:live\/)?(?:play|channel)(?:\/u)?\/([A-Za-z0-9_]+)\/?$/i);
    if (m) return m[1];
    return "";
}

// 19+, password, solo fan, a pagamento. La categoria «Adulti» da sola no:
// il sito la mette anche su dirette segnate free e non adulte.
function lockedReason(item) {
    if (!item) return "";
    if (item.isAdult === true) return "19+";
    if (item.isPw === true) return "password";
    var type = String(item.type || "");
    if (type && type !== "free") return type === "fan" ? "solo fan" : "a pagamento";
    return "";
}

function lockedMessage(reason, nick) {
    var who = nick ? ("«" + nick + "»") : "Questa diretta";
    if (reason === "19+") return who + " è una diretta 19+. PandaTV la apre solo con un account e la verifica dell'identità coreana. Non la sblocchiamo.";
    if (reason === "password") return who + " è protetta da password. Non la apriamo.";
    if (reason === "solo fan") return who + " è solo per i fan di questo BJ. Non la sblocchiamo.";
    if (reason === "login") return who + " chiede l'accesso. Il sito blocca il login dall'estero, e un accesso salvato non apre le dirette 19+, fan o a pagamento. Non lo aggiriamo.";
    return who + " è a pagamento. Non la sblocchiamo.";
}

function gateOf(data) {
    var media = (data && data.media) || {};
    var fromMedia = lockedReason(media);
    if (fromMedia) return fromMedia;
    var code = data && data.errorData && data.errorData.code;
    if (code === "needAdult") return "19+";
    if (code === "needPw" || code === "wrongPw") return "password";
    if (code === "needCoinPurchase" || code === "needUnlimitItem") return "a pagamento";
    if (code === "needLogin") return "login";
    return "";
}

function isOffline(data) {
    if (!data) return false;
    var code = data.errorData && data.errorData.code;
    if (code === "castEnd") return true;
    if (/종료된 방송/.test(String(data.message || ""))) return true;
    if (data.media && data.media.isLive === false) return true;
    return false;
}

function isBlocked(data) {
    return !!(data && data.errorData && data.errorData.code === "block");
}

function playlistUrl(data) {
    var list = (data && data.PlayList) || {};
    var found = [];
    var keys = ["hls", "hls2", "hls3"];
    for (var i = 0; i < keys.length; i++) {
        var arr = list[keys[i]];
        if (arr && arr.length && arr[0] && arr[0].url) found.push(String(arr[0].url));
    }
    for (var j = 0; j < found.length; j++) {
        if (/^https:\/\//i.test(found[j])) return found[j];
    }
    return found.length ? found[0] : "";
}

function absMedia(base, rel) {
    var ref = String(rel || "").trim();
    if (!ref) return "";
    if (/^https?:\/\//i.test(ref)) return ref;
    if (ref.indexOf("//") === 0) return "https:" + ref;
    var origin = (String(base || "").match(/^https?:\/\/[^\/?#]+/i) || [""])[0];
    if (ref.charAt(0) === "/") return origin + ref;
    var dir = String(base || "").split("?")[0];
    var cut = dir.lastIndexOf("/");
    return dir.substring(0, cut + 1) + ref;
}

// Qualità del master HLS, dalla più alta. Niente voce «Auto»:
// il master si legge solo per conoscere gli indirizzi.
function playlistVariants(master, src) {
    var text = String(master || "");
    var audios = {};
    var am = /#EXT-X-MEDIA:([^\n]*TYPE=AUDIO[^\n]*)/g;
    var a;
    while ((a = am.exec(text)) !== null) {
        var group = (a[1].match(/GROUP-ID="([^"]+)"/) || ["", ""])[1];
        var uri = (a[1].match(/URI="([^"]+)"/) || ["", ""])[1];
        if (group && uri && !audios[group]) audios[group] = absMedia(src, uri);
    }
    var lines = text.split(/\r?\n/);
    var out = [];
    for (var i = 0; i < lines.length; i++) {
        if (lines[i].indexOf("#EXT-X-STREAM-INF:") !== 0) continue;
        var info = lines[i];
        var next = (lines[i + 1] || "").trim();
        if (!next || next.charAt(0) === "#") continue;
        var res = info.match(/RESOLUTION=\d+x(\d+)/);
        var groupId = (info.match(/AUDIO="([^"]+)"/) || ["", ""])[1];
        out.push({
            height: res ? parseInt(res[1], 10) : 0,
            fps: parseFloat((info.match(/FRAME-RATE=([\d.]+)/) || ["", "0"])[1]) || 0,
            bandwidth: parseInt((info.match(/BANDWIDTH=(\d+)/) || ["", "0"])[1], 10) || 0,
            url: absMedia(src, next),
            audio: audios[groupId] || "",
        });
    }
    out.sort(function (x, y) {
        return y.height - x.height || y.fps - x.fps || y.bandwidth - x.bandwidth;
    });
    return out;
}

function qualityLabel(item) {
    if (!item || !item.height) return "Massima";
    return item.height + "p" + (item.fps >= 50 ? "60" : "");
}

function minorItem(item) {
    if (!item) return false;
    return hasMinorMark(item.title) || hasMinorMark(item.userNick) || hasMinorMark(item.userId) || hasMinorMark(categoryName(item.category));
}

function cardOf(item) {
    var nick = String(item.userNick || item.userId || "").trim();
    var title = String(item.title || "").trim() || nick || "Diretta";
    var viewers = item.user == null ? "0" : String(item.user);
    var bits = [title, nick, viewers + " spettatori", categoryName(item.category)];
    if (item.liveType === "rec" || item.onAirType === "rec") bits.push("registrazione");
    var reason = lockedReason(item);
    if (reason) bits.push("non apribile (" + reason + ")");
    return {
        name: bits.filter(function (x) { return x; }).join(" · "),
        imageUrl: item.ivsThumbnail || item.thumbUrl || item.userImg || "",
        link: "/play/" + item.userId,
    };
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

    // Miniature: il CDN le dà anche senza Cookie, Referer e User-Agent.
    getHeaders(url) {
        return { "User-Agent": UA };
    }

    onTv() {
        try { return typeof Mly !== "undefined" && !!(Mly && Mly.runtime); } catch (e) { return false; }
    }

    apiHeaders(referer) {
        return {
            "Accept": "application/json, text/plain, */*",
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            "Origin": SITE,
            "Referer": referer || (SITE + "/"),
            "User-Agent": UA,
        };
    }

    playHeaders(userId) {
        return {
            "Accept": "*/*",
            "Origin": SITE,
            "Referer": SITE + "/play/" + userId + "/",
            "User-Agent": UA,
        };
    }

    async apiPost(path, fields, referer) {
        var res;
        try {
            res = await this.client.post(API + path, this.apiHeaders(referer), formBody(fields));
        } catch (e) {
            throw new Error("PandaTV non risponde (problema di connessione). Controlla la rete e tocca Riprova.");
        }
        var text = String((res && res.body) || "");
        var status = res && res.statusCode ? res.statusCode : 0;
        if (status === 444) throw new Error("PandaTV ha chiuso la connessione. Tocca Riprova.");
        var data = null;
        try { data = JSON.parse(text); } catch (e) { data = null; }
        if (!data || typeof data !== "object") {
            if (status >= 400) throw new Error("PandaTV ha risposto con errore " + status + ". Tocca Riprova.");
            throw new Error("PandaTV ha risposto con una pagina invece che con i dati. Tocca Riprova.");
        }
        if (status === 429 || /너무 많은 요청/.test(String(data.message || ""))) {
            throw new Error("PandaTV ha ricevuto troppe richieste. Aspetta un momento e tocca Riprova.");
        }
        return data;
    }

    async getText(url, headers) {
        try {
            var res = await this.client.get(url, headers || { "Accept": "*/*" });
            return { status: res && res.statusCode ? res.statusCode : 0, body: String((res && res.body) || "") };
        } catch (e) {
            return { status: 0, body: "" };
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

    // L'elenco intero sta intorno ai duecento: si prende tutto e si pagina dopo,
    // così categoria, minori e dirette chiuse non lasciano pagine vuote.
    // Per venti secondi si riusa, così scorrere le pagine non rifà le richieste.
    // Con «enough» la prima risposta basta se contiene già una pagina intera: il server
    // è lontano e ogni richiesta in più costa quasi mezzo secondo.
    async fetchLives(sort, enough) {
        var key = sort || "user";
        var now = Date.now();
        var saved = this.savedLives(key);
        if (saved) return saved;
        var params = sortParams(key);
        var self = this;
        var load = async function (offset) {
            var data = await self.apiPost("/v1/live", {
                orderBy: params.orderBy,
                onlyNewBj: params.onlyNewBj,
                onlyRealTimeYN: params.onlyRealTimeYN,
                limit: "100",
                offset: String(offset),
            }, SITE + "/live");
            if (data.result === false) {
                throw new Error(data.message ? String(data.message) : "PandaTV non ha dato l'elenco. Tocca Riprova.");
            }
            return data;
        };
        var first = await load(0);
        var step = (first.list || []).length;
        var total = first.page && first.page.total != null ? first.page.total : step;
        var partial = enough && step >= 100 && enough((first.list || []).filter(function (it) { return it && !it.listUp; }));
        var offsets = [];
        // Le pagine dopo la prima si chiedono insieme, non una dopo l'altra.
        for (var offset = step; !partial && step >= 100 && offset < total && offset < 2000; offset += step) offsets.push(offset);
        var answers = [first].concat(await Promise.all(offsets.map(load)));
        var out = [];
        var seen = {};
        answers.forEach(function (data) {
            (data.list || []).forEach(function (item) {
                var id = item && item.userId;
                if (!id || seen[id]) return;
                seen[id] = true;
                out.push(item);
            });
        });
        // Il sito incolla in cima chi ha pagato «listUp», anche con pochi
        // spettatori. Popolari e Recenti seguono l'ordine vero; quel riquadro
        // resta in fondo, non scompare.
        var organic = [];
        var pin = [];
        for (var j = 0; j < out.length; j++) {
            if (out[j].listUp) pin.push(out[j]);
            else organic.push(out[j]);
        }
        out = organic.concat(pin);
        this.keepLives(key, now, out, partial);
        out.partial = !!partial;
        return out;
    }

    // L'app usa un motore nuovo a ogni passo: senza la sua memoria, scorrere le pagine e
    // aprire una scheda rifacevano tutte le richieste. Si conservano solo i campi usati.
    keepLives(key, now, list, partial) {
        var rows = list.map(function (it) {
            var slim = {};
            ["userId", "userIdx", "userNick", "title", "category", "isAdult", "isPw", "type", "user", "sizeHeight", "isLive",
                "onAirType", "liveType", "newBjYN", "latencyMode", "listUp", "ivsThumbnail", "thumbUrl", "userImg"].forEach(function (name) {
                if (it[name] !== undefined && it[name] !== null && it[name] !== "") slim[name] = it[name];
            });
            return slim;
        });
        var entry = { at: now, list: rows, partial: !!partial };
        this._lives = this._lives || {};
        this._lives[key] = entry;
        if (this.hasApi("cache")) {
            try { mangayomi.cache.set("lives:" + key, JSON.stringify(entry), 120000); } catch (e) {}
        }
    }

    livesEntry(key) {
        this._lives = this._lives || {};
        if (!this._lives[key] && this.hasApi("cache")) {
            try { this._lives[key] = JSON.parse(mangayomi.cache.get("lives:" + key) || "null"); } catch (e) {}
        }
        return this._lives[key] || null;
    }

    savedLives(key) {
        var entry = this.livesEntry(key);
        return entry && !entry.partial && Date.now() - entry.at < 20000 ? entry.list : null;
    }

    cached(userId) {
        var self = this, best = null;
        ["user", "new", "hot", "liveplus", "newbj"].forEach(function (key) {
            var entry = self.livesEntry(key);
            if (!entry || Date.now() - entry.at > 120000 || best && best.at >= entry.at) return;
            var row = entry.list.filter(function (it) { return it.userId === userId; })[0];
            if (row) best = { at: entry.at, row: row };
        });
        return best && best.row;
    }

    // Il sito impiega oltre un secondo: aprendo il video si riusano nome e numero del
    // canale letti dalla scheda. Lo stato della diretta si chiede sempre di nuovo.
    async bj(userId) {
        var key = "bj:" + String(userId).toLowerCase(), known = null;
        if (this.hasApi("cache")) {
            try { known = JSON.parse(mangayomi.cache.get(key) || "null"); } catch (e) {}
            if (known && known.idx) return known;
        }
        var data = await this.apiPost("/v1/member/bj", { userId: userId }, SITE + "/play/" + userId);
        if (!data || data.result === false || !data.bjInfo || !data.bjInfo.idx) return null;
        var info = data.bjInfo;
        if (this.hasApi("cache")) {
            try {
                mangayomi.cache.set(key, JSON.stringify({
                    idx: info.idx, nick: info.nick, channelTitle: info.channelTitle,
                    channelDesc: info.channelDesc, thumbUrl: info.thumbUrl,
                }), 300000);
            } catch (e) {}
        }
        return info;
    }

    // idx è quello che il player del sito manda a /v1/live/play. Se il sito
    // risponde che quell'id non c'è, si riprova con l'id dell'indirizzo.
    // Non si riprova se la risposta è un divieto (19+, password, fan, IP).
    async play(userId, idx) {
        var data = await this.apiPost("/v1/live/play", { action: "watch", userId: String(idx || userId) }, SITE + "/play/" + userId);
        var code = data && data.errorData && data.errorData.code;
        var missing = data && data.result === false && !code && /유저 정보/.test(String(data.message || ""));
        if (missing && idx && String(idx) !== String(userId)) {
            data = await this.apiPost("/v1/live/play", { action: "watch", userId: String(userId) }, SITE + "/play/" + userId);
        }
        return data || {};
    }

    page(items, page) {
        var n = page > 0 ? page : 1;
        var start = (n - 1) * PER_PAGE;
        var slice = items.slice(start, start + PER_PAGE);
        return {
            list: slice.map(cardOf),
            hasNextPage: start + PER_PAGE < items.length,
        };
    }

    openable(items, category) {
        return items.filter(function (it) {
            if (!it || !it.userId || minorItem(it) || lockedReason(it)) return false;
            if (category && it.category !== category) return false;
            return true;
        });
    }

    async getPopular(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        return this.firstRows("user", page);
    }

    // La pagina 1 si apre con la prima risposta del sito; le altre usano l'elenco intero.
    async firstRows(sort, page) {
        var self = this;
        var lives = await this.fetchLives(sort, page > 1 ? null : function (rows) {
            return self.openable(rows, "").length >= PER_PAGE;
        });
        var result = this.page(this.openable(lives, ""), page);
        if (lives.partial) result.hasNextPage = true;
        return result;
    }

    async getLatestUpdates(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        return this.firstRows("new", page);
    }

    async channelResult(userId) {
        if (hasMinorMark(userId)) {
            throw new Error("Questa pagina è esclusa: il nome indica minori o un aspetto infantile.");
        }
        var info = await this.bj(userId);
        if (!info) throw new Error("Questo BJ non esiste su PandaTV («" + userId + "»).");
        var nick = String(info.nick || userId).trim();
        if (hasMinorMark(nick)) {
            throw new Error("Questa pagina è esclusa: il nome indica minori o un aspetto infantile.");
        }
        var known = this.cached(userId);
        if (known) return { list: [cardOf(known)], hasNextPage: false };
        return {
            list: [{
                name: nick + " · canale",
                imageUrl: info.thumbUrl || "",
                link: "/play/" + userId,
            }],
            hasNextPage: false,
        };
    }

    async search(query, page, filters) {
        var text = String(query || "").trim();
        if (hasMinorMark(text)) {
            throw new Error("Ricerca rifiutata: il termine indica minori o un aspetto infantile.");
        }
        var fromLink = userFrom(text);
        if (fromLink) return this.channelResult(fromLink);
        var sort = this.pick(filters, "Ordine", "user");
        var category = this.pick(filters, "Categoria", "");
        var lives = await this.fetchLives(sort);
        if (text) {
            var qExact = text.toLowerCase();
            var exact = lives.filter(function (it) {
                var nick = String(it.userNick || "").trim();
                var id = String(it.userId || "").trim();
                return nick === text || nick.toLowerCase() === qExact || id.toLowerCase() === qExact;
            });
            if (exact.length) {
                if (exact.every(minorItem)) {
                    throw new Error("Questa pagina è esclusa: il nome indica minori o un aspetto infantile.");
                }
                return this.page(exact.filter(function (it) { return !minorItem(it); }), page);
            }
        }
        var list = this.openable(lives, category);
        if (text) {
            var q = text.toLowerCase();
            list = list.filter(function (it) {
                var title = String(it.title || "").toLowerCase();
                var nick = String(it.userNick || "").toLowerCase();
                var id = String(it.userId || "").toLowerCase();
                return title.indexOf(q) >= 0 || nick.indexOf(q) >= 0 || id.indexOf(q) >= 0;
            });
        }
        if (!list.length && category === "adt") {
            var adultLocked = lives.some(function (it) { return it.category === "adt" && lockedReason(it); });
            if (adultLocked) {
                throw new Error("Le dirette 19+ della categoria Adulti non si aprono: servono un account e la verifica dell'identità coreana. Non le sblocchiamo.");
            }
        }
        if (!list.length && text && /^[A-Za-z0-9_]{2,32}$/.test(text)) {
            var info = await this.bj(text);
            if (info) return this.channelResult(text);
        }
        return this.page(list, page);
    }

    async loadRoom(userId) {
        if (!userId) throw new Error("Link di PandaTV non riconosciuto.");
        if (hasMinorMark(userId)) {
            throw new Error("Questa diretta è esclusa: titolo o tag indicano minori.");
        }
        var known = this.cached(userId);
        var locked = known && lockedReason(known);
        // L'elenco dice già il numero del canale: dati del BJ e diretta si chiedono insieme.
        var early = known && known.userIdx && !locked ? this.play(userId, known.userIdx) : null;
        if (early) early.catch(function () {});
        var info = await this.bj(userId);
        if (!info) throw new Error("Questo BJ non esiste su PandaTV («" + userId + "»).");
        var nick = String(info.nick || userId).trim();
        if (hasMinorMark(nick)) {
            throw new Error("Questa diretta è esclusa: titolo o tag indicano minori.");
        }
        var play = null;
        if (locked) {
            play = { media: known, result: false };
        } else {
            play = await (early && String(known.userIdx) === String(info.idx) ? early : this.play(userId, info.idx));
        }
        var media = (play && play.media) || known || {};
        var title = String(media.title || info.channelTitle || nick).trim();
        if (minorItem({ title: title, userNick: nick, userId: userId, category: media.category })) {
            throw new Error("Questa diretta è esclusa: titolo o tag indicano minori.");
        }
        return { userId: userId, info: info, play: play, media: media, nick: nick, title: title, known: known };
    }

    async getDetail(url) {
        var userId = userFrom(url) || String(url || "").replace(/^\/+|\/+$/g, "");
        var room = await this.loadRoom(userId);
        var media = room.media || {};
        var play = room.play || {};
        var reason = gateOf(play) || lockedReason(media) || lockedReason(room.known);
        var blocked = isBlocked(play);
        var offline = !blocked && !reason && isOffline(play);
        if (!offline && !reason && !blocked && play.result === true && media.isLive !== true && !playlistUrl(play)) offline = true;
        var native = this.hasApi("episodes");
        // Un tipo esplicito della risposta corrente prevale sulla vecchia anteprima.
        var origin = media.liveType || media.onAirType ? media : room.known || {};
        var recording = origin.liveType === "rec" || origin.onAirType === "rec";
        var listedLive = !!(room.known && room.known.isLive === true);
        var live = !reason && !offline && (media.isLive === true || listedLive || (!!playlistUrl(play) && play.result !== false));
        var ended = !!(play.errorData && play.errorData.code === "castEnd") || /종료된 방송/.test(String(play.message || ""));
        if (native) {
            live = !blocked && !reason && !offline && play.result !== false && (media.isLive === true || !!playlistUrl(play));
        }
        var lines = [];
        if (reason) lines.push(lockedMessage(reason, room.nick));
        else if (native && ended) lines.push("La trasmissione è terminata.");
        else if (offline) lines.push(room.nick + " non è in diretta adesso.");
        else if (blocked && listedLive) lines.push("È in elenco, ma PandaTV ha bloccato questa rete e non dà il video. Da un'altra connessione si può riprovare.");
        else if (blocked) lines.push("PandaTV ha bloccato questa rete e non ha dato lo stato della diretta. Da un'altra connessione si può riprovare.");
        else if (native && !live) lines.push("Lo stato della trasmissione non è disponibile.");
        else if (recording) lines.push("Registrazione in onda, non una diretta dal vivo.");
        else lines.push("In diretta adesso");
        if (room.title && room.title !== room.nick) lines.push(room.title);
        if (media.user != null && (live || !native)) lines.push(media.user + " spettatori");
        lines.push(categoryName(media.category));
        lines.push(room.nick + " (" + userId + ")");
        if (room.info.channelDesc) lines.push(String(room.info.channelDesc).trim());
        var genre = [];
        function addGenre(name) {
            var n = String(name || "").trim();
            if (!n || hasMinorMark(n)) return;
            for (var i = 0; i < genre.length; i++) {
                if (genre[i].toLowerCase() === n.toLowerCase()) return;
            }
            genre.push(n);
        }
        addGenre(room.nick);
        addGenre(categoryName(media.category));
        if (media.newBjYN === "Y") addGenre("NEW BJ");
        if (media.latencyMode === "RT") addGenre("LIVE+");
        var chapterName = "Diretta";
        if (reason) chapterName = "Diretta (non apribile)";
        else if (offline) chapterName = "Diretta (offline)";
        else if (!blocked && recording) chapterName = "Registrazione";
        var image = media.ivsThumbnail || media.thumbUrl || room.info.thumbUrl || "";
        var chapter = { name: chapterName, url: "/play/" + userId };
        if (native) {
            chapter.kind = recording && live ? "video" : "live";
            if (reason === "password") chapter.name = "Protetta da password";
            else if (reason === "solo fan") chapter.name = "Solo fan";
            else if (reason === "a pagamento") chapter.name = "A pagamento";
            else if (reason === "19+") chapter.name = "Verifica dell’età richiesta";
            else if (reason) chapter.name = "Accesso richiesto";
            else if (blocked) chapter.name = "Non disponibile";
            else if (ended) chapter.name = "Diretta terminata";
            else if (offline) chapter.name = "Offline";
            else if (!live) chapter.name = "Stato non disponibile";
        }
        if (this.hasApi("stableEpisodeIds")) chapter.id = "panda:" + userId;
        if (image) chapter.thumbnailUrl = image;
        return {
            name: room.title || room.nick,
            imageUrl: image,
            link: "/play/" + userId,
            description: lines.join(this.hasApi("episodes") ? "\n" : "\n\n"),
            genre: genre,
            author: room.nick,
            status: live && !reason ? 0 : 5,
            chapters: [chapter],
        };
    }

    async readVariants(url, headers) {
        var headed = await this.getText(url, headers);
        if (headed.body.indexOf("#EXTM3U") !== -1) return { body: headed.body, headers: headers };
        // Se il CDN rifiuta Referer o User-Agent, si riprova senza: sulla TV
        // quegli header non partono comunque.
        var bare = await this.getText(url, { "Accept": "*/*" });
        if (bare.body.indexOf("#EXTM3U") !== -1) return { body: bare.body, headers: { "Accept": "*/*" } };
        var status = headed.status || bare.status;
        throw new Error(status ? ("La playlist della diretta non risponde (" + status + ").") : "La playlist della diretta non risponde. Tocca Riprova.");
    }

    async streamsFor(room) {
        var play = room.play || {};
        var reason = gateOf(play) || lockedReason(room.media) || lockedReason(room.known);
        if (reason) throw new Error(lockedMessage(reason, room.nick));
        if (isBlocked(play)) {
            throw new Error("PandaTV ha bloccato questa rete e non dà la diretta. Da un'altra connessione si può riprovare.");
        }
        if (isOffline(play) || play.media && play.media.isLive === false) {
            throw new Error(room.nick + " non è in diretta adesso.");
        }
        var src = playlistUrl(play);
        if (!src) {
            if (play.result === false) {
                var msg = String(play.message || "").trim();
                throw new Error(msg ? ("PandaTV non apre questa diretta (" + msg + ").") : (room.nick + " non è in diretta adesso."));
            }
            throw new Error(room.nick + " non è in diretta adesso.");
        }
        var headers = this.playHeaders(room.userId);
        var read = await this.readVariants(src, headers);
        var variants = playlistVariants(read.body, src);
        var usedHeaders = read.headers;
        if (!variants.length) {
            if (read.body.indexOf("#EXTINF") === -1) throw new Error("PandaTV non ha dato una playlist video.");
            // Il file letto può valere una sola apertura: al player ne serve uno nuovo.
            var again = await this.play(room.userId, room.info.idx);
            var reason2 = gateOf(again);
            if (reason2) throw new Error(lockedMessage(reason2, room.nick));
            if (isOffline(again)) throw new Error(room.nick + " ha appena chiuso la diretta.");
            var fresh = playlistUrl(again);
            if (!fresh) throw new Error(room.nick + " ha appena chiuso la diretta.");
            var height = (again.media && again.media.sizeHeight) || (room.media && room.media.sizeHeight) || 0;
            return [{
                url: fresh,
                originalUrl: fresh,
                quality: height ? (height + "p") : "Massima",
                headers: usedHeaders,
            }];
        }
        var videos = [];
        var seen = {};
        for (var i = 0; i < variants.length; i++) {
            if (!variants[i].url || seen[variants[i].url]) continue;
            seen[variants[i].url] = true;
            var item = {
                url: variants[i].url,
                originalUrl: variants[i].url,
                quality: qualityLabel(variants[i]),
                headers: usedHeaders,
            };
            if (variants[i].audio) item.audios = [{ file: variants[i].audio, label: "Audio" }];
            videos.push(item);
        }
        if (!videos.length) throw new Error("PandaTV non ha dato una playlist video.");
        return videos;
    }

    // Sulla TV il browser non può mandare Referer e Origin: il CDN della playlist
    // risponde 403 e l'estensione non deve scaricarla. Il master, con quegli
    // header, lo apre il lettore Samsung. Sul telefono si leggono le varianti.
    tvVideo(room) {
        var play = room.play || {};
        var reason = gateOf(play) || lockedReason(room.media) || lockedReason(room.known);
        if (reason) throw new Error(lockedMessage(reason, room.nick));
        if (isBlocked(play)) {
            throw new Error("PandaTV ha bloccato questa rete e non dà la diretta. Da un'altra connessione si può riprovare.");
        }
        if (isOffline(play) || (play.media && play.media.isLive === false)) {
            throw new Error(room.nick + " non è in diretta adesso.");
        }
        var src = playlistUrl(play);
        if (!src) {
            if (play.result === false) {
                var msg = String(play.message || "").trim();
                throw new Error(msg ? ("PandaTV non apre questa diretta (" + msg + ").") : (room.nick + " non è in diretta adesso."));
            }
            throw new Error(room.nick + " non è in diretta adesso.");
        }
        var height = (play.media && play.media.sizeHeight) || (room.media && room.media.sizeHeight) || 0;
        return {
            url: src,
            originalUrl: src,
            quality: height ? (height + "p") : "Massima",
            headers: this.playHeaders(room.userId),
        };
    }

    async getVideoList(url) {
        var userId = userFrom(url) || String(url || "").replace(/^\/+|\/+$/g, "");
        var room = await this.loadRoom(userId);
        // Sulla TV una sola voce: il master, così il lettore nativo manda Referer
        // e Origin su playlist, varianti e segmenti e parte dalla qualità più alta.
        // Sul telefono la più alta è la prima e le altre restano selezionabili. Niente Auto.
        if (this.onTv()) return [this.tvVideo(room)];
        return this.streamsFor(room);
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
                name: "Popolari sono le dirette con più spettatori. Recenti sono le ultime andate in onda. In evidenza, LIVE+ e NEW BJ sono i filtri del sito; le categorie sono quelle che il sito pubblica. Il nome del BJ è il primo tag: toccarlo, cercarlo o incollare il link /play/… apre il canale. Le dirette 19+, solo fan, a pagamento o con password non partono. I titoli che indicano minori non compaiono.",
            },
            { type_name: "SelectFilter", name: "Ordine", state: 0, values: opt(SORTS) },
            { type_name: "SelectFilter", name: "Categoria", state: 0, values: opt(CATEGORIES) },
        ];
    }

    getSourcePreferences() {
        return [];
    }
}
