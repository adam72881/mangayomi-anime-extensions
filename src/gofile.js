const mangayomiSources = [
    {
        "name": "Gofile",
        "lang": "it",
        "baseUrl": "https://gofile.io",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=gofile.io",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "2.9.1",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/gofile.js",
    },
];

// Come in Link universale: «Salva un link» aggiunge, «Togli i link» toglie.
// I link stanno nell'archivio dell'estensione (getString/setString). Mangayomi, per
// leggere una preferenza non ancora salvata, richiama getSourcePreferences: lì
// dentro le letture passano da un blocco (_syncing) che ferma il giro.
const STORE_LINKS = "gofile_saved_links";
const STORE_ADD_N = "gofile_add_n";
const STORE_MIGRATED = "gofile_migrated";
const STORE_REN_N = "gofile_ren_n";
const STORE_REM_N = "gofile_rem_n";
const STORE_BATCH = "gofile_last_batch";
const STORE_INFO = "gofile_folder_info";
const STORE_TOKEN = "gofile_token";
const STORE_FILES = "gofile_folder_files";
const STORE_BK_HOST = "gofile_bunkr_host";
const STORE_BK_BAD = "gofile_bunkr_bad";
const STORE_BK_PHOTOS = "gofile_bunkr_photo_albums";
const BAD_TTL = 24 * 3600000;
const STORE_FIX = "gofile_fix_1_12";
const STORE_REMOTE = "gofile_remote_cache";
const STORE_PUSH_N = "gofile_push_n";
const STORE_PUSH_STATUS = "gofile_push_status";
const STORE_PUSH_PENDING = "gofile_push_pending";
const STORE_UNDO = "gofile_undo_last";
const STORE_UNDO_N = "gofile_undo_n";
const STORE_TOK_N = "gofile_tok_n";
const STORE_CONFIRM_N = "gofile_cfm_n";
const STORE_PREF_MIG = "gofile_pref_mig_126";
const STORE_URL_LOCK = "gofile_url_lock_1261";
const STORE_REMOTE_DEL = "gofile_remote_del";
const STORE_REMOTE_RESTORE = "gofile_remote_restore";
const STORE_PUSH_AT = "gofile_push_at";
const STORE_FEED = "gofile_feed_195";
// Copia interna del token. Leggerla con setting() mentre si costruiscono le preferenze
// fa richiamare getSourcePreferences in loop (app in crash): si legge solo dentro syncLinks.
const MIRROR_URL = "gofile_m_remote_url";
const MIRROR_TOKEN = "gofile_m_remote_token";
const REMOTE_TTL = 60000;
// Lista link condivisa: un file di testo (un link per riga) nel repository. Non è
// un'impostazione: è sempre questo indirizzo.
const DEFAULT_REMOTE_URL = "https://raw.githubusercontent.com/adam72881/mangayomi-anime-extensions/main/links/gofile.txt";
// Domini di Bunkr: alcuni operatori italiani ne bloccano qualcuno, si prova il successivo.
const BUNKR_HOSTS = ["bunkr.cr", "bunkr.si", "bunkr.fi", "bunkr.ph", "bunkr.ws", "bunkr.site", "bunkr.pk"];
// Indice pubblico di Bunkr con API JSON in chiaro (niente anti-bot): cerca album e file.
const BUNKR_SEARCH_HOST = "bunkrsearch.link";

const BK_CATALOG = "https://bunkrsearch.com";
const BK_THUMBS = "https://cdn.bunkrsearch.com";
const BK_HOME_PREF = "gofile_bk_home";
const GOFILE_FEED_URL = "https://raw.githubusercontent.com/zeichi126-dot/gofile-feed/main/data/gofile-feed.json";
const GOFILE_FEED_TTL = 15 * 60000;
const GOFILE_FEED_KEY = "gf-feed:titles:2";
const GOFILE_LOGO = "https://gofile.io/assets/img/logo-small-og.png";
const BK_CATEGORY_FILTER = "Categoria Bunkr Search";
const BK_COVERS = "gofile_bk_covers_2";
const BK_PROGRESS = "gofile_bk_category_1_";
const FILES_TTL = 6 * 3600000;
// Versione dello schema della cache (lista file di una scheda). Aumentandola, le schede
// salvate con una versione precedente vengono rilette una volta, anche se non scadute:
// così i miglioramenti nella lettura (es. album Bunkr completi) prendono effetto senza
// dover togliere e rimettere il link.
const READ_V = 2;
const VIDEO_EXT = /\.(mp4|mkv|webm|mov|m4v|avi|ts|m3u8)$/i;
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const VERSION = mangayomiSources[0].version;

// Anche quando l'API non risponde, conserva l'indirizzo della sottocartella
// dalla riga già disegnata. Non seguire il link durante la lettura del padre.
const GOFILE_DOM_ROW = `
    var row = {
        id: r.getAttribute('data-id'), type: r.getAttribute('data-type'),
        name: p ? p.textContent.trim() : '', img: img ? img.src : ''
    };
    if (row.type === 'folder') {
        var link = r.querySelector('a[href*="/d/"]');
        row.code = r.getAttribute('data-code') || r.getAttribute('data-folder-code');
        row.dl = link ? link.href : '';
        row.videoCount = r.getAttribute('data-video-count');
        row.imageCount = r.getAttribute('data-image-count');
    }
    out.rows.push(row);`;

// La lista di una cartella la disegna il JavaScript di Gofile: la pagina si apre
// nella WebView nascosta di Mangayomi, come nel browser, e lo script legge le righe.
// Si ferma appena ci sono tutte («N items» della pagina) o quando smettono di
// aumentare. Il link del file è la cartella della miniatura più il nome del file;
// per scaricarlo serve il cookie accountToken della stessa visita.
// La copertina è la miniatura del primo video: Mangayomi accetta solo indirizzi
// http (a un'immagine «data:» antepone l'indirizzo del sito e la rompe), quindi
// niente collage né ritaglio.
function listScript() {
    return `(function () {
    var last = -1, same = 0, ticks = 0;
    var timer = setInterval(function () {
        ticks++;
        var rows = document.querySelectorAll('.fm-row[data-type]');
        if (rows.length && rows.length === last) same++; else same = 0;
        last = rows.length;
        var body = document.body ? document.body.innerText : '';
        var count = parseInt((body.match(/(\\d+)\\s+items?\\b/i) || [])[1], 10);
        var complete = rows.length && count > 0 && rows.length >= count;
        var stop = !rows.length && ticks >= 6 && /not found|unreachable|password|expired|deleted|removed/i.test(body);
        // Un link con un solo file apre subito il lettore, senza lista.
        var vid = document.querySelector('video');
        var vsrc = vid ? (vid.currentSrc || vid.src || ((vid.querySelector('source') || {}).src) || '') : '';
        var single = !rows.length && /gofile\\.io\\/download\\//.test(vsrc);
        if (!(complete || single || same >= 3 || stop || ticks > 50)) return;
        clearInterval(timer);
        var out = { title: document.title, cookie: document.cookie, text: body.slice(0, 300), rows: [] };
        for (var i = 0; i < rows.length; i++) {
            var r = rows[i], p = r.querySelector('p'), img = r.querySelector('img');
            ${GOFILE_DOM_ROW}
        }
        if (single) {
            var fname = decodeURIComponent(vsrc.split('?')[0].split('/').pop());
            out.rows.push({ id: 'single', type: 'file', name: fname, img: vid.poster || vsrc.replace(/[^\\/]+$/, '') });
        }
        window.flutter_inappwebview.callHandler('setResponse', JSON.stringify(out));
    }, 500);
})();`;
}

// Lettura «forzata» di una cartella Gofile dentro la WebView: prima chiede i file
// direttamente all'API di Gofile (come fa il sito: Authorization Bearer + token del
// sito generateWT), così arrivano TUTTI in una volta, anche sulle cartelle grandi che
// la pagina non riesce a disegnare in tempo (e che sembravano «vuote»). Se l'API non
// risponde, ricade sul vecchio metodo che legge le righe già disegnate: così, nel
// caso peggiore, il comportamento resta quello di prima.
function gofileReadScript(code) {
    // Niente async/await: nella WebView di Mangayomi uno script async iniettato può
    // morire prima di chiamare setResponse, e la scheda resta «vuota» senza gf-api/gf-dom.
    return `(function () {
    var done = false, domStarted = false;
    var CODE = ${JSON.stringify(code)};
    var marks = ['start'];
    function mark(s) { if (marks.length < 14 && marks[marks.length - 1] !== s) marks.push(s); }
    function send(o) { if (done) return; done = true; o = o || {}; if (!o.t) o.t = marks.join(','); try { window.flutter_inappwebview.callHandler('setResponse', JSON.stringify(o)); } catch (e) {} }
    function later(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function fetchJson(url, opts, ms) {
        return new Promise(function (resolve, reject) {
            var finished = false;
            var timer = setTimeout(function () { if (finished) return; finished = true; reject(new Error('timeout')); }, ms || 9000);
            function finish(err, val) {
                if (finished) return;
                finished = true;
                clearTimeout(timer);
                if (err) reject(err); else resolve(val);
            }
            try {
                fetch(url, opts).then(function (res) {
                    res.text().then(function (t) {
                        var j = null;
                        try { j = JSON.parse(t); } catch (e2) {}
                        finish(null, { status: res.status, json: j || {} });
                    }, function () { finish(new Error('body')); });
                }, function (e3) { finish(e3 || new Error('fetch')); });
            } catch (e4) { finish(e4); }
        });
    }
    function tokenNow() {
        try {
            var raw = localStorage.getItem('gofile.accounts');
            if (raw) {
                var p = JSON.parse(raw), accs = p && p.accounts;
                if (accs) {
                    if (p.activeId && accs[p.activeId] && accs[p.activeId].token) return accs[p.activeId].token;
                    var k = Object.keys(accs);
                    for (var i = 0; i < k.length; i++) if (accs[k[i]] && accs[k[i]].token) return accs[k[i]].token;
                }
            }
        } catch (e) {}
        return (document.cookie.match(/accountToken=([^;]+)/) || [])[1] || '';
    }
    function makeToken(left) {
        var token = tokenNow();
        if (token) { mark('token'); return Promise.resolve(token); }
        if (left <= 0) {
            mark('new-token');
            return fetchJson('https://api.gofile.io/accounts', { method: 'POST' }, 9000).then(function (r) {
                var tok = (r.json && r.json.data && r.json.data.token) || '';
                mark(tok ? 'token' : 'no-token');
                return tok;
            }, function () { mark('no-token'); return ''; });
        }
        return later(300).then(function () { return makeToken(left - 1); });
    }
    function getWT(token, left) {
        var gen = globalThis.generateWT;
        if (typeof gen === 'function') {
            try { mark('wt'); return Promise.resolve(gen(token)); } catch (e) { return Promise.reject(e); }
        }
        if (left <= 0) { mark('no-wt'); return Promise.reject(new Error('no wt')); }
        return later(200).then(function () { return getWT(token, left - 1); });
    }
    function pack(all, state, token) {
        var rows = [], ak = Object.keys(all);
        for (var b = 0; b < ak.length; b++) {
            var it = all[ak[b]] || {};
            var row = { id: it.id, type: it.type, name: it.name || '', img: it.thumbnail || it.thumbnailUrl || '', dl: it.link || '' };
            if (it.type === 'folder') {
                row.id = it.id || ak[b];
                row.code = it.code || it.folderCode;
                row.videoCount = it.videoCount;
                row.imageCount = it.imageCount;
            }
            rows.push(row);
        }
        var text = '';
        if (state.gate === 'password') text = 'password';
        else if (state.gate === 'closed') text = 'closed';
        else if (state.gate === 'expired') text = 'expired';
        else if (state.notFound) text = 'not found';
        mark(text ? ('gate-' + text.replace(' ', '-')) : 'api-ok');
        return { title: state.title || document.title, cookie: document.cookie, token: token, text: text, rows: rows, via: 'api' };
    }
    function loadPages(token, wt, page, all, state) {
        if (page > 40 || state.stop) return Promise.resolve(pack(all, state, token));
        var q = 'page=' + page + '&pageSize=100&sortField=name&sortDirection=1';
        var url = 'https://api.gofile.io/contents/' + encodeURIComponent(CODE) + '?' + q;
        var headers = { 'Authorization': 'Bearer ' + token, 'X-Website-Token': wt, 'X-BL': (navigator.language || '') };
        function attempt(n) {
            if (page === 1 && n === 0) mark('fetch1');
            return fetchJson(url, { headers: headers }, 9000).then(function (r) {
                var j = r.json || {};
                var st = String(j.status || '');
                if (r.status === 429 || st === 'error-rateLimit') {
                    if (n >= 2) { state.stop = true; return pack(all, state, token); }
                    return later(1200).then(function () { return attempt(n + 1); });
                }
                if (r.status === 401 || st === 'error-notPremium') return Promise.reject(new Error('wt'));
                if (/error-not(found|content)/i.test(st) || r.status === 404) { state.notFound = true; state.stop = true; return pack(all, state, token); }
                var d = j.data;
                if (!d || typeof d !== 'object' || !d.type) {
                    if (page === 1) return Promise.reject(new Error('no data'));
                    return pack(all, state, token);
                }
                state.title = d.name || state.title;
                if (d.canAccess === false) {
                    state.gate = d.password ? 'password' : (d.public === false ? 'closed' : (d.expire ? 'expired' : 'closed'));
                    state.stop = true;
                    return pack(all, state, token);
                }
                if (d.type === 'file') { all[d.id || 'file'] = d; return pack(all, state, token); }
                var ch = d.children || {};
                var ks = Object.keys(ch);
                for (var a = 0; a < ks.length; a++) all[ks[a]] = ch[ks[a]];
                var total = (d.childrenCount != null) ? d.childrenCount : Object.keys(all).length;
                var meta = j.metadata || {};
                if (!ks.length || Object.keys(all).length >= total || meta.hasNextPage === false) return pack(all, state, token);
                return loadPages(token, wt, page + 1, all, state);
            });
        }
        return attempt(0);
    }
    function viaApi() {
        return makeToken(10).then(function (token) {
            if (!token) return Promise.reject(new Error('no token'));
            return getWT(token, 20).then(function (wt) {
                return loadPages(token, wt, 1, {}, { title: '', gate: '', notFound: false, stop: false });
            });
        });
    }
    function viaDom() {
        if (domStarted || done) return;
        domStarted = true;
        mark('dom-start');
        var last = -1, same = 0, ticks = 0;
        var timer = setInterval(function () {
            ticks++;
            var rows = document.querySelectorAll('.fm-row[data-type]');
            if (rows.length && rows.length === last) same++; else same = 0;
            last = rows.length;
            var body = document.body ? document.body.innerText : '';
            var count = parseInt((body.match(/(\\d+)\\s+items?/i) || [])[1], 10);
            var complete = rows.length && count > 0 && rows.length >= count;
            var marked = /not found|unreachable|password|expired|deleted|removed/i.test(body);
            var stop = !rows.length && ticks >= 6 && marked;
            var vid = document.querySelector('video');
            var vsrc = vid ? (vid.currentSrc || vid.src || ((vid.querySelector('source') || {}).src) || '') : '';
            var single = !rows.length && /gofile\\.io\\/download\\//.test(vsrc);
            if (!(complete || single || same >= 3 || stop || ticks > 50)) return;
            clearInterval(timer);
            var text = '';
            if (!rows.length && !single) {
                if (/password/i.test(body)) text = 'password';
                else if (/expired/i.test(body)) text = 'expired';
                else if (/not found|deleted|removed/i.test(body)) text = 'not found';
                else text = body.slice(0, 300);
            }
            var out = { title: document.title, cookie: document.cookie, text: text, rows: [], via: 'dom' };
            for (var i = 0; i < rows.length; i++) {
                var r = rows[i], p = r.querySelector('p'), img = r.querySelector('img');
                ${GOFILE_DOM_ROW}
            }
            if (single) { var fname = decodeURIComponent(vsrc.split('?')[0].split('/').pop()); out.rows.push({ id: 'single', type: 'file', name: fname, img: vid.poster || vsrc.replace(/[^\\/]+$/, ''), dl: vsrc }); }
            send(out);
        }, 500);
    }
    var apiSettled = false;
    var apiTimer = setTimeout(function () { if (!apiSettled) viaDom(); }, 15000);
    viaApi().then(function (o) {
        apiSettled = true;
        clearTimeout(apiTimer);
        if (done) return;
        if (o && ((o.rows && o.rows.length) || o.text)) send(o);
        else viaDom();
    }, function () {
        apiSettled = true;
        clearTimeout(apiTimer);
        if (!done) viaDom();
    });
    setTimeout(function () {
        send({ title: document.title || '', text: 'unreachable', rows: [], via: 'dom' });
    }, 22000);
})();`;
}

// Album Bunkr nella WebView. La «modalità avanzata» (?advanced=1) mette tutti i file
// nella variabile globale window.albumFiles. Sul telefono però la richiesta HTTP con
// query a volte non arriva (resta a 100). Qui carichiamo la pagina normale dell'album
// (che passa l'eventuale verifica Cloudflare e prende i cookie) e, se la lista non c'è
// già, la scarichiamo con fetch dalla stessa origine: così la query parte davvero e i
// cookie (compreso il via libera di Cloudflare) accompagnano la richiesta.
function bunkrAlbumScript() {
    return `(function () {
    var done = false;
    function send(out) { if (done) return; done = true; try { window.flutter_inappwebview.callHandler('setResponse', JSON.stringify(out)); } catch (e) {} }
    function fromList(f) { var o = { title: document.title, files: [], items: f.length }; for (var i = 0; i < f.length; i++) { var x = f[i] || {}; o.files.push({ original: x.original, slug: x.slug, type: x.type, thumbnail: x.thumbnail }); } return o; }
    function fromHtml(html) {
        var o = { title: (html.match(/<title>([^<]*)<\\/title>/i) || [])[1] || document.title, files: [], items: 0 };
        var re = /original:\\s*"((?:[^"\\\\]|\\\\.)*)"\\s*,\\s*slug:\\s*"([^"]+)"\\s*,\\s*type:\\s*"([^"]+)"[\\s\\S]*?thumbnail:\\s*"([^"]+)"/g, m;
        while ((m = re.exec(html))) { o.items++; if (m[3].indexOf('video/') !== 0 && m[3].indexOf('image/') !== 0) continue; o.files.push({ original: m[1], slug: m[2], type: m[3], thumbnail: m[4] }); }
        return o;
    }
    setTimeout(function () { if (!done) send({ title: document.title, files: [] }); }, 42000);
    var tries = 0;
    var timer = setInterval(function () {
        tries++;
        // Se la pagina caricata è già quella avanzata, i file sono in window.albumFiles.
        if (window.albumFiles && window.albumFiles.length) { clearInterval(timer); send(fromList(window.albumFiles)); return; }
        var body = document.body ? document.body.innerText : '';
        var ready = /\\/f\\//.test(document.documentElement.innerHTML) || /been deleted|been removed|does not exist|not found/i.test(body);
        if (!(ready || tries > 20)) return;  // aspetta che la pagina (o la verifica Cloudflare) sia pronta
        clearInterval(timer);
        // Scarica la modalità avanzata dalla stessa origine, con i cookie (query e via
        // libera di Cloudflare inclusi): così arriva la lista completa dei file.
        fetch(location.pathname + '?advanced=1', { credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' } })
            .then(function (r) { return r.text(); })
            .then(function (html) { send(fromHtml(html)); })
            .catch(function () { send({ title: document.title, files: [] }); });
    }, 500);
})();`;
}

// L'indice mostra i primi 60 file. Solo per un album che dichiara altri
// video, la WebView legge le schede aggiunte dal pulsante pubblico «Show more».
// Non usa URL di download né apre il lettore o i link agli altri siti.
function bkMoreScript() {
    return `(function () {
        var started = Date.now(), last = -1, idle = 0, finished = false;
        function send(items, complete) {
            if (finished) return;
            finished = true;
            var rows = [];
            for (var i = 0; i < items.length; i++) {
                var li = items[i], title = li.querySelector('[data-f="name"]');
                var play = li.querySelector('[data-f="play"]');
                if (!title || !play || play.hidden) continue;
                var image = li.querySelector('img[data-thumb]');
                rows.push({
                    externalId: li.getAttribute('data-id'), kind: 'video',
                    name: title.getAttribute('title') || title.textContent,
                    thumbPath: image ? image.getAttribute('src') : ''
                });
            }
            window.flutter_inappwebview.callHandler('setResponse', JSON.stringify({ data: rows, complete: complete }));
        }
        function step() {
            var grid = document.querySelector('[data-file-grid]');
            var items = grid ? grid.querySelectorAll('li[data-id]') : [];
            var more = grid && grid.querySelector('button[data-more]');
            if (items.length && (!more || more.hidden)) return send(items, true);
            if (Date.now() - started > 15500 || idle > 12) return send(items, false);
            if (items.length > 0 && items.length !== last && more && !more.disabled && more.getAttribute('aria-busy') !== 'true') {
                last = items.length;
                idle = 0;
                more.click();
            } else {
                idle++;
            }
            setTimeout(step, 450);
        }
        setTimeout(step, 450);
    })();`;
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

    readStore(key) {
        try { return String(new SharedPreferences().getString(key, "") || ""); } catch (e) { return ""; }
    }

    writeStore(key, value) {
        try { new SharedPreferences().setString(key, value); } catch (e) {}
    }

    // Accetta https://gofile.io/d/XXXX, gofile.io/d/XXXX o il solo codice.
    codeOf(text) {
        var s = String(text || "").trim();
        // Una sottocartella può avere soltanto l'ID completo, con trattini.
        var m = s.match(/(?:gofile\.io|^)\/d\/([A-Za-z0-9][A-Za-z0-9_-]*)/i);
        if (m) return m[1];
        return /^[A-Za-z0-9]{4,}$/.test(s) ? s : "";
    }

    // Bunkr: album /a/<id> o singolo file /f/<id> (anche /v/, /i/), su qualsiasi
    // dominio bunkr.*. Il codice interno è «bk~tipo~id», senza dominio: lo stesso
    // album con domini diversi è lo stesso link (fino alla 1.12.1 c'era anche il dominio).
    bunkrCode(text) {
        var m = String(text || "").match(/(bunkr+\.[a-z]{2,})\/([afvi])\/([A-Za-z0-9]+)/i);
        if (!m) return "";
        return "bk~" + (m[2].toLowerCase() === "a" ? "a" : "f") + "~" + m[3];
    }

    normCode(code) {
        return this.isBunkr(code) ? String(code).split("~").slice(0, 3).join("~") : code;
    }

    // filester.me/d/<slug> e i suoi mirror (filester.gg, .si, …): stesso servizio,
    // slug e API condivisi. Accettiamo qualsiasi TLD e normalizziamo su .me.
    // Codice «fl~<slug>».
    filesterCode(text) {
        var m = String(text || "").match(/filester\.[a-z]{2,}\/d\/([A-Za-z0-9]+)/i);
        return m ? "fl~" + m[1] : "";
    }

    isFilester(code) {
        return String(code).indexOf("fl~") === 0;
    }

    // pixeldrain.com: file singolo /u/<id> o lista /l/<id>, API pubblica in chiaro.
    // Codice «pd~f~<id>» (file) o «pd~l~<id>» (lista).
    pixeldrainCode(text) {
        var m = String(text || "").match(/pixeldrain\.com\/([ul])\/([A-Za-z0-9]+)/i);
        if (!m) return "";
        return "pd~" + (m[1].toLowerCase() === "l" ? "l" : "f") + "~" + m[2];
    }

    isPixeldrain(code) {
        return String(code).indexOf("pd~") === 0;
    }

    pdParts(code) {
        var p = String(code).split("~");
        return { kind: p[1], id: p[2] };
    }

    // Pagine che incapsulano un link diretto Gofile in base64 nel parametro em=
    // (es. capistock.com/ember?em=…&t=…). Il codice è «em~» più l'indirizzo intero.
    embedCode(text) {
        var m = String(text || "").match(/(?:https?:\/\/)?[A-Za-z0-9.-]+\.[a-z]{2,}\/[^\s|?]*\?[^\s|]*\bem=[A-Za-z0-9+\/=_%-]+[^\s|]*/i);
        if (!m) return "";
        var url = /^https?:/i.test(m[0]) ? m[0] : "https://" + m[0];
        // Si salva se dentro em= c'è un indirizzo qualsiasi; se non è un file Gofile,
        // la scheda lo dirà. Così un link incapsulato non sparisce in silenzio.
        return this.embedInner(url) ? "em~" + url : "";
    }

    // L'indirizzo decodificato da em=, qualunque sia il sito.
    embedInner(url) {
        var em = (String(url).match(/[?&]em=([^&#\s]+)/) || [])[1];
        var target = em ? this.b64(decodeURIComponent(em)) : "";
        return /^https?:\/\/\S+$/i.test(target) ? target : "";
    }

    isEmbed(code) {
        return String(code).indexOf("em~") === 0;
    }

    b64(str) {
        var t = String(str || "").replace(/%3D/gi, "=").replace(/-/g, "+").replace(/_/g, "/").replace(/[^A-Za-z0-9+\/=]/g, "");
        var abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", out = "", bits = 0, val = 0;
        for (var i = 0; i < t.length && t.charAt(i) !== "="; i++) {
            val = (val << 6) | abc.indexOf(t.charAt(i));
            bits += 6;
            if (bits >= 8) { bits -= 8; out += String.fromCharCode((val >> bits) & 255); }
        }
        return out;
    }

    // Indirizzo del file dentro em=, solo se è un download di Gofile (anche incompleto,
    // così un link tagliato nell'incollare si salva lo stesso e la scheda lo segnala).
    embedTarget(url) {
        var em = (String(url).match(/[?&]em=([^&#\s]+)/) || [])[1];
        var target = em ? this.b64(decodeURIComponent(em)) : "";
        return /^https?:\/\/[a-z0-9-]+\.gofile\.io\/download\//i.test(target) ? target : "";
    }

    // Vero solo se l'indirizzo è completo: cartella/tipo, id e nome del file con estensione.
    // Un link tagliato (es. finisce in «/download/di») non lo è.
    embedComplete(target) {
        return /\/download\/(?:direct|web)\/[0-9a-f]{6,}[0-9a-f-]*\/[^\/?]+\.[a-z0-9]{2,5}(?:\?|$)/i.test(String(target || ""));
    }

    linkCode(text) {
        return this.bunkrCode(text) || this.eromeCode(text) || this.turboCode(text) || this.filesterCode(text) || this.pixeldrainCode(text) || this.embedCode(text) || this.codeOf(text);
    }

    eromeCode(text) {
        var m = String(text || "").match(/erome\.com\/a\/([A-Za-z0-9]+)/i);
        return m ? "er~" + m[1] : "";
    }

    isErome(code) {
        return /^er~[A-Za-z0-9]+$/i.test(String(code || ""));
    }

    // turbo.cr: album /a/<id> (video); singolo /v/ o /d/ o /embed/ <id>. Stile «saint»:
    // il video si ottiene dall'URL firmato di /api/sign?v=<id>. Codice «tb~<id>» (album)
    // o «tb~v~<id>» (singolo video).
    turboCode(text) {
        var s = String(text || "");
        var a = s.match(/turbo\.cr\/a\/([A-Za-z0-9]+)/i);
        if (a) return "tb~" + a[1];
        var v = s.match(/turbo\.cr\/(?:v|d|embed)\/([A-Za-z0-9]+)/i);
        return v ? "tb~v~" + v[1] : "";
    }

    isTurbo(code) {
        return String(code || "").indexOf("tb~") === 0;
    }

    isBunkr(code) {
        return String(code).indexOf("bk~") === 0;
    }

    bunkrParts(code) {
        var p = String(code).split("~");
        return { kind: p[1], id: p[2], host: p[3] || this.readStore(STORE_BK_HOST) || "bunkr.si" };
    }

    linkUrl(code) {
        if (this.isEmbed(code)) return String(code).slice(3);
        if (this.isFilester(code)) return "https://filester.me/d/" + String(code).slice(3);
        if (this.isPixeldrain(code)) { var p = this.pdParts(code); return "https://pixeldrain.com/" + (p.kind === "l" ? "l" : "u") + "/" + p.id; }
        if (this.isErome(code)) return "https://www.erome.com/a/" + String(code).slice(3);
        if (this.isTurbo(code)) { var ti = String(code).slice(3); return ti.indexOf("v~") === 0 ? "https://turbo.cr/d/" + ti.slice(2) : "https://turbo.cr/a/" + ti; }
        if (!this.isBunkr(code)) return "https://gofile.io/d/" + code;
        var b = this.bunkrParts(code);
        return "https://" + b.host + "/" + b.kind + "/" + b.id;
    }

    readJson(key, fallback) {
        try { var v = this.readStore(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
    }

    setting(key) {
        try { return new SharedPreferences().get(key); } catch (e) { return null; }
    }

    // La casella «Salva un link» ha una chiave nuova dopo ogni aggiunta: così,
    // riaprendo le impostazioni, è di nuovo vuota.
    addKey() {
        return "gofile_add_" + (parseInt(this.readStore(STORE_ADD_N), 10) || 0);
    }

    _hash(str) {
        var h = 0;
        for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
        return (h >>> 0).toString(36);
    }

    // I link aggiunti con l'ultimo «Salva un link» (anche più d'uno, incollati insieme),
    // che sono ancora salvati. Se non ce ne sono, l'ultimo link.
    lastBatch(links) {
        var codes = this.readJson(STORE_BATCH, []);
        var present = {};
        for (var i = 0; i < links.length; i++) present[links[i].code] = links[i];
        var out = [];
        for (var j = 0; j < codes.length; j++) if (present[codes[j]]) out.push(present[codes[j]]);
        if (!out.length && links.length) out = [links[links.length - 1]];
        return out;
    }

    // «Nome dell'ultimo link»: vale per i link dell'ultimo salvataggio. La chiave cambia
    // dopo ogni uso (casella di nuovo vuota) e quando cambia il gruppo: Mangayomi mostra
    // la scritta salvata la prima volta, che altrimenti resterebbe quella vecchia.
    renameKey(links) {
        var batch = this.lastBatch(links);
        var sig = batch.map(function (l) { return l.code + (l.name ? "n" : ""); }).join(",");
        return "gofile_lastname_" + (parseInt(this.readStore(STORE_REN_N), 10) || 0) + "_" + this._hash(sig);
    }

    shortLink(code) {
        if (this.isEmbed(code)) return this.linkUrl(code).split("/")[2] + " (video)";
        return this.linkUrl(code).replace(/^https:\/\//, "");
    }

    // La chiave di «Togli i link» cambia dopo ogni rimozione (contatore rotante), oltre
    // a dipendere dai link correnti. Senza il contatore, togliere e poi rimettere lo
    // stesso link ricreava lo stesso stato → stessa chiave → Mangayomi riproponeva la
    // vecchia spunta «da togliere» e il link rimesso spariva di nuovo.
    removeKey(links) {
        var h = 0, str = links.map(function (l) { return l.code + "=" + (l.name || "") + (l.remote ? "~r" : ""); }).join("|");
        for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
        return "gofile_remove_" + (parseInt(this.readStore(STORE_REM_N), 10) || 0) + "_" + (h >>> 0).toString(36);
    }

    // «link | nome», «link nome» o solo il link; più link separati da spazio, senza nome.
    parseLinks(text) {
        var out = [];
        var line = String(text || "").trim();
        if (!line) return out;
        var links = line.match(/(?:https?:\/\/)?(?:www\.)?(?:gofile\.io\/d\/[A-Za-z0-9][A-Za-z0-9_-]*|bunkr+\.[a-z]{2,}\/[afvi]\/[A-Za-z0-9]+|turbo\.cr\/(?:a|v|d|embed)\/[A-Za-z0-9]+|filester\.[a-z]{2,}\/d\/[A-Za-z0-9]+|pixeldrain\.com\/[ul]\/[A-Za-z0-9]+|erome\.com\/a\/[A-Za-z0-9]+|[A-Za-z0-9.-]+\.[a-z]{2,}\/[^\s|?]*\?[^\s|]*\bem=[A-Za-z0-9+\/=_%-]+[^\s|]*)/gi) || [];
        // Più link insieme: il testo che resta (es. «… | Asuna») è il nome di tutti.
        if (links.length > 1) {
            var common = line;
            for (var j = 0; j < links.length; j++) common = common.replace(links[j], " ");
            common = common.replace(/^[\s|:;,\-–—]+|[\s|:;,\-–—]+$/g, "").slice(0, 60);
            for (var i = 0; i < links.length; i++) out.push({ code: this.linkCode(links[i]), name: common });
            return out;
        }
        var code, rest;
        if (links.length === 1) {
            code = this.linkCode(links[0]);
            rest = line.replace(links[0], " ");
        } else {
            var first = line.split(/[\s|]+/)[0];
            code = this.linkCode(first);
            rest = line.slice(first.length);
        }
        if (code) out.push({ code: code, name: rest.replace(/^[\s|:\-–—]+|[\s|:\-–—]+$/g, "").slice(0, 60) });
        return out;
    }

    // Legge «Salva un link» e «Togli i link» e aggiorna l'elenco. Si chiama da
    // Popolari, ricerca e scheda, mai da getSourcePreferences.
    savedLinks() {
        var memo = this._linksMemo;
        if (memo && Date.now() - memo.at < 1500) return memo.list.slice();
        // Leggere una voce non ancora salvata fa richiamare getSourcePreferences, che
        // a sua volta aggiornerebbe i link: durante l'aggiornamento si usa l'elenco salvato.
        if (this._syncing) return this.readJson(STORE_LINKS, []);
        this._syncing = true;
        try { return this.syncLinks(); } finally { this._syncing = false; }
    }

    syncLinks() {
        var links = this.readJson(STORE_LINKS, []);
        if (links.some(function (l) { return /^bk~[^~]+~[^~]+~/.test(l.code); })) links = this.dropBunkrHosts(links);
        var changed = false;
        var self = this;
        // Un link salvato di nuovo diventa l'ultimo (per «Nome dell'ultimo link»),
        // tenendo il suo nome se non ne scrivi uno nuovo.
        var push = function (l) {
            if (!l.code) return;
            for (var i = 0; i < links.length; i++) {
                if (links[i].code === l.code) {
                    var old = links.splice(i, 1)[0];
                    l.name = l.name || old.name;
                    break;
                }
            }
            links.push(l);
            changed = true;
        };
        // Link messi con le versioni 1.1–1.3 (campo unico o riquadri Link N / Nome N).
        if (!this.readStore(STORE_MIGRATED)) {
            this.parseLinks(String(this.setting("gofile_links") || "").split(/\r?\n/)[0]).forEach(push);
            for (var n = 1; n <= 15; n++) {
                var old = this.parseLinks(this.setting("gofile_link_" + n));
                if (old.length) { old[0].name = String(this.setting("gofile_name_" + n) || "").trim(); push(old[0]); }
            }
            this.writeStore(STORE_MIGRATED, "1");
        }
        // «Togli i link»: l'OK del riquadro è la conferma. Una spunta vuota non toglie nulla.
        // I link 🌐 sono solo nella lista condivisa: si mettono in coda solo col token.
        var pool = this.linkPool(links);
        var marked = pool.length ? this.setting(this.removeKey(pool)) : null;
        if (!marked || !marked.length) marked = [];
        this._marked = [];
        if (marked.length) {
            var localCodes = {};
            for (var li = 0; li < links.length; li++) localCodes[links[li].code] = 1;
            var localMarked = marked.filter(function (c) { return localCodes[c]; });
            var remoteOnly = marked.filter(function (c) { return !localCodes[c]; });
            var removed = links.filter(function (l) { return localMarked.indexOf(l.code) !== -1; });
            links = links.filter(function (l) { return localMarked.indexOf(l.code) === -1; });
            var remoteRemoved = [];
            if (remoteOnly.length && this.remoteToken()) {
                var byCode = {};
                this.cachedRemote().forEach(function (l) { byCode[l.code] = l; });
                remoteRemoved = remoteOnly.map(function (c) {
                    var l = byCode[c] || { code: c, name: "" };
                    return { code: c, name: l.name || "", line: this.linkUrl(c) + (l.name ? " | " + l.name : "") };
                }, this);
                this.writeStore(STORE_REMOTE_DEL, JSON.stringify(remoteOnly));
                this.setPushStatus("Rimozione segnata (" + remoteOnly.length + "). La lista condivisa si aggiorna aprendo Popolari, Recenti o la ricerca.");
            } else if (remoteOnly.length) {
                this.setPushStatus("I link 🌐 restano nella lista condivisa: serve il token GitHub per toglierli.");
            }
            this.rememberUndo(removed, remoteRemoved);
            this.dropLocalCache(removed.map(function (l) { return l.code; }));
            changed = true;
            this.writeStore(STORE_REM_N, String((parseInt(this.readStore(STORE_REM_N), 10) || 0) + 1));
        }
        var undo = this.readJson(STORE_UNDO, null);
        var undoHas = undo && ((undo.links && undo.links.length) || (undo.remote && undo.remote.length));
        if (undoHas && /^ok$/i.test(String(this.setting(this.undoKey(undo)) || "").trim())) {
            (undo.links || []).forEach(push);
            this.restoreLocalCache(undo);
            if (undo.remote && undo.remote.length) {
                var pendingDel = this.readJson(STORE_REMOTE_DEL, []) || [];
                var back = {};
                undo.remote.forEach(function (r) { back[r.code] = 1; });
                var left = pendingDel.filter(function (c) { return !back[c]; });
                this.writeStore(STORE_REMOTE_DEL, left.length ? JSON.stringify(left) : "");
                if (!pendingDel.length) this.writeStore(STORE_REMOTE_RESTORE, JSON.stringify(undo.remote));
            }
            this.writeStore(STORE_UNDO, "");
            this.writeStore(STORE_UNDO_N, String((parseInt(this.readStore(STORE_UNDO_N), 10) || 0) + 1));
            changed = true;
        }
        // La casella del nome mostrata era quella dell'elenco di prima di questa lettura.
        var renKey = this.renameKey(links);
        var added = this.parseLinks(this.setting(this.addKey()));
        if (added.length) {
            added.forEach(push);
            this.writeStore(STORE_ADD_N, String((parseInt(this.readStore(STORE_ADD_N), 10) || 0) + 1));
            this.writeStore(STORE_BATCH, JSON.stringify(added.map(function (a) { return a.code; })));
            var pend = this.readJson(STORE_PUSH_PENDING, []) || [];
            added.forEach(function (a) { if (a.code && pend.indexOf(a.code) === -1) pend.push(a.code); });
            this.writeStore(STORE_PUSH_PENDING, JSON.stringify(pend));
        }
        var newName = links.length ? String(this.setting(renKey) || "").trim() : "";
        if (newName) {
            var value = newName === "-" ? "" : newName.replace(/^[\s|]+|[\s|]+$/g, "").slice(0, 60);
            var batch = this.lastBatch(links);
            for (var bi = 0; bi < batch.length; bi++) {
                batch[bi].name = value === this.shortLink(batch[bi].code) ? "" : value;
            }
            changed = true;
            this.writeStore(STORE_REN_N, String((parseInt(this.readStore(STORE_REN_N), 10) || 0) + 1));
        }
        if (changed) this.writeStore(STORE_LINKS, JSON.stringify(links));
        // Copia URL/token nelle copie interne e raccogli l'eventuale scelta di «Aggiungi
        // alla lista condivisa» (l'invio vero, che è asincrono, lo fa getPopular).
        this.syncSettings();
        if (links.length) {
            var pushSel = this.setting(this.pushKey(links));
            if (pushSel && pushSel.length) {
                var already = {};
                this.cachedRemote().forEach(function (l) { already[l.code] = 1; });
                pushSel = pushSel.filter(function (c) { return !already[c]; });
                if (pushSel.length) {
                    this.writeStore(STORE_PUSH_PENDING, JSON.stringify(pushSel));
                    this.writeStore(STORE_PUSH_N, String((parseInt(this.readStore(STORE_PUSH_N), 10) || 0) + 1));
                }
            }
        }
        this._linksMemo = { at: Date.now(), list: links };
        return links.slice();
    }

    // 1.12.2: i codici Bunkr perdono il dominio; doppioni uniti, liste e copertine spostate.
    dropBunkrHosts(links) {
        var self = this, out = [], seen = {};
        for (var i = links.length - 1; i >= 0; i--) {
            var c = this.normCode(links[i].code);
            if (seen[c]) { if (!seen[c].name && links[i].name) seen[c].name = links[i].name; continue; }
            seen[c] = { code: c, name: links[i].name };
            out.unshift(seen[c]);
        }
        ["gofile_folder_files", "gofile_folder_info"].forEach(function (key) {
            var m = self.readJson(key, {}), n = {};
            Object.keys(m).forEach(function (k) { if (k.indexOf("g:") !== 0) n[self.normCode(k)] = m[k]; });
            self.writeStore(key, JSON.stringify(n));
        });
        this.writeStore(STORE_LINKS, JSON.stringify(out));
        return out;
    }

    // La lista condivisa è sempre il file del repository. Non è un'impostazione.
    remoteUrl() {
        return DEFAULT_REMOTE_URL;
    }

    // Link del telefono più quelli solo nel file (🌐). I doppioni restano una voce sola.
    linkPool(localLinks) {
        var seen = {}, items = [];
        (localLinks || []).forEach(function (l) {
            if (!l || !l.code || seen[l.code]) return;
            seen[l.code] = 1;
            items.push({ code: l.code, name: l.name || "", remote: false });
        });
        this.cachedRemote().forEach(function (l) {
            if (!l || !l.code || seen[l.code]) return;
            seen[l.code] = 1;
            items.push({ code: l.code, name: l.name || "", remote: true });
        });
        return items;
    }

    remoteToken() {
        var t = String(this.readStore(MIRROR_TOKEN) || "").trim();
        return t === "-" ? "" : t;
    }

    confirmKey(codes) {
        return "gofile_cfm_" + (parseInt(this.readStore(STORE_CONFIRM_N), 10) || 0) + "_" + this._hash((codes || []).join(","));
    }

    undoKey(undo) {
        var sig = (undo && undo.links || []).map(function (l) { return l.code; }).join(",");
        sig += "#" + (undo && undo.remote || []).map(function (r) { return r.code; }).join(",");
        return "gofile_undo_" + (parseInt(this.readStore(STORE_UNDO_N), 10) || 0) + "_" + this._hash(sig);
    }

    tokenKey() {
        var tail = this.remoteToken();
        return "gofile_tok_" + (parseInt(this.readStore(STORE_TOK_N), 10) || 0) + "_" + this._hash(tail ? tail.slice(-4) : "-");
    }

    // Ultimo elenco tolto: link del telefono, righe 🌐 del file, e le schede in cache
    // dei codici che non sono nella lista condivisa.
    rememberUndo(removed, remoteRows) {
        var remote = {}, list = this.cachedRemote();
        for (var i = 0; i < list.length; i++) remote[list[i].code] = 1;
        var fm = this.filesMap(), info = this.infoMap(), files = {}, infos = {};
        removed.forEach(function (l) {
            if (remote[l.code]) return;
            if (fm[l.code]) files[l.code] = fm[l.code];
            if (info[l.code]) infos[l.code] = info[l.code];
        });
        this.writeStore(STORE_UNDO, JSON.stringify({ links: removed, remote: remoteRows || [], files: files, info: infos }));
    }

    dropLocalCache(codes) {
        var remote = {}, list = this.cachedRemote();
        for (var i = 0; i < list.length; i++) remote[list[i].code] = 1;
        var fm = this.filesMap(), info = this.infoMap(), dirty = false;
        codes.forEach(function (c) {
            if (remote[c]) return;
            if (fm[c]) { delete fm[c]; dirty = true; }
            if (info[c]) { delete info[c]; dirty = true; }
        });
        if (!dirty) return;
        this.writeStore(STORE_FILES, JSON.stringify(fm));
        this.writeStore(STORE_INFO, JSON.stringify(info));
    }

    restoreLocalCache(undo) {
        var fm = this.filesMap(), info = this.infoMap();
        var files = (undo && undo.files) || {}, infos = (undo && undo.info) || {};
        Object.keys(files).forEach(function (c) { fm[c] = files[c]; });
        Object.keys(infos).forEach(function (c) { info[c] = infos[c]; });
        this.writeStore(STORE_FILES, JSON.stringify(fm));
        this.writeStore(STORE_INFO, JSON.stringify(info));
    }

    // Copia URL/token nelle copie interne. Va chiamata solo da dentro syncLinks
    // (un re-invoke di getSourcePreferences è sicuro). Il token non sta più nel valore
    // della voce: una casella vuota non lo cancella. «-» sì.
    syncSettings() {
        this.migrateFixedPrefs();
        this.migrateUrlLock();
        try {
            var typed = this.setting(this.tokenKey());
            if (typed != null && String(typed).trim()) {
                var raw = String(typed).trim();
                this.writeStore(MIRROR_TOKEN, raw === "-" ? "" : raw);
                this.writeStore(STORE_TOK_N, String((parseInt(this.readStore(STORE_TOK_N), 10) || 0) + 1));
            }
        } catch (e) {}
    }

    // Chiavi nuove, così il fork non tiene i titoli vecchi della copia salvata.
    // Il token già presente (voce precedente o copia interna) non si perde.
    migrateFixedPrefs() {
        if (this.readStore(STORE_PREF_MIG) === "1") return;
        var mirror = String(this.readStore(MIRROR_TOKEN) || "").trim();
        var oldTok = "";
        try { oldTok = String(this.setting("gofile_remote_token") || "").trim(); } catch (e) {}
        var real = function (t) { return t && t !== "-" ? t : ""; };
        var keep = real(mirror) || real(oldTok);
        if (mirror === "-" || !mirror || keep !== mirror) this.writeStore(MIRROR_TOKEN, keep);
        this.writeStore(STORE_PREF_MIG, "1");
    }

    // Una volta: se l'indirizzo interno non è quello del repository, si butta e la
    // copia della lista si riscarica. L'indirizzo non è più un'impostazione.
    migrateUrlLock() {
        if (this.readStore(STORE_URL_LOCK) === "1") return;
        var u = String(this.readStore(MIRROR_URL) || "").trim();
        if (u && u !== DEFAULT_REMOTE_URL) {
            this.writeStore(MIRROR_URL, "");
            this.writeStore(STORE_REMOTE, "");
        }
        this.writeStore(STORE_URL_LOCK, "1");
    }

    // Link letti dall'ultima volta dalla lista remota (cache locale, lettura sincrona).
    cachedRemote() {
        var url = this.remoteUrl();
        if (!url) return [];
        var c = this.readJson(STORE_REMOTE, null);
        return c && c.url === url && c.links ? c.links : [];
    }

    // Scarica la lista condivisa (se scaduta) e la mette in cache. In caso di errore di
    // rete tiene l'ultima buona. Si chiama da Popolari e dal «trascina per aggiornare».
    async refreshRemote(force) {
        var url = this.remoteUrl();
        if (!url) { if (this.readStore(STORE_REMOTE)) this.writeStore(STORE_REMOTE, ""); return; }
        var c = this.readJson(STORE_REMOTE, null);
        if (!force && c && c.url === url && Date.now() - (c.at || 0) < REMOTE_TTL) return;
        // Cache-buster: GitHub «raw» tiene il file per ~5 minuti; con un parametro unico
        // otteniamo subito la versione aggiornata (utile dopo aver aggiunto un link).
        var fetchUrl = url + (force ? (url.indexOf("?") === -1 ? "?" : "&") + "_=" + Date.now() : "");
        var res;
        try { res = await this.client.get(fetchUrl, { "User-Agent": UA, "Cache-Control": "no-cache" }); } catch (e) { return; }
        if (!res || res.statusCode !== 200) return;
        this.saveRemoteText(String(res.body || ""));
    }

    linksFromText(text) {
        var links = [], self = this, seen = {};
        String(text || "").split(/\r?\n/).forEach(function (line) {
            var t = line.trim();
            if (!t || t.charAt(0) === "#") return;
            self.parseLinks(t).forEach(function (l) { if (l.code && !seen[l.code]) { seen[l.code] = 1; links.push(l); } });
        });
        return links;
    }

    saveRemoteText(text) {
        this.writeStore(STORE_REMOTE, JSON.stringify({ url: this.remoteUrl(), at: Date.now(), links: this.linksFromText(text) }));
    }

    // Link locali più quelli della lista condivisa (i locali hanno la precedenza).
    allLinks() {
        var local = this.savedLinks(), seen = {};
        for (var i = 0; i < local.length; i++) seen[local[i].code] = 1;
        var out = local.slice(), remote = this.cachedRemote();
        for (var j = 0; j < remote.length; j++) if (!seen[remote[j].code]) { seen[remote[j].code] = 1; out.push(remote[j]); }
        return out;
    }

    customName(code) {
        var links = this.allLinks();
        for (var i = 0; i < links.length; i++) if (links[i].code === code) return links[i].name;
        return "";
    }

    // --- Scrittura sulla lista condivisa (file GitHub) -------------------------------
    // Solo un URL «raw» di GitHub è scrivibile; da esso ricaviamo repo, ramo e percorso.
    remoteApiTarget() {
        var m = String(this.remoteUrl()).match(/^https?:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/i);
        if (!m) return null;
        return { owner: m[1], repo: m[2], branch: m[3], path: m[4] };
    }

    utf8Bytes(str) {
        var out = [];
        for (var i = 0; i < str.length; i++) {
            var c = str.charCodeAt(i);
            if (c < 0x80) out.push(c);
            else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
            else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
                var cp = 0x10000 + ((c & 0x3ff) << 10) + (str.charCodeAt(++i) & 0x3ff);
                out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
            } else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
        }
        return out;
    }

    utf8FromBytes(bytes) {
        var s = "", i = 0;
        while (i < bytes.length) {
            var c = bytes[i++];
            if (c < 0x80) s += String.fromCharCode(c);
            else if (c < 0xe0) s += String.fromCharCode(((c & 0x1f) << 6) | (bytes[i++] & 0x3f));
            else if (c < 0xf0) s += String.fromCharCode(((c & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f));
            else {
                var cp = ((c & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
                cp -= 0x10000;
                s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
            }
        }
        return s;
    }

    bytesToB64(bytes) {
        var abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", out = "";
        for (var i = 0; i < bytes.length; i += 3) {
            var b1 = bytes[i], b2 = i + 1 < bytes.length ? bytes[i + 1] : NaN, b3 = i + 2 < bytes.length ? bytes[i + 2] : NaN;
            var e1 = b1 >> 2, e2 = ((b1 & 3) << 4) | (isNaN(b2) ? 0 : b2 >> 4);
            var e3 = isNaN(b2) ? 64 : (((b2 & 15) << 2) | (isNaN(b3) ? 0 : b3 >> 6)), e4 = isNaN(b3) ? 64 : (b3 & 63);
            out += abc.charAt(e1) + abc.charAt(e2) + (e3 === 64 ? "=" : abc.charAt(e3)) + (e4 === 64 ? "=" : abc.charAt(e4));
        }
        return out;
    }

    b64ToBytes(b64) {
        var abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        var t = String(b64 || "").replace(/[^A-Za-z0-9+/]/g, ""), out = [], bits = 0, val = 0;
        for (var i = 0; i < t.length; i++) {
            val = (val << 6) | abc.indexOf(t.charAt(i));
            bits += 6;
            if (bits >= 8) { bits -= 8; out.push((val >> bits) & 255); }
        }
        return out;
    }

    pushStatus() { return this.readStore(STORE_PUSH_STATUS); }
    setPushStatus(t) { this.writeStore(STORE_PUSH_STATUS, String(t || "")); }

    pushKey(localLinks) {
        var remote = {}, list = this.cachedRemote();
        for (var r = 0; r < list.length; r++) remote[list[r].code] = 1;
        // La firma include chi è già nel file: su iPhone una chiave ferma teneva
        // l'elenco della prima volta (una sola voce) anche dopo che i link erano tre.
        var str = localLinks.map(function (l) { return l.code + (remote[l.code] ? "*" : ""); }).join("|") + "#" + list.length;
        var h = 0;
        for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
        return "gofile_push_" + (parseInt(this.readStore(STORE_PUSH_N), 10) || 0) + "_" + (h >>> 0).toString(36);
    }

    // true se l'invio è riuscito (o non c'era nulla da aggiungere). Su 409 si rilegge
    // lo sha e si riprova una volta. Il chiamante cancella STORE_PUSH_PENDING solo allora.
    async pushToRemote(codes) {
        var first = await this.pushAttempt(codes);
        if (first !== "conflict") return first === true;
        var second = await this.pushAttempt(codes);
        if (second === "conflict") {
            this.setPushStatus("GitHub ha risposto 409 alla scrittura: conflitto, il file è cambiato. Si riprova alla prossima apertura.");
            return false;
        }
        return second === true;
    }

    async flushPush() {
        if (this._flushing) return false;
        var pending = this.readJson(STORE_PUSH_PENDING, null);
        if (!pending || !pending.length) return false;
        this._flushing = true;
        try {
            var ok = await this.pushToRemote(pending);
            if (ok) this.writeStore(STORE_PUSH_PENDING, "");
            return !!ok;
        } catch (e) { return false; }
        finally { this._flushing = false; }
    }

    pushWhen() {
        var d = new Date();
        var p = function (n) { return (n < 10 ? "0" : "") + n; };
        return p(d.getDate()) + "/" + p(d.getMonth() + 1) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
    }

    shortPush() {
        var s = String(this.pushStatus() || "");
        if (!s) return "";
        var added = s.match(/Aggiunti (\d+)/);
        if (added) {
            var when = this.readStore(STORE_PUSH_AT);
            return "ultimo invio: +" + added[1] + (when ? " il " + when : "");
        }
        if (/già nella lista/.test(s)) return "ultimo invio: già presenti";
        var removedN = s.match(/Tolti (\d+)/);
        if (removedN) return "ultimo invio: -" + removedN[1];
        if (/Manca il token|serve il token/.test(s)) return "ultimo invio: manca token";
        if (/non è un file GitHub/.test(s)) return "ultimo invio: non scrivibile";
        var sc = s.match(/risposto (\d+)/);
        if (sc) return "ultimo invio: errore " + sc[1];
        if (/rete/.test(s)) return "ultimo invio: errore di rete";
        return "ultimo invio: errore";
    }

    countsTitle() {
        return this.cachedRemote().length + " nella lista condivisa";
    }

    statusTitle() {
        var tok = this.remoteToken() ? "token ✓" : "token non impostato";
        var sp = this.shortPush();
        var s = "ℹ️ " + this.cachedRemote().length + " link nella lista condivisa · " + tok;
        return sp ? s + " · " + sp : s;
    }

    addTitle() {
        var sp = this.shortPush();
        return "➕ " + this.countsTitle() + (sp ? " · " + sp : "");
    }

    // Dei codici scelti, quelli il cui link compare nel testo del documento.
    codesInText(codes, text) {
        var self = this, t = String(text || "");
        return (codes || []).filter(function (c) { return t.indexOf(self.linkUrl(c)) !== -1; });
    }

    // Toglie dai link salvati sul telefono i codici indicati (sono ora nel documento):
    // così un link caricato nella lista condivisa sparisce da Popolari e resta in Recenti.
    removeFromPhone(codes) {
        if (!codes || !codes.length) return;
        var drop = {};
        codes.forEach(function (c) { drop[c] = 1; });
        var links = this.readJson(STORE_LINKS, []);
        var kept = links.filter(function (l) { return !drop[l.code]; });
        if (kept.length !== links.length) {
            this.writeStore(STORE_LINKS, JSON.stringify(kept));
            this._linksMemo = null;
        }
    }

    // Aggiunge i link scelti al file GitHub della lista condivisa. Legge il contenuto
    // attuale (per il suo sha), accoda le righe mancanti e rimanda indietro il file.
    async pushAttempt(codes) {
        var tok = this.remoteToken();
        var tgt = this.remoteApiTarget();
        if (!tok) { this.setPushStatus("Manca il token GitHub: mettilo in «Token GitHub»."); return false; }
        if (!tgt) { this.setPushStatus("La lista condivisa non è un file GitHub su cui scrivere."); return false; }
        var api = "https://api.github.com/repos/" + tgt.owner + "/" + tgt.repo + "/contents/" + tgt.path;
        var hdr = { "Authorization": "token " + tok, "Accept": "application/vnd.github+json", "Content-Type": "application/json", "User-Agent": UA };
        var cur = "", sha = "";
        try {
            var g = await this.client.get(api + "?ref=" + encodeURIComponent(tgt.branch), hdr);
            if (g && g.statusCode === 200) { var j = JSON.parse(String(g.body || "{}")); sha = j.sha || ""; cur = this.utf8FromBytes(this.b64ToBytes(j.content || "")); }
            else if (!g || g.statusCode !== 404) { this.setPushStatus("GitHub ha risposto " + (g && g.statusCode) + " alla lettura. Controlla il token."); return false; }
        } catch (e) { this.setPushStatus("Non riesco a leggere il file (rete?)."); return false; }
        var links = this.savedLinks(), byCode = {};
        for (var i = 0; i < links.length; i++) byCode[links[i].code] = links[i];
        var add = [];
        for (var k = 0; k < codes.length; k++) {
            var l = byCode[codes[k]]; if (!l) continue;
            var url = this.linkUrl(l.code);
            if (cur.indexOf(url) !== -1) continue; // già presente nel file
            add.push(url + (l.name ? " | " + l.name : ""));
        }
        if (!add.length) {
            // Già nel documento: tolgo comunque dal telefono i codici scelti che ci sono.
            this.removeFromPhone(this.codesInText(codes, cur));
            this.setPushStatus("Erano già nella lista condivisa.");
            return true;
        }
        var next = cur.replace(/\s*$/, "") + "\n" + add.join("\n") + "\n";
        var body = { message: "Aggiungi " + add.length + " link da Mangayomi", content: this.bytesToB64(this.utf8Bytes(next)), branch: tgt.branch };
        if (sha) body.sha = sha;
        try {
            var p = await this.client.put(api, hdr, body);
            if (p && (p.statusCode === 200 || p.statusCode === 201)) {
                // Tutta la lista, non solo il link appena aggiunto: altrimenti la copia
                // sul telefono restava di una voce anche se il file ne aveva tre.
                this.saveRemoteText(next);
                // Il link è ora nel documento: lo tolgo dal telefono (si sposta in Recenti).
                this.removeFromPhone(this.codesInText(codes, next));
                this.writeStore(STORE_PUSH_AT, this.pushWhen());
                this.setPushStatus("Aggiunti " + add.length + " link alla lista condivisa. ✓");
                return true;
            }
            var sc = p && p.statusCode;
            if (sc === 409) return "conflict";
            var why = (sc === 401 || sc === 403) ? "il token è sbagliato o senza permesso Contents: Read and write su quel repo."
                : sc === 404 ? "repo o file non trovato (controlla l'URL della lista)."
                : sc === 422 ? "richiesta rifiutata (file troppo grande o dati non validi)."
                : "richiesta non valida; riprova.";
            this.setPushStatus("GitHub ha risposto " + sc + " alla scrittura: " + why);
            return false;
        } catch (e) { this.setPushStatus("Non riesco a scrivere il file (rete?)."); return false; }
    }

    // Toglie o rimette righe nel file GitHub. Su 409 rilegge lo sha e riprova una volta.
    // Non scrive nulla se manca il token. Il token non finisce nei messaggi.
    async editRemote(mutator, message) {
        var self = this;
        var once = async function () {
            var tok = self.remoteToken();
            var tgt = self.remoteApiTarget();
            if (!tok) { self.setPushStatus("Manca il token GitHub per aggiornare la lista condivisa."); return false; }
            if (!tgt) { self.setPushStatus("La lista condivisa non è un file GitHub su cui scrivere."); return false; }
            var api = "https://api.github.com/repos/" + tgt.owner + "/" + tgt.repo + "/contents/" + tgt.path;
            var hdr = { "Authorization": "token " + tok, "Accept": "application/vnd.github+json", "Content-Type": "application/json", "User-Agent": UA };
            var cur = "", sha = "";
            try {
                var g = await self.client.get(api + "?ref=" + encodeURIComponent(tgt.branch), hdr);
                if (g && g.statusCode === 200) { var j = JSON.parse(String(g.body || "{}")); sha = j.sha || ""; cur = self.utf8FromBytes(self.b64ToBytes(j.content || "")); }
                else if (!g || g.statusCode !== 404) { self.setPushStatus("GitHub ha risposto " + (g && g.statusCode) + " alla lettura della lista."); return false; }
            } catch (e) { self.setPushStatus("Non riesco a leggere il file (rete?)."); return false; }
            var next = mutator(cur);
            if (next == null || next === cur) { self.saveRemoteText(cur); return true; }
            var body = { message: message, content: self.bytesToB64(self.utf8Bytes(next)), branch: tgt.branch };
            if (sha) body.sha = sha;
            try {
                var p = await self.client.put(api, hdr, body);
                if (p && (p.statusCode === 200 || p.statusCode === 201)) { self.saveRemoteText(next); return true; }
                if (p && p.statusCode === 409) return "conflict";
                self.setPushStatus("GitHub ha risposto " + (p && p.statusCode) + " alla scrittura della lista.");
                return false;
            } catch (e2) { self.setPushStatus("Non riesco a scrivere il file (rete?)."); return false; }
        };
        var first = await once();
        if (first !== "conflict") return first === true;
        var second = await once();
        if (second === "conflict") {
            this.setPushStatus("Togliere dalla lista condivisa non è riuscito: GitHub ha risposto 409 due volte. Il link è ancora nel file. Si riprova aprendo Popolari o Recenti.");
            return false;
        }
        return second === true;
    }

    dropRemoteLines(text, codes) {
        var set = {}, marks = [], self = this;
        (codes || []).forEach(function (c) {
            var code = String(c || "");
            set[code] = 1;
            var parts = code.split("~");
            if (code.indexOf("bk~") === 0 && parts[2]) marks.push("/" + (parts[1] === "a" ? "a" : "f") + "/" + parts[2]);
            else if (code.indexOf("er~") === 0) marks.push("/a/" + code.slice(3));
            else if (code.indexOf("tb~v~") === 0) { marks.push("/d/" + code.slice(5)); marks.push("/v/" + code.slice(5)); }
            else if (code.indexOf("tb~") === 0) marks.push("/a/" + code.slice(3));
            else if (code.indexOf("fl~") === 0) marks.push("/d/" + code.slice(3));
            else if (code.indexOf("pd~") === 0 && parts[2]) marks.push("/" + (parts[1] === "l" ? "l" : "u") + "/" + parts[2]);
            else marks.push("/d/" + code);
        });
        var lines = String(text || "").split(/\r?\n/).filter(function (line) {
            var t = line.trim();
            if (!t || t.charAt(0) === "#") return true;
            var hit = false;
            self.parseLinks(t).forEach(function (l) { if (set[l.code]) hit = true; });
            if (!hit) {
                for (var i = 0; i < marks.length; i++) if (t.indexOf(marks[i]) !== -1) { hit = true; break; }
            }
            return !hit;
        });
        return lines.join("\n").replace(/\s*$/, "") + "\n";
    }

    addRemoteLines(text, rows) {
        var cur = String(text || "");
        (rows || []).forEach(function (row) {
            var line = row && row.line ? String(row.line).trim() : "";
            if (!line || cur.indexOf(line) !== -1) return;
            cur = cur.replace(/\s*$/, "") + "\n" + line;
        });
        return cur.replace(/\s*$/, "") + "\n";
    }

    // Le impostazioni sono una chiamata sincrona: su iPhone la promessa partita lì
    // non va avanti e il flag restava alzato, quindi la rimozione non partiva più.
    // Si scrive solo da un metodo che Mangayomi aspetta (Popolari, Recenti, scheda).
    async settleRemote() {
        var del = this.readJson(STORE_REMOTE_DEL, null);
        var restore = this.readJson(STORE_REMOTE_RESTORE, null);
        var pending = this.readJson(STORE_PUSH_PENDING, null);
        if ((!del || !del.length) && (!restore || !restore.length) && (!pending || !pending.length)) return;
        try { await this.flushRemoteEdits(); } catch (e) {
            this.setPushStatus("Togliere dalla lista condivisa non è riuscito: " + ((e && e.message) || "errore") + ". Il link è ancora nel file.");
        }
        try { await this.flushPush(); } catch (e2) {
            this.setPushStatus("Aggiungere alla lista condivisa non è riuscito: " + ((e2 && e2.message) || "errore") + ".");
        }
    }

    async flushRemoteEdits() {
        if (this._remoteEditing) return false;
        var del = this.readJson(STORE_REMOTE_DEL, null);
        var restore = this.readJson(STORE_REMOTE_RESTORE, null);
        if ((!del || !del.length) && (!restore || !restore.length)) return false;
        if (!this.remoteToken()) return false;
        this._remoteEditing = true;
        var self = this;
        try {
            if (del && del.length) {
                var ok = await this.editRemote(function (text) { return self.dropRemoteLines(text, del); }, "Togli " + del.length + " link da Mangayomi");
                if (!ok) return false;
                this.writeStore(STORE_REMOTE_DEL, "");
                this.setPushStatus("Tolti " + del.length + " link dalla lista condivisa.");
            }
            if (restore && restore.length) {
                var ok2 = await this.editRemote(function (text) { return self.addRemoteLines(text, restore); }, "Ripristina " + restore.length + " link da Mangayomi");
                if (!ok2) return false;
                this.writeStore(STORE_REMOTE_RESTORE, "");
            }
            return true;
        } catch (e) {
            this.setPushStatus("Togliere dalla lista condivisa non è riuscito: " + ((e && e.message) || "errore") + ". Il link è ancora nel file.");
            return false;
        }
        finally { this._remoteEditing = false; }
    }

    infoMap() {
        try { return JSON.parse(this.readStore(STORE_INFO) || "{}") || {}; } catch (e) { return {}; }
    }

    // Link con lo stesso nome (maiuscole e spazi non contano) sono una scheda sola,
    // «/g/<nome>», con i video di tutti i link. Senza nome: una scheda per link, «/d/<codice>».
    groupKey(name) {
        return String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
    }

    // Raggruppa per nome la lista passata (o tutti i link se non specificata).
    groupsFrom(links) {
        if (!links) links = this.allLinks();
        var byKey = {}, order = [];
        for (var i = 0; i < links.length; i++) {
            var key = links[i].name ? this.groupKey(links[i].name) : "#" + links[i].code;
            if (!byKey[key]) { byKey[key] = { key: key, name: links[i].name, codes: [], last: i }; order.push(key); }
            byKey[key].codes.push(links[i].code);
            byKey[key].last = i;
        }
        var out = order.map(function (k) { return byKey[k]; });
        out.sort(function (x, y) { return y.last - x.last; });
        return out;
    }

    groups() { return this.groupsFrom(); }

    groupOf(key) {
        // Cerca tra tutti (locali + documento) così sia Popolari sia Recenti aprono.
        var all = this.groupsFrom();
        for (var i = 0; i < all.length; i++) if (all[i].key === key) return all[i];
        return null;
    }

    filesMap() {
        return this.readJson(STORE_FILES, {});
    }

    cardPath(code) {
        if (this.isEmbed(code)) return "/em/" + encodeURIComponent(code);
        if (this.isFilester(code)) return "/fl/" + code;
        if (this.isPixeldrain(code)) return "/pd/" + code;
        if (this.isErome(code)) return "/er/" + code;
        if (this.isTurbo(code)) return "/tb/" + code;
        return (this.isBunkr(code) ? "/bk/" : "/d/") + code;
    }

    // Copertina: la miniatura del primo video (solo indirizzi http).
    coverOf(code) {
        var info = this.infoMap()[code] || {};
        if (/^http/.test(info.image || "")) return info.image;
        var f = this.filesMap()[code];
        var img = f && f.files && f.files.length ? f.files[0].img : "";
        return /^http/.test(img || "") ? img : "";
    }

    card(code, name) {
        var info = this.infoMap()[code] || {};
        return { name: name || this.customName(code) || info.name || this.shortLink(code), imageUrl: this.coverOf(code), link: this.cardPath(code) };
    }

    groupCard(g) {
        if (g.key.charAt(0) === "#") return this.card(g.codes[0], "");
        var cover = "";
        for (var i = 0; i < g.codes.length && !cover; i++) cover = this.coverOf(g.codes[i]);
        return { name: g.name, imageUrl: cover, link: "/g/" + encodeURIComponent(g.key) };
    }

    // Mantieni separati i video e i soli metadati delle sottocartelle immediate.
    // L'indirizzo /d/ rientra nello stesso getDetail del link di partenza.
    gofileListing(code, title, rows) {
        var files = [], subfolders = [];
        var valid = /^[a-z0-9][a-z0-9_-]*$/i;
        for (var row of rows) {
            if (!row) continue;
            if (row.type === "file" && VIDEO_EXT.test(row.name || "")) {
                files.push({ n: row.name, img: row.img, dl: row.dl || "" });
                continue;
            }
            if (row.type !== "folder") continue;
            var id = String(row.id || "");
            var child = String(row.code || "");
            if (!valid.test(child)) {
                var link = String(row.dl || row.link || "").match(/^(?:https?:\/\/(?:www\.)?gofile\.io)?\/d\/([a-z0-9][a-z0-9_-]*)(?:[/?#]|$)/i);
                child = link ? link[1] : id;
            }
            if (!valid.test(child) || child === code || child in Object.prototype) continue;
            var name = this.repairUtf8(String(row.name || "").trim()) || child;
            if (this.blockedTitle(name)) continue;
            var folder = {
                kind: "folder", name: name, url: this.cardPath(child),
                id: "gf:folder:" + (valid.test(id) ? id : child),
            };
            var thumb = this.absHttp(row.img || row.thumbnailUrl || row.thumbnail);
            if (thumb) folder.thumbnailUrl = thumb;
            // childrenCount comprende anche altre cartelle: non è un conteggio video.
            for (var key of ["videoCount", "imageCount"]) {
                var value = row[key];
                if ((typeof value === "number" || typeof value === "string") && /^\d+$/.test(String(value))) {
                    folder[key] = Number(value);
                }
            }
            subfolders.push(folder);
        }
        return {
            title: title, files: files, folders: subfolders.length, subfolders: subfolders,
            at: Date.now(), v: READ_V,
        };
    }

    // Solo anteprime già disponibili: mai aprire un figlio per disegnare il padre.
    gofileCover(listing, saved) {
        var self = this;
        function thumb(value) {
            var url = self.absHttp(value), path = url.split(/[?#]/)[0];
            // Una pagina con un solo video può restituire la directory al posto del poster.
            if (!/^https:\/\/[^/\s]+\/\S+$/i.test(url) || /\/$/.test(path) || VIDEO_EXT.test(path)) return "";
            return url;
        }
        var image;
        for (var file of (listing && listing.files) || []) {
            image = thumb(file && file.img);
            if (image) return image;
        }
        image = thumb(saved);
        if (image) return image;
        for (var folder of (listing && listing.subfolders) || []) {
            image = thumb(folder && folder.thumbnailUrl);
            if (image) return image;
        }
        return "";
    }

    // Legge una cartella e ricorda lista dei video, titolo e (se chiesta) copertina.
    // Se Gofile non risponde non salva niente: si riprova la volta dopo.
    readOne(code) {
        this._inflight = this._inflight || {};
        if (this._inflight[code]) return this._inflight[code];
        var self = this;
        var p = this.readOneRaw(code);
        this._inflight[code] = p;
        var clear = function () { delete self._inflight[code]; };
        p.then(clear, clear);
        return p;
    }

    async readOneRaw(code) {
        if (this.isErome(code)) return this.readErome(code);
        if (this.isTurbo(code)) return this.readTurbo(code);
        if (this.isBunkr(code)) return this.readBunkr(code);
        if (this.isFilester(code)) return this.readFilester(code);
        if (this.isPixeldrain(code)) return this.readPixeldrain(code);
        if (this.isEmbed(code)) return this.readEmbed(code);
        if (typeof evaluateJavascriptViaWebview !== "function") return { rows: [], text: "no-webview" };
        var data;
        try { data = await this.readFolder(code); } catch (e) {
            this.step("gf-catch:" + String((e && e.message) || e || "errore").replace(/\s+/g, " ").replace(/:/g, " ").slice(0, 40));
            data = null;
        }
        if (!data || (!data.rows.length && !data.text)) {
            try { data = await this.readWebFolder(code, listScript(), "old"); } catch (e2) {
                this.step("gf-catch:" + String((e2 && e2.message) || e2 || "errore").replace(/\s+/g, " ").replace(/:/g, " ").slice(0, 40));
                data = null;
            }
        }
        // L'API e la lettura della pagina sono già state provate: niente secondo
        // giro di WebView, né una cartella vuota in cache dopo un errore di rete.
        if (!data) return { rows: [], text: "unreachable", waited: true };
        var rows = data.rows;
        var notFound = !rows.length && /not found/i.test(String(data.text || ""));
        if (!rows.length && !notFound) {
            data.waited = true;
            return data;
        }
        var title = notFound ? "Gofile " + code + " (non trovata)" : String(data.title || "").replace(/\s*·\s*Gofile\s*$/i, "").trim() || code;
        if (VIDEO_EXT.test(title)) title = this.episodeName(title);
        var fm = this.filesMap();
        var listing = this.gofileListing(code, title, rows);
        fm[code] = listing;
        this.writeStore(STORE_FILES, JSON.stringify(fm));
        var map = this.infoMap();
        var old = map[code] || {};
        map[code] = { name: title, image: this.gofileCover(listing, old.image) };
        this.writeStore(STORE_INFO, JSON.stringify(map));
        data.listing = listing;
        return data;
    }

    decodeHtml(t) {
        return this.repairUtf8(String(t || "").replace(/&quot;/g, '"').replace(/&#0*39;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim());
    }

    // Un titolo cinese letto come latino (æ­·å¤±) torna agli ideogrammi.
    // Prima si rimettono i byte di Windows-1252 (virgolette, trattini) che non
    // stanno nel latino semplice, poi si rilegge come UTF-8.
    repairUtf8(s) {
        var t = String(s || "");
        if (typeof escape !== "function") return t;
        var cp = {
            "\u20ac": "\u0080", "\u201a": "\u0082", "\u0192": "\u0083", "\u201e": "\u0084",
            "\u2026": "\u0085", "\u2020": "\u0086", "\u2021": "\u0087", "\u02c6": "\u0088",
            "\u2030": "\u0089", "\u0160": "\u008a", "\u2039": "\u008b", "\u0152": "\u008c",
            "\u017d": "\u008e", "\u2018": "\u0091", "\u2019": "\u0092", "\u201c": "\u0093",
            "\u201d": "\u0094", "\u2022": "\u0095", "\u2013": "\u0096", "\u2014": "\u0097",
            "\u02dc": "\u0098", "\u2122": "\u0099", "\u0161": "\u009a", "\u203a": "\u009b",
            "\u0153": "\u009c", "\u017e": "\u009e", "\u0178": "\u009f"
        };
        if (/[\u20ac\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u017d\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u017e\u0178]/.test(t)) {
            t = t.replace(/[\u20ac\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u017d\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u017e\u0178]/g, function (ch) { return cp[ch] || ch; });
        }
        if (!/[\u0080-\u00ff]/.test(t)) return String(s || "");
        try {
            var fixed = decodeURIComponent(escape(t));
            if (fixed && fixed !== t && /[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(fixed)) return fixed;
        } catch (e) {}
        return String(s || "");
    }

    // Pagina di Bunkr dal primo dominio che risponde davvero (prima quello che ha
    // funzionato l'ultima volta). Una pagina di blocco dell'operatore non è Bunkr.
    // Un dominio bloccato può far aspettare il telefono finché non rinuncia: chi non ha
    // risposto (o ha dato una pagina di blocco) si salta per 24 ore e si prova per ultimo.
    async bunkrPage(path, host) {
        var bad = this.readJson(STORE_BK_BAD, {}), now = Date.now();
        this._soft = null;
        this._gone = null;
        var order = [this.readStore(STORE_BK_HOST), host].concat(BUNKR_HOSTS).filter(function (h, i, a) { return h && a.indexOf(h) === i; });
        var fresh = order.filter(function (h) { return !(bad[h] && now - bad[h] < BAD_TTL); });
        order = fresh.concat(order.filter(function (h) { return fresh.indexOf(h) === -1; }));
        var tried = [];
        // Tre domini al massimo. Un 404 vero di Bunkr basta: gli specchi hanno gli
        // stessi file, e provarli tutti (fino a 9 s ciascuno) faceva aspettare ogni scheda.
        for (var i = 0; i < order.length && tried.length < 3; i++) {
            var res = null, ourTimeout = false, reqErr = "";
            // Niente timer qui: questa pagina la usa anche il video (getVideoList). Su iPhone
            // la risposta arriva dopo i 12 s della 1.25.1, e se setTimeout non c'è o scatta
            // subito il timer rifiutava ogni dominio prima ancora della richiesta.
            try { res = await this.withTimeout(this.client.get("https://" + order[i] + path, { "User-Agent": UA }), 8000); } catch (e) { reqErr = (e && e.message) || "errore"; ourTimeout = reqErr === "timeout"; }
            if (ourTimeout) { this.saw("https://" + order[i] + path, null, reqErr); tried.push(order[i] + " tempo nostro scaduto"); continue; }
            var html = String((res && res.body) || "");
            var status = res ? res.statusCode : 0;
            this.saw("https://" + order[i] + path, res, reqErr);
            // Una pagina che nomina Bunkr ma non ha schede è la verifica, non l'album:
            // non la teniamo come buona e non la marchiamo morta per 24 ore.
            var usable = /theItem|original:\s*"|jsCDN/i.test(html);
            var looks = /<title>/i.test(html) && (/\|\s*Bunkr\s*<\/title>/i.test(html) || /bunkr/i.test(html.slice(0, 8000)));
            if (status === 200 && usable) {
                this.writeStore(STORE_BK_HOST, order[i]);
                if (bad[order[i]]) { delete bad[order[i]]; this.writeStore(STORE_BK_BAD, JSON.stringify(bad)); }
                var finalUrl = res.request && res.request.url ? String(res.request.url) : "";
                var finalHost = (finalUrl.match(/^https?:\/\/([^/]+)/i) || [])[1] || order[i];
                return { html: html, host: finalHost, status: 200, headers: (res && res.headers) || {}, finalUrl: finalUrl };
            }
            if (status === 404 && looks) {
                tried.push(order[i] + " file assente");
                var gonePage = { html: html, host: order[i], status: 404, tried: tried };
                this._gone = null;
                return gonePage;
            }
            if (status === 200 && looks && !usable) {
                tried.push(order[i] + " senza schede");
                if (!this._soft) this._soft = { html: html, host: order[i], status: 200, headers: (res && res.headers) || {}, finalUrl: (res.request && res.request.url) ? String(res.request.url) : "" };
                continue;
            }
            bad[order[i]] = Date.now();
            this.writeStore(STORE_BK_BAD, JSON.stringify(bad));
            tried.push(order[i] + " " + (status || "nessuna risposta"));
        }
        if (this._soft) { var soft = this._soft; this._soft = null; soft.tried = tried; return soft; }
        if (this._gone) { var gonePage = this._gone; this._gone = null; gonePage.tried = tried; return gonePage; }
        return { html: "", host: host, status: 0, tried: tried };
    }

    // Per far partire il video: i primi tre domini insieme. Si usa il primo che ha
    // il file, senza aspettare quelli fermi. Prima erano in fila, 8 secondi l'uno.
    async bunkrPageFast(path, host) {
        var bad = this.readJson(STORE_BK_BAD, {}), now = Date.now();
        var order = [this.readStore(STORE_BK_HOST), host].concat(BUNKR_HOSTS).filter(function (h, i, a) { return h && a.indexOf(h) === i; });
        var fresh = order.filter(function (h) { return !(bad[h] && now - bad[h] < BAD_TTL); });
        var pick = (fresh.length ? fresh : order).slice(0, 3);
        var self = this;
        return new Promise(function (resolve) {
            var left = pick.length, settled = false, tried = [], soft = null;
            if (!left) { resolve({ html: "", host: host, status: 0, tried: tried }); return; }
            var finish = function (page) { if (settled) return; settled = true; resolve(page); };
            pick.forEach(function (h) {
                self.withTimeout(self.client.get("https://" + h + path, { "User-Agent": UA }), 4000).then(function (res) {
                    var html = String((res && res.body) || "");
                    var status = res ? res.statusCode : 0;
                    var usable = /theItem|original:\s*"|jsCDN/i.test(html);
                    var looks = /<title>/i.test(html) && (/\|\s*Bunkr\s*<\/title>/i.test(html) || /bunkr/i.test(html.slice(0, 8000)));
                    if (status === 200 && usable) {
                        self.writeStore(STORE_BK_HOST, h);
                        if (bad[h]) { delete bad[h]; self.writeStore(STORE_BK_BAD, JSON.stringify(bad)); }
                        var finalUrl = res.request && res.request.url ? String(res.request.url) : "";
                        var finalHost = (finalUrl.match(/^https?:\/\/([^/]+)/i) || [])[1] || h;
                        finish({ html: html, host: finalHost, status: 200, headers: (res && res.headers) || {}, finalUrl: finalUrl, tried: tried });
                        return;
                    }
                    if (status === 404 && looks) {
                        tried.push(h + " file assente");
                        finish({ html: html, host: h, status: 404, tried: tried });
                        return;
                    }
                    if (status === 200 && looks && !soft) soft = { html: html, host: h, status: 200, headers: (res && res.headers) || {}, finalUrl: "" };
                    else { bad[h] = Date.now(); self.writeStore(STORE_BK_BAD, JSON.stringify(bad)); tried.push(h + " " + (status || "nessuna risposta")); }
                    left--;
                    if (!left) finish(soft || { html: "", host: host, status: 0, tried: tried });
                }, function () {
                    tried.push(h + " tempo nostro scaduto");
                    left--;
                    if (!left) finish(soft || { html: "", host: host, status: 0, tried: tried });
                });
            });
        });
    }

    // Cosa ha risposto l'ultima richiesta, senza cookie né token.
    saw(url, res, err) {
        this._saw = this._saw || [];
        if (this._saw.length >= 6) return;
        var html = String((res && res.body) || "");
        var title = (html.match(/<title>([^<]{0,80})/i) || [])[1] || "";
        title = this.decodeHtml(title).replace(/\s+/g, " ").trim().slice(0, 80);
        var finalUrl = res && res.request && res.request.url ? String(res.request.url) : String(url || "");
        var host = (finalUrl.match(/^https?:\/\/([^/]+)/i) || [])[1] || "";
        var status = res ? (res.statusCode || 0) : 0;
        var line = (host || "?") + " " + status + " " + html.length + "b";
        if (title) line += " «" + title + "»";
        if (err) line += " err=" + String(err).replace(/\s+/g, " ").slice(0, 80);
        this._saw.push(line);
    }

    step(name) {
        this._steps = this._steps || [];
        this._steps.push(name);
    }

    diagText() {
        var bits = (this._steps || []).concat(this._saw || []);
        var s = bits.join(" · ").replace(/cookie\s*[:=]\s*[^;\s]+/gi, "").replace(/\s+/g, " ").trim();
        if (s.length > 420) s = s.slice(0, 417) + "...";
        return "Diagnosi " + VERSION + (s ? ": " + s : "");
    }

    // «04:34:36 23/09/2022» (orario e data che Bunkr stampa sulla scheda) → millisecondi.
    bunkrTime(text) {
        var m = String(text || "").match(/(\d{2}):(\d{2}):(\d{2})\s+(\d{2})\/(\d{2})\/(\d{4})/);
        if (m) return Date.UTC(+m[6], +m[5] - 1, +m[4], +m[1], +m[2], +m[3]);
        var d = String(text || "").match(/(\d{2})\/(\d{2})\/(\d{4})/);
        return d ? Date.UTC(+d[3], +d[2] - 1, +d[1]) : 0;
    }

    // Cookie della risposta (nome=valore), da rimandare subito al secondo tentativo.
    cookieFrom(headers) {
        var raw = headers && (headers["set-cookie"] || headers["Set-Cookie"]) || "";
        if (raw && typeof raw !== "string") raw = raw.join ? raw.join(",") : String(raw);
        var parts = String(raw).split(/,(?=\s*[^;,\s]+=)/), bits = [];
        for (var i = 0; i < parts.length; i++) {
            var p = parts[i].split(";")[0].trim();
            if (p.indexOf("=") > 0) bits.push(p);
        }
        return bits.join("; ");
    }

    // Gli indici non distinguono sempre foto e video. Ricorda per poche ore
    // solo ID e conteggio degli album letti per intero, mai gli URL delle foto.
    knownBunkrPhotos() {
        var saved = this.readJson(STORE_BK_PHOTOS, {}) || {}, known = {};
        var since = Date.now() - FILES_TTL;
        Object.keys(saved).forEach(function (key) {
            if (/^a:[a-z0-9_-]+$/i.test(key) && saved[key] && saved[key].at > since) known[key] = saved[key];
        });
        return known;
    }

    rememberBunkrPhotos(id, count) {
        var known = this.knownBunkrPhotos(), key = "a:" + id;
        if (!count && !known[key]) return;
        delete known[key];
        if (count > 0) known[key] = { at: Date.now(), count: count };
        var keys = Object.keys(known);
        while (keys.length > 250) delete known[keys.shift()];
        this.writeStore(STORE_BK_PHOTOS, JSON.stringify(known));
    }

    onlyBunkrPhotos(known, id, count) {
        var album = known["a:" + id];
        return !!album && (!Number(count) || album.count === Number(count));
    }

    addBunkrPhoto(photos, name, src, host, slug) {
        if (!photos || photos.size >= 2000 || this.blockedTitle(name)) return;
        if (this.hasApi("albumReader", 141) && BUNKR_HOSTS.includes(host) && /^[\w-]+$/.test(slug || "")) {
            // Il lettore risolve una sola pagina quando serve, non all'apertura.
            // Qui non conservare il collegamento temporaneo all'immagine.
            photos.add("https://" + host + "/f/" + slug);
            return;
        }
        const url = this.absHttp(this.decodeHtml(src || ""));
        if (/^https:\/\/[a-z0-9.-]+\/[^\s]+$/i.test(url)) photos.add(url);
    }

    // Le miniature vengono dalla stessa scheda del file. Non aprire le pagine
    // delle singole foto e non confondere l'icona di un archivio con una foto.
    collectBunkrFiles(html, host, files, seen, photos) {
        var parts = String(html).split(/class="relative group\/item theItem"/).slice(1);
        for (var i = 0; i < parts.length; i++) {
            var p = parts[i];
            var slug = (p.match(/href="\/f\/([^"?#]+)"/) || [])[1];
            var name = this.decodeHtml((p.match(/class="truncate theName[^"]*">([^<]+)</) || [])[1] || (p.match(/title="([^"]+)"/) || [])[1] || "");
            if (!slug || seen[slug]) continue;
            var src = (p.match(/class="grid-images_box-img"[^>]*?src="([^"]+)"/) || p.match(/src="([^"]+)"[^>]*class="grid-images_box-img"/) || [])[1] || "";
            if (!VIDEO_EXT.test(name)) {
                if (/\.(?:jpe?g|webp|gif|bmp|png|avif)$/i.test(name)) this.addBunkrPhoto(photos, name, src, host, slug);
                continue;
            }
            seen[slug] = 1;
            var when = this.bunkrTime((p.match(/theDate">([^<]+)</) || [])[1] || "");
            files.push({ n: name, img: this.absHttp(src), bf: slug, bh: host, t: when });
        }
    }

    // Quante schede di file ci sono in una pagina album Bunkr, video e non.
    // Un album di sole foto ha le schede ma nessun video: non è un guasto di rete.
    bunkrItemCount(html) {
        return String(html || "").split(/class="relative group\/item theItem"/).length - 1;
    }

    // Album Bunkr dalla WebView: carica ?advanced=1 (tutti i file in window.albumFiles),
    // superando le query e l'eventuale verifica Cloudflare che bloccano l'HTTP diretto.
    async readBunkrAlbumWebview(b, host, photos) {
        if (typeof evaluateJavascriptViaWebview !== "function") return null;
        var h = host || this.readStore(STORE_BK_HOST) || "bunkr.si";
        var raw;
        try { raw = await evaluateJavascriptViaWebview("https://" + h + "/a/" + b.id, {}, [bunkrAlbumScript()], 45); } catch (e) { return null; }
        var data = null;
        try { data = JSON.parse(raw || "null"); } catch (e) {}
        if (!data) return null;
        var out = [], seen = {}, arr = data.files || [];
        for (var i = 0; i < arr.length; i++) {
            var x = arr[i] || {};
            if (!x.slug || seen[x.slug]) continue;
            if (String(x.type || "").indexOf("image/") === 0) this.addBunkrPhoto(photos, x.original, x.thumbnail, h, x.slug);
            if (String(x.type || "").indexOf("video/") !== 0) continue;
            seen[x.slug] = 1;
            out.push({ n: this.decodeHtml(x.original || "video.mp4"), img: x.thumbnail || "", bf: x.slug, bh: h });
        }
        return { title: this.decodeHtml(String(data.title || "").replace(/\s*\|\s*Bunkr\s*$/i, "")), files: out, items: typeof data.items === "number" ? data.items : arr.length };
    }

    // La pagina dell'album ha nome, miniatura e link /f/<id> di ogni file; quella di un
    // file ha la miniatura. Gli album grandi sono paginati a 100 file, quindi per
    // leggerli tutti si usa la WebView (modalità avanzata); l'HTTP paginato è il ripiego.
    async readBunkr(code) {
        var b = this.bunkrParts(code);
        var reqPath = "/" + b.kind + "/" + b.id;
        var page = await this.bunkrPage(reqPath, b.host);
        if (!page.status && b.kind !== "a") return { rows: [], text: "bunkr-blocked " + (page.tried || []).join(", "), waited: true };
        var html = page.html;
        var files = [];
        var partial = false;
        var title = this.decodeHtml((html.match(/<title>([^<]*)<\/title>/i) || [])[1] || "").replace(/\s*\|\s*Bunkr\s*$/i, "");
        if (b.kind === "a") {
            // I file della pagina già scaricata si usano subito. Le pagine dopo
            // partono 3 alla volta e si aspettano prima di rispondere. ?advanced=1
            // e la WebView restano solo se non c'è nessun video: prima partivano
            // prima, un timer le faceva risultare vuote, e la lista compariva
            // solo al refresh (entro 2 minuti la scheda si rilegge).
            var seen = {}, self = this, photos = new Set();
            this.collectBunkrFiles(html, page.host, files, seen, photos);
            // Schede viste (anche foto) e pagine che non si sono lette.
            var itemsSeen = this.bunkrItemCount(html), missed = false, onlyOther = false;
            // La prima pagina a volte è solo la verifica (niente schede) e il cookie
            // arriva con quella risposta. Si riprova subito, nello stesso giro, con
            // quel cookie e l'indirizzo dopo il rimbalzo: i file sono già nell'HTML
            // vero, senza aspettare la modalità avanzata né la WebView.
            // Se la pagina ha già le schede dell'album, anche solo foto, Bunkr ha
            // risposto: ripetere la richiesta e provare altri domini non serve.
            if (!files.length && !itemsSeen && page.status !== 404) {
                // La prima risposta sul telefono spesso non è l'album (verifica, body
                // vuoto, eccezione). Si aspetta un secondo e si ripete lo stesso host
                // col cookie, poi gli altri domini: è quello che il refresh fa dopo.
                this.step("attesa 1s");
                await this.sleep(1000);
                this.step("stesso host");
                var headers = { "User-Agent": UA, "Referer": "https://" + (page.host || b.host) + "/" };
                var cookie = this.cookieFrom(page.headers);
                if (cookie) headers.Cookie = cookie;
                var again = null, againErr = "";
                try { again = await this.client.get("https://" + (page.host || b.host) + reqPath, headers); } catch (e) { againErr = (e && e.message) || "errore"; }
                this.saw("https://" + (page.host || b.host) + reqPath, again, againErr);
                var html2 = String((again && again.body) || "");
                if (again && (again.statusCode === 200 || again.statusCode === 404) && (/theItem|original:\s*"/i.test(html2) || again.statusCode === 404)) {
                    var hop = again.request && again.request.url ? String(again.request.url) : "";
                    var hopHost = (hop.match(/^https?:\/\/([^/]+)/i) || [])[1] || page.host;
                    page.host = hopHost;
                    page.status = again.statusCode;
                    page.headers = again.headers || {};
                    html = html2;
                    this.collectBunkrFiles(html, page.host, files, seen, photos);
                    itemsSeen += this.bunkrItemCount(html2);
                }
            }
            if (!files.length && !itemsSeen && page.status !== 404) {
                this.step("altri host");
                var skip = page.host || "";
                var extra = 0;
                for (var hi = 0; hi < BUNKR_HOSTS.length && !files.length && extra < 2; hi++) {
                    if (BUNKR_HOSTS[hi] === skip) continue;
                    extra++;
                    var alt = null, altErr = "";
                    try { alt = await this.withTimeout(this.client.get("https://" + BUNKR_HOSTS[hi] + reqPath, { "User-Agent": UA }), 8000); } catch (e2) { altErr = (e2 && e2.message) || "errore"; }
                    this.saw("https://" + BUNKR_HOSTS[hi] + reqPath, alt, altErr);
                    var htmlA = String((alt && alt.body) || "");
                    if (!alt || alt.statusCode === 404) { if (alt && alt.statusCode === 404) { page.status = 404; break; } continue; }
                    if (!/theItem|original:\s*"/i.test(htmlA)) continue;
                    page.host = BUNKR_HOSTS[hi];
                    page.status = alt.statusCode;
                    html = htmlA;
                    this.collectBunkrFiles(html, page.host, files, seen, photos);
                    itemsSeen += this.bunkrItemCount(htmlA);
                }
            }
            var expMax = 1, pmx = html.match(/[?&]page=(\d+)/g) || [];
            for (var xi = 0; xi < pmx.length; xi++) { var xn = parseInt(pmx[xi].replace(/\D/g, ""), 10) || 1; if (xn > expMax) expMax = xn; }
            if (files.length) this.saveBunkrProgress(code, title, files, expMax > 1);
            var maxPg = Math.min(expMax > 1 ? expMax : 1, 20);
            var pages = [];
            for (var pg = 2; pg <= maxPg; pg++) pages.push(pg);
            for (var bi = 0; bi < pages.length; bi += 3) {
                var slice = pages.slice(bi, bi + 3);
                var bodies = await Promise.all(slice.map(function (n) { return self.bunkrAlbumPage(page.host, b.id, n); }));
                for (var bj = 0; bj < bodies.length; bj++) {
                    if (bodies[bj] == null) { if (slice[bj] <= expMax) { partial = true; missed = true; } continue; }
                    itemsSeen += this.bunkrItemCount(bodies[bj]);
                    var before = files.length;
                    this.collectBunkrFiles(bodies[bj], page.host, files, seen, photos);
                    if (files.length === before && slice[bj] <= expMax && !/theItem/.test(bodies[bj])) partial = true;
                }
            }
            // Album letto per intero, con schede ma nessun video: sono solo foto
            // (o archivi). Non si riprovano la modalità avanzata e la WebView.
            onlyOther = !files.length && itemsSeen > 0 && !partial && !missed && expMax <= 20 && page.status !== 404;
            if (onlyOther) this.step("album senza video");
            if (!files.length && !onlyOther && page.status !== 404) {
                this.step("advanced");
                var advanced = { items: 0, photos: new Set() };
                files = await this.bunkrAdvancedHttp(page.host || b.host, b.id, advanced);
                if (!files.length && advanced.items > 0) {
                    itemsSeen = advanced.items;
                    photos = advanced.photos;
                    onlyOther = true;
                    this.step("album senza video");
                }
                if (!files.length && !onlyOther && !this._noWebview) {
                    this.step("webview");
                    var wv = await this.readBunkrAlbumWebview(b, page.host || b.host, advanced.photos);
                    if (wv === null) this._noWebview = true;
                    if (wv && wv.files.length) { if (wv.title) title = wv.title; files = wv.files; }
                    else if (wv && wv.items > 0) {
                        if (wv.title) title = wv.title;
                        itemsSeen = wv.items;
                        photos = advanced.photos;
                        onlyOther = true;
                        this.step("album senza video");
                    }
                }
            }
        } else {
            var og = this.absHttp((html.match(/property="og:image" content="([^"]+)"/) || [])[1] || "");
            if (VIDEO_EXT.test(title)) {
                files.push({ n: title, img: og, bf: b.id, bh: page.host });
                title = this.episodeName(title);
            }
        }
        var notFound = page.status === 404;
        if (notFound) title = this.shortLink(code) + " (non trovata)";
        if (!files.length && !notFound && b.kind === "a" && onlyOther) {
            if (photos.size) this.rememberBunkrPhotos(b.id, itemsSeen);
            return { rows: [], title: title || "", text: "bunkr-no-video", waited: true, photos: Array.from(photos) };
        }
        if (b.kind === "a" && files.length) this.rememberBunkrPhotos(b.id, 0);
        if (!files.length && !notFound && b.kind === "a") {
            var reasons = (page.tried && page.tried.length) ? page.tried.join(", ") : (page.host || "");
            return { rows: [], title: title || "", text: "bunkr-blocked " + reasons, waited: true };
        }
        var fm = this.filesMap();
        fm[code] = { title: title || this.shortLink(code), files: files, folders: 0, at: Date.now(), partial: !!partial, v: READ_V };
        this.writeStore(STORE_FILES, JSON.stringify(fm));
        var map = this.infoMap();
        map[code] = { name: fm[code].title, image: files.length ? files[0].img : "" };
        this.writeStore(STORE_INFO, JSON.stringify(map));
        return { rows: files, title: fm[code].title, partial: !!partial, text: notFound ? "not found" : "", waited: true };
    }

    // Copertina e primi video subito, così Recenti non aspetta le pagine dopo.
    saveBunkrProgress(code, title, files, isPartial) {
        var name = title || this.shortLink(code);
        var fm = this.filesMap();
        fm[code] = { title: name, files: files.slice(), folders: 0, at: Date.now(), partial: !!isPartial, v: READ_V };
        this.writeStore(STORE_FILES, JSON.stringify(fm));
        var img = "";
        for (var i = 0; i < files.length; i++) if (/^http/.test(files[i].img || "")) { img = files[i].img; break; }
        var map = this.infoMap();
        map[code] = { name: name, image: img };
        this.writeStore(STORE_INFO, JSON.stringify(map));
    }

    // Una pagina successiva di un album Bunkr (?page=N): prima il dominio che ha già
    // risposto, poi gli altri come ripiego, senza marcare «non valido» chi fallisce
    // (così un intoppo qui non rovina la lettura degli altri album). Restituisce il
    // corpo della prima risposta 200 con elementi album, o null se nessuno risponde.
    async bunkrAdvancedHttp(host, id, summary) {
        var res = null, out = [], seen = {};
        try { res = await this.client.get("https://" + host + "/a/" + id + "?advanced=1", { "User-Agent": UA }); } catch (e) { return out; }
        if (!res || res.statusCode !== 200) return out;
        var re = /original:\s*"((?:[^"\\]|\\.)*)"\s*,\s*slug:\s*"([^"]+)"\s*,\s*type:\s*"([^"]+)"[\s\S]*?thumbnail:\s*"([^"]+)"/g, m, html = String(res.body || "");
        while ((m = re.exec(html))) {
            summary.items++;
            if (m[3].indexOf("image/") === 0) this.addBunkrPhoto(summary.photos, m[1], m[4].replace(/\\\//g, "/"), host, m[2]);
            if (m[3].indexOf("video/") !== 0 || seen[m[2]]) continue;
            seen[m[2]] = 1;
            var when = this.bunkrTime((m[0].match(/timestamp:\s*"([^"]*)"/) || [])[1] || "");
            out.push({ n: this.decodeHtml(m[1].replace(/\\(.)/g, "$1")), img: m[4].replace(/\\\//g, "/"), bf: m[2], bh: host, t: when });
        }
        return out;
    }

    async bunkrAlbumPage(host, id, pg) {
        // Solo il dominio che ha già risposto: provare gli altri 6 a ogni pagina (anche
        // bloccati dall'operatore, fino a 45 s ciascuno) è la parte più lenta.
        var order = [host];
        for (var i = 0; i < order.length; i++) {
            var res = null;
            try { res = await this.withTimeout(this.client.get("https://" + order[i] + "/a/" + id + "?page=" + pg, { "User-Agent": UA }), 9000); } catch (e) {}
            if (res && res.statusCode === 200 && /theItem/.test(String(res.body || ""))) return String(res.body);
        }
        return null;
    }

    // filester.me: host di file con API pubblica in chiaro. La pagina /d/<slug> dà
    // titolo e copertina; il video si ottiene al momento dall'API (permesso a tempo).
    async readFilester(code) {
        var slug = String(code).slice(3);
        var res;
        try { res = await this.client.get("https://filester.me/d/" + slug, { "User-Agent": UA }); } catch (e) { return null; }
        var html = String((res && res.body) || "");
        var status = res ? res.statusCode : 0;
        if (status >= 500) return null;
        var raw = this.decodeHtml((html.match(/<title>([^<]*)<\/title>/i) || [])[1] || "").replace(/\s*\|\s*filester\.me\s*$/i, "");
        var notFound = status === 404 || (!raw && !/videoPlayer/.test(html));
        var title = notFound ? this.shortLink(code) + " (non trovata)" : (this.episodeName(raw) || slug);
        var img = this.absHttp((html.match(/property="og:image" content="([^"]+)"/) || [])[1] || "");
        var fm = this.filesMap();
        fm[code] = { title: title, files: notFound ? [] : [{ n: raw || "video.mp4", img: img, fl: slug }], folders: 0, at: Date.now(), v: READ_V };
        this.writeStore(STORE_FILES, JSON.stringify(fm));
        var map = this.infoMap();
        map[code] = { name: title, image: /^http/.test(img) ? img : "" };
        this.writeStore(STORE_INFO, JSON.stringify(map));
        return { rows: fm[code].files, title: title, text: notFound ? "not found" : "" };
    }

    // pixeldrain: API pubblica in chiaro. Un file (/u/) è un video; una lista (/l/) è
    // una cartella di video. Titolo e miniatura dall'API; il video è l'URL diretto
    // /api/file/<id>, senza Referer né permessi a tempo.
    async readPixeldrain(code) {
        var p = this.pdParts(code);
        var api = p.kind === "l"
            ? "https://pixeldrain.com/api/list/" + p.id
            : "https://pixeldrain.com/api/file/" + p.id + "/info";
        var res;
        try { res = await this.client.get(api, { "User-Agent": UA }); } catch (e) { return null; }
        if (res && res.statusCode >= 500) return null;
        var data = null;
        try { data = JSON.parse(String((res && res.body) || "")); } catch (e) {}
        // L'API risponde sempre in JSON (anche «file assente»: {"success":false}).
        // Se arriva altro (pagina di blocco dell'operatore, challenge, errore di rete
        // travestito da 200) pixeldrain non è davvero raggiungibile dal telefono: non è
        // un file sparito. Non salviamo una scheda «non trovata», così si riprova dopo.
        if (!data) return { rows: [], text: "pd-unreachable" };
        var notFound = !data.success;
        var files = [], title = "";
        if (!notFound && p.kind === "l") {
            title = this.episodeName(data.title || "") || p.id;
            var arr = data.files || [];
            for (var i = 0; i < arr.length; i++) {
                if (arr[i].mime_type && arr[i].mime_type.indexOf("video/") !== 0) continue;
                files.push({ n: arr[i].name || "video.mp4", img: "https://pixeldrain.com/api/file/" + arr[i].id + "/thumbnail", pd: arr[i].id });
            }
        } else if (!notFound) {
            title = this.episodeName(data.name || "") || p.id;
            files.push({ n: data.name || "video.mp4", img: "https://pixeldrain.com/api/file/" + p.id + "/thumbnail", pd: p.id });
        }
        if (notFound) title = this.shortLink(code) + " (non trovata)";
        var fm = this.filesMap();
        fm[code] = { title: title, files: files, folders: 0, at: Date.now(), v: READ_V };
        this.writeStore(STORE_FILES, JSON.stringify(fm));
        var map = this.infoMap();
        map[code] = { name: title, image: files.length ? files[0].img : "" };
        this.writeStore(STORE_INFO, JSON.stringify(map));
        return { rows: files, title: title, text: notFound ? "not found" : "" };
    }

    // Link incapsulato. Se dentro em= c'è un file Gofile → un video. Se c'è un altro
    // sito (es. uno streaming con video protetto) → non si può aprire, e si dice perché.
    readEmbed(code) {
        var inner = this.embedInner(this.linkUrl(code));
        var gofile = this.embedTarget(this.linkUrl(code));
        var complete = gofile && this.embedComplete(gofile);
        var state = "";
        if (!gofile) state = "other";          // altro sito, non Gofile
        else if (!complete) state = "cut";      // Gofile ma tagliato nell'incollare
        var name = "";
        try { name = decodeURIComponent(gofile.split("?")[0].split("/").pop()); } catch (e) { name = gofile.split("?")[0].split("/").pop(); }
        var otherHost = state === "other" ? (inner.match(/^https?:\/\/([^/]+)/) || [])[1] || "" : "";
        var fm = this.filesMap();
        fm[code] = {
            title: state === "other" ? (otherHost + " (non Gofile)") : state === "cut" ? "Link incompleto" : (this.episodeName(name) || this.shortLink(code)),
            files: state ? [] : [{ n: name || "video.mp4", img: "", em: code }],
            folders: 0, at: Date.now(), embState: state, otherHost: otherHost, v: READ_V,
        };
        this.writeStore(STORE_FILES, JSON.stringify(fm));
        var map = this.infoMap();
        map[code] = { name: fm[code].title, image: "" };
        this.writeStore(STORE_INFO, JSON.stringify(map));
        return { rows: fm[code].files, text: state === "other" ? "embed-other:" + otherHost : state === "cut" ? "embed-cut" : "" };
    }

    // Tre cartelle alla volta.
    async readMany(codes) {
        for (var k = 0; k < codes.length; k += 3) {
            await Promise.all(codes.slice(k, k + 3).map(function (c) { return this.readOne(c); }.bind(this)));
        }
    }

    // Popolari: gli album più recenti di tutti i servizi, alternati. Non aspetta
    // il più lento: appena due hanno risposto, la pagina si apre. La lista
    // condivisa si aggiorna in sottofondo e non trattiene la schermata.
    // I filtri predefiniti non cambiano la Home né la lista condivisa in Recenti.
    useListingFilters(filters) {
        if (!this.hasApi("filtersOnLists") || !Array.isArray(filters)) return false;
        if (this.selectValue(filters, BK_CATEGORY_FILTER) || this.selectValue(filters, "Bunkr Search · vista")) return true;
        // Su build precedenti alla 135 la cache delle liste non distingue le selezioni.
        return this.hasApi("filtersOnLists", 135) &&
            (this.searchMode(filters) !== "all" || !!this.selectValue(filters, "Consigliati"));
    }

    async getPopular(page, filters) {
        if (this.useListingFilters(filters)) return this.search("", page || 1, filters);
        page = page || 1;
        if (page <= 1) {
            this.fixOnce();
            this._linksMemo = null;
            try { this.savedLinks(); } catch (e) {}
            try { Promise.resolve(this.settleRemote()).catch(function () {}); } catch (e) {}
            try { Promise.resolve(this.refreshRemote()).catch(function () {}); } catch (e) {}
        }
        return this.bkPopular(page);
    }

    async recentAll(page, includeBunkrSearch) {
        var slots = [];
        var track = function (p) {
            var s = { done: false, r: null };
            s.ready = p.then(function (r) { s.r = r; s.done = true; }, function () { s.done = true; });
            slots.push(s);
            return s;
        };
        if (includeBunkrSearch) track(this.bkAlbumGrid("_latest", page));
        track(this.freebunkrLatest(page));
        track(this.eromeHome(page));
        track(this.findrHome(page, true));
        track(this.dougaHome("new", page));
        track(this.gofileFeed("", page));
        var tally = function () {
            var doneN = 0, have = 0, count = 0;
            for (var j = 0; j < slots.length; j++) {
                if (!slots[j].done) continue;
                doneN++;
                if (slots[j].r && slots[j].r.list && slots[j].r.list.length) {
                    have++;
                    count += slots[j].r.list.length;
                }
            }
            return { doneN: doneN, have: have, count: count };
        };
        // Sui dispositivi senza timer una pausa immediata esaurirebbe i tentativi
        // prima della risposta HTTP. In quel caso si aspetta il prossimo servizio.
        var timers = this.timerOk();
        for (var i = 0; i < 40; i++) {
            var st = tally();
            if (st.doneN === slots.length) break;
            if (st.have >= 2 && st.count >= 16) break;
            if (i >= 16 && st.have >= 1) break;
            if (timers) await this.sleep(150);
            else {
                var waiting = slots.filter(function (s) { return !s.done; });
                if (!waiting.length) break;
                await Promise.race(waiting.map(function (s) { return s.ready; }));
            }
        }
        var lists = [], next = false, any = false, pending = false;
        for (var k = 0; k < slots.length; k++) {
            if (!slots[k].done) pending = true;
            var r = slots[k].r;
            lists.push(r && r.list ? r.list : []);
            if (r && r.list && r.list.length) any = true;
            if (r && r.hasNextPage) next = true;
        }
        if (!any) throw new Error(this.hasApi("http")
            ? "Gofile: nessun servizio ha restituito album. Riprova o controlla Registro estensione."
            : "Bunkr, Erome, findr, Gofile-douga e Gofile Feed non rispondono: forse sono bloccati dall'operatore");
        return { list: this.mixThree(lists), hasNextPage: next || pending };
    }

    // Legge le schede mancanti dei gruppi e restituisce le loro card. Condiviso da
    // Popolari (link locali) e Recenti (link della lista condivisa).
    async browseGroups(groups) {
        var fm = this.filesMap(), self = this;
        var codes = [];
        groups.forEach(function (g) { codes = codes.concat(g.codes); });
        var missing = codes.filter(function (c) {
            var f = fm[c];
            if (!f) return true;
            if (f.v !== READ_V) return true; // scheda salvata da una versione precedente: rileggi una volta
            // Una cartella «non trovata» si riprova dopo 6 ore.
            return /non trovata/.test(f.title || "") && Date.now() - (f.at || 0) > FILES_TTL;
        });
        if (typeof evaluateJavascriptViaWebview !== "function") missing = missing.filter(function (c) { return self.isBunkr(c) || self.isErome(c) || self.isTurbo(c) || self.isFilester(c) || self.isPixeldrain(c) || self.isEmbed(c); });
        if (missing.length) await this.readMany(missing);
        return { list: groups.map(function (g) { return self.groupCard(g); }), hasNextPage: false };
    }

    // 1.12: via le copertine «data:» (Mangayomi le rompe) e si riprovano gli album
    // Bunkr segnati «non trovata» quando il dominio era solo bloccato.
    fixOnce() {
        if (this.readStore(STORE_FIX)) return;
        var info = this.infoMap(), fm = this.filesMap();
        Object.keys(info).forEach(function (k) {
            if (k.indexOf("g:") === 0) delete info[k];
            else if (!/^http/.test(info[k].image || "")) info[k].image = "";
        });
        Object.keys(fm).forEach(function (k) {
            if (k.indexOf("bk~") === 0 && /non trovata/.test(fm[k].title || "")) { delete fm[k]; delete info[k]; }
        });
        this.writeStore(STORE_INFO, JSON.stringify(info));
        this.writeStore(STORE_FILES, JSON.stringify(fm));
        this.writeStore(STORE_FIX, "1");
    }

    // Recenti: i link della lista condivisa (il documento).
    async getLatestUpdates(page, filters) {
        if (this.useListingFilters(filters)) return this.search("", page || 1, filters);
        if (page > 1) return { list: [], hasNextPage: false };
        this.fixOnce();
        try { this.savedLinks(); } catch (e) {}
        try { await this.settleRemote(); } catch (e) {}
        // Card subito dalla cache: la lista condivisa si aggiorna in sottofondo (TTL 60 s)
        // e si aspetta solo la prima volta, al massimo 8 s.
        var cached = this.cachedRemote();
        if (!cached.length) { try { await this.withTimeout(this.refreshRemote(true), 8000); } catch (e) {} cached = this.cachedRemote(); }
        else { try { Promise.resolve(this.refreshRemote()).catch(function () {}); } catch (e) {} }
        var groups = this.groupsFrom(cached), self = this;
        // Gli album non ancora letti si leggono in sottofondo (copertine alla prossima
        // apertura) o all'apertura della scheda (getDetail): la lista non li aspetta.
        this.prefetch(groups);
        return { list: groups.map(function (g) { return self.groupCard(g); }), hasNextPage: false };
    }

    // true solo se setTimeout esiste, non lancia e non esegue la funzione subito.
    // Su QuickJS/flutter_qjs di Mangayomi iPhone il timer può mancare: chiamarlo
    // rifiuta la Promise all'istante e ogni richiesta sembra «nessuna risposta».
    timerOk() {
        if (this._timerOk != null) return this._timerOk;
        if (typeof setTimeout !== "function") { this._timerOk = false; return false; }
        var sync = false, id;
        try { id = setTimeout(function () { sync = true; }, 0); } catch (e) { this._timerOk = false; return false; }
        if (sync) { this._timerOk = false; return false; }
        if (typeof clearTimeout === "function") { try { clearTimeout(id); } catch (e2) {} }
        this._timerOk = true;
        return true;
    }

    // Pausa breve fra un ritentativo e l'altro. Se il timer non c'è (vecchie TV)
    // torna subito: meglio riprovare senza attesa che non riprovare affatto.
    sleep(ms) {
        if (!this.timerOk()) return Promise.resolve();
        return new Promise(function (r) { try { setTimeout(r, ms); } catch (e) { r(); } });
    }

    withTimeout(p, ms) {
        var waited = Promise.resolve(p);
        if (!this.timerOk()) return waited;
        var t, armed = false;
        var guard = new Promise(function (_, rej) {
            try { t = setTimeout(function () { rej(new Error("timeout")); }, ms); armed = true; } catch (e) {}
        });
        if (!armed) return waited;
        var clear = function () { if (typeof clearTimeout === "function") { try { clearTimeout(t); } catch (e) {} } };
        return Promise.race([waited, guard]).then(function (v) { clear(); return v; }, function (e) { clear(); throw e; });
    }

    prefetch(groups) {
        var fm = this.filesMap(), codes = [];
        groups.forEach(function (g) { codes = codes.concat(g.codes); });
        // Non avviare una lettura per ogni link della lista condivisa: le altre
        // schede vengono caricate solo quando si aprono o al prossimo aggiornamento.
        var missing = codes.filter(function (c) { return !fm[c] || fm[c].v !== READ_V; }).slice(0, 3);
        if (!missing.length || this._prefetching) return;
        this._prefetching = true;
        var self = this;
        Promise.resolve(this.readMany(missing)).catch(function () {}).then(function () { self._prefetching = false; });
    }

    // Un link incollato si apre subito. Una parola cerca sul sito del filtro.
    // Testo vuoto o solo spazi: la home di quel filtro (ultimi album), non una lista vuota.
    async search(query, page, filters) {
        var q = String(query == null ? "" : query).trim();
        if (q && /gofile\.io|bunkr+\.|filester\.[a-z]{2,}|pixeldrain\.com|erome\.com|turbo\.cr|[?&]em=/i.test(q)) {
            var code = this.linkCode(q);
            if (code) return { list: [this.card(code)], hasNextPage: false };
        }
        var mode = this.searchMode(filters);
        // Il Feed è indipendente dalla lista condivisa e dalle categorie Bunkr.
        // Le selezioni rimaste nel foglio non devono deviare la ricerca né la pagina 2.
        if (mode === "gofile-feed") return this.gofileFeed(q, page || 1);
        var section = this.selectValue(filters, BK_CATEGORY_FILTER) || this.selectValue(filters, "Bunkr Search · vista");
        if (!q && section && this.hasApi("filtersOnLists")) return this.bkAlbumGrid(section, page || 1);
        try { await this.settleRemote(); } catch (e) {}
        // Il filtro in basso è sufficiente da solo, anche con «Tutti».
        // Un link incollato ha comunque la precedenza. Non si mescolano i
        // Consigliati con le pagine della categoria scelta.
        if (section) return this.bkAlbumGrid(section, page || 1);
        if (mode === "bk-categories") {
            if (q) return this.bunkrTitleSearch(q, page || 1);
            return this.bkAlbumGrid("_latest", page || 1);
        }
        // Gofile-douga e Bunkr: ultimi non cercano per parola. Se un Consigliati è
        // ancora selezionato, non deve coprirli: altrimenti douga resta sulla lista
        // di prima e «Carica altri» rimette quegli album.
        if (mode === "douga") return this.dougaHome(this.dougaOrder(filters), page || 1);
        if (mode === "bunkr-new") return this.freebunkrLatest(page || 1);
        // «Consigliati»: se non hai scritto niente e scegli un termine suggerito, quel
        // termine diventa la ricerca e va sul motore scelto in «Cosa cerco».
        // «Album cinesi / coreani / thai / giapponesi» vale anche con una parola:
        // cerca su Tutti e tiene solo i titoli in quella lingua.
        var rec = this.selectValue(filters, "Consigliati");
        if (rec === "zh" || rec === "ko" || rec === "sea" || rec === "ja" || rec === "ss" || rec === "pub" || rec === "exo" || rec === "it" || rec === "hk" || rec === "xt") return this.chineseAlbums(q, page || 1, rec);
        if (!q && rec) q = rec;
        if (!q) return this.homeSearch(mode, page || 1);
        if (mode === "erome") return this.eromeSearch(q, page || 1);
        if (mode === "findr") return this.findrSearch(q, page || 1);
        if (mode === "bunkr-title") return this.bunkrTitleSearch(q, page || 1);
        if (mode === "all" || mode === "both") return this.allSearch(q, page || 1);
        return this.bunkrSearch(q, page || 1, mode === "video" ? "video" : "album");
    }

    // Home quando la ricerca è vuota. Album Bunkr = ultimi album; Video Bunkr = ultimi
    // video singoli (così le due voci non mostrano la stessa cosa).
    async homeSearch(mode, page) {
        page = page || 1;
        if (mode === "bk-categories") return this.bkAlbumGrid("_latest", page);
        if (mode === "gofile-feed") return this.gofileFeed("", page);
        if (mode === "douga") return this.dougaHome("new", page);
        if (mode === "bunkr-new") return this.freebunkrLatest(page);
        if (mode === "erome") return this.eromeHome(page);
        if (mode === "findr") return this.findrHome(page);
        if (mode === "all" || mode === "both") return this.allHome(page);
        if (mode === "bunkr-title") return this.freebunkrLatest(page);
        if (mode === "video") return this.bunkrSearch("", page, "video");
        // Album Bunkr: solo album con video (come la ricerca), non le gallerie di foto.
        return this.bunkrSearch("", page, "album");
    }

    async readFolder(code) {
        return this.readWebFolder(code, gofileReadScript(code), "new");
    }

    // kind: "new" (script API+DOM) oppure "old" (listScript di prima della 1.34).
    // Scrive sempre uno step, anche se la WebView non risponde.
    async readWebFolder(code, script, kind) {
        var t0 = Date.now();
        var sec = function () { return String(Math.round((Date.now() - t0) / 100) / 10); };
        var brief = function (e) { return String((e && e.message) || e || "errore").replace(/\s+/g, " ").replace(/:/g, " ").slice(0, 40); };
        var old = kind === "old";
        if (typeof evaluateJavascriptViaWebview !== "function") {
            this.step("gf-err:no-webview:0s");
            throw new Error("Gofile: serve Mangayomi 0.9.96 o successivo (WebView per le estensioni).");
        }
        // La build 135 ferma l'intera scheda a 40 s. Lascia tempo per il
        // ripiego sulla vecchia pagina e per restituire un errore leggibile.
        var raw, seconds = old ? 7 : 24;
        try {
            var reading = evaluateJavascriptViaWebview(this.linkUrl(code), {}, [script], seconds);
            raw = await this.withTimeout(reading, (seconds + 1) * 1000);
        } catch (e) {
            this.step((old ? "gf-old-err:" : "gf-err:") + brief(e) + ":" + sec() + "s");
            throw e;
        }
        if (raw == null || raw === "") {
            this.step((old ? "gf-old-null:" : "gf-null:") + sec() + "s");
            return null;
        }
        var data = raw;
        try {
            // Alcune WebView consegnano la risposta JSON dentro un'altra stringa.
            for (var i = 0; i < 2 && typeof data === "string"; i++) data = JSON.parse(data);
        } catch (e2) { data = null; }
        if (!data || !Array.isArray(data.rows)) {
            this.step((old ? "gf-old-nojson:" : "gf-nojson:") + sec() + "s");
            return null;
        }
        var n = data.rows.length;
        if (old) this.step("gf-old:" + n);
        else {
            var trail = String(data.t || "").replace(/[^a-zA-Z0-9,._-]/g, "").slice(0, 80);
            this.step("gf-" + (data.via || "?") + ":" + n + (trail ? "[" + trail + "]" : ""));
        }
        var token = data.token || (String(data.cookie || "").match(/accountToken=([^;]+)/) || [])[1] || "";
        if (token) this.writeStore(STORE_TOKEN, token);
        return data;
    }

    episodeName(name) {
        var n = this.repairUtf8(String(name || ""))
            .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
            .replace(/\.[A-Za-z0-9]{2,4}$/, "")
            .replace(/\s+/g, " ")
            .replace(/^[\s.:;\-–—|>]+/, "")
            .trim();
        if (n.length > 42) n = n.slice(0, 39) + "...";
        return n || "Video";
    }

    // «52 - titolo»: corto, senza «Episodio» davanti (su iPhone il nome lungo
    // viene tagliato a sinistra e si legge «sodio 52»). Niente caratteri invisibili.
    episodeLabel(num, name) {
        return String(num) + " - " + this.episodeName(name);
    }

    // Ogni campo è una stringa. dateUpload sono millisecondi in cifre.
    // Senza una data vera si usa adesso: 1600000000000 è il 13 settembre 2020
    // e finiva su tutte le righe.
    chapterFields(name, url, thumb, ms) {
        var n = String(name || "Video").replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "").replace(/\s+/g, " ").trim();
        if (n.length > 56) n = n.slice(0, 53) + "...";
        var img = this.absHttp(thumb);
        var when = ms > 0 ? ms : Date.now();
        var chapter = {
            name: n || "Video",
            url: String(url || ""),
            dateUpload: String(when),
            scanlator: "",
            thumbnailUrl: img || "",
        };
        if (this.hasApi("stableEpisodeIds")) {
            // Identità del file, mai l'URL firmato o la posizione nell'album.
            var file = /^bunkr:https:\/\/[^/]+\/f\/([\w%-]+)(?:[?#]|$)/i.exec(chapter.url);
            var direct = /^https:\/\/[^/]+\.gofile\.io\/download\/web\/([a-z0-9_-]+)\//i.exec(chapter.url);
            if (file) chapter.id = "bk:" + file[1];
            else if (direct) chapter.id = "gf:" + direct[1];
            else if (/^(?:filester|pixeldrain|turbo):[a-z0-9_-]+$/i.test(chapter.url)) chapter.id = chapter.url;
        }
        return chapter;
    }

    // La scheda usa le liste ricordate. Si rileggono quelle mai lette o vecchie di più
    // di 6 ore (aggiornamento della libreria), e tutte se la scheda viene richiesta di
    // nuovo entro 2 minuti: è il «trascina in basso per aggiornare».
    async getDetail(url) {
        var raw = String(url);
        var category = raw.match(/^(?:https?:\/\/gofile\.io)?\/bkcat\/([a-z0-9_-]+)\/?(?:[?#].*)?$/i);
        // Compatibilità con le vecchie raccolte di categoria già in libreria.
        if (category) return this.bkCategory(category[1]);
        // La scheda può essere aperta anche in automatico: qui si legge la lista,
        // senza eseguire gli invii in attesa delle preferenze.
        this.savedLinks();
        // La lista condivisa non serve a disegnare gli episodi: si aggiorna dopo,
        // così la prima apertura non aspetta GitHub prima di leggere l'album.
        try { Promise.resolve(this.refreshRemote()).catch(function () {}); } catch (e) {}
        var g = null, codes;
        var gm = raw.match(/\/g\/([^?#]+)/);
        if (gm) {
            g = this.groupOf(decodeURIComponent(gm[1]));
            if (!g) throw new Error("Gofile: questa raccolta non c'è più tra i link salvati.");
            codes = g.codes;
        } else {
            var bk = raw.match(/\/bk\/(bk~[^?#\/]+)/);
            var erm = raw.match(/\/er\/(er~[A-Za-z0-9]+)/i);
            var tbm = raw.match(/\/tb\/(tb~[A-Za-z0-9~]+)/i);
            var emm = raw.match(/\/em\/(em(?:~|%7E)[^#]+)/i);
            var flm = raw.match(/\/fl\/(fl~[A-Za-z0-9]+)/i);
            var pdm = raw.match(/\/pd\/(pd~[^?#\/]+)/i);
            var code = erm ? erm[1] : tbm ? tbm[1] : pdm ? pdm[1] : flm ? flm[1] : emm ? decodeURIComponent(emm[1]) : bk ? this.normCode(decodeURIComponent(bk[1])) : (this.linkCode(raw) || this.codeOf(raw.replace(/^\/d\//, "")));
            if (!code) throw new Error("Gofile: link non valido.");
            codes = [code];
        }
        this._seen = this._seen || {};
        this._saw = [];
        this._steps = [];
        var again = this._seen[raw] && Date.now() - this._seen[raw] < 120000;
        this._seen[raw] = Date.now();
        var fm = this.filesMap(), info = this.infoMap(), isEr = this.isErome.bind(this);
        // Una lista vuota non è un risultato buono: la prima apertura deve rileggerla,
        // altrimenti i video compaiono solo al secondo «trascina per aggiornare».
        var need = codes.filter(function (c) {
            var f = fm[c];
            // La 2.6 salvava solo il numero delle sottocartelle. Rileggi una
            // volta questi album, senza invalidare le cache degli altri servizi.
            if (f && f.folders > 0 && !Array.isArray(f.subfolders)) return true;
            var empty = f && !(f.files && f.files.length) && !(f.subfolders && f.subfolders.length) && !/non trovata/.test(f.title || "");
            return isEr(c) || again || empty || !f || f.v !== READ_V || Date.now() - (f.at || 0) > FILES_TTL;
        });
        // Mangayomi chiama getDetail con lo stesso link all'apertura e al refresh.
        // La lettura di rete può riuscire e la scrittura nell'archivio non essere ancora
        // visibile alla rilettura subito dopo: la scheda usciva vuota (titolo = indirizzo
        // nudo) e i file comparivano solo al secondo giro. Qui si tengono le righe in
        // memoria. Se la prima lettura non ha né titolo né schede, e non è un 404, si
        // aspetta un secondo e si riprova: è il refresh, fatto dentro la prima chiamata.
        var fresh = {}, whyOf = {}, self = this;
        var readList = async function (list) {
            for (var k = 0; k < list.length; k += 3) {
                var slice = list.slice(k, k + 3);
                var got = await Promise.all(slice.map(function (c) {
                    return self.readOne(c).then(function (d) { return { d: d }; }, function (e) { return { err: (e && e.message) || String(e) }; });
                }));
                for (var gi = 0; gi < got.length; gi++) {
                    var c = slice[gi], item = got[gi];
                    if (item.err) {
                        self.saw("", null, item.err);
                        whyOf[c] = "read-error";
                        continue;
                    }
                    var d = item.d || {};
                    whyOf[c] = String(d.text || "");
                    if (d.waited) whyOf[c + "#w"] = 1;
                    if (!g && codes.length === 1 && d.photos && d.photos.length && self.hasApi("albumPhotos", 140)) {
                        fresh[c] = { title: d.title || "", files: [], photos: d.photos };
                    } else if (d.listing) {
                        fresh[c] = d.listing;
                    } else if ((d.rows || []).length) {
                        var rawRows = d.rows, mapped = rawRows;
                        if (rawRows.some(function (r) { return r && r.type === "folder"; })) {
                            fresh[c] = self.gofileListing(c, d.title || "", rawRows);
                            continue;
                        }
                        if (rawRows[0] && rawRows[0].n == null && (rawRows[0].name != null || rawRows[0].dl)) {
                            mapped = [];
                            for (var mi = 0; mi < rawRows.length; mi++) {
                                var rr = rawRows[mi] || {};
                                if (rr.type && rr.type !== "file") continue;
                                if (rr.name && rr.type === "file" && !VIDEO_EXT.test(rr.name)) continue;
                                mapped.push({ n: rr.name || rr.n || "video.mp4", img: rr.img || "", dl: rr.dl || "" });
                            }
                        }
                        fresh[c] = { title: d.title || "", files: mapped, partial: !!d.partial, folders: d.folders || 0 };
                    }
                }
            }
        };
        if (need.length) await readList(need);
        var retry = [];
        for (var ri = 0; ri < need.length; ri++) {
            var rc = need[ri];
            if (fresh[rc] || whyOf[rc + "#w"]) continue;
            var why0 = whyOf[rc] || "";
            if (/^(not found|expired|closed|no-webview)$|password|non trovata/i.test(why0)) continue;
            retry.push(rc);
        }
        if (retry.length) {
            this.step("attesa 1s");
            await this.sleep(1000);
            this._inflight = {};
            this.step("ripeti");
            await readList(retry);
        }
        fm = this.filesMap();
        info = this.infoMap();
        Object.keys(fresh).forEach(function (c) {
            if (fresh[c].subfolders || fresh[c].photos || !fm[c] || !(fm[c].files && fm[c].files.length)) fm[c] = fresh[c];
        });
        var problem = "";
        var explain = function (why) {
            if (why === "no-webview") return "Questa versione di Mangayomi non dispone della WebView necessaria per leggere le cartelle Gofile.";
            if (why === "bunkr-no-video") return "Questo album Bunkr non contiene video: ci sono solo foto o altri file, che qui non vengono mostrati.";
            if (/^bunkr-blocked/.test(why)) return "Bunkr non risponde dal tuo telefono: forse i suoi domini sono bloccati dal tuo operatore. Provati: " + why.replace(/^bunkr-blocked\s*/, "") + ". Se si sblocca, trascina in basso la scheda.";
            if (/pd-unreachable/.test(why)) return "pixeldrain non risponde dal tuo telefono (ha dato una pagina di blocco, non i dati del file). Spesso in Italia pixeldrain.com è bloccato dall'operatore: prova a cambiare rete (dati mobili al posto del Wi-Fi o viceversa), oppure apri il link nel browser per controllare. Se si sblocca, trascina in basso la scheda.";
            if (/turbo-unreachable/.test(why)) return "turbo.cr non risponde in questo momento: riprova tra qualche secondo (trascina in basso la scheda).";
            if (/unreachable/i.test(why)) return "Gofile non risponde in questo momento: riprova tra qualche minuto (trascina in basso la scheda).";
            if (/^expired$/i.test(why)) return "Questa cartella è scaduta e non esiste più su Gofile.";
            if (/^closed$/i.test(why)) return "Questa cartella non è pubblica: non si può aprire da qui.";
            if (/password/i.test(why)) return "Una cartella è protetta da password: aprila nel browser.";
            if (/embed-cut/.test(why)) return "Il link si è tagliato quando l'hai incollato: toglilo da «Togli i link» e reincollalo per intero (tutto fino alla fine).";
            if (/^read-error$/.test(why)) return "";
            return "";
        };
        for (var pi = 0; pi < codes.length; pi++) {
            var pc = codes[pi];
            if (fm[pc] && ((fm[pc].files && fm[pc].files.length) || (fm[pc].subfolders && fm[pc].subfolders.length))) continue;
            if (!whyOf[pc] && fm[pc] && fm[pc].why) whyOf[pc] = fm[pc].why;
            var msg = explain(whyOf[pc] || "");
            if (msg) problem = msg;
        }

        var chapters = [], videos = 0, folders = 0, missingThumb = 0, gone = 0, cut = 0, other = "";
        var seenUrl = {}, folderRows = [], seenFolders = new Set();
        for (var i = 0; i < codes.length; i++) {
            var f = fm[codes[i]];
            if (!f) continue;
            if (/non trovata/.test(f.title || "")) gone++;
            if (f.embState === "cut") cut++;
            if (f.embState === "other") other = f.otherHost || "quel sito";
            if (this.hasApi("episodes") && Array.isArray(f.subfolders)) {
                for (var folder of f.subfolders) {
                    // Nelle cache precedenti la riga aveva un URL assoluto, la scheda
                    // un percorso relativo. Usa la stessa chiave senza riaprire la cartella.
                    var child = this.codeOf(folder && folder.url);
                    if (!child || child === codes[i]) continue;
                    var path = this.cardPath(child);
                    if (seenFolders.has(folder.id) || seenUrl[path]) continue;
                    seenFolders.add(folder.id);
                    seenUrl[path] = 1;
                    folderRows.push(Object.assign({}, folder, { url: path }));
                    folders++;
                }
            } else {
                folders += f.folders || 0;
            }
            for (var j = 0; j < f.files.length; j++) {
                var v = f.files[j];
                var epName = this.episodeLabel(chapters.length + 1, v.n);
                var epUrl = "";
                if (v.em) epUrl = "embed:" + v.em;
                else if (v.bf) epUrl = "bunkr:https://" + v.bh + "/f/" + encodeURIComponent(v.bf);
                else if (v.fl) epUrl = "filester:" + v.fl;
                else if (v.pd) epUrl = "pixeldrain:" + v.pd;
                else if (v.er) epUrl = "erome:" + codes[i] + ":" + j;
                else if (v.tb) epUrl = "turbo:" + v.tb;
                else if (v.dl) {
                    // Link di download diretto preso dall'API di Gofile (più affidabile
                    // del ricavarlo dalla miniatura: la miniatura sta su un altro host).
                    epUrl = v.dl;
                }
                else {
                    var base = /^https?:\/\/[^/]+\.gofile\.io\/download\/web\/[^/]+\//.test(v.img || "") ? v.img.replace(/[^/]+$/, "") : "";
                    if (!base) { missingThumb++; continue; }
                    epUrl = base + encodeURIComponent(v.n);
                }
                if (!epUrl || seenUrl[epUrl]) continue;
                seenUrl[epUrl] = 1;
                videos++;
                var when = v.t > 0 ? v.t : Date.now() - chapters.length * 1000;
                var chapter = this.chapterFields(epName, epUrl, v.img, when);
                if (this.hasApi("episodes")) {
                    var ext = /\.(mp4|mkv|webm|mov|m4v|avi|ts|m3u8)$/i.exec(v.n || "");
                    if (ext) chapter.format = ext[1].toUpperCase();
                    if (!(v.t > 0)) delete chapter.dateUpload;
                }
                chapters.push(chapter);
            }
        }
        chapters.reverse();
        // Non invertire le cartelle e non includerle nella numerazione dei video.
        if (folderRows.length) chapters = folderRows.concat(chapters);

        var single = codes.length === 1 ? (fm[codes[0]] || {}) : null;
        var title, image = "";
        if (!g && /^[a-z0-9][a-z0-9_-]*$/i.test(codes[0])) {
            var code = codes[0], saved = info[code] || {};
            // Non riscaricare il feed aprendo un link. Usa il titolo dell'elenco
            // anche se Gofile non risponde o due cartelle hanno lo stesso nome.
            var feed = this.cachedGofileFeed();
            var row = feed && feed.find(function (r) { return r[0] === code; });
            title = this.customName(code) || (row && row[1]) || single.title || saved.name || this.shortLink(code);
            image = this.gofileCover(single, saved.image) || GOFILE_LOGO;
        } else {
            title = g ? g.name : (this.customName(codes[0]) || single.title || this.shortLink(codes[0]));
            for (var ci = 0; ci < codes.length && !image; ci++) image = this.coverOf(codes[ci]);
        }
        title = this.repairUtf8(title);
        var lines = [];
        lines.push(codes.length > 1 ? codes.length + " link · " + videos + " video" : videos + " video");
        var bunkrPartial = false;
        for (var qp = 0; qp < codes.length; qp++) if (fm[codes[qp]] && fm[codes[qp]].partial) bunkrPartial = true;
        if (bunkrPartial) lines.push("Album grande: sono riuscito a leggere solo questi " + videos + " video. Le pagine successive dell'album non si scaricano dal tuo telefono (possibile blocco o limite di rete su Bunkr). Prova a cambiare rete, o trascina in basso per riprovare.");
        if (missingThumb) lines.push(missingThumb + " video senza anteprima non si possono aprire da qui.");
        if (folderRows.length) lines.push(folders === 1 ? "1 sottocartella" : folders + " sottocartelle");
        else if (folders) lines.push(folders === 1 ? "1 sottocartella: aggiungila come link a parte." : folders + " sottocartelle: aggiungile come link a parte.");
        if (gone) lines.push(codes.length > 1 ? gone + " link non esistono più su Gofile." : "Questa cartella non esiste più su Gofile.");
        if (other && !videos) lines = ["Questo link non porta a un file Gofile ma a " + other + ", un sito di streaming con il video protetto. L'estensione apre solo i file Gofile (e gli album Bunkr), non lo streaming protetto di altri siti."];
        else if (other) lines.push("Un link porta a " + other + " (streaming protetto), non apribile qui.");
        if (cut && !videos) lines = ["Link incompleto: si è tagliato quando l'hai incollato. Toglilo da «Togli i link» e reincollalo per intero, fino alla fine."];
        else if (cut) lines.push(cut + " link si sono tagliati nell'incollare: reincollali per intero.");
        if (problem && !videos && !cut && !other) lines = [problem];
        else if (problem) lines.push(problem);
        if (!videos && !problem && !gone && !Object.keys(fm).some(function (c) { return codes.indexOf(c) !== -1; })) {
            lines = ["Nessun file trovato. La cartella può essere vuota o scaduta."];
        }
        // Il lettore e i download automatici possono aprire qualsiasi episodio.
        // Il link è solo testo selezionabile: si salva dalle impostazioni di Gofile.
        if (codes.length === 1 && (videos || folders) && !this.isEmbed(codes[0])) {
            if (this.inShared(codes[0])) lines.push("Già nella lista condivisa.");
            else if (this.hasApi("episodes")) lines.push("Impostazioni → Salva un link:\n" + this.linkUrl(codes[0]));
        }
        var hasGf = (this._steps || []).some(function (s) { return String(s).indexOf("gf-") === 0; });
        var description = lines.join("\n");
        if (!this.hasApi("episodes")) {
            if (!videos || hasGf) lines.push(this.diagText());
            description = lines.join("\n") + "\n\n" + codes.map(this.linkUrl.bind(this)).join("\n") + "\n\nGofile " + VERSION;
        } else if (!videos && !problem && !gone && !folders && !cut && !other && !missingThumb) {
            description = "Nessun video disponibile. Aggiorna la scheda per riprovare.";
        }

        // Stesso filtro dei titoli, solo se il Bunkr non è già tra i link salvati
        // (Popolari o Recenti). Una scheda aperta dalla ricerca si ferma qui.
        if (!g && codes.length === 1 && this.searchSaveKind(codes[0]) && !this.onPhone(codes[0]) && !this.inShared(codes[0])) {
            var infoName = (info[codes[0]] || {}).name || "";
            if (this.blockedTitle(title) || this.blockedTitle(infoName) || this.blockedTitle(single && single.title)) {
                throw new Error("Contenuto non disponibile");
            }
        }

        var detail = {
            name: title,
            link: g ? "/g/" + encodeURIComponent(g.key) : this.cardPath(codes[0]),
            imageUrl: image,
            description: description,
            genre: [],
            status: 1,
            chapters: chapters,
        };
        if (!g && single && single.photos && !chapters.length && this.hasApi("albumPhotos", 140)) {
            detail.albumPhotos = single.photos;
            detail.kind = "album";
            detail.videoCount = 0;
            detail.imageCount = single.photos.length;
            detail.description = this.hasApi("albumReader", 141) ? single.photos.length + " foto"
                : single.photos.length === 1 ? "1 anteprima fotografica" : single.photos.length + " anteprime fotografiche";
        }
        return detail;
    }

    // Bunkr: la pagina del file ha l'indirizzo del mp4 (jsCDN) e quello che lo firma
    // (signUrl); il loro lettore chiede la firma e la aggiunge al link, come qui.
    // La 141 chiede una singola foto pubblica della galleria. Le vecchie
    // versioni ricevono ancora gli indirizzi delle anteprime, come prima.
    async getPageList(page) {
        const link = /^https:\/\/([a-z0-9.-]+)\/f\/[\w-]+$/.exec(String(page || ""));
        if (!this.hasApi("albumReader", 141) || !link || !BUNKR_HOSTS.includes(link[1])) {
            throw new Error("Questa pagina non appartiene alla galleria Gofile.");
        }
        const response = await this.client.get(page, { "User-Agent": UA }, 15000, { retry: false });
        if (Number(response.statusCode) !== 200) {
            throw new Error("Foto non disponibile (HTTP " + response.statusCode + ").");
        }
        const html = String(response.body || "");
        const title = this.decodeHtml((html.match(/<title>([^<]*)<\/title>/i) || [])[1] || "");
        if (this.blockedTitle(title)) throw new Error("Contenuto non disponibile");
        const result = await this.bunkrVideo(page, { html, status: 200, host: link[1] });
        return [{ url: result[0].url, headers: result[0].headers }];
    }

    async bunkrVideo(page, photo) {
        this._playCache = this._playCache || {};
        var hit = this._playCache[page];
        if (hit && Date.now() - hit.at < 120000) return hit.list;
        var m = String(page).match(/^https?:\/\/([^/]+)(\/.*)$/);
        var got = photo || (m ? await this.bunkrPageFast(m[2], m[1]) : { html: "" });
        if (!got.status) throw new Error("Bunkr non risponde dal tuo telefono: forse i suoi domini sono bloccati dal tuo operatore. Provati: " + (got.tried || []).join(", "));
        if (got.status === 404) throw new Error("Bunkr ha tolto questo file: non c'è più sul sito.");
        var html = got.html;
        var unq = function (v) { return String(v || "").replace(/\\\//g, "/"); };
        var cdn = unq((html.match(/var\s+jsCDN\s*=\s*"([^"]+)"/) || [])[1]);
        var signer = unq((html.match(/var\s+signUrl\s*=\s*"([^"]+)"/) || [])[1]);
        if (!cdn) {
            // Bunkr a volte mette un server CDN «in manutenzione»: il file c'è ancora, è solo
            // temporaneamente non riproducibile. Lo distinguo dal file davvero rimosso.
            if (/under maintenance|maintenance is in progress|temporarily unavailable|Download unavailable/i.test(html))
                throw new Error("Bunkr: questo file è temporaneamente non disponibile (server in manutenzione). Riprova più tardi. Gli altri video dell'album di solito funzionano.");
            throw new Error("Bunkr: il file non è più disponibile.");
        }
        if (photo && (!/^https:\/\/[a-z0-9.-]+\.cdn\.cr\/[^?#\s]+\.(?:png|gif|jpe?g|webp|avif|bmp)$/i.test(cdn) ||
                (signer && !/^https:\/\/[a-z0-9.-]+\.cdn\.cr\/sign$/.test(signer)))) {
            throw new Error("La pagina non ha fornito un’immagine valida.");
        }
        var out = cdn;
        if (signer) {
            var path = decodeURIComponent(cdn.replace(/^https?:\/\/[^/]+/, "").split("?")[0]);
            var signUrl = signer + "?path=" + encodeURIComponent(path);
            var sres = null;
            try { sres = await this.withTimeout(this.client.get(signUrl, { "User-Agent": UA }), 5000); } catch (e) { sres = null; }
            if (!photo && (!sres || !sres.body)) {
                try { sres = await this.withTimeout(this.client.get(signUrl, { "User-Agent": UA }), 5000); } catch (e2) { sres = null; }
            }
            if (photo && (!sres || sres.statusCode !== 200)) throw new Error("La foto non è disponibile sul sito.");
            var sig = null;
            try { sig = JSON.parse(sres && sres.body); } catch (e3) {}
            if (!sig || !sig.token) throw new Error("Bunkr: non è stato possibile avere il permesso per il video. Riprova.");
            out = cdn + (cdn.indexOf("?") === -1 ? "?" : "&") + "token=" + encodeURIComponent(sig.token) + "&ex=" + encodeURIComponent(sig.ex);
        }
        var ext = ((cdn.split("?")[0].match(/\.([A-Za-z0-9]+)$/) || [])[1] || "video").toUpperCase();
        var pageHost = (got && got.host) || (m && m[1]) || "bunkr.si";
        var list = [{ url: out, originalUrl: out, quality: "Bunkr · " + ext, headers: { "User-Agent": UA, "Referer": "https://" + pageHost + "/" } }];
        this._playCache[page] = { at: Date.now(), list: list };
        return list;
    }

    // filester.me: API pubblica. POST /v2/api/public/view con lo slug → permesso a tempo,
    // poi il video è <server>/v2/<file>?token=…. Il permesso si prende fresco a ogni play.
    async filesterVideo(slug) {
        var res;
        try {
            res = await this.client.post("https://filester.me/v2/api/public/view",
                { "Content-Type": "application/json", "User-Agent": UA },
                { file_slug: slug });
        } catch (e) { throw new Error("filester non risponde in questo momento. Riprova."); }
        var data = null;
        try { data = JSON.parse(String((res && res.body) || "")); } catch (e) {}
        if (!data || !data.server || !data.file || !data.token) {
            throw new Error("filester: il file non è più disponibile.");
        }
        var url = data.server + "/v2/" + data.file + "?token=" + encodeURIComponent(data.token);
        var ext = ((String(data.file).match(/\.([A-Za-z0-9]+)$/) || [])[1] || "video").toUpperCase();
        return [{ url: url, originalUrl: url, quality: "filester · " + ext, headers: { "User-Agent": UA } }];
    }

    // pixeldrain: il file si scarica direttamente da /api/file/<id> (supporta i range,
    // nessun Referer). Niente permessi a tempo: l'URL è stabile.
    pixeldrainVideo(id) {
        var url = "https://pixeldrain.com/api/file/" + id;
        return [{ url: url, originalUrl: url, quality: "Pixeldrain", headers: { "User-Agent": UA } }];
    }

    // Il file Gofile risponde solo se la richiesta sembra arrivare dalla pagina che lo
    // incapsula (altrimenti «Access denied from this domain»): si fa come il suo lettore,
    // con quel Referer. Il parametro t= è la scadenza della PAGINA, non del file: il link
    // Gofile interno risponde lo stesso dopo che t= è passato, finché il file esiste.
    async embedVideo(code) {
        var page = this.linkUrl(code);
        var target = this.embedTarget(page);
        if (!target) {
            var inner = this.embedInner(page);
            var host = (inner.match(/^https?:\/\/([^/]+)/) || [])[1] || "un altro sito";
            throw new Error("Questo link porta a " + host + ", non a Gofile: è uno streaming protetto che l'estensione non apre.");
        }
        if (!this.embedComplete(target)) {
            throw new Error("Questo link si è tagliato quando l'hai incollato. Toglilo e reincollalo per intero, fino alla fine.");
        }
        var origin = page.match(/^https?:\/\/[^/]+/)[0];
        var headers = { "Referer": origin + "/", "User-Agent": UA };
        // Il link Gofile «direct» rimbalza (302) verso un server CDN che vuole anche lui
        // il Referer. Alcuni lettori lo perdono nel rimbalzo e restano a caricare: si
        // risolve qui l'indirizzo finale, così il lettore fa una sola richiesta col Referer.
        var finalUrl = target;
        try {
            var res = await this.client.head(target, headers);
            var u = res && res.request && res.request.url;
            if (u && /\.gofile\.io\/download\//i.test(u)) finalUrl = u;
        } catch (e) {}
        var ext = ((target.split("?")[0].match(/\.([A-Za-z0-9]+)$/) || [])[1] || "video").toUpperCase();
        return [{ url: finalUrl, originalUrl: finalUrl, quality: "Gofile · " + ext, headers: headers }];
    }

    // Schede di un solo link (ricerca Bunkr, Erome o findr). Non le raccolte con nome.
    searchSaveKind(code) {
        if (!code || this.isEmbed(code)) return false;
        if (this.isErome(code) || this.isTurbo(code) || this.isFilester(code) || this.isPixeldrain(code)) return true;
        if (this.isBunkr(code)) {
            var k = this.bunkrParts(code).kind;
            return k === "a" || k === "f";
        }
        return /^[A-Za-z0-9]+$/.test(String(code));
    }

    onPhone(code) {
        var links = this.readJson(STORE_LINKS, []);
        for (var i = 0; i < links.length; i++) if (links[i].code === code) return true;
        return false;
    }

    inShared(code) {
        var links = this.cachedRemote();
        for (var i = 0; i < links.length; i++) if (links[i].code === code) return true;
        return false;
    }

    addLocalLink(code, name) {
        var links = this.readJson(STORE_LINKS, []);
        for (var i = 0; i < links.length; i++) if (links[i].code === code) return false;
        links.push({ code: code, name: name || "" });
        this.writeStore(STORE_LINKS, JSON.stringify(links));
        this._linksMemo = null;
        return true;
    }

    async getVideoList(url) {
        var file = String(url);
        // Le vecchie righe possono restare nella libreria dopo l'aggiornamento.
        if (/^save:/i.test(file)) {
            throw new Error("Gofile: questa voce non è un video. Usa «Salva un link» nelle impostazioni di Gofile.");
        }
        if (/^(?:https?:\/\/(?:www\.)?gofile\.io)?\/d\//i.test(file)) {
            throw new Error("Gofile: è una cartella, non un video. Aprila dall’elenco della scheda.");
        }
        if (file.indexOf("bunkr:") === 0) return this.bunkrVideo(file.slice(6));
        if (file.indexOf("embed:") === 0) return this.embedVideo(file.slice(6));
        if (file.indexOf("filester:") === 0) return this.filesterVideo(file.slice(9));
        if (file.indexOf("pixeldrain:") === 0) return this.pixeldrainVideo(file.slice(11));
        if (file.indexOf("erome:") === 0) return this.eromeVideo(file.slice(6));
        if (file.indexOf("turbo:") === 0) return this.turboVideo(file.slice(6));
        if (!/^https:\/\/(?:[a-z0-9-]+\.)*gofile\.io\//i.test(file)) throw new Error("Gofile: indirizzo del file non valido.");
        var token = this.readStore(STORE_TOKEN);
        if (!token) throw new Error("Gofile: riapri la scheda della cartella (serve il permesso della visita).");
        var name = decodeURIComponent(file.split("/").pop() || "");
        return [{
            url: file,
            originalUrl: file,
            quality: "Gofile · " + ((name.match(/\.([A-Za-z0-9]+)$/) || [])[1] || "video").toUpperCase(),
            headers: { "Cookie": "accountToken=" + token, "Referer": "https://gofile.io/" },
        }];
    }

    // Il primo controllo della schermata è sincrono: una Promise qui nasconderebbe
    // il pulsante Filtri. Solo il selettore aperto attende il catalogo aggiornato.
    getFilterList(context) {
        if (context && this.hasApi("filtersOnLists")) return this.openFilters(context);
        return this.buildFilters();
    }

    async openFilters(context) {
        var saved = this.bkSavedCatalog();
        var unavailable = false;
        if (!saved || !saved.at || Date.now() - saved.at > 300000) {
            try {
                await this.withTimeout(this.bkCatalog(true), saved ? 1500 : 8500);
            } catch (e) {
                unavailable = true;
            }
        }
        return this.buildFilters(context.filters || [], unavailable);
    }

    buildFilters(previous, unavailable) {
        var categories = this.bkSectionOptions();
        var filters = [
            {
                type_name: "SelectFilter",
                name: "Cosa cerco",
                state: 5, // predefinito: «Tutti» (compreso Gofile Feed), non il solo Bunkr
                values: [
                    { type_name: "SelectOption", name: "Album su Bunkr (con video)", value: "album" },
                    { type_name: "SelectOption", name: "Titoli album Bunkr", value: "bunkr-title" },
                    { type_name: "SelectOption", name: "Video su Bunkr (singoli)", value: "video" },
                    { type_name: "SelectOption", name: "Album su Erome", value: "erome" },
                    { type_name: "SelectOption", name: "findr (tutti i servizi)", value: "findr" },
                    { type_name: "SelectOption", name: "Tutti (Bunkr + Erome + findr + Gofile Feed)", value: "all" },
                    { type_name: "SelectOption", name: "Bunkr: ultimi (novità)", value: "bunkr-new" },
                    { type_name: "SelectOption", name: "Gofile-douga", value: "douga" },
                    { type_name: "SelectOption", name: "Bunkr Search · album", value: "bk-categories" },
                    { type_name: "SelectOption", name: "Gofile Feed · novità e titoli", value: "gofile-feed" },
                ],
            },
            {
                type_name: "SelectFilter",
                name: "Ordine Gofile-douga",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "Novità", value: "new" },
                    { type_name: "SelectOption", name: "Più visti (12h)", value: "12h" },
                    { type_name: "SelectOption", name: "Più visti (24h)", value: "24h" },
                    { type_name: "SelectOption", name: "Più visti (3 giorni)", value: "3d" },
                ],
            },
            {
                type_name: "SelectFilter",
                name: "Consigliati",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "— nessuno —", value: "" },
                    { type_name: "SelectOption", name: "Video estremi", value: "xt" },
                    { type_name: "SelectOption", name: "Prostitute", value: "hk" },
                    { type_name: "SelectOption", name: "Album italiani", value: "it" },
                    { type_name: "SelectOption", name: "Album cinesi", value: "zh" },
                    { type_name: "SelectOption", name: "Album coreani", value: "ko" },
                    { type_name: "SelectOption", name: "Album thai", value: "sea" },
                    { type_name: "SelectOption", name: "Album giapponesi", value: "ja" },
                    { type_name: "SelectOption", name: "Sissy", value: "ss" },
                    { type_name: "SelectOption", name: "Esibizionismo cinese", value: "pub" },
                    { type_name: "SelectOption", name: "Esibizionismo", value: "exo" },
                    { type_name: "SelectOption", name: "1. 黑丝 · calze nere", value: "黑丝" },
                    { type_name: "SelectOption", name: "2. 白丝 · calze bianche", value: "白丝" },
                    { type_name: "SelectOption", name: "3. 肉丝 · collant color carne", value: "肉丝" },
                    { type_name: "SelectOption", name: "4. 灰丝 · collant grigi", value: "灰丝" },
                    { type_name: "SelectOption", name: "5. 丝袜 · calze / collant", value: "丝袜" },
                    { type_name: "SelectOption", name: "6. 网袜 · calze a rete", value: "网袜" },
                    { type_name: "SelectOption", name: "7. 美腿 · belle gambe", value: "美腿" },
                    { type_name: "SelectOption", name: "8. 长腿 · gambe lunghe", value: "长腿" },
                    { type_name: "SelectOption", name: "9. 腿模 · modella di gambe", value: "腿模" },
                    { type_name: "SelectOption", name: "10. 高跟 · tacchi alti", value: "高跟" },
                    { type_name: "SelectOption", name: "11. 玉足 · bei piedi", value: "玉足" },
                    { type_name: "SelectOption", name: "12. 美足 · bei piedi", value: "美足" },
                    { type_name: "SelectOption", name: "13. 丝足 · piedi con calze", value: "丝足" },
                    { type_name: "SelectOption", name: "14. 足控 · feticismo piedi", value: "足控" },
                    { type_name: "SelectOption", name: "15. 夹趾袜 · calze infradito", value: "夹趾袜" },
                    { type_name: "SelectOption", name: "16. 足交 · footjob", value: "足交" },
                    { type_name: "SelectOption", name: "17. 女王 · mistress / padrona", value: "女王" },
                    { type_name: "SelectOption", name: "18. 御姐 · donna matura / dominante", value: "御姐" },
                    { type_name: "SelectOption", name: "19. 调教 · femdom / addestramento", value: "调教" },
                    { type_name: "SelectOption", name: "20. 踩踏 · trampling (calpestare)", value: "踩踏" },
                    { type_name: "SelectOption", name: "21. 榨精 · spremitura", value: "榨精" },
                    { type_name: "SelectOption", name: "22. 网红 · influencer", value: "网红" },
                    { type_name: "SelectOption", name: "23. 模特 · modella", value: "模特" },
                    { type_name: "SelectOption", name: "24. 主播 · streamer", value: "主播" },
                    { type_name: "SelectOption", name: "25. 写真 · servizio fotografico", value: "写真" },
                    { type_name: "SelectOption", name: "26. cosplay · cosplay", value: "cosplay" },
                    { type_name: "SelectOption", name: "27. 露出 · esibizionismo", value: "露出" },
                    { type_name: "SelectOption", name: "28. 情趣内衣 · lingerie sexy", value: "情趣内衣" },
                    { type_name: "SelectOption", name: "29. 制服 · uniforme", value: "制服" },
                    { type_name: "SelectOption", name: "30. 空姐 · hostess", value: "空姐" },
                    { type_name: "SelectOption", name: "31. 旗袍 · qipao (abito cinese)", value: "旗袍" },
                    { type_name: "SelectOption", name: "32. 国产 · cinese / domestico", value: "国产" },
                    { type_name: "SelectOption", name: "33. 伪娘 · femboy / crossdresser", value: "伪娘" },
                    { type_name: "SelectOption", name: "34. 女装 · crossdressing", value: "女装" },
                    { type_name: "SelectOption", name: "35. 黑丝高跟 · calze nere + tacchi", value: "黑丝高跟" },
                    { type_name: "SelectOption", name: "36. 高跟丝袜 · tacchi + calze", value: "高跟丝袜" },
                    { type_name: "SelectOption", name: "37. 高跟美腿 · tacchi + belle gambe", value: "高跟美腿" },
                    { type_name: "SelectOption", name: "38. 黑丝长腿 · calze nere + gambe lunghe", value: "黑丝长腿" },
                    { type_name: "SelectOption", name: "39. 长腿丝袜 · gambe lunghe + calze", value: "长腿丝袜" },
                    { type_name: "SelectOption", name: "40. 大长腿 · gambe lunghissime", value: "大长腿" },
                    { type_name: "SelectOption", name: "41. 白丝高跟 · calze bianche + tacchi", value: "白丝高跟" },
                    { type_name: "SelectOption", name: "42. 肉丝高跟 · collant carne + tacchi", value: "肉丝高跟" },
                    { type_name: "SelectOption", name: "43. 黑色丝袜 · calze nere (variante)", value: "黑色丝袜" },
                    { type_name: "SelectOption", name: "44. 性感美腿 · gambe sexy", value: "性感美腿" },
                    { type_name: "SelectOption", name: "45. 腿控 · feticismo gambe", value: "腿控" },
                    { type_name: "SelectOption", name: "46. 丝袜诱惑 · calze «seduzione»", value: "丝袜诱惑" },
                    { type_name: "SelectOption", name: "47. 包臀裙 · gonna a tubino", value: "包臀裙" },
                    { type_name: "SelectOption", name: "48. 蕾丝 · pizzo", value: "蕾丝" },
                    { type_name: "SelectOption", name: "49. 吊带 · spalline / reggicalze", value: "吊带" },
                    { type_name: "SelectOption", name: "50. 制服诱惑 · uniforme «seduzione»", value: "制服诱惑" },
                    { type_name: "SelectOption", name: "51. 粉丝袜 · calze rosa", value: "粉丝袜" },
                    { type_name: "SelectOption", name: "52. 人前露出 · esibizionismo in pubblico", value: "人前露出" },
                    { type_name: "SelectOption", name: "53. 露出挑战 · sfida esibizionismo", value: "露出挑战" },
                    { type_name: "SelectOption", name: "54. 户外露出 · esibizionismo all'aperto", value: "户外露出" },
                    { type_name: "SelectOption", name: "55. 户外 · all'aperto", value: "户外" },
                    { type_name: "SelectOption", name: "56. 街拍 · scatti per strada", value: "街拍" },
                    { type_name: "SelectOption", name: "57. 全裸 · nudo integrale", value: "全裸" },
                    { type_name: "SelectOption", name: "58. sissy · sissy / crossdresser", value: "sissy" },
                    { type_name: "SelectOption", name: "59. 女神 · dea / bella ragazza", value: "女神" },
                    { type_name: "SelectOption", name: "60. 女神范 · «stile da dea»", value: "女神范" },
                    { type_name: "SelectOption", name: "61. 性感舞 · ballo sexy", value: "性感舞" },
                    { type_name: "SelectOption", name: "62. 热舞 · ballo caldo", value: "热舞" },
                    { type_name: "SelectOption", name: "63. 诱惑 · seduzione", value: "诱惑" },
                    { type_name: "SelectOption", name: "64. 颜值 · bella presenza / viso", value: "颜值" },
                    { type_name: "SelectOption", name: "65. coser · cosplayer", value: "coser" },
                    { type_name: "SelectOption", name: "66. 女仆 · cameriera (maid)", value: "女仆" },
                    { type_name: "SelectOption", name: "67. 兔女郎 · bunny girl", value: "兔女郎" },
                    { type_name: "SelectOption", name: "68. 原神 · Genshin (cosplay)", value: "原神" },
                    { type_name: "SelectOption", name: "69. cos福利 · cosplay sexy", value: "cos福利" },
                    { type_name: "SelectOption", name: "70. 私影 · scatti privati (cos)", value: "私影" },
                    { type_name: "SelectOption", name: "71. 露出cos · cosplay esibizionismo", value: "露出cos" },
                    { type_name: "SelectOption", name: "72. 和服 · kimono", value: "和服" },
                    { type_name: "SelectOption", name: "73. 漫展 · fiera / convention cosplay", value: "漫展" },
                    { type_name: "SelectOption", name: "74. showgirl · modelle da fiera / booth", value: "showgirl" },
                    { type_name: "SelectOption", name: "75. 星铁 · Honkai Star Rail (cosplay)", value: "星铁" },
                    { type_name: "SelectOption", name: "76. 妮姬 · Nikke (cosplay)", value: "妮姬" },
                    { type_name: "SelectOption", name: "77. 碧蓝航线 · Azur Lane (cosplay)", value: "碧蓝航线" },
                    { type_name: "SelectOption", name: "78. FGO · Fate/Grand Order (cosplay)", value: "FGO" },
                    { type_name: "SelectOption", name: "79. 甘雨 · Ganyu / Genshin (cosplay)", value: "甘雨" },
                    { type_name: "SelectOption", name: "80. 制服诱惑cos · cosplay uniforme", value: "制服诱惑cos" },
                    { type_name: "SelectOption", name: "81. 精品cos · cosplay premium", value: "精品cos" },
                    { type_name: "SelectOption", name: "82. 高跟鞋 · scarpe coi tacchi", value: "高跟鞋" },
                    { type_name: "SelectOption", name: "83. 红底鞋 · tacchi suola rossa", value: "红底鞋" },
                    { type_name: "SelectOption", name: "84. 恋鞋 · feticismo scarpe", value: "恋鞋" },
                    { type_name: "SelectOption", name: "85. 鞋交 · shoejob", value: "鞋交" },
                    { type_name: "SelectOption", name: "86. 尖头高跟 · tacchi a punta", value: "尖头高跟" },
                    { type_name: "SelectOption", name: "87. 漆皮高跟 · tacchi vernice lucida", value: "漆皮高跟" },
                    { type_name: "SelectOption", name: "88. 插马眼 · sounding glande", value: "插马眼" },
                    { type_name: "SelectOption", name: "89. 马眼扩张 · dilatazione uretra", value: "马眼扩张" },
                    { type_name: "SelectOption", name: "90. 尿道 · uretra", value: "尿道" },
                    { type_name: "SelectOption", name: "91. 尿道棒 · sonda uretrale", value: "尿道棒" },
                    { type_name: "SelectOption", name: "92. 尿道调教 · addestramento uretra", value: "尿道调教" },
                    { type_name: "SelectOption", name: "93. 马眼 · buco del glande", value: "马眼" },
                    { type_name: "SelectOption", name: "94. sounding · sounding", value: "sounding" },
                    { type_name: "SelectOption", name: "95. urethral · uretrale", value: "urethral" },
                    { type_name: "SelectOption", name: "96. heel fetish · feticismo tacchi", value: "heel fetish" },
                    { type_name: "SelectOption", name: "97. shoejob · shoejob", value: "shoejob" },
                    { type_name: "SelectOption", name: "98. 反差 · doppia vita", value: "反差" },
                    { type_name: "SelectOption", name: "99. 反差婊 · doppia vita (volgare)", value: "反差婊" },
                    { type_name: "SelectOption", name: "100. 福利姬 · creator sexy a pagamento", value: "福利姬" },
                    { type_name: "SelectOption", name: "101. 韩国女主播 · streamer coreana", value: "韩国女主播" },
                    { type_name: "SelectOption", name: "102. 女主播 · streamer donna", value: "女主播" },
                    { type_name: "SelectOption", name: "103. 黑丝诱惑 · seduzione calze nere", value: "黑丝诱惑" },
                    { type_name: "SelectOption", name: "104. 吊带袜 · calze con reggicalze", value: "吊带袜" },
                    { type_name: "SelectOption", name: "105. 过膝袜 · calze sopra il ginocchio", value: "过膝袜" },
                    { type_name: "SelectOption", name: "106. 渔网 · rete / fishnet", value: "渔网" },
                    { type_name: "SelectOption", name: "107. 皮衣 · pelle", value: "皮衣" },
                    { type_name: "SelectOption", name: "108. 内衣秀 · sfilata lingerie", value: "内衣秀" },
                    { type_name: "SelectOption", name: "109. 羞辱 · umiliazione", value: "羞辱" },
                    { type_name: "SelectOption", name: "110. 催眠 · ipnosi", value: "催眠" },
                    { type_name: "SelectOption", name: "111. 洗脑 · lavaggio del cervello (hypno)", value: "洗脑" },
                    { type_name: "SelectOption", name: "112. 野外 · all'aperto", value: "野外" },
                    { type_name: "SelectOption", name: "113. 车震 · sesso in macchina", value: "车震" },
                ],
            },
            {
                type_name: "SelectFilter",
                name: BK_CATEGORY_FILTER,
                state: 0,
                values: categories,
            },
        ];
        if (!this.hasApi("filtersOnLists")) {
            var hint = categories.length > 4
                ? "Scegli una categoria e applica il filtro: vedrai gli album con le loro copertine. Non serve cambiare «Cosa cerco»."
                : "Dopo il primo caricamento di Popolari, premi Reset nei filtri o riapri Gofile per vedere le categorie del sito.";
            filters.push({ type_name: "HeaderFilter", name: hint });
            filters.push({ type_name: "HeaderFilter", name: "Senza testo vedi gli ultimi album del filtro scelto. Con una parola cerchi. «Tutti» alterna Bunkr, Erome, findr e Gofile Feed. «Gofile Feed» cerca nei titoli delle cartelle. «Gofile-douga» sfoglia i video Gofile (non cerca per parola) e usa l'ordine qui sotto. «Consigliati»: in cima c’è Video estremi (anale estremo, fisting, dilatazioni, gaping, prolasso e il resto che è troppo), poi Prostitute (hooker, escort, prostitute, squillo e gli equivalenti), poi Album italiani, Album cinesi (semplificato e tradizionale), coreani, thai (Thailandia, Vietnam, Filippine, Indonesia, Malesia, Cambogia, Laos, Myanmar) e giapponesi, poi Sissy (sissy, femboy, 伪娘, 女装 e gli equivalenti), Esibizionismo cinese (titoli cinesi con 露出 o in pubblico) ed Esibizionismo (pubblico e all'aperto, senza titoli asiatici). Bunkr, Erome, findr e Gofile Feed insieme. Gli altri termini cercano con il motore impostato in «Cosa cerco» (Album su Bunkr, Tutti, findr…). Un link incollato si apre subito." });
            return filters;
        }

        var category = filters.pop();
        filters.splice(1, 0, category);
        // Dalla 139 l'app copia questi valori per Reset e solo dopo ripristina
        // la bozza per valore. Restituire la bozza qui annullerebbe il Reset.
        if (!this.hasApi("filtersOnLists", 139)) {
            for (var filter of filters) {
                if (filter.type_name !== "SelectFilter") continue;
                var selected = this.selectValue(previous, filter.name);
                if (!selected) continue;
                var position = filter.values.findIndex(function (entry) { return entry.value === selected; });
                if (position >= 0) filter.state = position;
            }
        }
        if (this.hasApi("dependentFilters")) {
            var order = filters.find(function (item) { return item.name === "Ordine Gofile-douga"; });
            var index = filters[0].values.findIndex(function (item) { return item.value === "douga"; });
            if (order && index >= 0) {
                order.dependsOn = filters[0].name;
                order.showWhen = String(index);
            }
        }
        if (unavailable || (previous && categories.length === 4)) {
            filters.push({ type_name: "HeaderFilter", name: categories.length === 4
                ? "Categorie non disponibili. Riapri Filtri per riprovare."
                : "Categorie salvate. Aggiornamento non riuscito." });
        }
        return filters;
    }

    // Legge il valore scelto da un SelectFilter con un certo nome.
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

    // Lingua del titolo: ko (hangul), ja (kana, shinjitai solo giapponesi, o parole
    // giapponesi), zh (semplificato, tradizionale, o caratteri in comune).
    // 無修正 resta giapponese; 無碼 e 台灣 sono cinese.
    // Due ideogrammi diversi, un kana o due hangul: un 彡 da solo no.
    albumLang(name) {
        var s = String(name || "");
        var trad = "國灣臺東車門開關問間選過還這進遠馬鳥魚頁風飛體髮龍龜齒黃邊達裡從對時機發現經書畫話語說請謝認識買賣貝見視覺觀絲襪碼網紅熱寫禦調醬極麗廣愛樂點線條電腦訊雞幹砲騷癢臉雙內長無";
        var simp = "国湾东车门开关问间选过还这进远马鸟鱼页风飞体龙龟齿黄边达从对时机发现经书画话语说请谢认识买卖贝见视觉观丝袜码网红热写御调酱极丽广爱乐点线条电脑讯鸡干炮骚痒脸双内长无";
        var jaKanji = "気込円売読駅";
        var twWords = ["台灣", "臺灣", "台妹", "正妹", "無碼", "絲襪"];
        var jaStrong = ["無修正", "個人撮影", "中出し", "撮影"];
        var jaSoft = ["素人", "人妻", "美脚", "巨乳"];
        var zhWords = ["自拍", "国产", "网红", "约炮", "黑丝", "丝袜", "探花", "白丝"];
        var hang = 0, kana = 0, han = {}, nHan = 0, nTrad = 0, nSimp = 0, jaOnly = false;
        for (var i = 0; i < s.length; i++) {
            var c = s.charCodeAt(i);
            var ch = s.charAt(i);
            if (c >= 0xAC00 && c <= 0xD7A3) hang++;
            else if (c !== 0x30FB && ((c >= 0x3040 && c <= 0x30FF) || (c >= 0x31F0 && c <= 0x31FF))) kana++;
            else if (c >= 0x4E00 && c <= 0x9FFF && !han[c]) {
                han[c] = 1;
                nHan++;
                if (jaKanji.indexOf(ch) !== -1) jaOnly = true;
                else if (trad.indexOf(ch) !== -1) nTrad++;
                else if (simp.indexOf(ch) !== -1) nSimp++;
            }
        }
        var has = function (list) {
            for (var w = 0; w < list.length; w++) if (s.indexOf(list[w]) !== -1) return true;
            return false;
        };
        if (hang >= 2) return "ko";
        if (kana >= 1 || jaOnly) return "ja";
        if (nSimp === 0 && has(jaStrong)) return "ja";
        if (nHan < 2) return "";
        if (nSimp === 0 && nTrad === 0 && !has(zhWords) && !has(twWords) && has(jaSoft)) return "ja";
        return "zh";
    }

    // Album cinesi: ideogrammi cinesi, oppure «chinese» / «china» nel titolo.
    // Su Bunkr quelle due parole sono migliaia di video, scritte in inglese.
    chineseFeedTitle(name) {
        var s = String(name || "");
        var lang = this.albumLang(s);
        if (lang === "ja" || lang === "ko") return false;
        if (lang === "zh") return true;
        var t = s.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
        return /\b(chinese|china)\b/.test(t);
    }

    // Album giapponesi: kana, oppure jav, japanese, fc2, oppure la sigla del film
    // (MASM-007). «tokyo» da solo no: è una città.
    japaneseFeedTitle(name) {
        var s = String(name || "");
        var lang = this.albumLang(s);
        if (lang === "ko") return false;
        if (/日本/.test(s) && !/国产|自拍|黑丝|约炮|网红|中文|探花/.test(s)) return true;
        if (lang === "ja") return true;
        if (lang === "zh") return false;
        var t = s.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
        if (/\b(chinese|china)\b/.test(t)) return false;
        if (/\b(jav|japanese)\b/.test(t) || t.indexOf("fc2") !== -1) return true;
        if (/\b[a-z]{2,7} \d{3,5}\b/.test(t)) return true;
        return /\d{2,4}[a-z]{3,10} \d{3,6}\b/.test(t);
    }

    // Sud-est asiatico: scrittura thai, lao, khmer, birmana; vietnamita con i diacritici;
    // filippino e indonesiano/malese solo se il titolo ha una di queste parole.
    // Senza un segnale il titolo non entra.
    seaTitle(name) {
        var s = String(name || "");
        var i, c;
        for (i = 0; i < s.length; i++) {
            c = s.charCodeAt(i);
            if ((c >= 0x0E00 && c <= 0x0E7F) || (c >= 0x0E80 && c <= 0x0EFF) || (c >= 0x1780 && c <= 0x17FF) || (c >= 0x1000 && c <= 0x109F)) return true;
        }
        var low = s.toLowerCase();
        if (/[ăắằẳẵặâấầẩẫậđêếềểễệôốồổỗộơớờởỡợưứừửữựèéẻẽẹìíỉĩịàáảãạ]/i.test(low)) return true;
        return /\b(pinay|pinays|pinoy|pinoys|filipina|filipinas|filipino|bokep|melayu|malay|malaysia|indonesian|indonesia|indo|thailand|thai|vietnamese|vietnam|viet)\b/.test(low);
    }

    // Italiani e italiano. Non basta la parola «italiano»: entra anche una frase
    // italiana (ragazza, della, si spoglia) e un OnlyFans con un nome italiano.
    // Senza un segnale il titolo non entra.
    italianTitle(name) {
        var low = String(name || "").toLowerCase();
        if (/\b(italian[oaie]?|italiani|italiane|italia|italy|italians|amatoriale|amatoriali|pompino|pompini|inculat[ao]|sborrat[ao]|sborra|scopat[ao]|figa|cazzo|troie|troia|tetton[ae]|moglie|mogli|cornut[ao]|bocchino|casalingh[ae]|doppiat[ao]|dialoghi|chiavat[ao]|fidanzat[ao]|vicin[ao]|marit[oi]|puttana|zoccola|coppia|napoletan[ao]|sicilian[ao]|roman[ao]|milanes[ei]|ragazz[ae]|ragazze|spogli[ao]|nud[ao]|gemelle|giapponese|orecchie|gatto)\b/.test(low)) return true;
        if (/\b(della|delle|degli|dello|nella|nello|sulla|sullo|questa|questo|queste|anche|troppo|ancora|proprio|niente|sono)\b/.test(low)) return true;
        if (/\bonlyfans\b|\bfansly\b/.test(low) && /\b(giulia|francesca|chiara|alessia|martina|giorgia|valentina|federica|ilaria|noemi|gaia|camilla|vittoria|beatrice|silvia|elisa|greta|matilde|bianca|smeraldi|nappi)\b/.test(low)) return true;
        return false;
    }

    // Anale estremo, fisting, dilatazioni, gaping, prolasso, speculum, inserimenti enormi.
    // «extreme» da solo non basta: ci vuole l'atto. I punti e i trattini del nome file
    // contano come spazi, così «extreme.anal» e «triple_fisting» entrano.
    extremeTitle(name) {
        var s = String(name || "");
        if (/拳交|扩肛|擴肛|脱肛|脫肛|アナル拡張|肛門拡張|フィスト|ガバマン|피스팅|항문확장/.test(s)) return true;
        var t = s.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
        if (!t) return false;
        if (/\b(fistings?|fisted|elbow deep)\b/.test(t)) return true;
        if (/\b(dilations?|dilatations?|dilatazioni?|dilatazione)\b/.test(t)) return true;
        if (/\b(gapes?|gaping|gaped|gapers?)\b/.test(t)) return true;
        if (/\b(prolapses?|prolapsing|prolapsed|rosebuds?|buttrose)\b/.test(t)) return true;
        if (/\bspeculums?\b/.test(t)) return true;
        if (/\b(tunnel plug|wrecked hole|ruined hole|anal destruction|xxl anal|xxl dildo|extreme insertions?|anal stretch\w*)\b/.test(t)) return true;
        if (/\b(anale estrem\w*|estremo anale|video estrem\w*|porno estrem\w*)\b/.test(t)) return true;
        if (/\bextreme\b/.test(t) && /\b(anal|anale|fisting|fisted|insertions?|gapes?|gaping|dilations?)\b/.test(t)) return true;
        if (/\bkittyy25\b/.test(t) || /\bkittu25\b/.test(t)) return true;
        return false;
    }

    // Prostitute, escort, hooker. Solo i termini che vogliono dire questo.
    // Non entra un insulto generico, né un termine da minori o da costrizione.
    hookerTitle(name) {
        var s = String(name || "");
        var low = s.toLowerCase();
        if (/\b(hookers?|prostitutes?|prostitution|escorts?|call\s?girls?|streetwalkers?|courtesans?|brothels?|whorehouses?|sex workers?|working girls?|red light)\b/.test(low)) return true;
        if (/\b(prostitut[ae]|squillo|lucciol[ae]|batton[ae]|marchettar[ae]|casa chiusa)\b/.test(low)) return true;
        if (/\b(prostitu[eé]es?|p[eé]ripat[eé]ticiennes?|nutte|huren?|hure)\b/.test(low)) return true;
        if (/妓女|娼妓|卖淫|賣淫|红灯区|紅燈區|娼婦|売春|ソープ|ヘルス|매춘|창녀|성매매|โสเภณี/.test(s)) return true;
        return false;
    }

    // Sissy, femboy, 伪娘, 女装, 男の娘, 여장. Vale anche il termine inglese da solo:
    // su Bunkr «sissy» e «femboy» sono migliaia di video.
    asianSissyTitle(name) {
        var s = String(name || "");
        var low = s.toLowerCase();
        if (/伪娘|女装|偽娘|女裝|男娘|男の娘|女装子|ニューハーフ|여장|여장자|오토코노코|药娘|女装大佬|女裝大佬|オトコノ娘|女装男子/.test(s)) return true;
        return /\b(sissies|sissy|femboys?|otokonoko|crossdress(?:ers?|ing)?|newhalfs?|ladyboys?)\b/.test(low);
    }

    // In pubblico o all'aperto. «public» da solo non basta: ci vuole anche
    // l'esibizionismo (nudo, flashing, sesso, dogging).
    publicTheme(name) {
        var s = String(name || "");
        var low = s.toLowerCase();
        if (/露出|人前|户外|戶外|野外|公园露出|路边露出|街上露出|露出挑战|露出挑戰|露出プレイ|야외/.test(s)) return true;
        if (/\bdogging\b/.test(low)) return true;
        if (/\b(nude|naked)\s+(in\s+)?(public|outdoor|outside|beach)\b/.test(low)) return true;
        if (/\b(public|outdoor|outside)\s+(nude|nudity|naked|sex|flash|flashing|exhibition|masturbat)/.test(low)) return true;
        var place = /\b(public|outdoor|outside|street|park|beach)\b/.test(low);
        var act = /\b(flash|flashing|nude|naked|nudity|sex|exhibitionist|exhibitionism|exhibition|enf|masturbat)/.test(low);
        if (place && act) return true;
        if (/esibizionismo|exhibicionismo|exhibicionista|exhibitionnisme|exhibitionniste|exhibitionismus|exibicionismo/.test(low)
            && /pubblico|aperto|p[uú]blico|aire libre|public|plein air|oeffentlich|öffentlich|ar livre/.test(low)) return true;
        return false;
    }

    // Titolo cinese, giapponese, coreano o del Sud-est asiatico, anche se è scritto in inglese.
    asianPublicTitle(name) {
        var s = String(name || "");
        var lang = this.albumLang(s);
        if (lang === "zh" || lang === "ja" || lang === "ko") return true;
        if (this.seaTitle(s)) return true;
        return /\b(asian|asians|chinese|china|japanese|japan|korean|korea|taiwan|taiwanese|pinay|pinoy|filipina|filipino|thai|thailand|vietnamese|vietnam|viet|indonesian|indonesia|bokep|melayu|malay)\b/.test(s.toLowerCase());
    }

    // Esibizionismo cinese: solo titoli in cinese, in pubblico o all'aperto.
    publicChineseTitle(name) {
        if (!this.publicTheme(name)) return false;
        return this.albumLang(name) === "zh";
    }

    // Esibizionismo non asiatico: pubblico o all'aperto, senza titoli asiatici.
    publicOtherTitle(name) {
        if (!this.publicTheme(name)) return false;
        return !this.asianPublicTitle(name);
    }

    // Stesso video caricato a pezzi (1of5, 2of5, part 2, 第3集): una scheda sola.
    chineseAlbumKey(name) {
        var s = String(name || "").toLowerCase();
        s = s.replace(/\s*[-_|]*\s*\d+\s*of\s*\d+\s*$/i, "");
        s = s.replace(/\s*[-_|]*\s*part\s*\d+\s*$/i, "");
        s = s.replace(/\s*第\s*\d+\s*[集部期话]\s*$/g, "");
        s = s.replace(/[（(]\s*[上下中]\s*[)）]\s*$/g, "");
        s = s.replace(/\s+/g, " ").trim();
        return s;
    }

    // Termini di ogni lingua. A gruppi di tre, così una pagina non apre tutte le ricerche.
    albumSeeds(lang) {
        var empty = {
            zh: ["chinese", "黑丝", "国产", "china", "大尺度", "自拍", "高清", "丝袜", "福利", "美女", "推特", "白丝", "无套", "约炮", "网红", "台灣", "絲襪", "探花", "無碼", "台妹", "正妹", "网黄", "无码", "大陆", "港女", "少妇", "淫妻", "绿帽", "骚货", "女主播", "约炮实录", "双马尾", "猫耳", "二次元", "日系", "兽耳"],
            ko: ["한국야동", "몸매", "BJ", "한국", "야동", "섹시", "여친", "성인", "노출", "한국성인", "korean", "korean bj", "korean amateur", "韩国", "韓國"],
            sea: ["ไทย", "thai", "pinay", "bokep", "việt", "viet", "indo", "melayu", "pinoy", "filipina", "vietnamese", "indonesia", "myanmar", "เย็ด", "สาวไทย", "thai amateur", "vietnamese amateur", "filipina amateur", "malay", "khmer", "laos", "bokep indo", "ladyboy"],
            ja: ["jav", "fc2", "japanese", "jav uncensored", "巨乳", "ギャル", "人妻", "エロ", "素人", "日本", "ハメ撮り", "個人撮影", "無修正", "熟女", "痴女", "ツインテール", "美脚", "日本人", "美女", "素人ナンパ", "エロ動画", "japanese amateur", "gravure"],
            ss: ["sissy", "femboy", "伪娘", "女装", "crossdresser", "ladyboy", "男の娘", "여장", "偽娘", "女裝", "ニューハーフ", "男娘", "女装子", "여장남자", "药娘", "女装大佬", "女裝大佬", "オトコノ娘", "女装男子", "asian femboy", "asian sissy", "crossdresser asian"],
            pub: ["露出", "人前露出", "户外露出", "野外露出", "戶外露出", "公园露出", "路边露出", "露出狂", "野战", "公共场所", "公共露出", "商场露出", "天台露出", "露出自拍", "户外自慰"],
            exo: ["public flashing", "public nudity", "outdoor nude", "nude in public", "exhibitionist", "outdoor sex", "dogging", "nude beach", "public sex", "public masturbation", "outdoor flashing", "flashing", "beach sex", "car flashing", "naked outdoors", "public blowjob", "nude in nature", "public exhibitionism"],
            hk: ["hooker", "prostitute", "escort", "call girl", "street hooker", "street prostitute", "streetwalker", "prostituta di strada", "high class escort", "celebrity escort", "brothel", "courtesan", "prostituta", "squillo", "lucciola", "妓女", "娼妓", "娼婦", "売春", "매춘", "창녀", "prostituée", "nutte", "hure", "โสเภณี", "battona", "red light", "working girl", "sex worker", "callgirl"],
            xt: ["kittyy25", "extreme anal", "anal fisting", "fisting", "gaping", "anal prolapse", "prolapse", "anal dilation", "dilation", "extreme insertion", "anal gape", "gape", "rosebud anal", "speculum", "tunnel plug", "wrecked hole", "xxl anal", "elbow deep", "anal stretching", "anale estremo", "dilatazione anale", "video estremi", "拳交", "扩肛", "脱肛", "アナル拡張"],
            it: ["italy", "italiano", "italiana", "italian", "amatoriale", "pompino", "inculata", "moglie", "sborrata", "porno italiano", "tettona", "casalinga", "italiana amateur", "scopata", "figa", "troia", "cornuto", "bocchino", "italia", "coppia italiana", "fidanzata", "chiavata", "marito", "puttana", "zoccola", "napoletana", "romana", "onlyfans italiana", "onlyfans italian", "ragazza italiana", "ragazze italiane", "si spoglia", "nuda italiana", "code gemelle", "orecchie da gatto", "cosplay italiana", "stile giapponese"]
        };
        return empty[lang] || empty.zh;
    }

    // La lista dei Consigliati resta anche se Mangayomi richiama la pagina dopo
    // su un oggetto nuovo: gli album già dati sono segnati e non tornano.
    feedBag(key, lang, page) {
        if (page > 1 && this._zh && this._zh.key === key && this._zh.shown) return this._zh;
        if (page > 1) {
            var saved = this.readJson(STORE_FEED, null);
            if (saved && saved.key === key && saved.raw) {
                var bag = { key: saved.key, lang: saved.lang || lang, raw: saved.raw, site: saved.site || 0, done: !!saved.done, names: {}, links: {}, shown: {} };
                var sh = saved.shown || [];
                for (var i = 0; i < sh.length; i++) bag.shown[sh[i]] = 1;
                for (var j = 0; j < bag.raw.length; j++) {
                    var c = bag.raw[j];
                    if (!c) continue;
                    var nk = this.chineseAlbumKey(c.name);
                    if (nk && !bag.names[nk]) bag.names[nk] = c;
                    if (c.link) bag.links[c.link] = 1;
                }
                this._zh = bag;
                return bag;
            }
        }
        this._zh = { key: key, lang: lang, raw: [], names: {}, links: {}, site: 0, done: false, shown: {} };
        return this._zh;
    }

    saveFeed(bag) {
        var shown = [];
        for (var k in bag.shown) if (bag.shown[k]) shown.push(k);
        this.writeStore(STORE_FEED, JSON.stringify({ key: bag.key, lang: bag.lang, raw: bag.raw, site: bag.site, done: !!bag.done, shown: shown }));
    }

    // Album per lingua: Bunkr, Erome, findr e Gofile Feed insieme. Senza una parola gli ultimi
    // album sono quasi tutti in inglese, quindi si cercano i termini di quella lingua.
    // La prima pagina si apre con poche schede. «Carica altri» dà solo album nuovi.
    async chineseAlbums(q, page, lang) {
        page = page || 1;
        q = String(q || "").trim();
        lang = lang || "zh";
        var key = lang + "|" + (q || "*");
        var bag = this.feedBag(key, lang, page);
        var size = 24;
        var list = [];
        var take = function () {
            for (var i = 0; i < bag.raw.length && list.length < size; i++) {
                var c = bag.raw[i];
                if (!c || !c.link || bag.shown[c.link]) continue;
                var dup = false;
                for (var u = 0; u < list.length; u++) if (list[u].link === c.link) dup = true;
                if (!dup) list.push(c);
            }
        };
        var guard = 0;
        var rounds = page <= 1 ? 4 : 6;
        while (guard < rounds && !bag.done) {
            take();
            if (list.length >= size) break;
            guard++;
            var before = bag.raw.length;
            await this.chineseAlbumMore(q, bag);
            if (bag.raw.length === before && bag.done) break;
        }
        take();
        for (var n = 0; n < list.length; n++) bag.shown[list[n].link] = 1;
        var unshown = false;
        for (var r = 0; r < bag.raw.length; r++) {
            var left = bag.raw[r];
            if (left && left.link && !bag.shown[left.link]) unshown = true;
        }
        try { this.saveFeed(bag); } catch (e) {}
        return { list: list, hasNextPage: unshown || !bag.done };
    }

    async chineseAlbumMore(q, bag) {
        bag.site++;
        var all = q ? [q] : this.albumSeeds(bag.lang);
        var group = 3;
        var groups = Math.max(1, Math.ceil(all.length / group));
        var round0 = bag.site - 1;
        var groupIndex = q ? 0 : (round0 % groups);
        var pageNum = q ? bag.site : (Math.floor(round0 / groups) + 1);
        var seeds = [];
        if (q) seeds.push(q);
        else {
            var from = groupIndex * group;
            for (var g = from; g < all.length && g < from + group; g++) seeds.push(all[g]);
        }
        var self = this;
        var runs = await Promise.all(seeds.map(function (seed) {
            var hit = bag.lang === "pub" || bag.lang === "exo" || bag.lang === "it" || bag.lang === "hk" || bag.lang === "xt" || bag.lang === "ss" || bag.lang === "zh" || bag.lang === "ja";
            return self.allSearch(seed, pageNum, hit ? "hit" : "fast").then(function (r) { return r; }, function () { return null; });
        }));
        var lists = [], ok = 0, anyNext = false;
        for (var s = 0; s < runs.length; s++) {
            var r = runs[s];
            if (!r) continue;
            ok++;
            var kept = [];
            var arr = r.list || [];
            for (var i = 0; i < arr.length; i++) {
                var card = arr[i];
                if (!card || this.blockedTitle(card.name)) continue;
                if (bag.lang === "ss") { if (!this.asianSissyTitle(card.name)) continue; }
                else if (bag.lang === "sea") { if (!this.seaTitle(card.name)) continue; }
                else if (bag.lang === "pub") { if (!this.publicChineseTitle(card.name)) continue; }
                else if (bag.lang === "exo") { if (!this.publicOtherTitle(card.name)) continue; }
                else if (bag.lang === "it") { if (!this.italianTitle(card.name)) continue; }
                else if (bag.lang === "hk") { if (!this.hookerTitle(card.name)) continue; }
                else if (bag.lang === "xt") { if (!this.extremeTitle(card.name)) continue; }
                else if (bag.lang === "zh") { if (!this.chineseFeedTitle(card.name)) continue; }
                else if (bag.lang === "ja") { if (!this.japaneseFeedTitle(card.name)) continue; }
                else if (this.albumLang(card.name) !== bag.lang) continue;
                kept.push(card);
            }
            lists.push(kept);
            if (r.hasNextPage) anyNext = true;
        }
        if (!ok) {
            if (!bag.raw.length) throw new Error("Bunkr, Erome e findr non rispondono: forse sono bloccati dall'operatore");
            return 0;
        }
        if (!anyNext && (q || groupIndex >= groups - 1)) bag.done = true;
        var mixed = this.mixThree(lists);
        var added = 0;
        if (!bag.links) bag.links = {};
        for (var j = 0; j < mixed.length; j++) {
            var card2 = mixed[j];
            if (!card2 || (card2.link && bag.links[card2.link])) continue;
            var nk = this.chineseAlbumKey(card2.name);
            var prev = nk && bag.names[nk];
            if (prev) {
                if (card2.link) bag.links[card2.link] = 1;
                if (!prev.imageUrl && card2.imageUrl) {
                    prev.imageUrl = card2.imageUrl;
                    prev.link = card2.link;
                    prev.name = card2.name;
                }
                continue;
            }
            if (nk) bag.names[nk] = card2;
            if (card2.link) bag.links[card2.link] = 1;
            bag.raw.push(card2);
            added++;
        }
        return added;
    }

    // «Cosa cerco»: se non si sceglie il servizio si cerca su tutti.
    searchMode(filters) {
        var v = this.selectValue(filters, "Cosa cerco");
        if (v === "both") return "all";
        if (v === "bk-categories" || v === "gofile-feed") return v;
        if (v === "video" || v === "erome" || v === "album" || v === "all" || v === "findr" || v === "douga" || v === "bunkr-new" || v === "bunkr-title") return v;
        return "all"; // predefinito: «Tutti»
    }

    // «Ordine Gofile-douga»: new (novità) o 12h/24h/3d (più visti).
    dougaOrder(filters) {
        var v = this.selectValue(filters, "Ordine Gofile-douga");
        return (v === "12h" || v === "24h" || v === "3d") ? v : "new";
    }

    // Popolari mostra subito gli album. L'indice alimenta soltanto il filtro:
    // una lettura per apertura/refresh, mai per le pagine successive.
    async bkPopular(page) {
        page = Math.max(1, parseInt(page, 10) || 1);
        var mode = String(this.setting(BK_HOME_PREF) || "mixed");
        var catalog = null;
        // Con API 4 la richiesta è attesa nel selettore, non in un task
        // che potrebbe essere interrotto alla chiusura di questa lista.
        if (page === 1 && !this.hasApi("filtersOnLists")) {
            catalog = this.bkCatalog(true).catch(function () { return null; });
        }
        var albums;
        if (mode === "bunkr-views" || mode === "1") {
            albums = this.bkAlbumGrid("_views", page);
        } else if (mode === "bunkr-latest" || mode === "3" || mode === "categories") {
            albums = this.bkAlbumGrid("_latest", page);
        } else {
            albums = this.recentAll(page, mode !== "original" && mode !== "2");
        }
        // Senza cache il primo Reset dei filtri deve già trovare le categorie.
        // Se l'indice fallisce, la griglia degli album resta utilizzabile.
        if (catalog && !this.bkSavedCatalog()) {
            var loaded = await Promise.all([albums, catalog]);
            return loaded[0];
        }
        return albums;
    }

    // Il filtro di Mangayomi è sincrono. Usa l'ultimo indice letto in Popolari,
    // senza fare richieste HTTP dalla costruzione dei filtri o delle preferenze.
    bkSavedCatalog() {
        var saved = this.readJson(BK_COVERS, null);
        // Una scrittura di SharedPreferences può essere ancora in coda.
        var local = this._bkCatalog;
        if (!saved || !Array.isArray(saved.items) || !saved.items.length) return local || null;
        return local && local.at >= (Number(saved.at) || 0) ? local : saved;
    }

    bkSectionOptions() {
        var options = [
            { type_name: "SelectOption", name: "Nessuna · usa «Cosa cerco»", value: "" },
            { type_name: "SelectOption", name: "Ultimi album", value: "_latest" },
            { type_name: "SelectOption", name: "Album più visti", value: "_views" },
            { type_name: "SelectOption", name: "Album di tendenza", value: "_trending" },
        ];
        var index = this.bkSavedCatalog();
        if (index) {
            index.items.forEach(function (item) {
                if (!item || !item.name || typeof item.slug !== "string" || !/^[a-z0-9][a-z0-9_-]*$/i.test(item.slug)) return;
                var label = item.name + (item.count ? " · " + item.count + " album" : "");
                options.push({ type_name: "SelectOption", name: label, value: item.slug });
            });
        }
        return options;
    }

    bkSlug(slug) {
        return typeof slug === "string" && /^[a-z0-9][a-z0-9_-]*$/i.test(slug);
    }

    bkExclude(s) {
        var t = String(s || "").replace(/[\u200B-\u200F\uFEFF]/g, "");
        if (typeof t.normalize === "function") t = t.normalize("NFKC");
        t = t.toLowerCase().replace(/[_.+\-]+/g, " ");
        if (this.blockedTitle(t)) return true;
        // Solo il significato tecnico della locuzione, mai un'esenzione per
        // categoria. Le altre parole del titolo restano soggette ai controlli.
        t = t.replace(/\b(memory|water|gas|coolant|plumbing)\s+leaks?\b/g, "$1");
        if (/\b(?:leaks?|leaked|stolen|private|revenge|voyeur\w*|candid|spycam|upskirt|non\s?consensual|noncon|forced|rape|drugged|unconscious|sleeping|hidden\s*cam\w*|senza consenso|rubat[ieoa])\b/i.test(t)) return true;
        if (/\b(?:teen\w*|preteen|barely|child\w*|kids?|loli\w*|shota\w*|school\w*|young\w*|minorenn[ei]|minorenne|jk|js|jc)\b/i.test(t)) return true;
        if (/(?:^|\D)(?:[1-9]|1[0-7])\s*(?:歳|才|岁|anni\b|yo\b|y\s*\/\s*o\b)/i.test(t)) return true;
        return /未成年|児童|小学生|中学生|高校生|制服|幼女|ロリ|盗撮|隠し撮|流出|無断|偷拍|未满|未滿|未成[年人]|미성년|몰카|유출/.test(t);
    }

    bkThumb(value) {
        var src = this.decodeHtml(value || "");
        if (src.indexOf(BK_THUMBS + "/") === 0) src = src.slice(BK_THUMBS.length);
        if (!/^\/v1\/thumbs\/[^\s<>"\\]+$/i.test(src) || /(?:\.\.|%2e%2e)\//i.test(src)) return "";
        var name = src.split("/").pop();
        try { name = decodeURIComponent(name); } catch (e) {}
        return this.bkExclude(name) ? "" : BK_THUMBS + src;
    }

    bkFirstThumb(block) {
        var re = /<img\b[^>]*?\ssrc=["']([^"']+)["']/gi;
        var match;
        while ((match = re.exec(block))) {
            var src = this.bkThumb(match[1]);
            if (src) return src;
        }
        return "";
    }

    async bkHtml(path) {
        var res;
        try {
            res = await this.withTimeout(this.client.get(BK_CATALOG + path, {
                "User-Agent": UA, "Accept": "text/html", "Referer": BK_CATALOG + "/",
            }), 8500);
        } catch (e) {
            throw new Error("Bunkr Search non risponde. Riprova più tardi.");
        }
        var status = Number(res && (res.statusCode || res.status)) || 0;
        if (status !== 200) {
            var message = status === 429 ? "Troppe richieste. Attendi prima di aggiornare." : "Pagina non disponibile.";
            var error = new Error("Bunkr Search: " + message + " (HTTP " + status + ")");
            error.status = status;
            throw error;
        }
        return String(res.body || "");
    }

    // /categories condivide la barra e il piè di pagina con i profili.
    // Solo la griglia centrale contiene le schede delle categorie. L'array
    // conserva l'ordine del sito anche se un identificatore è numerico.
    bkParseCovers(html) {
        var main = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html);
        var grid = main ? main[1] : html;
        var links = /<a\b[^>]*?\shref=["'](?:https:\/\/bunkrsearch\.com)?\/category\/([a-z0-9_-]+)\/?(?:[?#][^"']*)?["'][^>]*>([\s\S]*?)<\/a>/gi;
        var rows = [], bySlug = Object.create(null), match;
        while ((match = links.exec(grid))) {
            var slug = match[1], body = match[2];
            if (!this.bkSlug(slug)) continue;
            // Alcune classi CSS contengono il carattere > fra virgolette.
            var label = body.replace(/<(?:[^<>"']|"[^"]*"|'[^']*')*>/g, " ");
            label = this.decodeHtml(label).replace(/&nbsp;|\u00a0/gi, " ").replace(/\s+/g, " ").trim();
            var counter = /\b([0-9][0-9,]*\+?)\s+albums?\b/i.exec(label);
            var image = this.bkFirstThumb(body);
            if (!counter && !image) continue;
            var count = counter ? counter[1].replace(/,/g, "") : "";
            var name = counter ? label.replace(counter[0], "").trim() : label;
            var present = bySlug[slug];
            if (present) {
                if (!present.image && image) present.image = image;
                if (!present.count && count) present.count = count;
                if (present.name === slug && name) present.name = name;
                continue;
            }
            var item = { slug: slug, name: name || slug, image: image, count: count };
            bySlug[slug] = item;
            rows.push(item);
        }
        if (!rows.length) throw new Error("Bunkr Search: non trovo la griglia delle categorie.");
        return rows;
    }

    // A ogni apertura/refresh della prima pagina si rilegge l'indice. Una
    // richiesta in corso serve anche un secondo tocco. La copia locale è il
    // ripiego in caso di errore, non una lista fissa di categorie consentite.
    async bkCatalog(refresh) {
        if (this._bkCoverTask) return this._bkCoverTask;
        var cache = this.bkSavedCatalog();
        if (!refresh && cache && Date.now() - cache.at < FILES_TTL) return cache.items;
        var self = this;
        var task = this.bkHtml("/categories").then(function (html) {
            var items = self.bkParseCovers(html);
            self._bkCatalog = { at: Date.now(), items: items };
            self.writeStore(BK_COVERS, JSON.stringify(self._bkCatalog));
            return items;
        }).catch(function (error) {
            if (cache && Date.now() - cache.at < 86400000) return cache.items;
            throw error;
        });
        this._bkCoverTask = task;
        try {
            return await task;
        } finally {
            this._bkCoverTask = null;
        }
    }

    bkListPath(slug, page) {
        if (slug === "_latest") return page > 1 ? "/page/" + page : "/";
        if (slug === "_views") return "/most-viewed";
        if (slug === "_trending") return "/trending";
        if (!this.bkSlug(slug)) throw new Error("Bunkr Search: categoria non riconosciuta.");
        return "/category/" + slug + (page > 1 ? "/" + page : "");
    }

    bkParseList(html, slug, page) {
        var articles = /<article\b([^>]*)>([\s\S]*?)<\/article>/gi;
        var rows = [], seen = {}, found = 0, match;
        while ((match = articles.exec(html))) {
            var id = (match[1].match(/\sdata-slug=["']([A-Za-z0-9]+)["']/) || [])[1];
            if (!id || seen[id] || match[2].indexOf("/albums/" + id) < 0) continue;
            found++;
            seen[id] = true;
            var body = match[2];
            var title = (body.match(/<span\b[^>]*class="truncate text-base[^\"]*"[^>]*>([^<]+)<\/span>/i) ||
                body.match(/\sdata-alt="([^"]+)"/) || [])[1] || "";
            title = this.decodeHtml(title);
            if (!title || this.bkExclude(title)) continue;
            var published = Number((match[1].match(/\bdata-published="(\d+)"/) || [])[1]) || 0;
            var count = (body.match(/([\d,]+)\s+files?\b/i) || [])[1] || "";
            rows.push({ id: id, name: title, image: this.bkFirstThumb(body), at: published, count: count.replace(/,/g, "") });
        }
        if (!found && !/\b(?:0 albums|no albums (?:found|yet))\b/i.test(html)) {
            throw new Error("Bunkr Search: non riesco a leggere gli album di questa pagina.");
        }
        var next = this.bkListPath(slug, page + 1);
        var more = next !== this.bkListPath(slug, page) &&
            (html.indexOf('href="' + next + '"') >= 0 || html.indexOf("href='" + next + "'") >= 0);
        return { rows: rows, more: more };
    }

    async bkList(slug, page) {
        var path = this.bkListPath(slug, page);
        return this.bkParseList(await this.bkHtml(path), slug, page);
    }

    async bkAlbumGrid(slug, page) {
        page = Math.max(1, parseInt(page, 10) || 1);
        if (page > 1 && (slug === "_views" || slug === "_trending")) return { list: [], hasNextPage: false };
        var data = await this.bkList(slug, page);
        var list = [], info = this.infoMap(), known = this.knownBunkrPhotos();
        for (var i = 0; i < data.rows.length; i++) {
            var row = data.rows[i], code = "bk~a~" + row.id;
            if (this.onlyBunkrPhotos(known, row.id, row.count)) continue;
            var image = row.image || (info[code] || {}).image || "";
            info[code] = { name: row.name, image: image };
            list.push({ name: row.name + (row.count ? " · " + row.count + " file" : ""), imageUrl: image, link: this.cardPath(code) });
        }
        if (list.length) this.writeStore(STORE_INFO, JSON.stringify(info));
        return { list: list, hasNextPage: data.more };
    }

    bkVideoRows(files) {
        var rows = [], seen = {};
        for (var i = 0; i < files.length; i++) {
            var f = files[i];
            if (!f || f.kind !== "video") continue;
            var id = String(f.externalId || "");
            if (!/^[a-zA-Z0-9_-]{4,80}$/.test(id) || seen[id]) continue;
            var title = this.decodeHtml(f.name || "");
            if (!title || this.bkExclude(title) || /\.(?:png|jpe?g|webp|gif|zip|rar|exe|pdf)$/i.test(title)) continue;
            seen[id] = true;
            rows.push([id, this.episodeName(title), this.bkThumb(f.thumbPath)]);
        }
        return rows;
    }

    // Dalla scheda pubblica si usa l'identificativo della pagina Bunkr /f/.
    // downloadUrl rimanda a un altro servizio e non identifica l'episodio.
    bkParseAlbum(html, id) {
        var grid = (html.match(/<div\b[^>]*\bdata-file-grid\b[^>]*>/i) || [])[0] || "";
        var actual = (grid.match(/\bdata-slug="([A-Za-z0-9]+)"/) || [])[1];
        if (actual && actual !== id) throw new Error("Bunkr Search: album diverso da quello richiesto.");
        var data = null, counts = {};
        var json = (html.match(/<script\b[^>]*\bdata-first-page\b[^>]*>([\s\S]*?)<\/script>/i) || [])[1];
        try { data = JSON.parse(json); } catch (e) {}
        try { counts = JSON.parse(this.decodeHtml((grid.match(/\bdata-counts="([^"]+)"/) || [])[1] || "{}")); } catch (e) {}
        if (!data || !Array.isArray(data.data)) throw new Error("Bunkr Search: elenco dei file non disponibile.");
        var listed = data.data.filter(function (f) { return f && f.kind === "video"; }).length;
        var expected = counts && typeof counts.video === "number" ? counts.video : null;
        var more = expected == null ? !!(data.meta && data.meta.nextOffset != null) : expected > listed;
        var photoCount = !listed && expected === 0 && counts.image > 0 && counts.all === counts.image ? counts.image : 0;
        return { rows: this.bkVideoRows(data.data), more: more, expected: expected, photoCount: photoCount };
    }

    async bkExpandAlbum(album) {
        if (typeof evaluateJavascriptViaWebview !== "function") return false;
        var reply;
        try {
            var html = await evaluateJavascriptViaWebview(BK_CATALOG + "/albums/" + album.id, {}, [bkMoreScript()], 21);
            reply = JSON.parse(html || "null");
        } catch (e) {
            return false;
        }
        if (!reply || !Array.isArray(reply.data)) return false;
        var extra = this.bkVideoRows(reply.data), seen = {};
        album.videos.forEach(function (v) { seen[v[0]] = true; });
        extra.forEach(function (v) { if (!seen[v[0]]) album.videos.push(v); });
        return !!reply.complete || (album.expected != null && reply.data.length >= album.expected);
    }

    async bkReadAlbum(row) {
        var html;
        try {
            html = await this.bkHtml("/albums/" + row.id);
        } catch (e) {
            if (e.status === 404 || e.status === 410) return null;
            throw e;
        }
        var data = this.bkParseAlbum(html, row.id);
        if (data.photoCount) this.rememberBunkrPhotos(row.id, data.photoCount);
        else if (data.expected > 0 || data.rows.length) this.rememberBunkrPhotos(row.id, 0);
        return { id: row.id, name: row.name, at: row.at, videos: data.rows, more: data.more, expected: data.expected };
    }

    bkCategoryState(slug) {
        var state = this.readJson(BK_PROGRESS + slug, null);
        if (state && state.slug === slug && Array.isArray(state.queue) && Array.isArray(state.checked) && Array.isArray(state.albums)) {
            var ttl = state.page || state.queue.length || state.albums.some(function (a) { return a.more; }) ? 86400000 : FILES_TTL;
            if (Date.now() - state.saved < ttl) return state;
        }
        return { slug: slug, page: 1, queue: [], checked: [], albums: [], missing: 0, saved: 0 };
    }

    bkSaveCategory(state) {
        state.saved = Date.now();
        this.writeStore(BK_PROGRESS + state.slug, JSON.stringify(state));
        // Non conservare indefinitamente gli elenchi di tutte le categorie aperte.
        var key = BK_PROGRESS + "_recent", recent = this.readJson(key, []);
        if (!Array.isArray(recent)) recent = [];
        recent = recent.filter(function (s) { return s !== state.slug; });
        recent.unshift(state.slug);
        while (recent.length > 4) {
            var expired = recent.pop();
            if (this.bkSlug(expired)) this.writeStore(BK_PROGRESS + expired, "");
        }
        this.writeStore(key, JSON.stringify(recent));
    }

    // Una pagina di categoria per volta, al massimo due richieste simultanee.
    // Il cursore è persistente: un refresh su iOS spesso ricrea l'estensione.
    async bkCollectCategory(state) {
        var start = Date.now(), seen = {}, self = this;
        state.checked.forEach(function (id) { seen[id] = true; });
        if (!state.queue.length && state.page) {
            var page = await this.bkList(state.slug, state.page);
            state.page = page.more ? state.page + 1 : 0;
            state.queue = page.rows.filter(function (r) { return !seen[r.id]; });
        }
        var count = 0;
        while (state.queue.length && count < 24) {
            if (count && Date.now() - start > 9500) break;
            var group = state.queue.slice(0, 2);
            var results = await Promise.all(group.map(function (row) {
                return self.bkReadAlbum(row).then(function (album) { return { album: album }; }, function (e) { return { error: e }; });
            }));
            var failed = null, pending = [];
            for (var i = 0; i < results.length; i++) {
                var result = results[i];
                if (result.error) {
                    failed = failed || result.error;
                    pending.push(group[i]);
                    continue;
                }
                var album = result.album;
                state.checked.push(group[i].id);
                if (!album) state.missing++;
                else if (album.more || album.videos.length) state.albums.push(album);
            }
            state.queue = pending.concat(state.queue.slice(group.length));
            count += group.length;
            if (failed) throw failed;
            if (state.queue.length) await this.sleep(250);
        }
        // Completa un album grande alla volta e non blocca gli album successivi.
        var extended = state.albums.filter(function (a) { return a.more; });
        if (extended.length && (Date.now() - start < 9500 || !state.queue.length)) {
            extended.sort(function (a, b) { return (a.attempts || 0) - (b.attempts || 0); });
            var item = extended[0];
            item.attempts = (item.attempts || 0) + 1;
            item.more = !(await this.bkExpandAlbum(item));
        }
    }

    async bkLoadCategory(slug) {
        var items = await this.bkCatalog(false);
        var cover = items.find(function (item) { return item.slug === slug; });
        if (!cover) throw new Error("Bunkr Search: categoria non riconosciuta.");
        var title = cover.name;
        var state = this.bkCategoryState(slug), problem = "";
        var incomplete = state.albums.some(function (a) { return a.more; });
        if (state.page || state.queue.length || incomplete) {
            try {
                await this.bkCollectCategory(state);
            } catch (e) {
                problem = String(e.message || e);
            }
            if (state.checked.length || state.page !== 1) this.bkSaveCategory(state);
        }
        var seen = {}, chapters = [], partial = 0, thumb = cover.image || "";
        for (var i = 0; i < state.albums.length; i++) {
            var album = state.albums[i];
            if (album.more) partial++;
            for (var j = 0; j < album.videos.length; j++) {
                var v = album.videos[j];
                if (seen[v[0]]) continue;
                seen[v[0]] = true;
                var link = "bunkr:https://bunkr.cr/f/" + v[0];
                var chapter = this.chapterFields((chapters.length + 1) + " - " + v[1], link, v[2], album.at);
                chapter.scanlator = album.name;
                chapters.push(chapter);
                if (!thumb && v[2]) thumb = v[2];
            }
        }
        if (problem && !chapters.length) throw new Error(problem);
        var lines = [chapters.length + " video · " + state.checked.length + (cover.count ? " su " + cover.count : "") + " album controllati"];
        if (state.page || state.queue.length || partial) lines.push("Trascina verso il basso per caricare altri video. Riprendo da qui.");
        if (partial) lines.push("Album ancora da completare: " + partial + (typeof evaluateJavascriptViaWebview === "function" ? "." : ". Serve la WebView di Mangayomi."));
        if (state.missing) lines.push("Album non più disponibili: " + state.missing + ".");
        if (problem) lines.push(problem);
        if (!chapters.length && !state.page && !state.queue.length && !partial) lines.push("Nessun video disponibile in questa categoria.");
        return {
            name: title + " · Bunkr Search", link: "/bkcat/" + slug, author: "Bunkr Search",
            imageUrl: thumb, description: lines.join("\n"), genre: [title], status: 0,
            chapters: chapters.reverse(),
        };
    }

    async bkCategory(slug) {
        if (!this.bkSlug(slug)) throw new Error("Bunkr Search: categoria non riconosciuta.");
        var tasks = this._bkTasks || (this._bkTasks = Object.create(null));
        if (tasks[slug]) return tasks[slug];
        var job = this.bkLoadCategory(slug);
        tasks[slug] = job;
        try {
            return await job;
        } finally {
            delete tasks[slug];
        }
    }

    // Gli album di kittyy25. Il più grande, «Kittyy25» con 139 video, ha i file
    // chiamati solo con un numero: la ricerca normale lo saltava. Qui si guardano
    // tutte le pagine e si tiene l'album se il nome è il suo, i più pieni prima.
    async bunkrKittyAlbums(page) {
        if (page > 1) return { list: [], hasNextPage: false };
        var self = this;
        var down = "Il sito di ricerca Bunkr (bunkrsearch.link) non risponde: forse è bloccato dall'operatore";
        var q = "kittyy25";
        var bodies = await Promise.all([1, 2, 3, 4, 5, 6, 7].map(function (n) {
            var url = "https://" + BUNKR_SEARCH_HOST + "/api/search?q=" + encodeURIComponent(q) + "&page=" + n;
            return self.client.get(url, { "User-Agent": UA }).then(function (res) { return res; }, function () { return null; });
        }));
        if (!bodies[0] || bodies[0].statusCode !== 200) throw new Error(down);
        var albums = {};
        for (var i = 0; i < bodies.length; i++) {
            var res = bodies[i];
            if (!res || res.statusCode !== 200) continue;
            var data = null;
            try { data = JSON.parse(String(res.body || "")); } catch (e) { continue; }
            var rows = (data && data.results) || [];
            for (var j = 0; j < rows.length; j++) {
                var r = rows[j];
                var isVideo = r.ext === "Video" || /^video\//.test(String(r.mime || ""));
                if (!isVideo || !r.album_slug) continue;
                var albumName = self.decodeHtml(r.album_name || "");
                var key = albumName.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
                if (!/(^| )kittyy25( |$)/.test(key)) continue;
                if (self.blockedTitle(albumName)) continue;
                var count = parseInt(r.file_count, 10) || 0;
                var prev = albums[r.album_slug];
                if (!prev || count > prev.count) albums[r.album_slug] = { name: albumName, count: count, thumb: self.absHttp(r.thumbnail), slug: r.album_slug };
            }
        }
        var arr = [];
        for (var slug in albums) arr.push(albums[slug]);
        arr.sort(function (a, b) { return b.count - a.count; });
        var info = this.infoMap(), dirty = false, list = [];
        for (var k = 0; k < arr.length; k++) {
            var a = arr[k];
            var code = "bk~a~" + a.slug;
            var name = a.name + (a.count > 1 ? " · " + a.count + " video" : "");
            var thumb = a.thumb;
            if (!info[code] || info[code].name !== name || (thumb && info[code].image !== thumb)) {
                info[code] = { name: name, image: thumb };
                dirty = true;
            }
            list.push({ name: name, imageUrl: thumb, link: self.cardPath(code) });
        }
        if (dirty) this.writeStore(STORE_INFO, JSON.stringify(info));
        return { list: list, hasNextPage: false };
    }

    // Ricerca su bunkrsearch.link (API JSON, nessun anti-bot). kind: «album» o «video».
    // Si usa sempre l'endpoint dei file (che dice il tipo), così si mostrano solo i VIDEO:
    // in modalità «video» i singoli file, in modalità «album» gli album che hanno video
    // (raggruppati). Gli album di sole foto non compaiono.
    // Titoli degli album Bunkr (bunkrsearch.com). La ricerca solita legge il nome
    // del file: qui entra il nome dell'album, anche in cinese. La pagina è un offset.
    async bunkrTitleSearch(q, page) {
        page = page || 1;
        var offset = (page - 1) * 24;
        var url = "https://bunkrsearch.com/api/search?q=" + encodeURIComponent(q || "") + "&offset=" + offset;
        var down = "bunkrsearch.com non risponde: forse è bloccato dall'operatore";
        var res;
        try { res = await this.withTimeout(this.client.get(url, { "User-Agent": UA, "Accept": "application/json" }), 8000); } catch (e) { throw new Error(down); }
        if (!res || res.statusCode !== 200) throw new Error(down);
        var data = null;
        try { data = JSON.parse(String(res.body || "")); } catch (e) { throw new Error(down); }
        var items = (data && data.data) || [];
        var self = this, info = this.infoMap(), dirty = false, list = [];
        var known = this.knownBunkrPhotos();
        items.forEach(function (it) {
            var slug = String((it && it.slug) || "").trim();
            if (!/^[A-Za-z0-9]+$/.test(slug)) return;
            var name = String((it && it.title) || "").trim() || slug;
            if (self.blockedTitle(name)) return;
            var previews = Array.isArray(it.previews) ? it.previews : [];
            if (previews.length && previews.length === Number(it.fileCount) && previews.every(function (p) { return p && p.kind === "image"; })) return;
            var video = previews.some(function (p) { return p && p.kind === "video"; });
            if (!video && self.onlyBunkrPhotos(known, slug, it.fileCount)) return;
            var code = "bk~a~" + slug;
            var prev = it.previews && it.previews[0] && it.previews[0].thumbPath;
            var thumb = prev ? "https://bunkrsearch.com" + String(prev) : "";
            var count = parseInt(it.fileCount, 10) || 0;
            if (count > 1) name = name + " · " + count + " file";
            if (!info[code] || info[code].name !== name || (thumb && info[code].image !== thumb)) {
                info[code] = { name: name, image: thumb };
                dirty = true;
            }
            list.push({ name: name, imageUrl: thumb, link: self.cardPath(code) });
        });
        if (dirty) this.writeStore(STORE_INFO, JSON.stringify(info));
        var meta = (data && data.meta) || {};
        return { list: list, hasNextPage: meta.nextOffset != null && items.length > 0 };
    }

    async bunkrSearch(q, page, kind) {
        page = page || 1;
        if (kind !== "video" && String(q || "").replace(/[^a-z0-9]/gi, "").toLowerCase() === "kittyy25") return await this.bunkrKittyAlbums(page);
        var url = "https://" + BUNKR_SEARCH_HOST + "/api/search?q=" + encodeURIComponent(q) + "&page=" + page;
        var res;
        var down = "Il sito di ricerca Bunkr (bunkrsearch.link) non risponde: forse è bloccato dall'operatore";
        // Nessun timer: su iPhone un timeout nostro può scattare prima della risposta (1.25.2).
        try { res = await this.client.get(url, { "User-Agent": UA }); } catch (e) { throw new Error(down); }
        if (!res || res.statusCode !== 200) throw new Error(down);
        var data = null;
        try { data = JSON.parse(String(res.body || "")); } catch (e) { throw new Error(down); }
        if (!data || !data.results) throw new Error(down);
        if (!data.results.length) return { list: [], hasNextPage: false };
        var self = this, info = this.infoMap(), dirty = false, list = [];
        // Album: niente doppioni tra le pagine della stessa ricerca (azzerato a pagina 1).
        if (kind !== "video" && page === 1) this._albSeen = {};
        var seen = kind !== "video" ? (this._albSeen || (this._albSeen = {})) : {};
        data.results.forEach(function (r) {
            var isVideo = r.ext === "Video" || /^video\//.test(String(r.mime || ""));
            if (!isVideo) return;
            var code, name, thumb = self.absHttp(r.thumbnail);
            if (kind === "video") {
                if (!r.slug) return;
                code = "bk~f~" + r.slug;
                name = self.episodeName(r.original || r.name || r.slug);
            } else if (kind === "hit") {
                // L'album Bunkr spesso ha il nome di chi carica. Il tema sta nel file:
                // la scheda resta l'album, il titolo è quello del file.
                var aslugHit = r.album_slug; if (!aslugHit || seen[aslugHit]) return;
                var fileName = self.decodeHtml(r.original || r.name || "").replace(/\.[A-Za-z0-9]{2,4}$/, "").trim();
                var albumName = r.album_name || aslugHit;
                if (self.blockedTitle(fileName) || self.blockedTitle(albumName)) return;
                seen[aslugHit] = 1;
                code = "bk~a~" + aslugHit;
                name = fileName || albumName;
            } else {
                var aslug = r.album_slug; if (!aslug || seen[aslug]) return;
                seen[aslug] = 1;
                code = "bk~a~" + aslug;
                name = r.album_name || aslug;
            }
            if (self.blockedTitle(name)) return;
            if (!info[code] || info[code].name !== name || (thumb && info[code].image !== thumb)) {
                info[code] = { name: name, image: thumb };
                dirty = true;
            }
            list.push({ name: name, imageUrl: thumb, link: self.cardPath(code) });
        });
        if (dirty) this.writeStore(STORE_INFO, JSON.stringify(info));
        var size = data.results.length;
        var pages = data.total ? Math.max(1, Math.ceil(data.total / Math.max(size, 1))) : page;
        return { list: list, hasNextPage: page < pages && size > 0 };
    }

    // Solo l'età e la parola minorenne. Loli, shota, scuola e università restano visibili:
    // sui siti per adulti non vogliono dire minorenne.
    // Teen, studenti, uniformi e leak restano visibili. 18yo e 19yo restano visibili.
    blockedTitle(s) {
        var raw = String(s || "");
        var zh = ["未成年", "看图说话", "儿歌", "绘本"];
        for (var z = 0; z < zh.length; z++) if (raw.indexOf(zh[z]) !== -1) return true;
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

    // Ricerca album su erome.com. Solo se il filtro è «Album su Erome».
    async eromeSearch(q, page) {
        page = page || 1;
        var url = "https://www.erome.com/search?q=" + encodeURIComponent(q) + "&page=" + page;
        var down = "Erome non risponde: forse è bloccato dall'operatore";
        var res;
        try { res = await this.client.get(url, { "User-Agent": UA }); } catch (e) { throw new Error(down); }
        if (!res || res.statusCode !== 200) throw new Error(down);
        var html = String(res.body || "");
        if (!html) throw new Error(down);
        var parsed = this.eromeCards(html);
        return { list: parsed.list, hasNextPage: /rel=["']next["']/i.test(html) };
    }

    // Schede album Erome, uguali in ricerca e in Explore. raw = album trovati prima del filtro.
    eromeCards(html) {
        var blocks = String(html || "").split(/id="album-/).slice(1);
        var self = this, info = this.infoMap(), dirty = false, list = [], raw = 0;
        blocks.forEach(function (b) {
            var href = (b.match(/class="album-link"[^>]*href="([^"]+)"/i) || b.match(/href="([^"]+)"[^>]*class="album-link"/i) || [])[1] || "";
            var id = (href.match(/\/a\/([A-Za-z0-9]+)/) || [])[1];
            if (!id) return;
            raw++;
            var title = self.decodeHtml((b.match(/class="album-title"[^>]*>([^<]*)</i) || [])[1] || "");
            if (!title || self.blockedTitle(title)) return;
            var videos = parseInt(((b.match(/class="album-videos"[^>]*>[\s\S]*?<\/span>/i) || [""])[0].replace(/<[^>]+>/g, " ").match(/\d+/) || [])[0], 10) || 0;
            if (videos < 1) return;
            var thumb = (b.match(/class="album-thumbnail[^"]*"[^>]*src="([^"]+)"/i) || b.match(/src="([^"]+)"[^>]*class="album-thumbnail/i) || [])[1] || "";
            thumb = self.absHttp(thumb);
            var code = "er~" + id;
            if (!info[code] || info[code].name !== title || (thumb && info[code].image !== thumb)) {
                info[code] = { name: title, image: thumb };
                dirty = true;
            }
            list.push({ name: title, imageUrl: thumb, link: self.cardPath(code) });
        });
        if (dirty) this.writeStore(STORE_INFO, JSON.stringify(info));
        return { list: list, raw: raw };
    }

    // Explore di Erome: una pagina piena è di 36 album.
    async eromeHome(page) {
        page = page || 1;
        var url = "https://www.erome.com/explore?page=" + page;
        var down = "Erome non risponde: forse è bloccato dall'operatore";
        var res;
        try { res = await this.client.get(url, { "User-Agent": UA }); } catch (e) { throw new Error(down); }
        if (!res || res.statusCode !== 200) throw new Error(down);
        var html = String(res.body || "");
        if (!html) throw new Error(down);
        var parsed = this.eromeCards(html);
        return { list: parsed.list, hasNextPage: parsed.raw >= 36 };
    }

    // Nel feed i post sono dal più recente. Conserva soltanto codice e titolo
    // della cartella, mai autori, messaggi, parametri dei link o dati di accesso.
    parseGofileFeed(data) {
        if (!data || !Array.isArray(data.posts)) throw new Error("Gofile Feed: indice non riconosciuto.");
        var rows = [], seen = new Set();
        for (var post of data.posts) {
            if (!post || post.gone || !Array.isArray(post.gofile_links) || !post.gofile_titles) continue;
            for (var link of post.gofile_links) {
                if (typeof link !== "string") continue;
                var match = /^https:\/\/(?:www\.)?gofile\.io\/d\/([a-z0-9][a-z0-9_-]{3,63})\/?(?:[?#].*)?$/i.exec(link);
                if (!match || seen.has(match[1]) || match[1] in Object.prototype) continue;
                var code = match[1];
                var raw = post.gofile_titles[link] || post.gofile_titles["https://gofile.io/d/" + code];
                if (typeof raw !== "string" || raw.length > 512) continue;
                var title = this.decodeHtml(raw).replace(/\s+/g, " ").trim();
                if (!title || title === code || /https?:|www\.|\bdata:|<[^>]+>|[\x00-\x1f]/i.test(title)) continue;
                if (this.blockedTitle(title) || this.blockedTitle(post.text)) continue;
                seen.add(code);
                rows.push([code, title]);
            }
        }
        // Mangayomi ritrova una scheda per nome, lingua e sorgente: cartelle
        // diverse con lo stesso titolo non devono riaprire la prima salvata.
        var counts = new Map();
        for (var row of rows) {
            var key = row[1].toLowerCase();
            counts.set(key, (counts.get(key) || 0) + 1);
        }
        for (var row of rows) {
            if (counts.get(row[1].toLowerCase()) > 1) row[1] += " [" + row[0] + "]";
        }
        return rows;
    }

    cachedGofileFeed() {
        var now = Date.now();
        if (this._feedIndex && this._feedIndex.until > now && this._feedIndex.rows.length) return this._feedIndex.rows;
        var cache = this.hasApi("cache") && mangayomi.cache;
        if (cache) {
            try {
                var saved = JSON.parse(cache.get(GOFILE_FEED_KEY) || "null");
                if (saved && saved.until > now && Array.isArray(saved.rows) && saved.rows.length) {
                    this._feedIndex = saved;
                    return saved.rows;
                }
            } catch (e) {}
        }
        return null;
    }

    // Un'unica richiesta anche se «Tutti» avvia più ricerche nello stesso momento.
    // La cache di Mangayomi è solo in memoria e ha un limite di 512 KiB.
    async gofileFeedIndex() {
        var rows = this.cachedGofileFeed();
        if (rows) return rows;
        if (this._feedLoading) return this._feedLoading;
        var cache = this.hasApi("cache") && mangayomi.cache;
        if (this._feedRetry > Date.now()) throw new Error("Gofile Feed: riprova tra poco.");
        var self = this;
        async function load() {
            var response;
            try {
                response = await self.withTimeout(self.client.get(GOFILE_FEED_URL, {
                    "Accept": "application/json", "User-Agent": UA,
                }, 20000), 20000);
            } catch (e) {
                throw new Error("Gofile Feed non risponde. Riprova più tardi.");
            }
            var status = Number(response && (response.statusCode || response.status));
            if (status === 429) {
                self._feedRetry = Date.now() + 60000;
                throw new Error("Gofile Feed: troppe richieste (HTTP 429). Riprova tra un minuto.");
            }
            if (status !== 200) throw new Error("Gofile Feed: indice non disponibile. Riprova più tardi.");
            var data = response.body;
            if (typeof data === "string") {
                try { data = JSON.parse(data); } catch (e) { data = null; }
            }
            var rows = self.parseGofileFeed(data);
            if (!rows.length) throw new Error("Gofile Feed: l'indice non contiene cartelle disponibili. Riprova più tardi.");
            self._feedIndex = { until: Date.now() + GOFILE_FEED_TTL, rows: rows };
            if (cache) {
                try {
                    var packed = JSON.stringify(self._feedIndex);
                    if (packed.length < 150000) cache.set(GOFILE_FEED_KEY, packed, GOFILE_FEED_TTL);
                } catch (e) {}
            }
            return rows;
        }
        this._feedLoading = load();
        try { return await this._feedLoading; }
        finally { this._feedLoading = null; }
    }

    async gofileFeed(query, page) {
        var rows = await this.gofileFeedIndex();
        var needle = String(query || "").trim().toLowerCase();
        var words = needle ? needle.split(/\s+/) : [];
        var size = 25, skip = (Math.max(1, parseInt(page, 10) || 1) - 1) * size;
        var list = [], info = this.infoMap(), files = this.filesMap();
        for (var row of rows) {
            if (!Array.isArray(row) || typeof row[1] !== "string") continue;
            if (needle) {
                var title = row[1].toLowerCase();
                if (!words.every(function (word) { return title.indexOf(word) >= 0; })) continue;
            }
            if (skip > 0) {
                skip--;
                continue;
            }
            if (list.length === size) return { list: list, hasNextPage: true };
            // Il feed non pubblica foto. Un imageUrl vuoto fa partire in Mangayomi
            // un getDetail per ogni scheda: riserva la WebView al tocco dell'utente.
            var code = row[0], saved = info[code] || {};
            var cover = this.gofileCover(files[code], saved.image);
            list.push({ name: row[1], link: this.cardPath(code), imageUrl: cover || GOFILE_LOGO });
        }
        return { list: list, hasNextPage: false };
    }

    // Il sito espone le novità e le classifiche a pagine. L'offset è riferito
    // all'elenco originale, non al numero di cartelle attive rimaste visibili.
    async dougaPage(order, page) {
        var limit = 25, offset = (page - 1) * limit;
        var key = order + ":" + offset;
        var saved = this._douga;
        if (saved && saved.key === key && Date.now() - saved.at < 120000) return saved.data;
        if (this._dougaPending && this._dougaPending[key]) return this._dougaPending[key];
        this._dougaPending = this._dougaPending || {};
        var self = this;
        var load = async function () {
            var base = "https://www.gofile-douga.com";
            var path = order === "new" ? "/api/new?" : "/api/rankings?tab=" + order + "&";
            var url = base + path + "limit=" + limit + "&offset=" + offset;
            var headers = { "User-Agent": UA, "Accept": "application/json", "Referer": base + "/" };
            var res = await self.withTimeout(self.client.get(url, headers), 12000);
            var status = Number(res && (res.statusCode || res.status)) || 0;
            if (status === 429) throw new Error("Gofile-douga: troppe richieste (HTTP 429). Riprova più tardi.");
            if (status !== 200) throw new Error("Gofile-douga: elenco non disponibile" + (status ? " (HTTP " + status + ")" : "") + ".");
            var data = res.body;
            if (typeof data === "string") {
                try { data = JSON.parse(data); } catch (e) { data = null; }
            }
            if (!data || data.ok === false || !Array.isArray(data.items) || typeof data.hasMore !== "boolean") {
                throw new Error("Gofile-douga: elenco non valido.");
            }
            if ((data.offset != null && Number(data.offset) !== offset) || (data.tab && data.tab !== order)) {
                throw new Error("Gofile-douga: il sito ha restituito una pagina o una classifica diversa da quella richiesta.");
            }
            self._douga = { key: key, at: Date.now(), data: data };
            return data;
        };
        var task = load();
        this._dougaPending[key] = task;
        try {
            return await task;
        } finally {
            delete this._dougaPending[key];
        }
    }

    async dougaHome(order, page) {
        page = Math.max(1, parseInt(page, 10) || 1);
        if (order !== "12h" && order !== "24h" && order !== "3d") order = "new";
        var data = await this.dougaPage(order, page);
        var items = data.items;
        var self = this;
        var info = this.infoMap(), dirty = false, list = [];
        items.forEach(function (it) {
            // Salto le voci che gofile-douga segna come rotte/scadute: la cartella
            // Gofile non esiste più e si aprirebbe «vuota».
            if (it && it.status && it.status !== "active") return;
            var code = String((it && it.gofileCode) || "").trim();
            if (!/^[A-Za-z0-9]{4,}$/.test(code)) return;
            var title = String((it && it.contentTitle) || "").trim();
            if (self.blockedTitle(title)) return;
            var name = (title && title !== code) ? title : self.shortLink(code);
            var thumb = self.absHttp((it && it.representativeThumbnailUrl) || "");
            if (!info[code] || info[code].name !== name || (thumb && info[code].image !== thumb)) {
                info[code] = { name: name, image: thumb };
                dirty = true;
            }
            list.push({ name: name, imageUrl: thumb, link: self.cardPath(code) });
        });
        if (dirty) this.writeStore(STORE_INFO, JSON.stringify(info));
        return { list: list, hasNextPage: data.hasMore && items.length > 0 };
    }

    // Ultimi album Bunkr (novità vere), da freebunkr.com/api/index. A differenza
    // dell'indice che usiamo per la ricerca (ordinato per numero di file, quindi
    // sempre gli stessi grossi album), questo è in ordine di data. Non distingue
    // video da foto: ometti solo gli album già riconosciuti, senza preletture.
    async freebunkrLatest(page) {
        page = page || 1;
        var down = "freebunkr non risponde: forse è bloccato dall'operatore";
        var res;
        try { res = await this.withTimeout(this.client.get("https://freebunkr.com/api/index?page=" + page, { "User-Agent": UA, "Accept": "application/json" }), 20000); } catch (e) { throw new Error(down); }
        if (!res || res.statusCode !== 200) throw new Error(down);
        var data = null;
        try { data = JSON.parse(String(res.body || "")); } catch (e) { throw new Error(down); }
        var items = (data && data.items) || [];
        var self = this, info = this.infoMap(), dirty = false, list = [];
        var known = this.knownBunkrPhotos();
        items.forEach(function (it) {
            var slug = String((it && it.id) || "").trim();
            if (!/^[A-Za-z0-9]+$/.test(slug)) return;
            var name = String((it && it.title) || "").trim() || slug;
            if (self.blockedTitle(name)) return;
            if (self.onlyBunkrPhotos(known, slug, it.count)) return;
            var code = "bk~a~" + slug;
            var thumb = self.absHttp((it && it.thumb) || "");
            if (!info[code] || info[code].name !== name || (thumb && info[code].image !== thumb)) {
                info[code] = { name: name, image: thumb };
                dirty = true;
            }
            list.push({ name: name, imageUrl: thumb, link: self.cardPath(code) });
        });
        if (dirty) this.writeStore(STORE_INFO, JSON.stringify(info));
        var totalPages = (data && data.totalPages) || page;
        return { list: list, hasNextPage: page < totalPages && items.length > 0 };
    }

    // Indirizzo immagine sempre assoluto. //cdn/… diventa https://cdn/…
    absHttp(u) {
        var s = String(u || "").trim();
        if (/^https?:\/\//i.test(s)) return s;
        if (s.indexOf("//") === 0) return "https:" + s;
        return "";
    }

    findrThumb(p) {
        var s = this.absHttp(p);
        if (s) return s;
        s = String(p || "").trim();
        if (s.charAt(0) === "/") return "https://findr.to" + s;
        return "";
    }

    // original_url dell'album findr, ricordato per non richiederlo due volte.
    async findrAlbumUrl(id) {
        var key = String(id || "");
        if (!key) return "";
        this._findrAlbum = this._findrAlbum || {};
        if (Object.prototype.hasOwnProperty.call(this._findrAlbum, key)) return this._findrAlbum[key];
        var url = "";
        try {
            var res = await this.client.get("https://findr.to/api/albums/" + encodeURIComponent(key), { "User-Agent": UA });
            if (res && res.statusCode === 200) {
                var data = JSON.parse(String(res.body || ""));
                url = data && data.original_url ? String(data.original_url) : "";
            }
        } catch (e) { url = ""; }
        this._findrAlbum[key] = url;
        return url;
    }

    // Ricerca su findr.to. Gli album diventano una scheda sola (il link è original_url).
    // Un file senza album si apre dal suo link, se è un percorso che già conosciamo.
    // fast: Consigliati. Il link del file c'è già nella ricerca: non si chiede
    // l'album uno per uno, che è la parte lenta.
    async findrSearch(q, page, fast) {
        page = page || 1;
        var url = "https://findr.to/api/search?q=" + encodeURIComponent(q) + "&page=" + page + "&limit=60";
        var down = "findr.to non risponde: forse è bloccato dall'operatore";
        var res;
        try { res = await this.client.get(url, { "User-Agent": UA }); } catch (e) { throw new Error(down); }
        if (!res || res.statusCode !== 200) throw new Error(down);
        var data = null;
        try { data = JSON.parse(String(res.body || "")); } catch (e) { throw new Error(down); }
        var files = data && data.files;
        if (!files) throw new Error(down);
        var self = this, albums = [], byId = {}, singles = [];
        files.forEach(function (f) {
            if (!f) return;
            var aid = f.album_id;
            if (aid) {
                var g = byId[aid];
                if (!g) {
                    g = { id: aid, name: String(f.album_name || "").trim(), thumb: self.findrThumb(f.thumbnail_path), files: [] };
                    byId[aid] = g;
                    albums.push(g);
                } else if (!g.thumb) g.thumb = self.findrThumb(f.thumbnail_path);
                if (!g.name && f.album_name) g.name = String(f.album_name).trim();
                g.files.push(f);
            } else singles.push(f);
        });
        albums = albums.filter(function (g) { return fast || !self.blockedTitle(g.name); });
        if (!fast) {
            for (var i = 0; i < albums.length; i += 3) {
                await Promise.all(albums.slice(i, i + 3).map(function (g) { return self.findrAlbumUrl(g.id); }));
            }
        }
        var info = this.infoMap(), dirty = false, list = [], seen = {};
        var pushCard = function (code, name, thumb) {
            if (!code || seen[code] || self.blockedTitle(name)) return;
            seen[code] = 1;
            thumb = thumb || "";
            if (!info[code] || info[code].name !== name || (thumb && info[code].image !== thumb)) {
                info[code] = { name: name, image: thumb };
                dirty = true;
            }
            list.push({ name: name || self.shortLink(code), imageUrl: thumb, link: self.cardPath(code) });
        };
        albums.forEach(function (g) {
            if (!fast && self.blockedTitle(g.name)) return;
            if (!fast) {
                var original = self._findrAlbum[String(g.id)] || "";
                var code = original ? self.linkCode(original) : "";
                if (code) { pushCard(code, g.name || self.shortLink(code), g.thumb); return; }
            }
            var shown = 0;
            g.files.forEach(function (f) {
                if (fast && shown >= 1) return;
                var one = self.linkCode(f.source_link);
                if (!one) return;
                var fname = fast ? self.decodeHtml(f.filename || "") : self.episodeName(f.filename || "");
                if (self.blockedTitle(fname)) return;
                pushCard(one, fname, self.findrThumb(f.thumbnail_path) || g.thumb);
                shown++;
            });
        });
        singles.forEach(function (f) {
            var one = self.linkCode(f.source_link);
            if (!one) return;
            pushCard(one, self.episodeName(f.filename || ""), self.findrThumb(f.thumbnail_path));
        });
        if (dirty) this.writeStore(STORE_INFO, JSON.stringify(info));
        return { list: list, hasNextPage: !!data.has_more };
    }

    findrThumbList(thumbs) {
        if (!thumbs) return "";
        if (typeof thumbs === "string") return this.findrThumb(thumbs);
        for (var i = 0; i < thumbs.length; i++) {
            var item = thumbs[i];
            var raw = item && item.url ? item.url : (item && item.thumbnail_path ? item.thumbnail_path : item);
            var u = this.findrThumb(raw);
            if (u) return u;
        }
        return "";
    }

    // Ultimi album di findr (24). original_url è già nella lista: si ricorda e,
    // se manca, si chiede come in ricerca, al massimo 3 alla volta.
    // Ultimi album di findr. Gli album recenti sono spesso di provider che non apriamo
    // (es. turbo): scorriamo più pagine finché raccogliamo abbastanza album apribili,
    // così l'home non resta vuota. Il cursore prosegue tra una pagina Mangayomi e l'altra.
    async findrHome(page, quick) {
        page = page || 1;
        var down = "findr.to non risponde: forse è bloccato dall'operatore";
        var self = this;
        this._findrAlbum = this._findrAlbum || {};
        // La home veloce e la ricerca hanno passi diversi. Se Mangayomi crea
        // una nuova istanza fra le pagine, riparti dalla pagina richiesta.
        var field = quick ? "_findrQuick" : "_findrHome";
        var state = this[field];
        if (!state || state.page + 1 !== page) state = { cursor: page - 1, seen: {} };
        var seen = state.seen;
        var info = this.infoMap(), dirty = false, list = [];
        var target = quick ? 24 : 18, fetched = 0, maxFetch = quick ? 1 : 6, moreOnSite = true, anyResponse = false;
        while (list.length < target && fetched < maxFetch && moreOnSite) {
            var requested = quick ? page : state.cursor + 1;
            fetched++;
            var res;
            try { res = await this.client.get("https://findr.to/api/albums?page=" + requested + "&limit=24&sort=latest", { "User-Agent": UA }); } catch (e) { break; }
            if (!res || res.statusCode !== 200) break;
            var data = null;
            try { data = JSON.parse(String(res.body || "")); } catch (e) { break; }
            if (!data || !Array.isArray(data.albums)) break;
            var albums = data.albums;
            state.cursor = requested;
            state.page = page;
            this[field] = state;
            anyResponse = true;
            if (albums.length < 24 || (data.total_pages && requested >= Number(data.total_pages))) moreOnSite = false;
            var need = [];
            albums.forEach(function (a) {
                if (!a || !a.id || self.blockedTitle(a.name)) return;
                if (a.original_url) self._findrAlbum[String(a.id)] = String(a.original_url);
                else if (!Object.prototype.hasOwnProperty.call(self._findrAlbum, String(a.id))) need.push(a.id);
            });
            if (!quick) {
                for (var i = 0; i < need.length; i += 3) {
                    await Promise.all(need.slice(i, i + 3).map(function (id) { return self.findrAlbumUrl(id); }));
                }
            }
            albums.forEach(function (a) {
                if (!a || self.blockedTitle(a.name)) return;
                var original = a.original_url || self._findrAlbum[String(a.id)] || "";
                var code = original ? self.linkCode(original) : "";
                if (!code || seen[code]) return;
                seen[code] = 1;
                var name = String(a.name || "").trim() || self.shortLink(code);
                var thumb = self.findrThumbList(a.thumbnails);
                if (!info[code] || info[code].name !== name || (thumb && info[code].image !== thumb)) {
                    info[code] = { name: name, image: thumb };
                    dirty = true;
                }
                list.push({ name: name, imageUrl: thumb, link: self.cardPath(code) });
            });
        }
        if (dirty) this.writeStore(STORE_INFO, JSON.stringify(info));
        if (!anyResponse) throw new Error(down);
        return { list: list, hasNextPage: moreOnSite };
    }

    // Tre elenchi insieme: si alternano, i doppioni (stesso link) si tolgono.
    mixThree(lists) {
        var list = [], seen = {}, idx = [], more = true;
        for (var z = 0; z < lists.length; z++) idx.push(0);
        while (more) {
            more = false;
            for (var s = 0; s < lists.length; s++) {
                var arr = lists[s] || [];
                while (idx[s] < arr.length && (!arr[idx[s]] || seen[arr[idx[s]].link])) idx[s]++;
                if (idx[s] < arr.length) {
                    seen[arr[idx[s]].link] = 1;
                    list.push(arr[idx[s]]);
                    idx[s]++;
                    more = true;
                }
            }
        }
        return list;
    }

    // Le fonti rispondono in parallelo. Una fonte non disponibile non deve
    // cancellare gli altri risultati. mixThree alterna le schede per link.
    async mergeCatalogs(requests) {
        var self = this;
        var pages = await Promise.all(requests.map(function (task) {
            return self.withTimeout(task, 8000).catch(function () { return null; });
        }));
        var valid = pages.filter(function (p) { return p && Array.isArray(p.list); });
        if (!valid.length) throw new Error("Gofile: nessun servizio di ricerca disponibile. Riprova più tardi.");
        return {
            list: this.mixThree(valid.map(function (p) { return p.list; })),
            hasNextPage: valid.some(function (p) { return !!p.hasNextPage; }),
        };
    }

    async allSearch(q, page, kind) {
        return this.mergeCatalogs([
            this.bunkrSearch(q, page, kind === "hit" ? "hit" : "album"),
            this.bunkrTitleSearch(q, page),
            this.eromeSearch(q, page),
            this.findrSearch(q, page, kind === "hit" || kind === "fast"),
            this.gofileFeed(q, page),
        ]);
    }

    async allHome(page) {
        return this.mergeCatalogs([
            this.bunkrSearch("", page, "album"),
            this.eromeHome(page),
            this.findrHome(page),
            this.gofileFeed("", page),
        ]);
    }

    // Pagina album Erome. Gli indirizzi dei video cambiano: si rilegge a ogni apertura.
    async readErome(code) {
        var id = String(code).slice(3);
        var down = "Erome non risponde: forse è bloccato dall'operatore";
        var res;
        try { res = await this.client.get("https://www.erome.com/a/" + id, { "User-Agent": UA, "Referer": "https://www.erome.com/" }); } catch (e) { this.saw("https://www.erome.com/a/" + id, null, (e && e.message) || "errore"); throw new Error(down); }
        this.saw("https://www.erome.com/a/" + id, res, "");
        if (!res || res.statusCode !== 200) throw new Error(down);
        var html = String(res.body || "");
        if (!html) throw new Error(down);
        var title = this.decodeHtml((html.match(/class="album-title-page"[^>]*>([^<]*)</i) || html.match(/<title>([^<]*)/i) || [])[1] || "");
        if (this.blockedTitle(title)) throw new Error("Contenuto non disponibile");
        var groups = html.split(/<div class="media-group"/).slice(1);
        var files = [], n = 0;
        for (var i = 0; i < groups.length; i++) {
            var g = groups[i];
            var source = g.match(/<source[^>]*src=["']([^"']+)["'][^>]*>/i);
            var src = source ? source[1] : "";
            if (!/\.mp4(\?|$)/i.test(src)) continue;
            n++;
            var poster = (g.match(/poster=["']([^"']+)["']/i) || [])[1] || "";
            var resN = (source[0].match(/\bres=["'](\d+)["']/i) || [])[1];
            var label = (source[0].match(/\blabel=["']([^"']+)["']/i) || [])[1] || "";
            files.push({ n: "Video " + n, img: this.absHttp(poster), er: src, q: resN ? resN + "p" : label });
        }
        var fm = this.filesMap();
        fm[code] = { title: title || id, files: files, folders: 0, at: Date.now(), v: READ_V };
        this.writeStore(STORE_FILES, JSON.stringify(fm));
        var map = this.infoMap();
        var thumb = files.length && files[0].img ? files[0].img : ((map[code] && map[code].image) || "");
        map[code] = { name: title || (map[code] && map[code].name) || id, image: thumb };
        this.writeStore(STORE_INFO, JSON.stringify(map));
        return { rows: files, title: title || id, text: "" };
    }

    async eromeVideo(spec) {
        var bits = String(spec || "").split(":");
        var code = bits[0];
        if (!this.isErome(code) || bits.length > 2 || (bits.length === 2 && !/^\d+$/.test(bits[1]))) {
            throw new Error("Erome: riferimento al video non valido. Aggiorna la scheda.");
        }
        var idx = bits.length === 2 ? Number(bits[1]) : 0;
        var headers = { "Referer": "https://www.erome.com/", "Origin": "https://www.erome.com", "User-Agent": UA };
        var cached = this.filesMap()[code] || {};
        var fresh = cached.files && cached.files.length && Date.now() - (cached.at || 0) < 120000;
        if (!fresh) await this.readErome(code);
        var files = (this.filesMap()[code] || {}).files || [];
        // Se l'album si è accorciato non aprire un altro filmato al suo posto.
        var file = files[idx];
        if (!file || !file.er) throw new Error("Erome: il video selezionato non è più disponibile in questa posizione. Aggiorna la scheda.");
        var q = file.q || "MP4";
        return [{ url: file.er, originalUrl: file.er, quality: "Erome · " + q, headers: headers }];
    }

    // turbo.cr: album /a/<id> con «const FILES = [{id,name,thumb,...}]» (solo video);
    // singolo /d/ o /v/ con «videoData». Il video si ottiene al momento dall'URL firmato.
    async readTurbo(code) {
        var id = String(code).slice(3);
        var single = id.indexOf("v~") === 0;
        if (single) id = id.slice(2);
        var pageUrl = single ? "https://turbo.cr/d/" + id : "https://turbo.cr/a/" + id;
        // turbo.cr al primo colpo può rispondere con una pagina interlocutoria senza
        // i dati: serve il cookie di sessione che arriva con quella risposta. Ritento
        // qualche volta nello stesso giro — la richiesta dopo riusa il cookie e porta
        // il contenuto vero — così l'album si apre già alla prima apertura, senza
        // dover trascinare in basso per ricaricare.
        var res, html = "", status = 0, ok = false;
        for (var attempt = 0; attempt < 4 && !ok; attempt++) {
            if (attempt) await this.sleep(700);
            try { res = await this.withTimeout(this.client.get(pageUrl, { "User-Agent": UA }), 20000); } catch (e) { res = null; this.saw(pageUrl, null, (e && e.message) || "errore"); }
            if (res) this.saw(pageUrl, res, "");
            html = String((res && res.body) || "");
            status = res ? res.statusCode : 0;
            if (status === 404) { ok = true; break; }
            if (!res || status >= 500) continue;
            ok = single ? /encId:\s*"/.test(html) : html.indexOf("const FILES") >= 0;
        }
        if (!ok && status !== 404) return { rows: [], title: "", text: "turbo-unreachable", waited: true };
        var unesc = function (s) { return String(s || "").replace(/\\\//g, "/"); };
        var files = [], title = "", notFound = false;
        if (single) {
            var enc = (html.match(/encId:\s*"([^"]+)"/) || [])[1] || id;
            var fn = this.decodeHtml((html.match(/originalFilename:\s*"((?:[^"\\]|\\.)*)"/) || [])[1] || "");
            notFound = status === 404 || !enc;
            title = notFound ? this.shortLink(code) + " (non trovata)" : (this.episodeName(fn) || id);
            if (!notFound) files.push({ n: fn || "video.mp4", img: "", tb: enc });
        } else {
            title = this.decodeHtml((html.match(/<title>([^<]*)<\/title>/i) || [])[1] || "").replace(/\s*[-—|]\s*turbo\.cr\s*$/i, "").trim();
            var i2 = html.indexOf("const FILES");
            var blk = i2 >= 0 ? html.slice(i2, html.indexOf("];", i2)) : "";
            var re = /id:\s*"([^"]+)"\s*,\s*name:\s*"((?:[^"\\]|\\.)*)"[\s\S]*?thumb:\s*"([^"]*)"/g, m, seen = {};
            while ((m = re.exec(blk))) {
                if (seen[m[1]]) continue;
                seen[m[1]] = 1;
                var nm = this.decodeHtml(unesc(m[2]));
                if (!VIDEO_EXT.test(nm)) continue;
                files.push({ n: nm, img: this.absHttp(unesc(m[3])), tb: m[1] });
            }
            notFound = status === 404 || (!files.length && !title);
            if (notFound) title = this.shortLink(code) + " (non trovata)";
            else if (!title) title = id;
        }
        var fm = this.filesMap();
        fm[code] = { title: title, files: files, folders: 0, at: Date.now(), v: READ_V };
        this.writeStore(STORE_FILES, JSON.stringify(fm));
        var map = this.infoMap();
        map[code] = { name: title, image: files.length ? files[0].img : "" };
        this.writeStore(STORE_INFO, JSON.stringify(map));
        return { rows: files, title: title, text: notFound ? "not found" : "", waited: true };
    }

    async turboVideo(id) {
        var res;
        try { res = await this.client.get("https://turbo.cr/api/sign?v=" + encodeURIComponent(id), { "User-Agent": UA }); } catch (e) { throw new Error("turbo.cr non risponde: forse è bloccato dall'operatore"); }
        var data = null;
        try { data = JSON.parse(String((res && res.body) || "")); } catch (e) {}
        if (!data || !data.success || !data.url) throw new Error("turbo.cr: il video non è più disponibile.");
        var ext = ((String(data.filename || data.url).split("?")[0].match(/\.([A-Za-z0-9]+)$/) || [])[1] || "video").toUpperCase();
        return [{ url: data.url, originalUrl: data.url, quality: "turbo · " + ext, headers: { "User-Agent": UA } }];
    }

    getSourcePreferences() {
        var self = this;
        // Applica subito quello che hai scritto l'ultima volta. Un get() qui dentro, per
        // una voce non ancora salvata, fa richiamare questo metodo a Mangayomi: la
        // seconda chiamata salta l'aggiornamento e il giro si ferma.
        if (!this._syncing) {
            this._linksMemo = null;
            try { this.savedLinks(); } catch (e) {}
            // Rilegge il documento in sottofondo (una volta ogni pochi secondi): così,
            // riaprendo le impostazioni, lo stato e la lista riflettono il documento,
            // anche senza passare prima da Popolari/Recenti.
            if (Date.now() - (this._remoteKick || 0) > 4000) {
                this._remoteKick = Date.now();
                try { Promise.resolve(this.refreshRemote(true)).catch(function () {}); } catch (e) {}
            }
        }
        var links = this.readJson(STORE_LINKS, []);
        var newest = links.slice().reverse();
        // Etichetta leggibile: il nome che hai dato, altrimenti il titolo letto dal sito
        // (es. «asuna_love»), e solo in ultima battuta l'indirizzo.
        var pInfo = this.infoMap(), pFm = this.filesMap();
        var niceOf = function (code) {
            var t = (pInfo[code] && pInfo[code].name) || (pFm[code] && pFm[code].title) || "";
            if (t && !/\(non trovata\)/.test(t)) return t;
            return self.shortLink(code);
        };
        var label = function (l) { return l.name || niceOf(l.code); };
        var shared = {};
        this.cachedRemote().forEach(function (l) { shared[l.code] = 1; });
        var pool = this.linkPool(links);
        var hasToken = !!this.remoteToken();
        var prefs = [{
            key: this.addKey(),
            editTextPreference: {
                title: "➕ Salva un link: incolla il link, poi | e il nome",
                summary: "Scrivi un link Gofile, Bunkr (album /a/… o video /f/…), filester o pixeldrain (/u/… o lista /l/…), e se vuoi il nome dopo una barra: link | nome. Va nella lista condivisa, in Recenti.",
                value: "",
                dialogTitle: "Salva un link",
                dialogMessage: "Link Gofile, Bunkr, filester o pixeldrain, poi una barra verticale e il nome della scheda (facoltativo). Es. https://gofile.io/d/XXXX | I miei video",
            },
        }];
        if (links.length) {
            var batch = this.lastBatch(links);
            var one = batch.length === 1 ? batch[0] : null;
            var batchName = batch[0] && batch[0].name ? batch[0].name : "";
            var forWhat = one
                ? (one.name ? one.name + " — " : "") + this.shortLink(one.code) + (one.name ? "" : " (senza nome)")
                : batch.length + " link appena aggiunti" + (batchName ? " — " + batchName : " (senza nome)");
            prefs.push({
                key: this.renameKey(links),
                editTextPreference: {
                    title: (one ? "✏️ Nome scheda dell'ultimo link" : "✏️ Nome scheda dei link appena salvati") + " (- toglie il nome)",
                    summary: "Per: " + forWhat,
                    value: "",
                    dialogTitle: one ? "Nome scheda dell'ultimo link" : "Nome scheda dei " + batch.length + " link appena salvati",
                    dialogMessage: (one
                        ? "Nome della scheda per " + this.shortLink(one.code) + "."
                        : "Nome della scheda per i " + batch.length + " link appena salvati insieme (così finiscono in un'unica raccolta).") + " Scrivi - per togliere il nome.",
                },
            });
        }
        if (pool.length) {
            var poolView = pool.slice().reverse();
            var removeTitle = "Togli i link: spunta e premi OK";
            if (pool.some(function (l) { return l.remote; }) && !hasToken) removeTitle = "Togli i link: i 🌐 si tolgono solo col token";
            else if (pool.some(function (l) { return l.remote; })) removeTitle = "Togli i link: OK toglie (🌐 = lista condivisa)";
            prefs.push({
                key: this.removeKey(pool),
                multiSelectListPreference: {
                    title: removeTitle,
                    summary: "Spunta i link e premi OK. I 🌐 sono nel file condiviso" + (hasToken ? " e partono subito." : ": senza token restano.") + " Un OK senza spunte non cancella nulla.",
                    entries: poolView.map(function (l) { return (l.remote ? "🌐 " : "") + (l.name || niceOf(l.code)); }),
                    entryValues: poolView.map(function (l) { return l.code; }),
                    values: [],
                },
            });
        }
        var undo = this.readJson(STORE_UNDO, null);
        if (undo && ((undo.links && undo.links.length) || (undo.remote && undo.remote.length))) {
            prefs.push({
                key: this.undoKey(undo),
                editTextPreference: {
                    title: "Annulla ultima rimozione (" + ((undo.links || []).length + (undo.remote || []).length) + "): scrivi OK",
                    summary: "Rimette l'ultimo elenco di link tolti, anche le righe 🌐 del file. Un OK a vuoto non fa nulla.",
                    value: "",
                    dialogTitle: "Annulla ultima rimozione",
                    dialogMessage: "Scrivi OK per rimettere i link appena tolti.",
                },
            });
        }
        var remoteList = this.cachedRemote();
        var remoteNames = remoteList.map(function (l) { return "• " + (l.name || niceOf(l.code)); });
        var canWrite = !!this.remoteApiTarget();
        var inDoc = remoteList.length ? ("Nel documento ci sono " + remoteList.length + " link:\n" + remoteNames.join("\n")) : "Il documento è ancora vuoto (nessun link).";
        // Riga di stato con chiave che cambia con lo stato: così il riepilogo si aggiorna
        // davvero (quelli a chiave fissa in Mangayomi restano col primo testo, bug #1196).
        var statusKey = "gofile_status_" + this._hash((hasToken ? "T" : "F") + "|" + remoteList.length + "|" + remoteNames.join(",") + "|" + this.pushStatus());
        prefs.push({
            key: statusKey,
            editTextPreference: {
                title: this.statusTitle(),
                summary: this.statusTitle() + "\n\n" + (this.pushStatus() ? this.pushStatus() + "\n\n" : "") +
                    (hasToken ? "Token: impostato ✓.\n" : "Token: non impostato.\n") + inDoc,
                value: "", dialogTitle: "Stato", dialogMessage: "Solo informativo: mostra se il token è a posto e i link presenti nel documento.",
            },
        });
        var tok = this.remoteToken();
        prefs.push({
            key: this.tokenKey(),
            editTextPreference: {
                title: (tok ? "🔑 Token ✓ (…" + tok.slice(-4) + ")" : "🔑 Token: non impostato") + " · fine-grained, Contents: Read and write (leggere e scrivere i file). - toglie",
                summary: "La casella è vuota apposta: il token già salvato non si mostra. Per cambiarlo incolla un token personale fine-grained (limitato a questo repo) con il permesso Contents: Read and write, cioè leggere e scrivere i file. Scrivi - per toglierlo. I link in un repo pubblico restano pubblici.",
                value: "",
                dialogTitle: tok ? "Token ✓ (…" + tok.slice(-4) + ")" : "Token: non impostato",
                dialogMessage: "Incolla un token nuovo, oppure - per togliere quello salvato. Non viene mostrato per intero.",
            },
        });
        if (canWrite) {
            var tokenNote = hasToken ? "" : "⚠️ Prima metti il token qui sopra. ";
            if (newest.length) {
                prefs.push({
                    key: this.pushKey(links),
                    multiSelectListPreference: {
                        title: this.addTitle(),
                        summary: this.addTitle() + "\n\n" + (this.pushStatus() ? this.pushStatus() + "\n\n" : "") + tokenNote + "Spunta i link da mettere nella lista condivisa. «✓ già condiviso» è già nel file e non si reinvia. Vengono scritti quando riapri Popolari, Recenti o la ricerca.",
                        entries: newest.map(function (l) { return (shared[l.code] ? "✓ già condiviso · " : "") + label(l); }),
                        entryValues: newest.map(function (l) { return l.code; }),
                        values: [],
                    },
                });
            } else {
                prefs.push({
                    key: "gofile_push_info_" + this._hash(this.addTitle()),
                    editTextPreference: {
                        title: this.addTitle(),
                        summary: this.addTitle() + "\n\n" + (this.pushStatus() ? this.pushStatus() + " " : "") + "Incolla un link con «➕ Salva un link»: va nella lista condivisa.",
                        value: "", dialogTitle: "Lista condivisa", dialogMessage: "Nessun link in attesa.",
                    },
                });
            }
        }
        prefs.push({
            key: BK_HOME_PREF,
            listPreference: {
                title: "Popolari · album",
                summary: "Le categorie si scelgono in Filtri → Categoria Bunkr Search. Qui scegli gli album da mostrare all’apertura.",
                valueIndex: 0,
                entries: [
                    "Bunkr Search e altre fonti",
                    "Bunkr Search · più visti",
                    "Altre fonti, senza Bunkr Search",
                    "Bunkr Search · ultimi album",
                ],
                entryValues: ["mixed", "bunkr-views", "original", "bunkr-latest"],
            },
        });
        return prefs;
    }
}
