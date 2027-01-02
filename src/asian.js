const mangayomiSources = [
    {
        "name": "Asian",
        "id": 9284011654,
        "lang": "it",
        "baseUrl": "https://koreanpornmovie.com",
        "apiUrl": "https://tpb-adult-addon.click",
        "iconUrl": "https://koreanpornmovie.com/wp-content/uploads/2020/01/cropped-koreanpornmovie-favicon-192x192.png",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.9.3",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/asian.js"
    }
];

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const API = "https://tpb-adult-addon.click";
const SERVER_KEY = "asian_stremio_local";
const PLAYBACK_KEY = "asian_98t_playback";
const DEVICE_SERVER = "http://127.0.0.1:11470";
const HOME_KEY = "asian_start_source";
const KORZ_ICON = "https://korz.one/public/img/icon2-192.png";
const FORUM = { key: "98t", name: "98T · Cina", base: API };
const DIRECT = [
    { key: "kbj", name: "Korean BJ", base: "https://kbjclub.club", popular: "most-viewed" },
    { key: "cams", name: "Asian Cams", base: "https://tubeasiancams.com", popular: "popular" },
    { key: "kpm", name: "Film coreani", base: "https://koreanpornmovie.com" },
];
const KBJ_EMBED = /^https:\/\/31cek\.xyz\/embed\/kbj\.php\?[^\s#]+$/i;
const KBJ_NON_COMPATIBILE = "Korean BJ: il sito usa un lettore non compatibile con Mangayomi per questa scheda.";
const KORZ = { key: "korz", name: "Korz · Taiwan", base: "https://korz.one", popular: true };
const KORZ_HLS = /^https:\/\/vz-959f8e2a-389\.b-cdn\.net\/[a-f0-9-]{36}\/(?:\d+p\/)?[^\s\\/?#]+\.m3u8$/i;
const SIFANG = { key: "sifang", name: "SifangKTV · Cina", base: "https://sfktv66.com", popular: true };
const SIFANG_POST = /^https:\/\/sfktv66\.com\/archives\/([1-9]\d{0,14})\/$/;
const SIFANG_HLS = /^https:\/\/op\.orwebn\.cn\/[^\s\\?#]+\.m3u8(?:\?[^\s\\#]*)?$/i;
const LANGUAGE_KEY = "asian_translation";
const ITALIAN_KEY = "asian_italian";
const TRANSLATOR = {
    key: "translation", name: "Traduzione in italiano",
    url: "https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&dj=1",
    // Dopo un limite Google blocca più a lungo chi continua a provare.
    pause: 900000,
};
// Mai mostrati: titoli o tag che richiamano minori.
const MINORS = new RegExp([
    "萝莉|蘿莉|幼女|幼齿|幼齒|未成年|正太|小学生|小學生|中学生|中學生|初中生|高中生|国中生|國中生|高校生|女子高生|女子校生",
    "[初高][一二三](?:女|妹|学生|學生)|[嫩幼稚]\\S{0,2}(?:学生|學生)|\\b(?:loli(?:ta|con)?|underage)\\b",
    "(?:^|\\D)1[0-7]\\s*(?:岁|歲|세|살|years?.old)|(?:^|[^二三四五六七八九])十[一二三四五六七]?[岁歲]",
    "미성년|초등학생|중학생|고등학생|여중생|여고생|(?:^|[^가-힣])로리(?:타|콘|$|[^가-힣])",
].join("|"), "i");
// Né riprese nascoste, sottratte o ritoccate con il volto di altre persone.
const STOLEN = /偷拍|盗摄|盜攝|针孔|針孔|换脸|換臉|AI\s*(?:脱衣|脫衣|魔改)|泄露|洩露|泄密|洩密|不雅|(?:私密|私拍|视频|視頻|影片|照片|手机|手機)\S{0,4}流出|门事件|門事件|迷奸|迷姦|유출|몰카|도촬|딥페이크|리벤지|\b(?:deep\s?fakes?|revenge\s?porn)\b/i;
// Indizi leggibili già nella griglia senza inviare i titoli ad altri servizi.
// Sono parole chiave, non una traduzione ricostruita della frase cinese.
const SIFANG_WORDS = [
    [/AI\s*短[剧劇]|人工智能短[剧劇]/i, "Miniserie IA"],
    [/短[剧劇]|微[剧劇]/, "Miniserie"], [/微[电電]影|短片/, "Cortometraggio"],
    [/花絮|幕[后後]/, "Dietro le quinte"], [/番外|特[别別]篇/, "Episodio speciale"],
    [/大[结結]局|完[结結]篇/, "Finale"], [/合集|合[辑輯]/, "Raccolta"], [/精[选選]/, "Selezione"],
    [/完整版|未[删刪][减減]/, "Versione integrale"], [/全[集季]/, "Serie completa"],
    [/中文字幕/, "Sottotitoli in cinese"], [/[双雙][语語]字幕/, "Sottotitoli bilingui"],
    [/直播/, "Diretta"], [/主播/, "Streamer"], [/[访訪][谈談]|采[访訪]/, "Intervista"],
    [/[电電]影/, "Film"], [/[动動]漫|[动動][画畫]/, "Animazione"],
    [/演[员員]/, "Cast"], [/[剧劇]情/, "Fiction"], [/音[乐樂]/, "Musica"],
    [/大[赛賽]|比[赛賽]/, "Gara"], [/演出|表演/, "Esibizione"],
    [/第一[视視]角/, "In prima persona"], [/[摄攝]影|[写寫]真/, "Fotografia"],
    [/舞蹈|跳舞/, "Danza"], [/健身|[锻鍛][炼煉]/, "Fitness"],
    [/角色扮演|cosplay/i, "Cosplay"], [/[游遊][戏戲]/, "Gioco"],
    [/旅行|旅游|旅遊/, "Viaggio"], [/海[边邊滩灘]|沙[滩灘]/, "Al mare"],
    [/日出/, "Alba"], [/日落|夕[阳陽]/, "Tramonto"], [/散步/, "Passeggiata"],
    [/露[营營]/, "Campeggio"], [/街[头頭]|街拍/, "In strada"],
    [/[户戶]外|室外|野外/, "All’aperto"], [/室[内內]/, "Al chiuso"],
    [/酒店|[宾賓][馆館]/, "Hotel"], [/浴室/, "In bagno"], [/[车車][内內]/, "In auto"],
    [/[卧臥]室/, "Camera da letto"], [/泳池/, "Piscina"], [/[办辦]公室/, "Ufficio"],
    [/[圣聖][诞誕]/, "Natale"], [/新年|春[节節]/, "Capodanno"], [/生日/, "Compleanno"],
    [/[恋戀][爱愛]|[爱愛]情/, "Storia d’amore"], [/[约約][会會]/, "Appuntamento"],
    [/情[侣侶]|男友|女友|[恋戀]人|夫妻|妻子|老婆|老公/, "Coppia"],
    [/同居/, "Convivenza"], [/[闺閨]蜜|朋友/, "Amicizia"], [/接吻/, "Bacio"],
    [/模特|[时時][装裝]/, "Moda"], [/[网網][红紅]/, "Influencer"], [/旗袍/, "Abito qipao"],
    [/[连連]衣裙/, "Vestito"], [/短裙/, "Gonna corta"], [/[长長]裙/, "Gonna lunga"],
    [/服[装裝]|穿搭/, "Abbigliamento"], [/[长長][发髮]/, "Capelli lunghi"],
    [/原[创創]/, "Originale"], [/[经經]典/, "Classico"], [/日常/, "Vita quotidiana"],
    [/自拍/, "Autoripresa"], [/剪[辑輯]/, "Montaggio"], [/高清|超清/, "Alta definizione"],
];
// Le copertine di SifangKTV sono cifrate: nel browser le apre lo script pubblico
// image.js del sito, con chiave e vettore scritti nello script stesso. Qui sotto
// c'è lo stesso passaggio, più una riduzione perché ogni originale pesa fino a
// 1 MB. Gira nella Webview dell'app, a cui arriva come testo: per questo non usa
// nulla di esterno alla funzione.
const SIFANG_IMAGE = { key: "f5d965df75336270", iv: "97b60394abc2fbe1", side: 360 };
const SIFANG_IMAGES = "asian_sifang_images";
const SIFANG_COVERS = "asian_sifang_covers";

async function sifangThumbs(job) {
    var found = {}, next = 0;
    var bytes = function (value) {
        return Uint8Array.from(value, function (c) { return c.charCodeAt(0); });
    };
    var key = await crypto.subtle.importKey("raw", bytes(job.key), "AES-CBC", false, ["decrypt"]);
    var picture = async function (id, url) {
        if (!url) {
            // La classifica non ha immagini: vale la prima dell'articolo.
            var html = await (await fetch("/archives/" + id + "/")).text();
            var match = html.indexOf("text-content") < 0 ? null :
                /z-image-loader-url="`?(https:\/\/[^`"\s]+)/.exec(html.slice(html.indexOf("text-content")));
            if (!match) return;
            url = match[1];
        }
        var data = await (await fetch(url)).arrayBuffer();
        var plain = await crypto.subtle.decrypt({ name: "AES-CBC", iv: bytes(job.iv) }, key, data);
        var address = URL.createObjectURL(new Blob([plain]));
        try {
            var image = await new Promise(function (resolve, reject) {
                var img = new Image();
                img.onload = function () { resolve(img); };
                img.onerror = reject;
                img.src = address;
            });
            var scale = Math.min(1, job.side / Math.min(image.naturalWidth, image.naturalHeight));
            var canvas = document.createElement("canvas");
            canvas.width = Math.round(image.naturalWidth * scale);
            canvas.height = Math.round(image.naturalHeight * scale);
            canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
            found[id] = [url, canvas.toDataURL("image/jpeg", 0.7)];
        } finally {
            URL.revokeObjectURL(address);
        }
    };
    var worker = async function () {
        while (next < job.items.length) {
            var item = job.items[next++];
            try {
                await picture(item[0], item[1]);
            } catch (e) {}
        }
    };
    var workers = [];
    for (var i = 0; i < 6; i++) workers.push(worker());
    await Promise.race([Promise.all(workers), new Promise(function (resolve) { setTimeout(resolve, job.limit); })]);
    return JSON.stringify(found);
}

const KORZ_PAGE = 12;
const KORZ_CATALOG_PAGE = 48;
const KORZ_SECTIONS = [
    { name: "Tutto il sito", value: "all", type: 1, media: 0 },
    { name: "Tutti i video", value: "videos", type: 1, media: 2 },
    { name: "Album fotografici", value: "albums", type: 1, media: 1 },
    { name: "Popolari", value: "popular", type: 6, media: 0 },
    { name: "Solo video gratuiti", value: "free", type: 5, media: 2 },
];
const KORZ_SECTION_FILTER = "Korz · Sezione";
const FORUM_PAGE = 20;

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
        this._pending = {};
        this._queues = {};
        this._paused = {};
        this._ends = {};
        this._korz = {};
        this._sifang = null;
        this._last = null;
        this._italian = null;
        this._translator = null;
    }

    // Nell'indice è registrata solo Asian. Un'installazione precedente può
    // ancora leggere questo stesso script con il suo ID e il suo lettore.
    get originMode() {
        var id = String((this.source || {}).id || "");
        if (id === "9284011655") return "korz";
        if (id === "9284011656") return "98t";
        return "asian";
    }

    get isTV() {
        return typeof Mly !== "undefined" && !!(Mly && Mly.runtime);
    }

    get supportsLatest() {
        // L'add-on di 98T ha un singolo catalogo, non una seconda classifica.
        return this.homeSource() !== FORUM.key;
    }

    getHeaders(referer) {
        // Il browser della TV imposta da sé User-Agent e Referer.
        if (this.isTV) return {};
        var headers = { "User-Agent": UA };
        if (referer) headers["Referer"] = referer;
        return headers;
    }

    text(node) {
        return String(node && node.text || "").replace(/\s+/g, " ").trim();
    }

    attr(node, name) {
        return String(node && node.attr(name) || "").trim();
    }

    // L'elenco 98T generale comprende anche altre sezioni: non lo interroghiamo.
    // Scarta le etichette JAV esplicite anche nei titoli e nei tag dei siti diretti.
    jav(value) {
        return /(?:^|[^a-z0-9])(?:jav(?:$|[^a-z])|fc2[\s_-]*ppv|(?:japan(?:ese)?|jpn)[\s_-]+(?:av|porn|adult))|(?:日本|日系)\s*(?:AV|成人|無碼|无码|有碼|有码|A片)/i.test(String(value || ""));
    }

    // Esclusi sempre, da elenchi, ricerche e schede.
    banned(value) {
        return MINORS.test(value) || STOLEN.test(value);
    }

    errorFor(site, status, response) {
        var message = site.name + ": connessione non riuscita.";
        // Google segnala il limite anche con un rinvio alla sua pagina di verifica.
        if (site === TRANSLATOR && (status === 302 || status === 403)) status = 429;
        if (status === 429) {
            var headers = response && response.headers || {};
            var retry = String(headers["retry-after"] || headers["Retry-After"] || "");
            var until = /^\d+$/.test(retry) ? Date.now() + Number(retry) * 1000 : Date.parse(retry);
            if (!(until > Date.now())) until = Date.now() + (site.pause || 60000);
            this._paused[site.key] = until;
            try {
                new SharedPreferences().setString("asian_retry_" + site.key, String(until));
            } catch (e) {}
            message = site.name + ": troppe richieste (HTTP 429). Attendi e riprova.";
        } else if (status === 403 || status === 401) {
            message = site.name + ": accesso negato (HTTP " + status + ").";
        } else if (status === 404 || status === 410) {
            message = site.name + ": contenuto non disponibile (HTTP " + status + ").";
        } else if (status) {
            message = site.name + ": risposta HTTP " + status + ".";
        }
        var error = new Error(message);
        error.status = status;
        return error;
    }

    async read(site, url, headers, payload) {
        var until = this._paused[site.key] || 0;
        try {
            var saved = new SharedPreferences().getString("asian_retry_" + site.key, "");
            until = Math.max(until, Number(saved) || 0);
        } catch (e) {}
        if (until > Date.now()) {
            throw new Error(site.name + ": limite HTTP 429. Riprova tra " + Math.ceil((until - Date.now()) / 1000) + " s.");
        }
        var res;
        try {
            if (site === TRANSLATOR) {
                var translator = new Client({ followRedirects: false, maxRedirects: 0, connectTimeout: 3, timeout: 8 });
                res = await this.within(8500, translator.post(url, headers, payload));
            } else {
                res = payload == null
                    ? await this.client.get(url, headers)
                    : await this.client.post(url, headers, payload);
            }
        } catch (e) {
            var response = e && (e.response || e);
            var status = Number(response && (response.statusCode || response.status)) || 0;
            if (!status && /\b429\b/.test(String(e && e.message || ""))) status = 429;
            throw this.errorFor(site, status, response);
        }
        var code = Number(res && (res.statusCode || res.status)) || 0;
        if (code >= 300) throw this.errorFor(site, code, res);
        var body = typeof res === "string" ? res : res && res.body;
        if (body && typeof body === "object") return JSON.stringify(body);
        if (typeof body !== "string" || !body.trim()) throw new Error(site.name + ": risposta vuota.");
        if (/<title[^>]*>\s*(?:Just a moment|Attention Required|Verify your age|Age verification)/i.test(body)) {
            throw new Error(site.name + ": il sito richiede una verifica nel browser.");
        }
        return body;
    }

    // Sulla TV il client ignora i limiti di tempo: il traduttore non deve
    // trattenere una pagina già pronta.
    within(limit, task) {
        if (typeof setTimeout !== "function") return task;
        return Promise.race([task, new Promise(function (_, reject) {
            setTimeout(function () { reject(new Error("Tempo scaduto")); }, limit);
        })]);
    }

    // Una richiesta per volta a ciascun sito; siti diversi procedono insieme.
    // Una scheda aperta due volte non raddoppia il traffico.
    async request(site, url, headers, payload) {
        // Il client codifica il corpo JSON. Qui lo serializziamo solo per distinguere
        // le richieste dirette allo stesso indirizzo con pagine o filtri diversi.
        var key = payload == null ? "GET " + url : "POST " + url + "\n" + JSON.stringify(payload);
        if (this._pending[key]) return this._pending[key];
        var self = this;
        var task = (this._queues[site.key] || Promise.resolve()).then(function () {
            return self.read(site, url, headers, payload);
        });
        this._pending[key] = task;
        this._queues[site.key] = task.then(function () {}, function () {});
        try {
            return await task;
        } finally {
            delete this._pending[key];
        }
    }

    async json(site, url, payload) {
        var headers = this.getHeaders(site === KORZ ? KORZ.base + "/" : "");
        if (site === KORZ && headers.Referer) headers["Origin"] = KORZ.base;
        headers["Accept"] = "application/json";
        if (payload != null) headers["Content-Type"] = "application/json";
        var body = await this.request(site, url, headers, payload);
        try {
            return JSON.parse(body);
        } catch (e) {
            throw new Error(site.name + ": risposta JSON non valida.");
        }
    }

    async html(site, url) {
        var headers = this.getHeaders(site.base + "/");
        headers["Accept"] = "text/html,application/xhtml+xml";
        return this.request(site, url, headers);
    }

    main(html, site) {
        // Il menu laterale di Asian Cams contiene migliaia di collegamenti.
        // Isolare il corpo evita anche i suggerimenti estranei alla ricerca.
        var start = html.search(/<main\b/i);
        var end = html.indexOf("</main>", start);
        if (start < 0 || end < start) throw new Error(site.name + ": pagina non riconosciuta.");
        return html.slice(start, end + 7);
    }

    absolute(site, value) {
        var url = String(value || "").trim();
        if (/^\/(?!\/)/.test(url)) url = site.base + url;
        if (url.indexOf(site.base + "/") !== 0 || /[\\\s#]|\/\.\.?(?:\/|$)/.test(url)) return "";
        return url;
    }

    videoSite(url) {
        for (var site of DIRECT) {
            var full = this.absolute(site, url);
            if (!full) continue;
            var path = full.slice(site.base.length);
            if (/%(?:2e|2f|5c|00)/i.test(path)) continue;
            var pattern = site.key === "kpm" ? /^\/[^/?#]+\/?$/ : /^\/video\/[^/?#]+\/?$/;
            if (pattern.test(path)) return site;
        }
        return null;
    }

    originOf(input) {
        var url = String(input || "").trim();
        // Mangayomi può togliere il dominio della fonte principale dalla scheda.
        if (/^\/(?!\/)/.test(url)) {
            var mode = this.originMode;
            if (mode === "korz" || (mode === "asian" && /^\/post_detail\.php\?id=/.test(url))) return KORZ.base + url;
            if (mode === "98t" || /^\/(?:meta|stream)\/Porn\//.test(url)) return FORUM.base + url;
            url = mangayomiSources[0].baseUrl + url;
        }
        return url;
    }

    catalogDate(value) {
        // Usa il giorno pubblicato dal sito, non il fuso orario del dispositivo.
        var match = /^(\d{4})-(\d\d)-(\d\d)$/.exec(value) || /^(\d{4})年(\d{1,2})月(\d{1,2})日$/.exec(value);
        if (!match) return "";
        var year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
        var date = new Date(Date.UTC(year, month - 1, day));
        if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return "";
        return ("0" + day).slice(-2) + "/" + ("0" + month).slice(-2) + "/" + year;
    }

    catalogCard(site, item, mixed) {
        // Le griglie mostrano il nome, ma non il dominio. Non modificare l'oggetto
        // in cache: la stessa voce può riapparire nel filtro di una sola fonte.
        var name = item.name || "";
        if (mixed) {
            var tag = "[" + site.name.split(" · ")[0] + "]";
            if (name.indexOf(tag) !== 0) name = tag + " " + name;
        } else if (site === FORUM) {
            name = "98T · " + name;
        }
        // Korz include già il nome dell'autore all'inizio del titolo.
        if (item.author && site === SIFANG && item.name.toLowerCase().indexOf(item.author.toLowerCase()) < 0) {
            name += " · " + item.author;
        }
        if (item.published) name += " · " + item.published;
        var card = { name: name, link: item.link, imageUrl: item.imageUrl || "" };
        if (item.author) card.author = item.author;
        return card;
    }

    async directList(site, page, query, popular) {
        var path = page === 1 ? "/" : "/page/" + page + "/";
        path += query ? "?s=" + encodeURIComponent(query) : "?filter=" + (popular ? site.popular : "latest");
        var body = await this.html(site, site.base + path);
        var doc = new Document(this.main(body, site));
        // In assenza di risultati il sito mostra video casuali con le stesse
        // classi delle schede normali. Non inserirli nella ricerca, anche mista.
        if (query && doc.select(".notfound-videos").length) return { list: [], hasNextPage: false };
        var list = [], seen = {};
        var cards = doc.select("article.loop-video");
        for (var card of cards) {
            var anchor = card.selectFirst("a[href]");
            var link = this.absolute(site, this.attr(anchor, "href"));
            if (!link || seen[link] || this.videoSite(link) !== site) continue;
            var name = this.attr(anchor, "title") || this.text(card.selectFirst(".entry-header span"));
            if (!name || this.banned(name) || this.jav(name + " " + link + " " + this.attr(card, "class"))) continue;
            var img = card.selectFirst("img");
            var photo = this.absolute(site, this.attr(img, "data-src") || this.attr(img, "src"));
            seen[link] = true;
            list.push({ name: name, link: link, imageUrl: photo });
        }
        if (!cards.length && page === 1 && !query) throw new Error(site.name + ": elenco dei video non disponibile.");
        var prefix = site.base + "/page/" + (page + 1) + "/";
        var more = false;
        for (var anchor of doc.select(".pagination a[href]")) {
            var target = this.absolute(site, this.attr(anchor, "href"));
            if (target.split("?")[0] === prefix) {
                more = true;
                break;
            }
        }
        return { list: list, hasNextPage: !!list.length && more };
    }

    korzImage(value) {
        // Gli URL delle immagini pubbliche del sito possono essere temporanei.
        // Non alterare la query e non usare il percorso di un video come immagine.
        var url = String(value || "");
        if (!/^https:\/\/(?:media\.myfans\.one|3f91e21f4afd12ae5fff5068ecddb569\.r2\.cloudflarestorage\.com)\/[^\s\\?#]+\.(?:png|jpe?g|webp)(?:\?[^\s\\#]*)?$/i.test(url)) return "";
        return url;
    }

    korzCover(row, free) {
        // Usa la stessa immagine di copertina della griglia web, non una foto
        // scelta arbitrariamente tra gli allegati di un post riservato.
        var item = row.media.find(function (m) { return m && m.is_cover === 1; }) || row.media[0];
        var image = "";
        if (item) {
            if (free || item.is_public === 1) {
                if (item.media_type === 1) image = this.korzImage(item.file_path);
                if (item.media_type === 2) image = this.korzImage(item.thumbnail_path);
            }
            if (!image) image = this.korzImage(item.blur_path);
        }
        // Se manca anche l'anteprima offuscata il sito mostra solo il profilo.
        return image || this.korzImage(row.creator_avatar) || KORZ_ICON;
    }

    korzFiles(media) {
        var files = [], seen = {};
        for (var item of media) {
            if (!item || item.media_type !== 2 || item.source !== 2 || item.is_adult !== 0) continue;
            var id = String(item.stream_guid || "");
            if (!/^[a-f0-9-]{36}$/i.test(id) || seen[id]) continue;
            var master = String(item.file_path || "");
            if (!KORZ_HLS.test(master) || master.indexOf("/" + id + "/playlist.m3u8") < 0) continue;
            var image = this.korzImage(item.thumbnail_path) || master.replace(/\/playlist\.m3u8$/, "/thumbnail.jpg");
            seen[id] = true;
            files.push({ id: id, url: master, image: image });
        }
        return files;
    }

    korzPost(row, catalog) {
        if (!row || !Number.isSafeInteger(row.id) || row.id < 1 || row.id > 999999999999999 || !Array.isArray(row.media)) return null;
        if (row.status != null && row.status !== 2) return null;
        var free = row.visibility === 1 && row.price === 0 && row.is_unlocked === true;
        var reserved = [2, 3, 4, 5, 6].indexOf(row.visibility) >= 0;
        // is_public riguarda soltanto la copertina, mai il diritto a riprodurre.
        if (!free && (!catalog || !reserved)) return null;
        var text = String((free ? row.content : row.content_preview) || "").trim();
        var author = String(row.creator_name || "").trim();
        if (this.jav(author + " " + text) || this.banned(author + " " + text)) return null;
        var files = free ? this.korzFiles(row.media) : [];
        if (!files.length && !catalog) return null;
        var album = row.media.length > 0 && row.media.every(function (m) {
            return m && m.media_type === 1;
        });
        var note = "", tag = "";
        if (reserved) {
            tag = album ? "Album riservato" : "Riservato";
            note = "Solo anteprima. Questo post richiede l'accesso previsto dal creatore su Korz.";
        } else if (album) {
            tag = "Album";
            note = "Album fotografico. Non contiene episodi video.";
        } else if (!files.length) {
            tag = "Scheda";
            note = "Nessun video pubblico riproducibile nell'app per questo post.";
        }
        var line = text.split(/[\r\n]+/)[0].replace(/\s+/g, " ").trim();
        var chars = Array.from(line);
        if (chars.length > 82) line = chars.slice(0, 81).join("") + "…";
        var label = author || "Korz";
        if (line === author) line = "";
        if (line) label += " · " + line;
        if (tag) label = "[" + tag + "] " + label;
        var day = String(row.created_at || "");
        var when = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(day)
            ? Date.parse(day.replace(" ", "T") + "+08:00") : NaN;
        var cover = files.length ? files[0].image : this.korzCover(row, free);
        return {
            card: {
                name: label, link: KORZ.base + "/post_detail.php?id=" + row.id, imageUrl: cover,
                author: author, published: when > 0 ? this.catalogDate(day.slice(0, 10)) : "",
                // La parte finale del nome da tradurre: l'autore resta com'è.
                title: line,
            },
            author: author || KORZ.name, text: text, files: files, date: when > 0 ? String(when) : "",
            note: note, tag: tag,
        };
    }

    async korzPage(type, page, section) {
        var catalog = !!section && section.value !== "free";
        var media = section ? section.media : 2;
        var limit = catalog ? KORZ_CATALOG_PAGE : KORZ_PAGE;
        var key = [type, media, limit, page].join(":");
        var cached = this._korz[key];
        if (cached && cached.until > Date.now()) return cached;
        var payload = { type: type, page: page, limit: limit, media_filter: media };
        var result = await this.json(KORZ, KORZ.base + "/api/post/feed.php", payload);
        var data = result && result.status && result.data;
        if (!data || !Array.isArray(data.posts)) throw new Error("Korz: pagina della bacheca non disponibile.");
        if (data.page !== page || data.type !== type) {
            throw new Error("Korz: il sito ha restituito una bacheca o una pagina diversa da quella richiesta.");
        }
        var entries = [], seen = {};
        for (var row of data.posts) {
            var post = this.korzPost(row, catalog);
            if (!post || seen[post.card.link]) continue;
            seen[post.card.link] = true;
            entries.push({ card: post.card, terms: (post.author + " " + post.text).toLowerCase() });
        }
        var total = data.total == null ? NaN : Number(data.total);
        var next = data.posts.length >= limit && (!Number.isFinite(total) || page * limit < total);
        // Cache breve in memoria: nessun media privato e nessuna playlist.
        if (Object.keys(this._korz).length >= 12) this._korz = {};
        this._korz[key] = { entries: entries, more: next, until: Date.now() + 45000 };
        return this._korz[key];
    }

    async korzList(page, query, popular, section) {
        // La ricerca testuale è locale. Sfogliando basta una richiesta per pagina.
        // Nella vista dedicata la ricerca legge fino a quattro blocchi alla volta.
        var type = section ? section.type : (popular ? 6 : 5);
        var count = query ? (section && section.value !== "free" ? 4 : 2) : 1;
        var first = (page - 1) * count + 1;
        var needle = query.toLowerCase();
        var list = [], more = false;
        for (var i = 0; i < count; i++) {
            var block = await this.korzPage(type, first + i, section);
            for (var entry of block.entries) {
                if (!needle || entry.terms.indexOf(needle) >= 0) list.push(entry.card);
            }
            more = block.more;
            if (!more) break;
        }
        return { list: list, hasNextPage: !!list.length && more };
    }

    async korzInfo(id) {
        var link = KORZ.base + "/post_detail.php?id=" + id;
        if (this._last && this._last.url === link && this._last.until > Date.now()) return this._last;
        var payload = { id: Number(id) };
        var result = await this.json(KORZ, KORZ.base + "/api/post/detail.php", payload);
        var row = result && result.status && result.data;
        var post = row && row.id === Number(id) && this.korzPost(row, true);
        if (!post || post.card.link !== link) throw new Error("Korz: il post non offre video pubblici gratuiti riproducibili.");
        var chapters = [];
        for (var file of post.files) {
            // Il frammento è un riferimento interno stabile: non va inviato al sito.
            var chapter = {
                name: post.files.length > 1 ? "Video " + (chapters.length + 1) + " · Korz" : "Guarda · Korz",
                url: link + "#video=" + file.id, thumbnailUrl: file.image,
            };
            if (post.date) chapter.dateUpload = post.date;
            if (this.hasApi("stableEpisodeIds")) chapter.id = "korz:" + id + ":" + file.id;
            chapters.push(chapter);
        }
        var detail = {
            name: post.card.name, link: link, imageUrl: post.card.imageUrl,
            author: post.author, description: [post.note, post.text || post.author].filter(Boolean).join("\n\n"),
            genre: ["Korz", "Taiwan", post.tag].filter(Boolean), status: 1, chapters: chapters,
        };
        this._last = { url: link, until: Date.now() + 45000, detail: detail, files: post.files, post: post };
        return this._last;
    }

    async korzDetail(id) {
        var info = await this.korzInfo(id), post = info.post;
        // Il post va a capo come sul sito: ogni riga è tradotta per conto suo.
        var lines = post.text.split(/\r?\n/);
        var result = await this.italian([post.card.title].concat(lines), this.language(), [], [post.author]);
        var text = lines.map(function (line) { return result.translated.get(line) || line; }).join("\n");
        if (result.translated.has(post.card.title)) {
            this.rememberTitles([[this.italianName(post.card, result), post.card.title],
                [result.translated.get(post.card.title), post.card.title]]);
        }
        return Object.assign({}, info.detail, {
            name: this.italianName(post.card, result),
            description: [post.note, text || post.author, result.notice].filter(Boolean).join("\n\n"),
        });
    }

    async korzPlayer(id, videoId) {
        var info = await this.korzInfo(id);
        var file = info.files.find(function (item) {
            return item.id === videoId;
        });
        if (!file) throw new Error("Korz: questo video non è più disponibile gratuitamente.");
        var headers = { "User-Agent": UA, "Referer": KORZ.base + "/" };
        // Il browser Tizen non può impostare Referer. L'app gestisce la master
        // e passa le intestazioni del video ad AVPlay quando è necessario.
        if (this.isTV) {
            return [this.video(file.url, "HLS · Korz", headers)];
        }
        return this.hlsPlayer(KORZ, file.url, headers);
    }

    language() {
        // Le vecchie installazioni di Korz e 98T non hanno preferenze con cui
        // rifiutare: lì, e se la scelta non si legge, il testo non va a Google.
        if (this.originMode !== "asian") return "zh";
        try {
            var language = new SharedPreferences().get(LANGUAGE_KEY);
            return language === "local" || language === "zh" ? language : "google";
        } catch (e) {
            return "local";
        }
    }

    // Traduzioni già ottenute. L'elenco e la scheda mostrano lo stesso titolo e una
    // pagina già vista non torna al traduttore.
    translations() {
        if (!this._italian) {
            try {
                this._italian = new Map(JSON.parse(new SharedPreferences().getString(ITALIAN_KEY, "") || "[]"));
            } catch (e) {
                this._italian = new Map();
            }
        }
        return this._italian;
    }

    // Un titolo o un tag in italiano toccato nella scheda torna quello del sito.
    // Maschera solo i nomi espliciti della scheda e con confini di parola:
    // una parte di una parola cinese o coreana non è per forza un nome.
    translationLine(text, names, known) {
        if (!text || /[a-z]+:[:/]|www\.|magnet:|@|#video=|\bdata:|QZX\d+XZQ/i.test(text)) return null;
        var line = text, keep = [];
        for (var name of names || []) {
            if (typeof name !== "string" || !name || name.length > 100 || line.indexOf(name) < 0) continue;
            var literal = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            var gap = "[^a-zA-Z0-9_\\u3040-\\u30ff\\u3400-\\u9fff\\uac00-\\ud7af]";
            line = line.replace(new RegExp("(^|" + gap + ")" + literal + "(?=$|" + gap + ")", "g"), function (_, prefix) {
                return prefix + "QZX" + keep.push(name) + "XZQ";
            });
        }
        if (known.has(text)) {
            var previous = known.get(text);
            if (typeof previous === "string" && keep.every(function (word) { return previous.indexOf(word) >= 0; })) return null;
            known.delete(text);
        }
        if (keep.length && !/[a-zA-Z\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(line.replace(/QZX\d+XZQ/g, ""))) return null;
        return { line: line, keep: keep };
    }

    restoreNames(value, plan) {
        // Non mostrare mai un segnaposto se il servizio lo perde o lo duplica.
        if (!plan || !value || /<[^>]+>|[a-z]+:\/\/|magnet:/i.test(value)) return "";
        var found = new Set(), invalid = false;
        var restored = value.replace(/QZX(\d+)XZQ/gi, function (_, id) {
            var index = Number(id) - 1;
            if (!plan.keep[index] || found.has(index)) invalid = true;
            found.add(index);
            return plan.keep[index] || "";
        });
        return invalid || found.size !== plan.keep.length ? "" : restored;
    }

    // Il dizionario di traduzione contiene anche trame e note: per la ricerca
    // indicizza separatamente solo titoli e tag effettivamente visualizzati.
    titleIndex() {
        if (!this._titles) {
            try {
                this._titles = new Map(JSON.parse(new SharedPreferences().getString(ITALIAN_KEY + "_titles", "[]")));
            } catch (e) {
                this._titles = new Map();
            }
        }
        return this._titles;
    }

    rememberTitles(entries) {
        var index = this.titleIndex(), changed = false;
        for (var entry of entries) {
            var shown = entry[0], raw = entry[1];
            if (!shown || !raw || shown === raw || shown.length > 460 || raw.length > 360 ||
                /(?:https?:|www\.|magnet:|@|\n)/i.test(shown + raw)) continue;
            var key = shown.trim().replace(/\s+/g, " ").toLowerCase();
            if (index.get(key) === raw) continue;
            index.delete(key);
            index.set(key, raw);
            changed = true;
        }
        if (!changed) return;
        while (index.size > 1000) index.delete(index.keys().next().value);
        try { new SharedPreferences().setString(ITALIAN_KEY + "_titles", JSON.stringify(Array.from(index))); } catch (e) {}
    }

    original(text) {
        if (!text || this.translations().has(text)) return text;
        var key = text.trim().replace(/\s+/g, " ").toLowerCase();
        var index = this.titleIndex();
        return index.get(key) || index.get(key.replace(/^98t · /, "")) || text;
    }

    sifangNumber(value) {
        if (/^\d+$/.test(value)) return value;
        var digits = "零一二三四五六七八九";
        var total = 0, n = 0;
        for (var c of value.replace(/[两兩]/g, "二").replace(/〇/g, "零")) {
            var digit = digits.indexOf(c);
            if (digit >= 0) {
                n = n * 10 + digit;
            } else {
                total += (n || 1) * (c === "百" ? 100 : 10);
                n = 0;
            }
        }
        return String(total + n);
    }

    sifangKeywords(value, max) {
        var out = [];
        var units = { "季": "Stagione", "集": "Episodio", "期": "Puntata", "章": "Capitolo",
            "部": "Parte", "回": "Episodio", "话": "Episodio", "話": "Episodio", "篇": "Parte" };
        var number = /第\s*(\d{1,5}|[零〇一二两兩三四五六七八九十百]{1,6})\s*([季集期章部回话話篇])/g;
        var match;
        while (out.length < max && (match = number.exec(value))) {
            var word = units[match[2]] + " " + this.sifangNumber(match[1]);
            if (out.indexOf(word) < 0) out.push(word);
        }
        for (var entry of SIFANG_WORDS) {
            if (out.length >= max) break;
            if (entry[1] === "Miniserie" && out.indexOf("Miniserie IA") >= 0) continue;
            if (entry[1] === "Film" && out.indexOf("Cortometraggio") >= 0) continue;
            if (entry[0].test(value) && out.indexOf(entry[1]) < 0) out.push(entry[1]);
        }
        return out;
    }

    // Aggiunge alle traduzioni note i testi in cinese o coreano che mancano. Quelli
    // in inglese passano solo se indicati a parte: gli altri sono spesso nomi.
    async italian(texts, language, english, names) {
        var result = { language: language, translated: new Map(), notice: "" };
        if (language !== "google") return result;
        var known = this.translations(), self = this, failure = "";
        result.translated = known;
        // Solo testo pubblico dei siti. Nessuna ricerca, URL, data, campo autore,
        // intestazione del sito o dato del lettore nella richiesta al traduttore.
        // Il coreano va da solo: insieme al cinese non verrebbe tradotto.
        var chinese = [], korean = [], plans = new Map();
        for (var text of texts.filter(function (t) { return /[\u3400-\u9fff\uac00-\ud7af]/.test(t || ""); }).concat(english || [])) {
            if (plans.has(text)) continue;
            var plan = this.translationLine(text, names, known);
            if (!plan) continue;
            plans.set(text, plan);
            var group = /[\uac00-\ud7af]/.test(text) ? korean : chinese;
            group.push(text);
        }
        // Un traduttore appena caduto non va riprovato due volte per la stessa pagina.
        if (chinese.length + korean.length && this._translator && this._translator.until > Date.now()) {
            result.notice = this._translator.notice;
            return result;
        }
        var added = await Promise.all([[chinese, "zh-CN"], [korean, "ko"]].map(function (group) {
            return self.translate(group[0], group[1], plans).catch(function (e) {
                failure = String(e && e.message || e);
                return 0;
            });
        }));
        if (added[0] + added[1]) {
            new SharedPreferences().setString(ITALIAN_KEY, JSON.stringify(Array.from(known).slice(-1500)));
        }
        if (failure) {
            result.notice = /429/.test(failure) ? "Limite del traduttore (HTTP 429). Riprova più tardi."
                : "Traduzione online non disponibile. Il testo originale è conservato.";
            this._translator = { until: Date.now() + 30000, notice: result.notice };
        }
        return result;
    }

    // Una riga per il traduttore. Gli spazi fra ideogrammi separano frasi: senza
    // punteggiatura Google unisce più titoli e a volte non ne traduce nessuno.
    phrase(text) {
        var line = text.replace(/\s+/g, " ").trim()
            .replace(/([\u3040-\u30ff\u3400-\u9fff）】』」》]) (?=[\u3040-\u30ff\u3400-\u9fff（【『「《])/g, "$1，")
            // In cinese è l'università, ma Google la rende con «liceo».
            .replace(/高校/g, "大学");
        return /[.。!！?？…~]$/.test(line) ? line : line + (/[\u3400-\u9fff]/.test(line) ? "。" : ".");
    }

    // Abbina le righe tradotte ai testi. Un numero fuori posto annulla tutto, perché
    // un titolo finirebbe su un altro post; se ne manca qualcuno basta la posizione.
    pair(rows, texts) {
        var pairs = [], numbered = 0;
        if (rows.length !== texts.length) throw new Error("Righe incomplete");
        for (var i = 0; i < rows.length; i++) {
            var row = /^\s*(?:[\[【]\s*(\d+)\s*[\]】])?\s*(.*)$/.exec(rows[i].replace(/\u200b/g, ""));
            if (row[1] && Number(row[1]) !== i + 1) throw new Error("Numerazione incoerente");
            if (row[1]) numbered++;
            var value = row[1] ? row[2] : row[2].replace(new RegExp("^" + (i + 1) + "[.)]\\s*"), "");
            // Il punto finale lo ha aggiunto phrase().
            if (!/[.。!！?？…~]\s*$/.test(texts[i])) value = value.replace(/\s*[.。]\s*$/, "");
            value = value.trim();
            var left = value.match(/[\u3400-\u9fff\uac00-\ud7af]/g), before = texts[i].match(/[\u3400-\u9fff\uac00-\ud7af]/g);
            // Una riga rimasta nella lingua del sito non è una traduzione: non va ricordata.
            if (!value || /<[^>]+>|[a-z]+:\/\/|magnet:/i.test(value) || (left || []).length > (before || []).length / 2) continue;
            pairs.push([texts[i], value]);
        }
        if (rows.length > 1 && numbered * 2 < rows.length) throw new Error("Numerazione mancante");
        return pairs;
    }

    // Una sola POST per lingua. Restituisce quanti testi ha tradotto.
    async translate(texts, source, plans) {
        var unique = [], lines = [], size = 0;
        for (var text of texts) {
            var line = "[" + (unique.length + 1) + "] " + this.phrase(plans.get(text).line);
            if (line.length + size + 1 > 7000 || unique.length >= 150) continue;
            unique.push(text);
            lines.push(line);
            size += line.length + 1;
        }
        if (!lines.length) return 0;
        // Il servizio non è ufficiale e può cambiare formato: vedi pair().
        var headers = { "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" };
        var body = "sl=" + source + "&tl=it&q=" + encodeURIComponent(lines.join("\n"));
        var response = JSON.parse(await this.read(TRANSLATOR, TRANSLATOR.url, headers, body));
        if (!response || !Array.isArray(response.sentences)) throw new Error("Formato non riconosciuto");
        var pairs = this.pair(response.sentences.map(function (row) {
            return row && typeof row.trans === "string" ? row.trans : "";
        }).join("").trim().split(/\r?\n/), unique);
        var added = 0;
        for (var pair of pairs) {
            var value = this.restoreNames(pair[1], plans.get(pair[0]));
            if (!value) continue;
            this.translations().set(pair[0], value);
            added++;
        }
        return added;
    }

    // Su Korz si traduce solo il testo del post, che chiude il nome della scheda.
    italianName(item, result) {
        var title = item.title == null ? item.name : item.title;
        var value = title && result.translated.get(title);
        return value ? item.name.slice(0, -title.length) + value : item.name;
    }

    // Titoli di tutte le fonti: una richiesta per lingua e per pagina.
    async italianNames(groups) {
        var texts = [], english = [], authors = [], self = this;
        for (var group of groups) {
            for (var item of group.items) {
                if (item.author && authors.indexOf(item.author) < 0) authors.push(item.author);
                (group.site.key === "kpm" ? english : texts).push(item.title == null ? item.name : item.title);
            }
        }
        var result = await this.italian(texts, this.language(), english, authors);
        groups.forEach(function (group) {
            group.items = group.items.map(function (item) {
                var name = group.site === SIFANG ? self.sifangLabel(item.name, result, 3) : self.italianName(item, result);
                var copy = Object.assign({}, item, { name: name });
                if (name !== item.name) {
                    copy._originalTitle = item.title || item.name;
                    copy._italianTitle = result.translated.get(copy._originalTitle) || name;
                }
                return copy;
            });
        });
    }

    sifangLabel(text, result, limit) {
        if (!text || result.language === "zh" || !/[\u3400-\u9fff]/.test(text)) return text;
        if (result.translated.has(text)) return result.translated.get(text);
        var hints = this.sifangKeywords(text, limit);
        return hints.length ? hints.join(" · ") + " — " + text : text;
    }

    async sifangDetail(id) {
        // Mantieni la scheda originale in cache: la riproduzione non consulta
        // il traduttore e cambiare lingua non modifica i riferimenti salvati.
        var info = await this.sifangInfo(id), raw = info.detail, language = this.language();
        var fields = [raw.name, raw.description].concat(raw.genre.slice(2));
        // L'immagine e la traduzione procedono insieme. Solo aprendo la scheda, mai
        // per la riproduzione. Quando la salva, Mangayomi rovina ogni copertina che
        // non inizia con http: lì resta il logo e l'immagine vera sta accanto
        // all'episodio.
        var image = info.picture ? this.sifangPictures([[id, info.picture]], 7000) : {};
        info.picture = "";
        var result = await this.italian(fields, language, [], [raw.author]);
        var picture = (await image)[id];
        if (picture) {
            if (this.hasApi("imageHeaders") && /^data:image\//.test(picture)) raw.imageUrl = picture;
            for (var chapter of raw.chapters) chapter.thumbnailUrl = picture;
        }
        if (language === "zh") return raw;
        var detail = Object.assign({}, raw);
        detail.name = this.sifangLabel(raw.name, result, 3);
        var labels = [], titles = [[detail.name, raw.name]];
        for (var tag of raw.genre) {
            var label = tag === raw.author ? tag : this.sifangLabel(tag, result, 1);
            if (label !== tag) titles.push([label, tag]);
            if (labels.indexOf(label) < 0) labels.push(label);
        }
        detail.genre = labels;
        this.rememberTitles(titles);
        var parts = [];
        if (result.notice) parts.push(result.notice);
        if (result.translated.has(raw.description)) {
            parts.push(result.translated.get(raw.description));
        } else {
            var words = this.sifangKeywords(fields.join(" "), 7);
            if (words.length) parts.push("Parole chiave: " + words.join(" · "));
            if (raw.description) {
                var chinese = /[\u3400-\u9fff]/.test(raw.description);
                parts.push((chinese ? "Descrizione originale: " : "") + raw.description);
            }
        }
        if (result.translated.has(raw.name) && detail.name !== raw.name) parts.push("Titolo originale: " + raw.name);
        detail.description = parts.join("\n\n");
        return detail;
    }

    sifangPath(page, query, popular) {
        if (popular) return page > 1 ? "/page/" + page + "/" : "/";
        if (!query) return "/order/today/" + (page > 1 ? "page/" + page + "/" : "");
        if (/^\.{1,2}$|[\\/\u0000-\u001f]/.test(query)) throw new Error("SifangKTV: cerca un titolo, non un percorso.");
        // La scheda generale di ricerca mostra solo tre risultati. La sezione
        // Articoli del sito usa un percorso diverso, con paginazione propria.
        return "/search_contents/" + encodeURIComponent(query) + "/" + (page > 1 ? page + "/" : "");
    }

    sifangLogo(doc) {
        // Immagine pubblicata dal sito per la condivisione: è il logo. Resta dove
        // la copertina vera non è disponibile.
        var image = this.attr(doc.selectFirst('meta[property="og:image"]'), "content");
        return this.absolute(SIFANG, image);
    }

    sifangSource(node) {
        // L'indirizzo dell'immagine cifrata, a volte scritto fra apici inversi.
        var match = /^[`'"\s]*(https:\/\/[^`'"\s\\]+)[`'"\s]*$/.exec(this.attr(node, "z-image-loader-url"));
        return match ? match[1] : "";
    }

    // Riceve [id del post, indirizzo cifrato o ""] e restituisce le copertine
    // pronte per id. Entro il limite consegna quelle riuscite, senza errori.
    async sifangPictures(items, limit) {
        var choice, known = {}, raw = "", found = {}, pictures = {}, changed = false;
        try {
            choice = new SharedPreferences().get(SIFANG_COVERS);
        } catch (e) {}
        // Sulla TV la griglia scarta le immagini consegnate come dati: resta il logo.
        if (!items.length || choice === "logo" || Number(choice) === 1 || this.isTV) return {};
        try {
            known = JSON.parse(new SharedPreferences().getString(SIFANG_IMAGES, "") || "{}") || {};
        } catch (e) {}
        var job = { key: SIFANG_IMAGE.key, iv: SIFANG_IMAGE.iv, side: SIFANG_IMAGE.side, limit: limit };
        job.items = items.map(function (item) { return [item[0], item[1] || known[item[0]] || ""]; });
        try {
            if (typeof evaluateJavascriptViaWebview === "function") {
                // robots.txt è la pagina più leggera del sito e basta a dare l'origine.
                var reply = "window.flutter_inappwebview.callHandler('setResponse', ";
                raw = await evaluateJavascriptViaWebview(SIFANG.base + "/robots.txt", {}, [
                    "(" + sifangThumbs.toString() + ")(" + JSON.stringify(job) + ").then(function (r) { " +
                    reply + "r); }, function () { " + reply + "''); });",
                ], Math.ceil(limit / 1000) + 5);
            }
            found = JSON.parse(raw || "{}") || {};
        } catch (e) {}
        for (var item of items) {
            var value = found[item[0]];
            if (!Array.isArray(value) || String(value[1]).indexOf("data:image/jpeg;base64,") !== 0) continue;
            pictures[item[0]] = value[1];
            // Per la classifica ricorda dove sta l'immagine, così la volta dopo non
            // riapre l'articolo. Salva solo l'indirizzo, non l'immagine.
            if (!item[1] && known[item[0]] !== value[0]) {
                known[item[0]] = String(value[0]);
                changed = true;
            }
        }
        if (changed) {
            var recent = {};
            for (var id of Object.keys(known).slice(-200)) recent[id] = known[id];
            try {
                new SharedPreferences().setString(SIFANG_IMAGES, JSON.stringify(recent));
            } catch (e) {}
        }
        return pictures;
    }

    sifangByline(row, card) {
        // Autore e data sono nella riga del post, fuori dal link dell'immagine.
        // Le altre celle hanno le stesse classi, ma contengono visite e commenti.
        for (var cell of row.select(".xqbj-list-rows-bottom-tags-tag")) {
            if (/^\/author\/\d+\/$/.test(this.attr(cell, "href"))) {
                card.author = this.text(cell.selectFirst(".xqbj-list-rows-bottom-tags-text"));
            } else if (cell.select(".xqbj-icon-time").length) {
                for (var value of cell.select(".xqbj-list-rows-bottom-tags-text")) {
                    var date = this.catalogDate(this.text(value));
                    if (date) {
                        card.published = date;
                        break;
                    }
                }
            }
            if (card.author && card.published) break;
        }
    }

    async sifangList(page, query, popular, mixed) {
        var url = SIFANG.base + this.sifangPath(page, query, popular);
        if (this._sifang && this._sifang.url === url && this._sifang.until > Date.now()) return this._sifang.rows;
        var html = await this.html(SIFANG, url);
        var doc = new Document(html);
        var logo = this.sifangLogo(doc);
        // Nella home ci sono due elenchi distinti: prima la classifica, poi
        // gli articoli video. Solo questi ultimi continuano su /page/2/ ecc.
        var ranking = popular && page === 1 ? doc.select("a.rank-card-two[href]") : [];
        var articles = doc.select(".meritvideo-list .xqbj-list-rows");
        if (!ranking.length && !articles.length && !query && page === 1) {
            throw new Error("SifangKTV: elenco non disponibile.");
        }
        // Evita di riproporre un articolo in classifica anche nelle pagine
        // successive. Solo ID e numero di pagina, separati da Recenti e ricerca.
        var cache = popular && this.hasApi("cache") && mangayomi.cache;
        var key = "sifang:popular:ids", shown = {};
        if (popular && page > 1) {
            shown = this._sifangPopular || {};
            if (cache && !this._sifangPopular) {
                try { shown = JSON.parse(cache.get(key) || "{}") || {}; } catch (e) {}
            }
        }
        var list = [], images = [], seen = {}, self = this;
        function add(row, ranked) {
            var a = ranked ? row : row.selectFirst(".xqbj-list-rows-image a[href]");
            var link = self.absolute(SIFANG, self.attr(a, "href"));
            var match = SIFANG_POST.exec(link);
            if (!match || seen[link]) return;
            var id = match[1];
            if (shown[id] && shown[id] < page) return;
            // L'indicatore video non compare nei risultati di ricerca o in classifica.
            if (!ranked && !query && !a.select(".is-video").length) return;
            var name = ranked ? self.text(a.selectFirst(".rank-card-content-content-name")) : self.attr(a, "title");
            // «回家的路» e simili sono avvisi con i nuovi indirizzi del sito, non video.
            if (!name || /回家的路|永久(?:地址|域名)|发布页/.test(name) || self.jav(name) || self.banned(name)) return;
            seen[link] = true;
            if (popular) shown[id] = page;
            var card = { name: name, link: link, imageUrl: logo };
            if (!ranked) self.sifangByline(row, card);
            images.push([id, self.sifangSource(a.selectFirst("img[z-image-loader-url]"))]);
            list.push(card);
        }
        for (var ranked of ranking) add(ranked, true);
        for (var article of articles) add(article, false);
        if (popular) {
            this._sifangPopular = shown;
            if (cache) {
                try { cache.set(key, JSON.stringify(shown), 180000); } catch (e) {}
            }
        }
        var more = false;
        if (list.length) {
            var next = SIFANG.base + this.sifangPath(page + 1, query, popular);
            for (var a of doc.select(".van-pagination1 a[href]")) {
                if (this.absolute(SIFANG, this.attr(a, "href")) === next) {
                    more = true;
                    break;
                }
            }
        }
        // Insieme alle altre fonti non trattiene l'elenco troppo a lungo. Da sola
        // chiede le traduzioni durante l'attesa: italianNames() le trova già pronte.
        var early = mixed ? null : this.italian(list.map(function (card) { return card.name; }),
            this.language(), [], list.map(function (card) { return card.author; }).filter(Boolean));
        var pictures = await this.sifangPictures(images, mixed ? 6000 : 9000);
        await early;
        list.forEach(function (card, i) {
            card.imageUrl = pictures[images[i][0]] || logo;
        });
        var rows = { list: list, hasNextPage: more };
        this._sifang = { url: url, until: Date.now() + 45000, rows: rows };
        return rows;
    }

    sifangFiles(doc, postId) {
        // Solo la configurazione JSON pubblica del lettore di questo articolo.
        // Nessuna esecuzione di script della pagina e nessuna modifica agli URL.
        var files = [], seen = {};
        for (var player of doc.select(".text-content .dplayer[data-config]")) {
            if (this.attr(player, "data-post_id") !== postId) continue;
            var id = this.attr(player, "data-video_id");
            if (!/^\d{1,20}$/.test(id) || seen[id]) continue;
            var config;
            try {
                config = JSON.parse(this.attr(player, "data-config"));
            } catch (e) {
                continue;
            }
            var video = config && config.video;
            if (!video || video.type !== "hls" || typeof video.url !== "string" || !SIFANG_HLS.test(video.url)) continue;
            seen[id] = true;
            files.push({ id: id, url: video.url });
        }
        return files;
    }

    async sifangInfo(id) {
        var link = SIFANG.base + "/archives/" + id + "/";
        if (this._last && this._last.url === link && this._last.until > Date.now()) return this._last;
        var html = await this.html(SIFANG, link);
        var doc = new Document(html);
        var name = this.text(doc.selectFirst(".novel-title h1"));
        if (!name) throw new Error("SifangKTV: articolo non riconosciuto.");
        var author = this.text(doc.selectFirst(".novel-info .title h2"));
        var labels = ["SifangKTV", "Cina"];
        for (var a of doc.select(".tags-group2 a")) {
            var label = this.text(a);
            if (label && labels.indexOf(label) < 0) labels.push(label);
        }
        var words = [name, author].concat(labels).join(" ");
        if (this.jav(words) || this.banned(words)) throw new Error("Asian: contenuto escluso.");
        var files = this.sifangFiles(doc, id);
        if (!files.length) throw new Error("SifangKTV: questo post non offre un video HLS diretto.");
        var cover = this.sifangLogo(doc);
        var when = Date.parse(this.attr(doc.selectFirst('meta[property="article:published_time"]'), "content"));
        var chapters = [];
        for (var file of files) {
            // La libreria conserva soltanto il riferimento al post e al video,
            // non il collegamento temporaneo di riproduzione.
            var chapter = {
                name: files.length > 1 ? "Video " + (chapters.length + 1) + " · SifangKTV" : "Guarda · SifangKTV",
                url: link + "#video=" + file.id, thumbnailUrl: cover,
            };
            if (when > 0) chapter.dateUpload = String(when);
            if (this.hasApi("stableEpisodeIds")) chapter.id = "sifang:" + id + ":" + file.id;
            chapters.push(chapter);
        }
        var detail = {
            name: name, link: link, imageUrl: cover, author: author || SIFANG.name,
            description: this.attr(doc.selectFirst('meta[property="og:description"]'), "content"),
            genre: labels, status: 1, chapters: chapters,
        };
        var picture = this.sifangSource(doc.selectFirst(".text-content img[z-image-loader-url]"));
        this._last = { url: link, until: Date.now() + 30000, detail: detail, files: files, picture: picture };
        return this._last;
    }

    async sifangPlayer(id, videoId) {
        var info = await this.sifangInfo(id);
        var file = info.files.find(function (item) {
            return item.id === videoId;
        });
        if (!file) throw new Error("SifangKTV: video non più presente nel post.");
        var headers = { "User-Agent": UA, "Referer": SIFANG.base + "/" };
        if (this.isTV) {
            return [this.video(file.url, "HLS · SifangKTV", headers)];
        }
        return this.hlsPlayer(SIFANG, file.url, headers);
    }

    forumPath(resource, id) {
        if (!/^jstrm:[A-Za-z0-9_-]+$/.test(id)) throw new Error("98T: identificativo non valido.");
        return API + "/" + resource + "/Porn/" + encodeURIComponent(id) + ".json";
    }

    forumId(url, resource) {
        var prefix = API + "/" + resource + "/Porn/";
        if (url.indexOf(prefix) !== 0) return "";
        var match = /^jstrm(?:%3A|:)([a-zA-Z0-9_-]+)\.json$/i.exec(url.slice(prefix.length));
        if (!match) throw new Error("98T: indirizzo non valido.");
        return "jstrm:" + match[1];
    }

    forumPoster(value) {
        return /^https:\/\/covers\.debrid\.in\/[^\s\\]+$/i.test(value || "") ? value : "";
    }

    async forumList(page, query) {
        var extra = [];
        if (query) extra.push("search=" + encodeURIComponent(query));
        if (page > 1) extra.push("skip=" + (page - 1) * FORUM_PAGE);
        var path = "/catalog/Porn/98tang_chinese" + (extra.length ? "/" + extra.join("&") : "") + ".json";
        var data = await this.json(FORUM, API + path);
        if (!data || !Array.isArray(data.metas)) throw new Error("98T: catalogo non riconosciuto.");
        var list = [], seen = {};
        for (var row of data.metas) {
            if (!row || !row.name || !row.id || seen[row.id] || row.type !== "Porn") continue;
            if (!/(?:^|·)\s*国产原创\s*$/.test(row.description || "") || this.jav(row.name) || this.banned(row.name)) continue;
            seen[row.id] = true;
            list.push({
                name: row.name,
                link: this.forumPath("meta", row.id),
                imageUrl: this.forumPoster(row.poster),
            });
        }
        return { list: list, hasNextPage: list.length > 0 && data.metas.length === FORUM_PAGE };
    }

    homeSource() {
        var mode = this.originMode;
        if (mode !== "asian") return mode;
        var choice = "";
        try {
            choice = new SharedPreferences().get(HOME_KEY);
        } catch (e) {}
        return choice === KORZ.key || choice === FORUM.key ? choice : "";
    }

    serverSetting() {
        try {
            return String(new SharedPreferences().get(SERVER_KEY) || "").trim();
        } catch (e) {
            return "";
        }
    }

    async browse(page, query, selected, popular, sectionValue) {
        page = Math.max(1, Math.floor(Number(page) || 1));
        var mode = this.originMode;
        if (mode === "98t") return this.forumList(page, query);
        if (mode === "korz") selected = KORZ.key;
        // 98T espone un catalogo solo: quando è la vista iniziale va caricato
        // anche nella scheda principale, senza attribuirgli una classifica.
        if (selected === FORUM.key) popular = false;
        // Nella griglia mista entrano solo i video gratuiti. Le sezioni del
        // catalogo sono attive nella fonte dedicata e scegliendo Korz da Asian.
        var section = null;
        if (selected === KORZ.key) {
            section = KORZ_SECTIONS.find(function (entry) {
                return entry.value === (popular ? "popular" : sectionValue);
            }) || KORZ_SECTIONS[0];
        }
        var sites = DIRECT.concat([KORZ, SIFANG]);
        if (selected === FORUM.key) {
            sites.push(FORUM);
        } else if (!selected && !popular) {
            // 98T offre solo torrent. Provati il 24/12/2026 dall'Italia: su 16, solo 5
            // hanno mandato qualcosa entro tre minuti e nessuno prima di un minuto,
            // mentre i film liberi partivano in 4 secondi. Senza un server personale
            // resta quindi nel filtro Fonte, lontano dai video che partono subito.
            // Nessuna verifica del server, apertura di un torrent o altra richiesta.
            if (this.serverState().url) sites.push(FORUM);
        }
        var groups = [], failed = [], more = false, self = this;
        var keyOf = function (site) {
            return site.key + ":" + (section ? section.value : popular ? "pop" : "new") + ":" + query;
        };
        // I siti si leggono insieme: il più lento decide l'attesa, non la somma.
        var loaded = await Promise.all(sites.filter(function (site) {
            if (selected && selected !== site.key || popular && !site.popular) return false;
            // I post nuovi di Korean BJ hanno un lettore che qui non si apre: nei Recenti
            // misti sarebbero solo schede mute. Restano in Popolari, ricerca e filtro Fonte.
            if (site.key === "kbj" && !selected && !popular && !query) return false;
            if (page === 1) delete self._ends[keyOf(site)];
            return page <= (self._ends[keyOf(site)] || Infinity);
        }).map(async function (site) {
            try {
                return { site: site, rows: await (
                    site === FORUM ? self.forumList(page, query)
                        : site === KORZ ? self.korzList(page, query, popular, section)
                            : site === SIFANG ? self.sifangList(page, query, popular, !selected)
                                : self.directList(site, page, query, popular)) };
            } catch (e) {
                return { site: site, error: e };
            }
        }));
        for (var result of loaded) {
            var error = result.error;
            if (error) {
                // Niente nuovi tentativi sulle pagine successive se l'accesso è negato.
                // Un aggiornamento dalla prima pagina consente una nuova verifica.
                if (error.status === 401 || error.status === 403) this._ends[keyOf(result.site)] = page;
                if (selected) throw error;
                failed.push(error);
                continue;
            }
            groups.push({ site: result.site, items: result.rows.list });
            more = more || result.rows.hasNextPage;
            if (!result.rows.hasNextPage) this._ends[keyOf(result.site)] = page;
        }
        await this.italianNames(groups);
        // Alterna le fonti rispettando la classifica o l'ordine di ciascun sito.
        var list = [], seen = {}, titles = [];
        var longest = groups.reduce(function (max, group) {
            return Math.max(max, group.items.length);
        }, 0);
        for (var i = 0; i < longest; i++) {
            for (var group of groups) {
                var item = group.items[i];
                if (item && !seen[item.link]) {
                    var card = this.catalogCard(group.site, item, !selected);
                    list.push(card);
                    if (item._originalTitle) {
                        titles.push([item._italianTitle, item._originalTitle], [item.name, item._originalTitle],
                            [card.name, item._originalTitle]);
                    }
                    seen[item.link] = true;
                }
            }
        }
        if (titles.length) this.rememberTitles(titles);
        if (!list.length && failed.length) throw failed[0];
        return { list: list, hasNextPage: !!list.length && more };
    }

    listingChoice(filters) {
        var source = this.homeSource(), section = "all";
        for (var filter of filters || []) {
            if (!filter || filter.type_name !== "SelectFilter") continue;
            var choice = filter.values && filter.values[filter.state];
            if (!choice) continue;
            if (filter.name === "Fonte") source = choice.value || "";
            if (filter.name === KORZ_SECTION_FILTER) section = choice.value || "all";
        }
        return { source: source, section: source === KORZ.key ? section : "all" };
    }

    async getPopular(page, filters) {
        var choice = this.listingChoice(this.hasApi("filtersOnLists", 135) ? filters : null);
        // Alcune fonti hanno solo l'elenco cronologico. Se richieste da sole,
        // non scartarle come si fa nella classifica mista.
        var direct = DIRECT.find(function (site) { return site.key === choice.source; });
        var useRanking = choice.section === "all" && (!direct || !!direct.popular);
        return this.browse(page, "", choice.source, useRanking, choice.section);
    }

    async getLatestUpdates(page, filters) {
        var choice = this.listingChoice(this.hasApi("filtersOnLists", 135) ? filters : null);
        return this.browse(page, "", choice.source, false, choice.section);
    }

    async search(query, page, filters) {
        var choice = this.listingChoice(filters);
        return this.browse(page, this.original(String(query || "").trim()), choice.source, false, choice.section);
    }

    async directInfo(site, url) {
        if (this._last && this._last.url === url && this._last.until > Date.now()) return this._last;
        var html = await this.html(site, url);
        var main = this.main(html, site);
        var head = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i);
        var doc = new Document((head ? head[0] : "") + main);
        var title = this.text(doc.selectFirst(".entry-title"));
        if (!title) throw new Error(site.name + ": scheda non riconosciuta.");
        var authors = [], labels = [site.name];
        for (var link of doc.select("#video-actors a")) {
            var author = this.text(link);
            if (author && authors.indexOf(author) < 0) authors.push(author);
        }
        for (var tag of doc.select(".tags-list a")) {
            var label = this.text(tag);
            if (label && labels.indexOf(label) < 0) labels.push(label);
        }
        if (this.jav([title, url].concat(labels).join(" ")) || this.banned(title)) throw new Error("Asian: contenuto escluso.");
        // Solo Film coreani pubblica una trama, in inglese, a volte con un'intestazione.
        var plot = [];
        for (var part of site.key === "kpm" ? doc.select(".video-description .desc p") : []) {
            var line = this.text(part);
            if (line && !/:$/.test(line)) plot.push(line);
        }
        var cover = this.attr(doc.selectFirst('meta[property="og:image"]'), "content");
        var date = this.attr(doc.selectFirst('meta[property="article:published_time"]'), "content");
        var frame = doc.selectFirst(".video-player iframe");
        var media = "";
        if (site.key === "kpm") {
            var markup = this.attr(frame, "srcdoc");
            if (markup) {
                var player = new Document(markup);
                media = this.attr(player.selectFirst('video source[type="video/mp4"]'), "src");
            }
        } else if (site.key === "kbj") {
            media = this.attr(frame, "src");
        } else if (site.key === "cams") {
            var file = /\bvar\s+cfg\s*=\s*\{\s*file\s*:\s*"([^"\r\n]+)"/.exec(main);
            if (file) media = file[1].replace(/\\\//g, "/");
        }
        var chapter = { name: "Guarda · " + site.name, url: url, thumbnailUrl: this.absolute(site, cover) };
        var when = Date.parse(date);
        if (when > 0) chapter.dateUpload = String(when);
        var detail = {
            name: title, link: url, imageUrl: chapter.thumbnailUrl,
            author: authors.join(", ") || site.name,
            description: site.name + (authors.length ? " · " + authors.join(", ") : ""),
            genre: labels, status: 1, chapters: [chapter],
        };
        // Non proporre un episodio se la scheda usa un altro lettore.
        if (site.key === "kbj" && !KBJ_EMBED.test(media)) {
            detail.chapters = [];
            detail.description = KBJ_NON_COMPATIBILE + "\n" + detail.description;
        }
        // Non conservare né il documento né la dichiarazione del player su disco.
        this._last = { url: url, until: Date.now() + 90000, detail: detail, media: media, authors: authors, plot: plot };
        return this._last;
    }

    async directDetail(site, url) {
        var info = await this.directInfo(site, url), raw = info.detail;
        // I nomi d'arte restano come sono, anche quando il sito li usa come tag.
        var tags = raw.genre.slice(1).filter(function (tag) { return info.authors.indexOf(tag) < 0; });
        var english = site.key === "kpm" ? [raw.name].concat(info.plot, tags) : site.key === "cams" ? tags : [];
        var result = await this.italian([raw.name].concat(info.plot, tags), this.language(), english, info.authors);
        var italian = function (text) {
            return info.authors.indexOf(text) >= 0 ? text : result.translated.get(text) || text;
        };
        var name = italian(raw.name);
        this.rememberTitles([raw.name].concat(tags).map(function (text) { return [italian(text), text]; }));
        var notes = [raw.description, info.plot.length ? "Trama: " + info.plot.map(italian).join("\n") : ""];
        if (name !== raw.name) notes.push("Titolo originale: " + raw.name);
        notes.push(result.notice);
        return Object.assign({}, raw, {
            name: name, description: notes.filter(Boolean).join("\n\n"),
            genre: raw.genre.map(italian).filter(function (tag, i, all) { return all.indexOf(tag) === i; }),
        });
    }

    async forumInfo(id) {
        var url = this.forumPath("meta", id);
        var data = await this.json(FORUM, url);
        var row = data && data.meta;
        if (!row || row.id !== id || !row.name || !/\bvia 98tang\b/i.test(row.description || "")) {
            throw new Error("98T: scheda non disponibile nella fonte richiesta.");
        }
        if (this.jav(row.name) || this.banned(row.name)) throw new Error("Asian: contenuto escluso.");
        var name = (await this.italian([row.name], this.language())).translated.get(row.name) || row.name;
        if (name !== row.name) this.rememberTitles([[name, row.name]]);
        var image = this.forumPoster(row.poster);
        var size = /(?:^|\|)\s*([\d.]+\s*[KMGT]B?)\s*\|/i.exec(row.description);
        var description = "98T · Cina · Originali cinesi" + (size ? " · " + size[1] : "");
        // La scheda non apre il torrent. Le installazioni precedenti con il
        // proprio ID restano compatibili, ma per Asian basta un solo pacchetto.
        var legacy = this.originMode === "98t";
        var state = legacy ? null : this.serverState();
        var native = legacy || this.native98(state);
        var local = !!(!native && state.device && await this.deviceStremioReady());
        var chapters = [];
        var emptyReason = "";
        var warning = "Il P2P può condividere dati e mostrare il tuo IP agli altri partecipanti. Usa solo contenuti autorizzati.";
        if (native && this.isTV) {
            emptyReason = "Solo catalogo. Su TV usa 98T dentro Asian con il server Stremio.";
            description = emptyReason + "\n" + description;
        } else if (native || local || state.url) {
            var player = native ? "Mangayomi P2P" : local ? "Stremio sul dispositivo" : "Stremio P2P";
            if (native) description += "\nIl motore BitTorrent di Mangayomi parte solo quando tocchi Guarda.";
            else if (local) {
                description += "\nStremio risponde su questo dispositivo. Se iOS lo sospende, seleziona Magnet in Biblioteca nelle preferenze di Asian e aggiorna la scheda.";
            } else description += "\nRiproduzione tramite il server Stremio configurato.";
            description += " Servono peer disponibili.\n" + warning;
            chapters.push({ name: "Guarda · " + player, url: this.forumPath("stream", id), thumbnailUrl: image });
        } else if (state.device || state.library) {
            // L'add-on pubblica metadati JSON. La rete P2P parte solo quando
            // l'utente importa il link in una versione dell'app con Streaming Torrent.
            emptyReason = state.library ?
                "Magnet in Biblioteca. Per vedere l’episodio scegli Automatico in Asian → 98T · Riproduzione." :
                "Stremio non raggiungibile su questo dispositivo. Verifica il server nelle preferenze di Asian.";
            var help = emptyReason + "\n";
            try {
                var torrent = await this.forumTorrent(id);
                description = help + "Per provare, copia il link magnet in fondo alla descrizione. " +
                    "In Biblioteca → Anime → ⋮ → Streaming Torrent incollalo in URL torrent e tocca Aggiungi.\n" +
                    description + " · Serve una versione di Mangayomi con supporto BitTorrent e servono peer disponibili.\n" +
                    warning + "\n\n" + this.forumMagnet(torrent);
            } catch (e) {
                description = help + (e && e.message || "98T: metadati del video non disponibili.") + " Aggiorna la scheda più tardi.\n" + description;
            }
        } else {
            emptyReason = "Solo catalogo. " + state.message;
            if (!this.isTV && this.forumMode() === "catalog") {
                emptyReason += " Per vedere l’episodio scegli Automatico in Asian → 98T · Riproduzione.";
            }
            description = emptyReason + " Poi aggiorna questa scheda.\n" + description;
        }
        if (name !== row.name) description = "Titolo originale: " + row.name + "\n" + description;
        return {
            name: "98T · " + name, link: url, imageUrl: image,
            author: FORUM.name, description: description,
            genre: ["98T", "Cina", "Originali cinesi"], status: 1, chapters: chapters,
            emptyEpisodesMessage: emptyReason,
        };
    }

    async getDetail(url) {
        var full = this.originOf(url);
        var mode = this.originMode;
        if (mode === "98t" && !this.forumId(full, "meta")) throw new Error("98T: scheda non riconosciuta.");
        if (mode === "korz" && full.indexOf(KORZ.base + "/post_detail.php?") !== 0) {
            throw new Error("Korz: scheda non riconosciuta.");
        }
        var post = /^https:\/\/korz\.one\/post_detail\.php\?id=([1-9]\d{0,14})$/.exec(full);
        if (post) return this.korzDetail(post[1]);
        var sf = SIFANG_POST.exec(full);
        if (sf) return this.sifangDetail(sf[1]);
        var id = this.forumId(full, "meta");
        if (id) return this.forumInfo(id);
        var site = this.videoSite(full);
        if (!site) throw new Error("Asian: indirizzo della scheda non riconosciuto.");
        return this.directDetail(site, full);
    }

    video(url, quality, headers) {
        return { url: url, originalUrl: url, quality: quality, headers: headers };
    }

    async koreanPlayer(site, frame) {
        if (!KBJ_EMBED.test(frame)) throw new Error(KBJ_NON_COMPATIBILE);
        var html = await this.html(site, frame);
        var match = /\bsource\.src\s*=\s*["']([^"'\r\n]+)["']/.exec(html);
        var file = match ? match[1].replace(/\\\//g, "/") : "";
        if (!/^https:\/\/(?:hidden-kbj\.onlyfanleaks\.me|kbj\.31cek\.xyz)\/[^\s?#]+\.mp4(?:\?[^\s#]*)?$/i.test(file)) {
            throw new Error("Korean BJ: il lettore non ha indicato un MP4 riproducibile.");
        }
        return [this.video(file, "MP4 · Korean BJ", this.getHeaders("https://31cek.xyz/"))];
    }

    async hlsPlayer(site, master, headers) {
        var valid = site === KORZ ? KORZ_HLS : site === SIFANG ? SIFANG_HLS :
            /^https:\/\/peertube-playlists\.s3\.dataraid\.cc\/[^\s?#]+\.m3u8(?:\?[^\s#]*)?$/i;
        if (!valid.test(master)) throw new Error(site.name + ": playlist del lettore non disponibile.");
        var body = await this.request(site, master, headers);
        if (!/^#EXTM3U\b/.test(body.trim())) throw new Error(site.name + ": risposta HLS non valida.");
        var lines = body.split(/\r?\n/);
        var base = master.split("?")[0];
        var directory = base.slice(0, base.lastIndexOf("/") + 1);
        var origin = base.match(/^https:\/\/[^/]+/i)[0];
        var tracks = [], seen = {}, properties = "";
        // L'audio separato va lasciato associato alla playlist principale.
        if (/#EXT-X-MEDIA:.*TYPE=AUDIO/i.test(body) || (!/#EXT-X-STREAM-INF:/.test(body) && /#EXTINF:/.test(body))) {
            return [this.video(master, "HLS · " + site.name, headers)];
        }
        for (var raw of lines) {
            var line = raw.trim();
            if (line.indexOf("#EXT-X-STREAM-INF:") === 0) {
                properties = line;
                continue;
            }
            if (!properties || !line || line[0] === "#") continue;
            var dims = /RESOLUTION=(\d+)x(\d+)/i.exec(properties);
            var rate = /(?:[:,])BANDWIDTH=(\d+)/i.exec(properties);
            properties = "";
            var url = line;
            if (/^\/(?!\/)/.test(line)) url = origin + line;
            else if (!/^[a-z]+:/i.test(line) && line.indexOf("//") !== 0) url = directory + line;
            if (!valid.test(url) || seen[url]) continue;
            seen[url] = true;
            // Korz pubblica anche video verticali: 732x1280 è la sua variante 720p.
            var label = site === KORZ && /\/(\d+)p\/[^/]+\.m3u8$/i.exec(url);
            var height = label ? Number(label[1]) : (dims ? Number(dims[2]) : 0);
            tracks.push({ url: url, height: height, rate: rate ? Number(rate[1]) : 0 });
        }
        tracks.sort(function (a, b) {
            return b.height - a.height || b.rate - a.rate;
        });
        if (!tracks.length) throw new Error(site.name + ": nessuna variante HLS disponibile.");
        var videos = [];
        for (var track of tracks) {
            var quality = track.height ? track.height + "p" : "HLS";
            videos.push(this.video(track.url, quality + " · " + site.name, headers));
        }
        return videos;
    }

    // Dalla build 138 verificata il lettore riconosce un singolo magnet
    // anche in una fonte HTTP. Conserva tutte le scelte esplicite dell’utente.
    mixedPlayback() {
        return !this.isTV && this.hasApi("http", 138) &&
            (mangayomi.os === "ios" || mangayomi.os === "android");
    }

    native98(state) {
        return !!(state && state.device && this.mixedPlayback());
    }

    forumMode() {
        if (this.isTV) return "auto";
        try {
            var mode = new SharedPreferences().get(PLAYBACK_KEY);
            if (mode === "library" || mode === "catalog") return mode;
        } catch (e) {}
        return "auto";
    }

    serverState() {
        var choice = this.forumMode();
        if (choice === "catalog") return {
            url: "", message: "Riproduzione disattivata nelle preferenze di Asian.",
        };
        if (choice === "library") return {
            url: "", library: true, message: "Copia il magnet dalla scheda in Biblioteca → Anime → ⋮ → Streaming Torrent.",
        };
        var value = this.serverSetting();
        if (!value) {
            if (!this.isTV) return {
                url: "", device: true,
                message: "Apri Stremio completo su questo dispositivo oppure aggiorna la scheda per ottenere il magnet. Controlla le preferenze di Asian.",
            };
            return {
                url: "",
                message: "Per guardare 98T su TV indica il server Stremio nelle preferenze di Asian.",
            };
        }
        // Per il server facoltativo sono ammessi solo indirizzi espliciti:
        // non accettare percorsi, credenziali o indirizzi pubblici arbitrari.
        var match = /^(?:(https?):\/\/)?([a-z0-9.-]+)(?::(\d{1,5}))?\/?$/i.exec(value);
        if (match) {
            var protocol = (match[1] || "http").toLowerCase();
            var host = match[2].toLowerCase();
            var port = Number(match[3] || (protocol === "https" ? 12470 : 11470));
            var lan = host === "localhost" || host === "127.0.0.1";
            if (/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host)) {
                var parts = host.split(".");
                lan = parts.length === 4 && parts.every(function (part) {
                    return /^(?:0|[1-9]\d{0,2})$/.test(part) && Number(part) < 256;
                });
            }
            var secure = protocol === "https" && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+stremio\.rocks$/.test(host);
            if ((lan || secure) && port > 0 && port <= 65535) {
                return { url: protocol + "://" + host + ":" + port };
            }
        }
        return {
            url: "",
            message: "Nelle preferenze di Asian correggi l'indirizzo del server Stremio." +
                (this.isTV ? "" : " Per usare lo stesso dispositivo lascia il campo vuoto."),
        };
    }

    async deviceStremioReady() {
        // Solo l'indirizzo di loopback previsto da Stremio. Niente scansioni,
        // redirect, richieste ai tracker o invio del titolo al servizio locale.
        if (this.isTV) return false;
        try {
            var client = new Client({
                followRedirects: false, maxRedirects: 0, noProxy: true,
                connectTimeout: 1, timeout: 2,
            });
            var response = await client.get(DEVICE_SERVER + "/settings", { Accept: "application/json" });
            if (!response || Number(response.statusCode || response.status) !== 200) return false;
            var data = typeof response.body === "string" ? JSON.parse(response.body) : response.body;
            // Non usare l'URL dichiarato nella risposta né conservare le impostazioni.
            var values = data && data.values;
            return !!(values && typeof values.serverVersion === "string" &&
                /^\d+\.\d+/.test(values.serverVersion) &&
                (Number.isInteger(values.btMaxConnections) || Number.isInteger(values.btMinPeersForStable)));
        } catch (e) {
            return false;
        }
    }

    async localServer() {
        // Ricontrolla anche per gli episodi salvati: iOS può avere sospeso
        // Stremio fra la lettura della scheda e il tocco su Guarda.
        var state = this.serverState();
        if (state.device && await this.deviceStremioReady()) return DEVICE_SERVER;
        if (!state.url) throw new Error("98T: " + state.message);
        return state.url;
    }

    async forumTorrent(id) {
        var data = await this.json(FORUM, this.forumPath("stream", id));
        var rows = data && data.streams;
        if (!Array.isArray(rows)) throw new Error("98T: elenco delle sorgenti non valido.");
        var stream = rows.find(function (row) {
            return row && typeof row.infoHash === "string" && /^[a-f0-9]{40}$/i.test(row.infoHash);
        });
        if (!stream) throw new Error("98T: torrent non disponibile per questa scheda.");
        var hash = stream.infoHash.toLowerCase();
        var sources = ["dht:" + hash];
        for (var value of Array.isArray(stream.sources) ? stream.sources : []) {
            if (typeof value !== "string" || sources.indexOf(value) >= 0) continue;
            if (!/^tracker:udp:\/\/[a-z0-9.-]+\.[a-z]{2,24}:\d{1,5}\/announce$/i.test(value)) continue;
            if (/\.(?:local|internal|localhost):/i.test(value)) continue;
            var port = Number(value.match(/:(\d+)\/announce$/i)[1]);
            if (port < 1 || port > 65535) continue;
            if (value.length > 300 || sources.length >= 17) continue;
            sources.push(value);
        }
        return { hash: hash, sources: sources, fileIdx: stream.fileIdx };
    }

    forumMagnet(torrent) {
        var magnet = "magnet:?xt=urn:btih:" + torrent.hash;
        for (var source of torrent.sources) {
            if (source.indexOf("tracker:") === 0) magnet += "&tr=" + encodeURIComponent(source.slice(8));
        }
        return magnet;
    }

    async forumPlayer(id) {
        var legacy = this.originMode === "98t";
        if (legacy || this.native98(this.serverState())) {
            if (this.isTV) throw new Error("98T: su TV usa Asian con il tuo server Stremio.");
            var native = await this.forumTorrent(id);
            var video = this.video(this.forumMagnet(native), "98T · Mangayomi P2P", {});
            if (!legacy) {
                video.originalUrl = this.forumPath("stream", id);
                video.isTorrent = true;
                video.type = "torrent";
            }
            return [video];
        }
        var server = await this.localServer();
        var stream = await this.forumTorrent(id);
        var hash = stream.hash;
        var sources = stream.sources;
        // Come in stremio-core (Stream.streaming_url): se l'add-on omette
        // fileIdx, -1 fa scegliere al server il file più grande. La risposta
        // di /create non è tenuta a contenere un campo guessedFileIdx.
        var index = stream.fileIdx == null ? -1 : stream.fileIdx;
        if (!Number.isSafeInteger(index) || index < -1) {
            throw new Error("98T: indice del file non valido nella risposta dell'add-on.");
        }
        var params = sources.map(function (source) {
            return "tr=" + encodeURIComponent(source);
        });
        var url = server + "/" + hash + "/" + index + "?" + params.join("&");
        // Nessun avvio preventivo: solo il lettore richiederà il flusso.
        return [this.video(url, "98T · Stremio P2P", {})];
    }

    async getVideoList(url) {
        var full = this.originOf(url);
        var mode = this.originMode;
        if (mode === "98t" && !this.forumId(full, "stream")) throw new Error("98T: episodio non riconosciuto.");
        if (mode === "korz" && full.indexOf(KORZ.base + "/post_detail.php?") !== 0) {
            throw new Error("Korz: episodio non riconosciuto.");
        }
        var post = /^https:\/\/korz\.one\/post_detail\.php\?id=([1-9]\d{0,14})#video=([0-9a-f-]{36})$/i.exec(full);
        if (post) return this.korzPlayer(post[1], post[2]);
        var sf = /^https:\/\/sfktv66\.com\/archives\/([1-9]\d{0,14})\/#video=(\d{1,20})$/.exec(full);
        if (sf) return this.sifangPlayer(sf[1], sf[2]);
        var id = this.forumId(full, "stream");
        if (id) return this.forumPlayer(id);
        var site = this.videoSite(full);
        if (!site) throw new Error("Asian: indirizzo dell'episodio non riconosciuto.");
        var info = await this.directInfo(site, full);
        if (site.key === "kbj") return this.koreanPlayer(site, info.media);
        if (site.key === "cams") return this.hlsPlayer(site, info.media, this.getHeaders(site.base + "/"));
        if (!/^https:\/\/koreanporn\.stream\/[^\s?#]+\.mp4(?:\?[^\s#]*)?$/i.test(info.media)) {
            throw new Error("Film coreani: MP4 non disponibile nel lettore di questa scheda.");
        }
        return [this.video(info.media, "MP4 · Film coreani", this.getHeaders(site.base + "/"))];
    }

    getFilterList() {
        if (this.originMode === "98t") {
            return [{
                type_name: "HeaderFilter",
                name: this.isTV ? "Su TV usa Asian con il tuo server Stremio." :
                    "Cerca anche in cinese. Il lettore P2P di Mangayomi condivide dati e rende visibile il tuo IP ai peer.",
            }];
        }
        var sections = {
            type_name: "SelectFilter", name: KORZ_SECTION_FILTER, state: 0,
            values: KORZ_SECTIONS.map(function (item) {
                return { type_name: "SelectOption", name: item.name, value: item.value };
            }),
        };
        if (this.originMode === "korz") return [
            {
                type_name: "HeaderFilter",
                name: "Cerca un autore o un testo pubblico. Per vedere solo i video riproducibili scegli Solo video gratuiti.",
            },
            sections,
        ];
        var options = [{ type_name: "SelectOption", name: "Tutte le fonti attive", value: "" }];
        for (var site of DIRECT) {
            options.push({ type_name: "SelectOption", name: site.name, value: site.key });
        }
        var state = this.serverState();
        var forumLabel = state.url ? "98T · Cina (Stremio P2P)" :
            state.device || state.library ? "98T · Cina (torrent, spesso lenti)" : "98T · Cina (solo catalogo)";
        options.push({ type_name: "SelectOption", name: forumLabel, value: FORUM.key });
        options.push({ type_name: "SelectOption", name: KORZ.name, value: KORZ.key });
        options.push({ type_name: "SelectOption", name: SIFANG.name, value: SIFANG.key });
        var home = this.homeSource();
        var initial = options.findIndex(function (option) { return option.value === home; });
        if (this.hasApi("dependentFilters")) {
            sections.dependsOn = "Fonte";
            sections.showWhen = String(options.findIndex(function (option) { return option.value === KORZ.key; }));
        }
        return [
            {
                type_name: "HeaderFilter",
                name: "Scegli una fonte e lascia vuota la ricerca per sfogliarla. Le sezioni di Korz valgono solo per Korz. Puoi scegliere il lettore di 98T nelle preferenze di Asian.",
            },
            { type_name: "SelectFilter", name: "Fonte", state: Math.max(0, initial), values: options },
            sections,
        ];
    }

    getSourcePreferences() {
        if (this.originMode !== "asian") return [];
        var prefs = [
            {
                key: SERVER_KEY,
                editTextPreference: {
                    title: "98T · Server Stremio (facoltativo)",
                    summary: this.isTV ? "Inserisci l’indirizzo del tuo server Stremio." :
                        this.mixedPlayback() ? "Lascia vuoto per usare il lettore P2P integrato in modalità Automatica." :
                        "Lascia vuoto per usare Stremio sul dispositivo o importare il magnet in Biblioteca.",
                    value: "",
                    dialogTitle: "Server Stremio personale",
                    dialogMessage: "Indirizzo locale oppure URL HTTPS Stremio, senza credenziali o link di add-on. Il P2P può condividere dati e rendere visibile il tuo IP ai peer.",
                },
            },
            {
                key: HOME_KEY,
                listPreference: {
                    title: "Fonte all’apertura",
                    summary: "Scegli la pagina iniziale di Asian. Puoi sempre cambiare fonte dai filtri.",
                    valueIndex: 0,
                    entries: ["Tutte le fonti attive", "Korz", "98T"],
                    entryValues: ["mixed", KORZ.key, FORUM.key],
                },
            },
        ];
        if (!this.isTV) prefs.push({
            key: PLAYBACK_KEY,
            listPreference: {
                title: "98T · Riproduzione",
                summary: this.mixedPlayback() ?
                    "Automatico usa il lettore P2P integrato se non indichi un server. " +
                (this.hasApi("episodes", 141) ? "La scheda si aggiorna da sola." : "Dopo una modifica aggiorna la scheda.") :
                    "Automatico usa il server indicato. Se è vuoto, prova Stremio completo sul dispositivo e, se non risponde, mostra il magnet. Dopo una modifica aggiorna la scheda.",
                valueIndex: 0,
                entries: ["Automatico", "Magnet in Biblioteca", "Solo catalogo"],
                entryValues: ["auto", "library", "catalog"],
            },
        });
        prefs.push({
            key: SIFANG_COVERS,
            listPreference: {
                title: "SifangKTV · Copertine",
                summary: "Il sito pubblica immagini pesanti e cifrate. Mostrarle scarica circa 20 MB per pagina e richiede qualche secondo.",
                valueIndex: 0,
                entries: ["Mostra le copertine", "Solo il logo, risparmia dati"],
                entryValues: ["show", "logo"],
            },
        });
        prefs.push({
            key: LANGUAGE_KEY,
            listPreference: {
                title: "Traduzione in italiano",
                summary: "Con Google Translate titoli, trame e tag vengono inviati a Google. Le ricerche non vengono inviate. Le parole chiave valgono per SifangKTV e restano sul dispositivo. Dopo una modifica aggiorna la pagina.",
                valueIndex: 0,
                entries: ["Italiano · Google Translate", "Solo parole chiave, senza inviare testo", "Testo originale"],
                entryValues: ["google", "local", "zh"],
            },
        });
        return prefs;
    }
}
