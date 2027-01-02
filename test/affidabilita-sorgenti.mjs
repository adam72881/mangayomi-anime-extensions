// Prove di regressione senza rete, credenziali o contenuti multimediali.
// Le risposte simulate servono a riprodurre errori e paginazione, non a
// certificare la disponibilità dei siti o la riproduzione sui dispositivi.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const leggi = percorso => readFileSync(new URL("../" + percorso, import.meta.url), "utf8");
const indice = JSON.parse(leggi("anime_index.json"));

function carica(nome, tv = false, memoria = new Map(), origine = null) {
    class MProvider {
        get source() { return origine || {}; }
    }
    class Client {
        async get() {
            throw new Error("Richiesta non prevista nella prova locale");
        }
    }
    class SharedPreferences {
        get(k) {
            return memoria.get(k);
        }
        getString(k, predefinito) {
            return memoria.get(k) ?? predefinito;
        }
        setString(k, valore) {
            memoria.set(k, valore);
        }
    }
    const motore = { MProvider, Client, SharedPreferences };
    if (tv) motore.Mly = { runtime: {} };
    vm.createContext(motore, { codeGeneration: { strings: false, wasm: false } });
    const sorgente = leggi("src/" + nome + ".js");
    const avvio = "\nthis.pacchetto = mangayomiSources; this.est = new DefaultExtension();";
    vm.runInContext(sorgente + avvio, motore, { timeout: 1500 });
    motore.meta = origine
        ? motore.pacchetto.find(meta => meta.name === origine.name && meta.lang === origine.lang)
        : motore.pacchetto[0];
    return motore;
}

test("Indice: sorgenti, versioni, metodi e opzioni iniziali", async () => {
    const id = new Set();
    const nomi = new Set();
    for (const voce of indice) {
        const nomeLingua = `${voce.name}:${voce.lang}`;
        assert.ok(!id.has(voce.id) && !nomi.has(nomeLingua), voce.name);
        id.add(voce.id);
        nomi.add(nomeLingua);
        const nome = voce.sourceCodeUrl.match(/\/main\/src\/([a-z0-9]+)\.js$/i)?.[1];
        assert.ok(nome, voce.name);
        const { est, meta, pacchetto } = carica(nome, false, new Map(), voce);
        assert.ok(meta, `Manca la dichiarazione della sorgente ${voce.name}`);
        // La condivisione dello script è valida solo per le voci che il pacchetto
        // dichiara esplicitamente con ID e modalità di riproduzione distinti.
        const origini = indice.filter(v => v.sourceCodeUrl === voce.sourceCodeUrl);
        if (origini.length > 1 || pacchetto.length > 1) {
            assert.equal(pacchetto.length, origini.length, voce.name);
            assert.equal(meta.id, voce.id, voce.name);
            assert.equal(meta.typeSource, voce.typeSource, voce.name);
            assert.equal(meta.apiUrl, voce.apiUrl, voce.name);
        }
        for (const chiave of ["name", "baseUrl", "lang", "version", "itemType", "isNsfw"]) {
            assert.equal(meta[chiave], voce[chiave], voce.name + ": " + chiave);
        }
        for (const metodo of ["getPopular", "getLatestUpdates", "getDetail", "search", "getVideoList"]) {
            assert.equal(typeof est[metodo], "function", voce.name + ": " + metodo);
        }
        const filtri = est.getFilterList ? await est.getFilterList() : [];
        for (const f of filtri.filter(v => v.type_name === "SelectFilter")) {
            assert.ok(f.values[f.state], voce.name + ": " + f.name);
        }
    }
});

test("Chaturbate: il 429 non chiede il login e blocca le richieste durante la pausa", async () => {
    const memoria = new Map();
    let chiamate = 0;
    for (const tv of [false, true]) {
        const { est } = carica("chaturbate", tv, memoria);
        est.client.get = async () => {
            chiamate++;
            return { statusCode: 429, headers: { "Retry-After": "30" }, body: "" };
        };
        await assert.rejects(est.getPopular(1), /HTTP 429/);
        assert.equal(chiamate, 1);
        assert.equal(est.user("https://chaturbate.com/nome/?ref=prova"), "nome");
    }
});

test("Chaturbate: le seguite non includono altre stanze e una verifica vera ferma la lettura", async () => {
    const { est } = carica("chaturbate");
    const rooms = [
        { username: "prima", is_following: true, current_show: "public" },
        { username: "seconda", is_following: false, current_show: "public" },
    ];
    est.client.get = async () => ({ statusCode: 200, body: { rooms } });
    const seguite = await est.rooms(1, { follow: true });
    assert.deepEqual(Array.from(seguite.list, s => s.link), ["/prima/"]);
    let richieste = 0;
    est.client.get = async () => {
        richieste++;
        return { statusCode: 200, body: "<h1>Verify your age</h1>" };
    };
    await assert.rejects(est.getLatestUpdates(1), /verifica dell'età/);
    assert.equal(richieste, 1);
});

test("HentaiWorld: intestazioni immagini solo per il CDN della sorgente con API immagini", () => {
    const motore = carica("hentaiworld");
    const { est, meta } = motore;
    const cdn = "https://cdn.hentaiworld.me/";
    assert.equal(Object.keys(est.getImageHeaders(cdn)).length, 0);
    motore.mangayomi = { has: nome => nome === "imageHeaders" };
    const h = est.getImageHeaders(cdn);
    assert.equal(h.Referer, meta.baseUrl + "/");
    assert.equal(h["User-Agent"], est.headers()["User-Agent"]);
    assert.deepEqual(Object.keys(h).sort(), ["Referer", "User-Agent"]);
    for (const url of ["", "https://example.org/", "https://cdn.hentaiworld.me.example.org/", "http://cdn.hentaiworld.me/"]) {
        assert.equal(Object.keys(est.getImageHeaders(url)).length, 0);
    }
});

test("PMVHaven: massima di default, qualità salvata e varianti mancanti", async () => {
    const memoria = new Map();
    const { est } = carica("pmvhaven", false, memoria);
    const preferenza = est.getSourcePreferences().find(p => p.key === "pmvhaven_quality").listPreference;
    assert.equal(preferenza.entryValues[preferenza.valueIndex], "max");
    assert.equal(preferenza.entryValues[1], "720");
    est.api = async () => ({
        hlsVariants: [
            { height: 720, playlistUrl: "https://example.org/720.m3u8" },
            { height: 2160, playlistUrl: "" },
            { height: 1080, playlistUrl: "https://example.org/1080.m3u8" },
            null,
            { height: 480, playlistUrl: "https://example.org/480.m3u8" },
        ],
        hlsMasterPlaylistUrl: "https://example.org/master.m3u8",
        videoUrl: "https://example.org/originale.mp4",
    });
    for (const [valore, prima] of [[null, "1080p"], ["max", "1080p"], ["720", "720p"], ["360", "480p"], ["auto", "Auto"], ["mp4", "Originale"]]) {
        if (valore) memoria.set("pmvhaven_quality", valore);
        const video = await est.getVideoList("/prova");
        assert.ok(video[0].quality.startsWith(prima), valore);
        assert.equal(video.length, 5);
        assert.equal(new Set(video.map(v => v.url)).size, 5);
    }
});

function ricercaDaModulo() {
    const motore = carica("linkuniversale");
    motore.mangayomi = { has: nome => nome === "http" || nome === "webview" };
    const { est } = motore;
    const sito = "https://example.org";
    const home = '<form action="/video/search" method="get"><input name="search"></form>';
    const ricerca = sito + "/video/search?search=music";
    est.siteFromFilters = () => sito;
    est.categoryMatch = () => "";
    est.cardsOf = html => html === home ? [] : Array.from({ length: 6 }, (_, i) => ({
        link: sito + "/video/" + (1000 + i), name: "Voce " + i, imageUrl: "",
    }));
    const richieste = [];
    const risposta = { statusCode: 200, body: "<title>Music</title>" };
    est.client.get = async url => {
        richieste.push(url);
        if (url === sito + "/") return { statusCode: 200, body: home };
        if (url === ricerca) return risposta;
        return { statusCode: 404, body: "" };
    };
    return { est, sito, ricerca, richieste, risposta };
}

test("Link universale: modulo confermato, risultati per tag e nessuna doppia lettura", async () => {
    const { est, sito, ricerca, richieste } = ricercaDaModulo();
    const prima = await est.search("music", 1, []);
    assert.equal(prima.list.length, 6);
    assert.deepEqual(richieste, [sito + "/", ricerca]);
    await est.search("music", 1, []);
    assert.deepEqual(richieste, [sito + "/", ricerca, ricerca]);
});

test("Link universale: un indirizzo con emoji si codifica e non blocca la scheda", () => {
    const { resolveUrl } = carica("linkuniversale");
    const pagina = "https://example.org/cartella/pagina";
    assert.equal(resolveUrl("/video/\u{1f600} prova", pagina), "https://example.org/video/%F0%9F%98%80%20prova");
    assert.equal(resolveUrl("/citt\u00e0/\u{1f1ee}\u{1f1f9}", pagina), "https://example.org/citt%C3%A0/%F0%9F%87%AE%F0%9F%87%B9");
    // Metà di un'emoji, come nei titoli accorciati dal sito.
    assert.equal(resolveUrl("/video/\ud83dprova", pagina), "https://example.org/video/prova");
    assert.equal(resolveUrl("/video/gi%C3%A0", pagina), "https://example.org/video/gi%C3%A0");
});

test("Link universale: intestazioni immagini specifiche, mai sul sito sbagliato", () => {
    const motore = carica("linkuniversale");
    const { est } = motore;
    const esempio = "https://pix-cdn77.phncdn.com/";
    assert.equal(Object.keys(est.getImageHeaders(esempio)).length, 0);
    motore.mangayomi = { has: nome => nome === "imageHeaders" };
    for (const host of ["pix-cdn77.phncdn.com", "pix-fl.phncdn.com", "ei.phncdn.com"]) {
        const h = est.getImageHeaders("https://" + host + "/");
        assert.equal(h.Referer, "https://www.pornhub.com/");
        assert.equal(h["User-Agent"], est.getHeaders()["User-Agent"]);
    }
    for (const url of ["", "https://example.org/", "https://pix-cdn77.phncdn.com.example.org/", "https://www.pornhub.com/"]) {
        assert.equal(Object.keys(est.getImageHeaders(url)).length, 0);
    }
});

test("Link universale: la ricerca ordinata non confonde le risposte di due indirizzi", async () => {
    const { est, sito, ricerca, richieste } = ricercaDaModulo();
    const indirizzo = ricerca + "&o=mv";
    est.orderKind = () => "views";
    est.sortLink = () => indirizzo;
    const leggi = est.client.get;
    est.client.get = async url => {
        if (url !== indirizzo) return leggi(url);
        richieste.push(url);
        return { statusCode: 200, body: "<title>Ordinate</title>" };
    };
    const schede = est.cardsOf;
    est.cardsOf = html => schede(html).map(c => ({ ...c, name: html.includes("Ordinate") ? "Ordinate" : c.name }));
    const risultato = await est.search("music", 1, []);
    assert.equal(risultato.list.length, 6);
    assert.ok(risultato.list[0].name.includes("Ordinate"));
    assert.deepEqual(richieste, [sito + "/", ricerca, indirizzo]);
});

test("Link universale: un limite o rifiuto del modulo ferma la ricerca", async () => {
    for (const stato of [429, 403]) {
        const { est, sito, ricerca, richieste, risposta } = ricercaDaModulo();
        risposta.statusCode = stato;
        await assert.rejects(est.search("music", 1, []), stato === 429 ? /429/ : /verifica/);
        assert.deepEqual(richieste, [sito + "/", ricerca]);
    }
});

test("Gofile e Stripchat: la diagnosi riporta la versione effettiva del pacchetto", () => {
    for (const nome of ["gofile", "stripchat"]) {
        const { est, meta } = carica(nome);
        assert.ok(est.diagText().includes(meta.version), nome);
        if (nome === "stripchat") assert.ok(est.guestCard(null).name.includes(meta.version));
    }
});

test("Stripchat: una risposta partner valida conserva la scheda senza altre richieste", async () => {
    const est = caricaApi4("stripchat");
    const chiamate = [];
    est.client.get = async url => {
        chiamate.push(new URL(url).hostname);
        const models = [{ id: 12345, username: "Demo", status: "public", isLive: true, stream: { url: "https://example.org/live.m3u8" } }];
        return { statusCode: 200, body: JSON.stringify({ models, total: 1, ageVerification: false }) };
    };
    const elenco = await est.getPopular(1);
    assert.equal(elenco.list.length, 1);
    assert.equal(elenco.hasNextPage, false);
    const scheda = await est.getDetail(elenco.list[0].link);
    assert.equal(scheda.status, 0);
    assert.equal(scheda.chapters[0].kind, "live");
    assert.deepEqual(chiamate, ["go.stripchat.com"]);
});

test("Stripchat: Popolari usa l’API partner e distingue il blocco 1010 dalla verifica dell’età", async () => {
    const est = caricaApi4("stripchat");
    const chiamate = [];
    est.client.get = async url => {
        chiamate.push(new URL(url));
        return { statusCode: 403, body: "error code: 1010\n" };
    };
    await assert.rejects(est.getPopular(1), e => {
        assert.match(e.message, /API partner.*403.*1010/);
        assert.doesNotMatch(e.message, /età|NEEDS_USER_VERIFICATION|Webview/i);
        return true;
    });
    assert.equal(chiamate.length, 1);
    assert.equal(chiamate[0].origin, "https://go.stripchat.com");
    assert.equal(chiamate[0].pathname, "/api/models");
});

test("Stripchat: una verifica esplicita ferma la richiesta e indica soltanto il sito ufficiale", async () => {
    const prove = [
        est => est.getPopular(1),
        est => est.getLatestUpdates(1),
        est => est.search("", 1, []),
        est => est.search("Demo", 1, []),
        est => est.getDetail("/Demo#id=12345"),
        est => est.getVideoList("/Demo#id=12345"),
        est => est.favorites(1, false),
    ];
    for (const prova of prove) {
        const est = caricaApi4("stripchat");
        let chiamate = 0;
        est.client.get = async () => {
            chiamate++;
            return { statusCode: 403, body: '<h1>Verify your age</h1><a href="https://example.org/">Continua</a>' };
        };
        await assert.rejects(prova(est), e => {
            assert.match(e.message, /verifica dell’età/);
            assert.match(e.message, /NEEDS_USER_VERIFICATION https:\/\/stripchat\.com\/$/);
            assert.doesNotMatch(e.message, /example\.org|Cloudflare|Webview/i);
            return true;
        });
        assert.equal(chiamate, 1);
    }
});

test("Stripchat: in assenza della verifica nativa il messaggio resta leggibile", async () => {
    const classico = carica("stripchat").est;
    const tv = carica("stripchat", true).est;
    const precedente = caricaApi4("stripchat", ambienteApi4({ build: 134 }));
    for (const est of [classico, tv, precedente]) {
        est.client.get = async () => ({ statusCode: 200, body: "<h1>Verifica dell'età</h1>" });
        await assert.rejects(est.getDetail("/Demo"), e => {
            assert.match(e.message, /verifica dell’età.*sito ufficiale/);
            assert.doesNotMatch(e.message, /NEEDS_USER_VERIFICATION|Webview/i);
            return true;
        });
    }
});

test("Stripchat: un 403 generico non diventa verifica, lista vuota o stanza offline", async () => {
    const est = caricaApi4("stripchat");
    let chiamate = 0;
    est.client.get = async () => {
        chiamate++;
        return { statusCode: 403, body: JSON.stringify({ error: "Forbidden", ageVerification: false }) };
    };
    await assert.rejects(est.getDetail("/Demo"), e => {
        assert.match(e.message, /negato l’accesso.*403/);
        assert.doesNotMatch(e.message, /NEEDS_USER_VERIFICATION|età|offline|Cloudflare/i);
        return true;
    });
    assert.equal(chiamate, 1);
});

test("Stripchat: anche se il client lancia un errore, la diretta non nasconde la verifica", async () => {
    const est = caricaApi4("stripchat");
    est.card({ username: "Demo", id: 12345, status: "public", isLive: true, stream: { urls: {} } });
    let chiamate = 0;
    est.client.get = async () => {
        chiamate++;
        throw { response: { status: 403, data: { error: "AGE_VERIFICATION_REQUIRED" } } };
    };
    await assert.rejects(est.getVideoList("/Demo#id=12345"), /verifica dell’età/);
    assert.equal(chiamate, 1);
});

test("Stripchat: dopo un rifiuto la paginazione non salta un blocco, JSON valido e 429 restano distinti", async () => {
    const est = caricaApi4("stripchat");
    const pagine = [];
    est.client.get = async url => {
        pagine.push(new URL(url).searchParams.get("offset"));
        if (pagine.length === 1) return { statusCode: 403, body: "Verifica la tua età" };
        return { statusCode: 200, body: JSON.stringify({ models: [], ageVerification: false }) };
    };
    await assert.rejects(est.fillFront(2, {}, "stripRanking"), /verifica dell’età/);
    const r = await est.fillFront(2, {}, "stripRanking");
    assert.equal(r.list.length, 0);
    assert.deepEqual(pagine, ["0", "0"]);
    let tentativi = 0;
    est.client.get = async () => {
        tentativi++;
        return { statusCode: 429, body: "" };
    };
    await assert.rejects(est.getPopular(1), /troppe richieste.*429/);
    assert.equal(tentativi, 1);
});

test("Stripchat: una sola ricerca per la scheda, niente richieste video su stanze private", async () => {
    const { est } = carica("stripchat");
    let chiamate = 0;
    est.client.get = async () => {
        chiamate++;
        const models = [{ username: "nome", id: 12345, status: "public", isLive: true }];
        return { statusCode: 200, body: JSON.stringify({ models }) };
    };
    const scheda = await est.getDetail("/nome#id=12345");
    assert.equal(scheda.status, 0);
    assert.equal(chiamate, 1);
    est.seen.nome.status = "private";
    await assert.rejects(est.getVideoList(scheda.link));
    assert.equal(chiamate, 1);
    est.client.get = async () => ({ statusCode: 403, body: "<html>12345</html>" });
    assert.equal(await est.playable("https://cdn.example/master.m3u8", {}), false);
});

// Fixture locali: solo titoli inventati, niente file, cookie o rete.
function voceCategoriaBk(slug, nome, conta, immagine = slug + '.png') {
    return `<a href="/category/${slug}" class="group block">
        <img data-thumb src="https://cdn.bunkrsearch.com/v1/thumbs/1/${immagine}" class="[&>span]:hidden">
        <span class="figures">${conta} albums</span>
        <span class="absolute bottom-0">${nome}</span>
    </a>`;
}

const copertineBk = `
    <nav><a href="/category/chinese">Cina</a></nav>
    <main>
        ${voceCategoriaBk('chinese', 'Chinese', '85', 'cina.png')}
        ${voceCategoriaBk('asian', 'Asian', '1,234', 'asia.png')}
        <a href="/category/asian"><img src="https://cdn.bunkrsearch.com/v1/thumbs/2/altro.png"></a>
        <a href="/category/voce-menu">Solo collegamento</a>
    </main>
    <footer>${voceCategoriaBk('profilo', 'Esempio di profilo', 50)}</footer>`;

function cartaBk(id, titolo = 'Raccolta di prova') {
    return `<article data-card data-slug="${id}" data-published="1700000000000">
        <a href="/albums/${id}"><img src="https://cdn.bunkrsearch.com/v1/thumbs/2/${id}.jpg">
            <span class="truncate text-base leading-snug">${titolo}</span><span>4 files</span>
        </a></article>`;
}

function videoBk(id, nome = 'Esempio.mp4') {
    return {
        externalId: id,
        name: nome,
        kind: 'video',
        thumbPath: '/v1/thumbs/1/' + id + '.png',
        downloadUrl: 'https://non-usare.invalid/altro'
    };
}

function albumBk(id, voci, totaleVideo) {
    const dati = { data: voci, meta: { nextOffset: totaleVideo > voci.length ? 60 : null } };
    return `<div data-file-grid data-slug="${id}" data-counts="{&quot;video&quot;:${totaleVideo}}">
        <script type="application/json" data-first-page>${JSON.stringify(dati)}</script></div>`;
}

function scegliBk(filtri, nome, valore) {
    const filtro = filtri.find(f => f.name === nome);
    assert.ok(filtro, nome);
    filtro.state = filtro.values.findIndex(opzione => opzione.value === valore);
    assert.ok(filtro.state >= 0, valore);
}

function avvioGofile(memoria, richiesta) {
    const { est } = carica('gofile', false, memoria);
    est.fixOnce = () => {};
    est.savedLinks = () => [];
    est.settleRemote = est.refreshRemote = async () => {};
    est.client.get = async url => {
        const indirizzo = new URL(url);
        assert.equal(indirizzo.origin, 'https://bunkrsearch.com');
        return richiesta(indirizzo.pathname);
    };
    return est;
}

function filtroCategoriaBk(est) {
    return est.getFilterList().find(f => f.name === 'Categoria Bunkr Search');
}

test('Gofile: Popolari alterna gli album delle fonti senza inserire schede di categoria', async () => {
    const richieste = [];
    const est = avvioGofile(new Map(), path => {
        richieste.push(path);
        if (path === '/categories') return {statusCode: 200, body: copertineBk};
        if (path === '/') return {statusCode: 200, body: cartaBk('Primo') + '<a href="/page/2">Next</a>'};
        if (path === '/page/2') return {statusCode: 200, body: cartaBk('Secondo')};
        throw new Error('Pagina non prevista');
    });
    const altre = nome => async page => ({list: [{link: '/d/' + nome + page}], hasNextPage: false});
    est.freebunkrLatest = async () => ({list: [{link: '/bk/bk~a~Primo'}], hasNextPage: false});
    est.eromeHome = altre('Erome');
    est.findrHome = altre('Findr');
    est.dougaHome = async (order, page) => altre('Douga')(page);
    assert.equal(filtroCategoriaBk(est).values.length, 4);
    assert.ok(est.getFilterList().some(f => f.type_name === 'HeaderFilter' && /Reset/.test(f.name)));
    assert.deepEqual(richieste, []);
    const pagina = await est.getPopular(1);
    assert.deepEqual(Array.from(pagina.list, c => c.link), ['/bk/bk~a~Primo', '/d/Erome1', '/d/Findr1', '/d/Douga1']);
    assert.equal(pagina.list[0].imageUrl, 'https://cdn.bunkrsearch.com/v1/thumbs/2/Primo.jpg');
    assert.equal(pagina.hasNextPage, true);
    const opzioni = filtroCategoriaBk(est).values;
    assert.deepEqual(Array.from(opzioni.slice(4), v => v.value), ['chinese', 'asian']);
    assert.equal(opzioni[5].name, 'Asian · 1234 album');
    const seconda = await est.getPopular(2);
    assert.ok(seconda.list.some(c => c.link === '/bk/bk~a~Secondo'));
    assert.ok(!seconda.list.some(c => c.link.startsWith('/bkcat/')));
    assert.equal(seconda.hasNextPage, false);
    assert.deepEqual(richieste, ['/categories', '/', '/page/2']);
});

test('Gofile: preferenze vecchie e nuove iniziano dagli album, senza saltare la prima pagina', async () => {
    const memoria = new Map();
    const richieste = [];
    function istanza() {
        return avvioGofile(memoria, path => {
            richieste.push(path);
            if (path === '/categories') return {statusCode: 200, body: copertineBk};
            if (path === '/most-viewed') return {statusCode: 200, body: cartaBk('Visti')};
            if (path === '/') return {statusCode: 200, body: cartaBk('Primo') + '<a href="/page/2">Next</a>'};
            if (path === '/page/2') return {statusCode: 200, body: cartaBk('Secondo')};
            throw new Error('Pagina non prevista');
        });
    }
    const opzione = istanza().getSourcePreferences().find(p => p.key === 'gofile_bk_home').listPreference;
    assert.equal(opzione.valueIndex, 0);
    assert.equal(opzione.entries.length, opzione.entryValues.length);
    assert.ok(!opzione.entries.some(t => /categorie/i.test(t)));
    for (const modalita of ['categories', 'bunkr-latest', 3]) {
        memoria.set('gofile_bk_home', modalita);
        const prima = await istanza().getPopular(1);
        assert.equal(prima.list[0].link, '/bk/bk~a~Primo');
        assert.equal(prima.hasNextPage, true);
        const seconda = await istanza().getPopular(2);
        assert.equal(seconda.list[0].link, '/bk/bk~a~Secondo');
        assert.equal(seconda.hasNextPage, false);
    }
    memoria.set('gofile_bk_home', 'bunkr-views');
    assert.equal((await istanza().getPopular(1)).list[0].link, '/bk/bk~a~Visti');
    memoria.set('gofile_bk_home', 'original');
    const classica = istanza();
    classica.recentAll = async (page, includeBunkrSearch) => {
        assert.equal(includeBunkrSearch, false);
        return {list: [{link: '/d/Altra'}], hasNextPage: false};
    };
    assert.equal((await classica.getPopular(1)).list[0].link, '/d/Altra');
    assert.equal(richieste.filter(p => p === '/page/2').length, 3);
});

test('Gofile: un errore sulle novità non rilegge le categorie e non salta la pagina', async () => {
    const memoria = new Map([['gofile_bk_home', 'bunkr-latest']]);
    const richieste = [];
    const est = avvioGofile(memoria, path => {
        richieste.push(path);
        if (richieste.length === 1) return {statusCode: 429};
        return {statusCode: 200, body: cartaBk('Ripresa')};
    });
    await assert.rejects(est.getPopular(2), /HTTP 429/);
    const risposta = await est.getPopular(2);
    assert.equal(risposta.list[0].link, '/bk/bk~a~Ripresa');
    assert.equal(risposta.hasNextPage, false);
    assert.deepEqual(richieste, ['/page/2', '/page/2']);
});

test('Gofile: le categorie del sito, anche quelle nuove, si aggiornano solo nel filtro', async () => {
    const memoria = new Map([['gofile_bk_home', 'bunkr-latest']]);
    const griglia = Array.from({length: 153}, (_, i) => voceCategoriaBk('tema-' + i, 'Tema ' + i, i + 1));
    let documento = '<main>' + griglia.join('') + '</main>';
    let letture = 0;
    function istanza() {
        return avvioGofile(memoria, path => {
            if (path === '/categories') {
                letture++;
                return {statusCode: 200, body: documento};
            }
            if (path === '/') return {statusCode: 200, body: cartaBk('Home')};
            if (path === '/category/nuova-voce') return {statusCode: 200, body: cartaBk('AlbumProva')};
            if (path === '/albums/AlbumProva') return {statusCode: 200, body: albumBk('AlbumProva', [videoBk('FileProva')], 1)};
            throw new Error('Percorso non previsto');
        });
    }
    const est = istanza();
    const [prima, seconda] = await Promise.all([est.getPopular(1), est.getPopular(1)]);
    assert.equal(letture, 1);
    assert.equal(prima.list.length, 1);
    assert.equal(seconda.list[0].link, '/bk/bk~a~Home');
    assert.equal(filtroCategoriaBk(est).values.length, griglia.length + 4);
    assert.equal(filtroCategoriaBk(est).values.at(-1).value, 'tema-152');
    const nuova = voceCategoriaBk('nuova-voce', 'Cinema &amp; Musica', '5,000+', 'nuova.png');
    documento = `<main>${nuova}${griglia.slice(1).reverse().join('')}${nuova}</main>`;
    const aggiornata = await est.getPopular(1);
    assert.equal(letture, 2);
    assert.deepEqual(Array.from(aggiornata.list, c => c.link), ['/bk/bk~a~Home']);
    const riaperta = istanza();
    const opzioni = filtroCategoriaBk(riaperta).values.slice(4);
    assert.equal(opzioni.length, griglia.length);
    assert.equal(opzioni[0].name, 'Cinema & Musica · 5000+ album');
    assert.equal(opzioni[0].value, 'nuova-voce');
    assert.equal(opzioni[1].value, 'tema-152');
    assert.equal(opzioni.some(c => c.value === 'tema-0'), false);
    const filtri = riaperta.getFilterList();
    scegliBk(filtri, 'Categoria Bunkr Search', 'nuova-voce');
    const album = await riaperta.search('', 1, filtri);
    assert.equal(album.list[0].link, '/bk/bk~a~AlbumProva');
    assert.equal(album.list[0].imageUrl, 'https://cdn.bunkrsearch.com/v1/thumbs/2/AlbumProva.jpg');
    assert.equal(letture, 2);
    const salvata = await riaperta.getDetail('/bkcat/nuova-voce');
    assert.equal(salvata.name, 'Cinema & Musica · Bunkr Search');
    assert.equal(salvata.chapters.length, 1);
    await assert.rejects(riaperta.getDetail('/bkcat/tema-0'), /non riconosciuta/);
});

test('Gofile: l’indice non disponibile non nasconde gli album, e il refresh recupera le categorie', async () => {
    const memoria = new Map([['gofile_bk_home', 'bunkr-latest']]);
    const risposte = [
        {statusCode: 503},
        {statusCode: 200, body: copertineBk},
        {statusCode: 503},
        {statusCode: 200, body: '<main>Pagina non disponibile</main>'},
        {statusCode: 200, body: '<main>' + voceCategoriaBk('cambio', 'Cambio', '12') + '</main>'}
    ];
    const est = avvioGofile(memoria, path => path === '/categories'
        ? risposte.shift()
        : {statusCode: 200, body: cartaBk('Visibile')});
    for (const numero of [0, 2, 2, 2, 1]) {
        const lista = await est.getPopular(1);
        assert.equal(lista.list.length, 1);
        assert.equal(lista.list[0].link, '/bk/bk~a~Visibile');
        assert.equal(filtroCategoriaBk(est).values.slice(4).length, numero);
    }
    assert.equal(filtroCategoriaBk(est).values.at(-1).value, 'cambio');
    assert.equal(risposte.length, 0);
});

test('Gofile: dal filtro agli album e al dettaglio, paginazione isolata e ritorno a Tutti', async () => {
    const memoria = new Map([['gofile_bk_home', 'bunkr-latest']]);
    const chiamate = [];
    const est = avvioGofile(memoria, path => {
        chiamate.push(path);
        if (path === '/categories') return {statusCode: 200, body: copertineBk};
        if (path === '/category/asian') {
            const body = cartaBk('Primo') + cartaBk('Primo') + cartaBk('Secondo', 'Natura &amp; Sport') +
                cartaBk('Scarta', 'Underage') + '<a href="/category/asian/2">Next</a>';
            return {statusCode: 200, body};
        }
        if (path === '/category/asian/2') return {statusCode: 200, body: cartaBk('Terzo')};
        if (path === '/category/chinese') return {statusCode: 200, body: cartaBk('Quarto')};
        return {statusCode: 200, body: cartaBk('Home')};
    });
    await est.getPopular(1);
    let filtri = est.getFilterList();
    assert.equal(est.searchMode(filtri), 'all');
    assert.equal(filtri[0].values[7].value, 'douga');
    scegliBk(filtri, 'Categoria Bunkr Search', 'asian');
    const pagina = await est.search('', 1, filtri);
    assert.equal(pagina.hasNextPage, true);
    assert.equal(pagina.list.length, 2);
    assert.equal(pagina.list[1].link, '/bk/bk~a~Secondo');
    assert.equal(pagina.list[1].name, 'Natura & Sport · 4 file');
    assert.equal(pagina.list[1].imageUrl, 'https://cdn.bunkrsearch.com/v1/thumbs/2/Secondo.jpg');
    const seconda = await est.search('', 2, filtri);
    assert.deepEqual(Array.from(seconda.list, r => r.link), ['/bk/bk~a~Terzo']);
    assert.equal(seconda.hasNextPage, false);
    const albumAperti = [];
    est.readOne = async code => {
        albumAperti.push(code);
        return {title: 'Natura & Sport', rows: [{n: 'Prova.mp4', bf: 'FileTest', bh: 'bunkr.cr'}]};
    };
    const scheda = await est.getDetail(pagina.list[1].link);
    assert.deepEqual(albumAperti, ['bk~a~Secondo']);
    assert.equal(scheda.link, pagina.list[1].link);
    assert.deepEqual(Array.from(scheda.chapters, ch => ch.url), ['bunkr:https://bunkr.cr/f/FileTest']);
    scegliBk(filtri, 'Categoria Bunkr Search', 'chinese');
    assert.equal((await est.search('', 1, filtri)).list[0].link, '/bk/bk~a~Quarto');
    assert.deepEqual(chiamate, ['/categories', '/', '/category/asian', '/category/asian/2', '/category/chinese']);
    const diretto = await est.search('https://gofile.io/d/Prova12', 1, filtri);
    assert.equal(diretto.list[0].link, '/d/Prova12');
    est.allHome = async () => ({list: [{link: '/d/Tutti'}], hasNextPage: false});
    filtri = est.getFilterList();
    assert.equal((await est.search('', 1, filtri)).list[0].link, '/d/Tutti');
    for (const [id, percorso] of [['_latest', '/'], ['_views', '/most-viewed'], ['_trending', '/trending']]) {
        scegliBk(filtri, 'Categoria Bunkr Search', id);
        await est.search('', 1, filtri);
        assert.equal(chiamate.at(-1), percorso);
    }
    filtri = est.getFilterList();
    scegliBk(filtri, 'Cosa cerco', 'bk-categories');
    assert.equal((await est.search('', 1, filtri)).list[0].link, '/bk/bk~a~Home');
    est.bunkrTitleSearch = async (termine, n) => ({list: [{name: termine + n}], hasNextPage: false});
    assert.equal((await est.search('prova', 2, filtri)).list[0].name, 'prova2');
    await assert.rejects(est.getDetail('/bkcat/inesistente'), /non riconosciuta/);
});

test('Gofile: categoria con più album e pagine, video unici, ripresa dopo riavvio e player', async () => {
    const memoria = new Map();
    const richieste = [];
    const pagine = new Map([
        ['/categories', copertineBk],
        ['/category/asian', cartaBk('Uno') + cartaBk('Due') + cartaBk('Foto') + '<a href="/category/asian/2">Next</a>'],
        ['/category/asian/2', cartaBk('Due') + cartaBk('Tre')],
        ['/albums/Uno', albumBk('Uno', [videoBk('File01'), videoBk('File02'), videoBk('File03', 'underage.mp4')], 3)],
        ['/albums/Due', albumBk('Due', [videoBk('File02'), videoBk('File04')], 2)],
        ['/albums/Foto', albumBk('Foto', [{kind: 'image', name: 'Esempio.jpg', externalId: 'Foto01'}], 0)],
        ['/albums/Tre', albumBk('Tre', [videoBk('File05'), videoBk('../bad')], 2)]
    ]);
    const nuovaIstanza = () => {
        const { est } = carica('gofile', false, memoria);
        est.client.get = async url => {
            const path = new URL(url).pathname;
            richieste.push(path);
            return {statusCode: pagine.has(path) ? 200 : 404, body: pagine.get(path)};
        };
        return est;
    };
    const prima = nuovaIstanza();
    const [a, b] = await Promise.all([prima.getDetail('/bkcat/asian'), prima.getDetail('https://gofile.io/bkcat/asian')]);
    assert.equal(a.chapters.length, 3);
    assert.equal(a, b);
    assert.match(a.description, /Trascina/);
    assert.equal(a.imageUrl, 'https://cdn.bunkrsearch.com/v1/thumbs/1/asia.png');
    assert.equal(a.chapters.at(-1).thumbnailUrl, 'https://cdn.bunkrsearch.com/v1/thumbs/1/File01.png');
    assert.equal(a.chapters[0].dateUpload, '1700000000000');
    const seconda = nuovaIstanza();
    const completo = await seconda.getDetail(a.link);
    assert.equal(completo.chapters.length, 4);
    assert.equal(new Set(completo.chapters.map(ch => ch.url)).size, 4);
    assert.doesNotMatch(completo.description, /Trascina/);
    assert.equal(richieste.filter(path => path === '/albums/Due').length, 1);
    const n = richieste.length;
    assert.equal((await nuovaIstanza().getDetail(a.link)).chapters.length, 4);
    assert.equal(richieste.length, n);
    seconda.bunkrVideo = async url => [{ url }];
    const lettore = await seconda.getVideoList(completo.chapters[0].url);
    assert.equal(lettore[0].url, 'https://bunkr.cr/f/File05');
    assert.ok(!memoria.has('gofile_folder_files'));
});

test('Gofile: album lungo, immagini iniziali, secondo blocco di video nella WebView', async () => {
    const runtime = carica('gofile');
    const { est } = runtime;
    let richieste = 0;
    est.client.get = async url => {
        if (url.endsWith('/categories')) return {statusCode: 200, body: copertineBk};
        const foto = Array.from({length: 60}, (_, i) => ({kind: 'image', name: 'Immagine' + i + '.png'}));
        return {statusCode: 200, body: url.includes('/category/') ? cartaBk('Grande') : albumBk('Grande', foto, 2)};
    };
    runtime.evaluateJavascriptViaWebview = async (url, headers, scripts) => {
        richieste++;
        assert.equal(url, 'https://bunkrsearch.com/albums/Grande');
        let risposta, aperto = false;
        const fintoNodo = id => ({
            getAttribute: attr => attr === 'data-id' ? id : null,
            querySelector: selettore => {
                if (selettore.includes('play')) return id === 'Foto01' ? null : {hidden: false};
                return {getAttribute: attr => attr === 'title' ? 'Esempio.mp4' : '/v1/thumbs/1/' + id + '.jpg'};
            }
        });
        const griglia = {
            querySelectorAll: () => (aperto ? ['Foto01', 'Nuovo1', 'Nuovo2'] : ['Foto01']).map(fintoNodo),
            querySelector: () => ({hidden: aperto, getAttribute: () => 'false', click() { aperto = true; }})
        };
        vm.runInNewContext(scripts[0], {
            document: {querySelector: () => griglia},
            setTimeout: fn => fn(),
            window: {flutter_inappwebview: {callHandler: (key, value) => { risposta = value; }}}
        }, {timeout: 800});
        assert.ok(aperto);
        return risposta;
    };
    const scheda = await est.getDetail('/bkcat/chinese');
    assert.equal(scheda.chapters.length, 2);
    assert.equal(richieste, 1);
    assert.doesNotMatch(scheda.description, /Trascina/);
});

test('Gofile: il 429 lascia visibili i video letti e riprende solo gli album mancanti', async () => {
    const { est } = carica('gofile');
    const richieste = [];
    est.client.get = async url => {
        const path = new URL(url).pathname;
        if (path === '/categories') return {statusCode: 200, body: voceCategoriaBk('solo', 'Solo', '3')};
        richieste.push(path);
        if (path.startsWith('/category/')) return {statusCode: 200, body: cartaBk('A1') + cartaBk('A2') + cartaBk('A3')};
        if (path === '/albums/A1' && richieste.length === 2) return {statusCode: 429};
        const id = path.split('/').at(-1);
        return {statusCode: 200, body: albumBk(id, [videoBk('File' + id)], 1)};
    };
    const prima = await est.getDetail('/bkcat/solo');
    assert.equal(prima.chapters.length, 1);
    assert.match(prima.description, /HTTP 429/);
    assert.ok(!richieste.includes('/albums/A3'));
    const dopo = await est.getDetail('/bkcat/solo');
    assert.equal(dopo.chapters.length, 3);
    assert.doesNotMatch(dopo.description, /429/);
    assert.equal(richieste.filter(path => path === '/albums/A2').length, 1);
});

test("Gofile: un video Erome assente non riparte dal primo e la qualità non è inventata", async () => {
    const { est } = carica("gofile");
    const sorgente = "https://example.org/video.mp4";
    let letture = 0;
    est.client.get = async () => {
        letture++;
        return {
            statusCode: 200,
            body: '<div class="media-group"><video><source src="' + sorgente + '"></video></div>',
        };
    };
    const primo = await est.getVideoList("erome:er~Prova:0");
    assert.equal(primo[0].url, sorgente);
    assert.equal(primo[0].quality, "Erome · MP4");
    await assert.rejects(est.getVideoList("erome:er~Prova:1"), /non è più disponibile/);
    await assert.rejects(est.getVideoList("erome:er~Prova:0abc"), /non valido/);
    assert.equal(letture, 1);
});

test("Gofile-douga: pagine da 25, cache per ordine e fine delle classifiche", async () => {
    const { est } = carica("gofile");
    assert.equal(est.searchMode(est.getFilterList()), "all");
    const chiamate = [];
    est.client.get = async (url, headers) => {
        const richiesta = new URL(url);
        assert.equal(richiesta.origin, "https://www.gofile-douga.com");
        assert.equal(headers.Accept, "application/json");
        assert.equal(headers.Referer, richiesta.origin + "/");
        const tab = richiesta.searchParams.get("tab");
        assert.equal(richiesta.pathname, tab ? "/api/rankings" : "/api/new");
        assert.equal(richiesta.searchParams.get("limit"), "25");
        const offset = Number(richiesta.searchParams.get("offset"));
        chiamate.push([tab, offset]);
        const totale = tab ? 54 : 225;
        const items = Array.from({ length: Math.min(25, totale - offset) }, (_, i) => ({
            gofileCode: "Prova" + (i + offset), contentTitle: "Voce " + i,
            status: i + offset === 1 ? "broken" : "active",
            representativeThumbnailUrl: "https://example.org/immagine.jpg",
        }));
        const dati = { ok: true, items, tab, limit: 25, offset, hasMore: offset + items.length < totale };
        return { statusCode: 200, body: JSON.stringify(dati) };
    };
    const [prima, insieme] = await Promise.all([est.dougaHome("new", 1), est.dougaHome("new", 1)]);
    assert.equal(prima.list.length, 24);
    assert.equal(prima.hasNextPage, true);
    assert.equal(prima.list[0].imageUrl, "https://example.org/immagine.jpg");
    assert.equal(prima.list[1].link, "/d/Prova2");
    assert.equal(insieme.list.length, prima.list.length);
    assert.equal((await est.dougaHome("new", 1)).list.length, 24);
    assert.equal((await est.dougaHome("new", 2)).list[0].link, "/d/Prova25");
    const ultima = await est.dougaHome("new", 9);
    assert.equal(ultima.list.length, 25);
    assert.equal(ultima.hasNextPage, false);
    for (const ordine of ["12h", "24h", "3d"]) {
        const fine = await est.dougaHome(ordine, 3);
        assert.equal(fine.list.length, 4);
        assert.equal(fine.hasNextPage, false);
    }
    assert.deepEqual(chiamate, [[null, 0], [null, 25], [null, 200], ["12h", 50], ["24h", 50], ["3d", 50]]);
});

test("Gofile-douga: errori visibili, niente pagine sbagliate in cache e recupero", async () => {
    const { est } = carica("gofile", true);
    const risposte = [
        { statusCode: 429 },
        { statusCode: 404 },
        { statusCode: 200, body: "<html></html>" },
        { statusCode: 200, body: { ok: false, items: [], hasMore: false } },
        { statusCode: 200, body: { items: [], hasMore: "false" } },
        { statusCode: 200, body: { items: [], hasMore: true, offset: 0 } },
        { statusCode: 200, body: { items: [], hasMore: true, tab: "3d" } },
        { statusCode: 200, body: { items: [], hasMore: false, offset: 25 } },
    ];
    est.client.get = async () => risposte.shift();
    for (const errore of [/429/, /404/, /non valido/, /non valido/, /non valido/, /diversa/, /diversa/]) {
        await assert.rejects(est.dougaHome("12h", 2), errore);
    }
    const vuota = await est.dougaHome("12h", 2);
    assert.equal(vuota.list.length, 0);
    assert.equal(vuota.hasNextPage, false);
    assert.equal(risposte.length, 0);
});

test("Gofile: senza timer si attendono davvero le risposte dei servizi", async () => {
    const { est } = carica("gofile");
    const attese = [];
    const servizio = () => new Promise(resolve => attese.push(resolve));
    est.freebunkrLatest = est.eromeHome = est.findrHome = est.dougaHome = servizio;
    const elenco = est.recentAll(1);
    await new Promise(resolve => setImmediate(resolve));
    attese.forEach((consegna, i) => consegna({ list: [{ link: String(i) }], hasNextPage: false }));
    assert.equal((await elenco).list.length, 4);
});

test("Gofile: findr non riparte da pagina uno in una nuova istanza", async () => {
    const { est } = carica("gofile");
    let indirizzo;
    est.client.get = async url => {
        indirizzo = url;
        return { statusCode: 200, body: JSON.stringify({ albums: [], total_pages: 2 }) };
    };
    const fine = await est.findrHome(2, true);
    assert.equal(new URL(indirizzo).searchParams.get("page"), "2");
    assert.equal(fine.hasNextPage, false);
});

test("JAV Guru: continuazione da un link paginato, un solo tentativo per playlist negata", async () => {
    for (const tv of [false, true]) {
        const { est } = carica("javguru", tv);
        let pagina;
        est.load = async url => {
            pagina = url;
            return { list: [], hasNextPage: false };
        };
        await est.search("https://jav.guru/page/2/?orderby=views&order=DESC", 2, []);
        assert.equal(pagina, "https://jav.guru/page/3/?orderby=views&order=DESC");
        let tentativi = 0;
        est.client.get = async () => {
            tentativi++;
            return { statusCode: 403, body: "" };
        };
        const v = await est.expandHls({ url: "https://cdn.example/master.m3u8", headers: {} });
        assert.equal(v.length, 0);
        assert.equal(tentativi, 1);
    }
});

test("JAV Guru: scarta la clip e le playlist negate, conservando il master disponibile sulla TV", async () => {
    for (const tv of [true, false]) {
        const { est } = carica("javguru", tv);
        const scheda = "/1234/test/";
        const lettore = "https://lettore.example/embed";
        const master = "https://cdn.example/hls/master.m3u8";
        const negato = "https://altro.example/hls/master.m3u8";
        const richieste = [];
        let disponibile = true;
        est.client.get = async (url, headers) => {
            richieste.push(url);
            if (url === "https://jav.guru" + scheda) {
                return { statusCode: 200, body: `<h1>Prova</h1><iframe src="${lettore}"></iframe>` };
            }
            if (url === lettore) {
                const body = `<video src="https://cdn.example/preview.mp4"></video>
                    <source src="${negato}"><source src="${master}">`;
                return { statusCode: 200, body };
            }
            if (url === master && disponibile) {
                if (tv) assert.deepEqual(Object.keys(headers), ["Accept"]);
                const body = [
                    "#EXTM3U",
                    "#EXT-X-STREAM-INF:BANDWIDTH=700000,RESOLUTION=852x480",
                    "480.m3u8",
                    "#EXT-X-STREAM-INF:BANDWIDTH=3800000,RESOLUTION=1920x1080",
                    "1080.m3u8",
                ].join("\n");
                return { statusCode: 200, body };
            }
            return { statusCode: 403, body: "" };
        };
        const dettaglio = await est.getDetail(scheda);
        const video = await est.getVideoList(dettaglio.chapters[0].url);
        assert.equal(richieste.filter(url => url === negato).length, 1);
        assert.equal(richieste.filter(url => url === master).length, 1);
        assert.equal(video[0].url, tv ? master : "https://cdn.example/hls/1080.m3u8");
        assert.ok(video.every(v => v.url === v.originalUrl && !/preview|altro/.test(v.url)));
        if (tv) {
            assert.equal(video.length, 1);
            assert.deepEqual(Object.keys(video[0].headers), []);
        }
        disponibile = false;
        await assert.rejects(est.getVideoList(scheda), /non si apre|non è disponibile/);
    }
});

// Un profilo simulato con le schede scritte come sul sito e un orologio finto:
// serve a misurare il ritmo delle letture senza attendere davvero.
function profiloRips(video, { memoria = new Map(), tv = false, preferenze = {}, rifiuti = () => false } = {}) {
    const motore = carica("livecamrips", tv, memoria);
    const { est } = motore;
    for (const [chiave, valore] of Object.entries(preferenze)) memoria.set(chiave, valore);
    const percorso = "/model/7/nome";
    const perPagina = 4;
    const scheda = id => `<div class="col mb-5 jc-caption"> <figure class="tm-video-item" video-id="${id}">
        <a href="https://livecamrips.to/video/${id}"> <img src="https://esempio.invalid/${id}.jpg" data-thumb-id="${id}">
        <figcaption class="d-flex"> <span class="tm-bg-dark"> 01:0${id % 10}:20 </span> </figcaption> </a> </figure>
        <div class="tm-text-gray"> <a href="https://livecamrips.to${percorso}"><span>nome</span></a> <span>2026-01-02 03:04</span> </div>
        <div class="tm-text-gray"> <a href="https://livecamrips.to/website/Cam4"> <span>Cam4</span> </a>
        <a href="https://livecamrips.to/category/Female"> <span>Female</span> </a> </div> </div>`;
    const stato = { ora: 1.8e12, richieste: [], video };
    const totale = () => Math.max(1, Math.ceil(stato.video.length / perPagina));
    const pagina = n => stato.video.slice((n - 1) * perPagina, n * perPagina);
    vm.runInContext("Date", motore).now = () => stato.ora;
    motore.setTimeout = (fn, ms) => { stato.ora += ms; setImmediate(fn); };
    est.page = async path => {
        stato.richieste.push([stato.ora, path]);
        return { selectFirst: s => s === "h1" ? { text: "nome" } : s === "small" ? { text: `Page 1 of ${totale()}` } : null };
    };
    est.rows = () => pagina(1).map(id => ({ id: String(id), date: "2026-01-02 03:04", duration: `01:0${id % 10}:20`,
        site: "Cam4", category: "Female", name: "nome", imageUrl: est.thumbnail(id) }));
    est.client.get = async url => {
        stato.richieste.push([stato.ora, url.replace("https://livecamrips.to", "")]);
        if (rifiuti(stato)) return { statusCode: 429, headers: {}, body: "" };
        const numero = Number(url.split("/").pop().split("?")[0]);
        return { statusCode: 200, body: "<h1>nome</h1>" + pagina(numero).map(scheda).join("") };
    };
    return { est, stato, memoria, apri: () => est.getDetail(percorso) };
}

const elencoVideo = (quanti, primo = 5000) => Array.from({ length: quanti }, (_, i) => primo - i);
const idEpisodi = scheda => Array.from(scheda.chapters, c => Number(c.url.split("/").pop()));

test("LiveCamRips: carica tutto il profilo nell'ordine del sito, senza superare il ritmo accettato", async () => {
    for (const tv of [false, true]) {
        const video = elencoVideo(230);
        const { stato, apri } = profiloRips(video, { tv });
        const scheda = await apri();
        assert.deepEqual(idEpisodi(scheda), video);
        assert.equal(scheda.description, "230 video");
        const inizio = tv ? "" : "Video 5000 · ";
        assert.equal(scheda.chapters[0].name, inizio + "2026-01-02 03:04 · Cam4 · 01:00:20");
        if (!tv) {
            // Come il riconoscitore della 0.9.97, la prima cifra conta più
            // dell'URL. Le date identiche non devono raggruppare gli episodi.
            const numeri = Array.from(scheda.chapters, ch => Number(ch.name.match(/^Video (\d+) · /)[1]));
            assert.deepEqual(numeri, video);
        }
        assert.equal(scheda.chapters.at(-1).name, scheda.chapters.find(c => c.url.endsWith("/" + video.at(-1))).name);
        // Il nome della categoria è quello del filtro, così l'app li abbina.
        assert.deepEqual(Array.from(scheda.genre), ["Cam4", "Donne"]);
        const tempi = stato.richieste.map(r => r[0]);
        for (const t of tempi) assert.ok(tempi.filter(x => x >= t && x < t + 10000).length <= 13);
        assert.ok(!stato.richieste.some(r => r[1].includes("/video/")));
        assert.equal(new Set(stato.richieste.map(r => r[1])).size, 58);
    }
});

test("LiveCamRips: un profilo piccolo arriva intero in un solo gruppo di letture", async () => {
    const video = elencoVideo(46);
    const { stato, apri } = profiloRips(video);
    const inizio = stato.ora;
    assert.deepEqual(idEpisodi(await apri()), video);
    assert.equal(stato.richieste.length, 12);
    assert.ok(stato.ora - inizio < 1000);
});

test("LiveCamRips: un profilo enorme si ferma a un minuto e riprende da lì, anche con un'altra istanza", async () => {
    const video = elencoVideo(640);
    const memoria = new Map();
    const prima = profiloRips(video, { memoria });
    const inizio = prima.stato.ora;
    const parziale = await prima.apri();
    assert.ok(prima.stato.ora - inizio <= 60000);
    const lette = parziale.chapters.length / 4;
    assert.ok(lette >= 65 && lette <= 75, "pagine lette in un minuto: " + lette);
    assert.match(parziale.description, new RegExp(`^${lette * 4} video su circa 640\\nAggiorna la scheda`));
    const dopo = profiloRips(video, { memoria });
    assert.deepEqual(idEpisodi(await dopo.apri()), video);
    // La prima pagina viene sempre controllata, le altre già lette no.
    assert.ok(dopo.stato.richieste.filter(r => /\/nome\/\d+$/.test(r[1])).length <= 160 - lette + 1);
    const veloce = await profiloRips(video, { preferenze: { livecamrips_profile_load: "fast" } }).apri();
    assert.equal(veloce.chapters.length, 12 * 4);
});

test("LiveCamRips: i video nuovi si uniscono con una sola lettura, senza perdere o ripetere gli altri", async () => {
    const memoria = new Map();
    const video = elencoVideo(100);
    await profiloRips(video, { memoria }).apri();
    const nuovi = [5003, 5002, 5001].concat(video);
    const aggiornato = profiloRips(nuovi, { memoria });
    assert.deepEqual(idEpisodi(await aggiornato.apri()), nuovi);
    assert.equal(aggiornato.stato.richieste.length, 1);
    // Più novità di una pagina intera: non c'è più un punto in comune e rilegge.
    const molti = elencoVideo(108, 5008);
    const riletto = profiloRips(molti, { memoria });
    assert.deepEqual(idEpisodi(await riletto.apri()), molti);
    assert.equal(riletto.stato.richieste.length, 27);
});

test("LiveCamRips: dopo un 429 aspetta e riprova una volta, poi conserva quanto letto", async () => {
    const video = elencoVideo(120);
    let blocchi = 1;
    const ripreso = profiloRips(video, { rifiuti: s => s.richieste.length === 9 && blocchi-- > 0 });
    const inizio = ripreso.stato.ora;
    assert.deepEqual(idEpisodi(await ripreso.apri()), video);
    assert.ok(ripreso.stato.ora - inizio >= 15000);

    const memoria = new Map();
    const fermato = profiloRips(video, { memoria, rifiuti: s => s.richieste.length > 8 });
    const parziale = await fermato.apri();
    const letti = idEpisodi(parziale);
    assert.ok(letti.length >= 4 && letti.length < video.length);
    assert.deepEqual(letti, video.slice(0, letti.length));
    assert.match(parziale.description, /Mi sono fermato a pagina \d+ di 30\. .*HTTP 429/);
    // Il blocco dura pochi secondi e la lettura riprende dal punto salvato.
    memoria.delete("livecamrips_retry_at");
    const dopo = profiloRips(video, { memoria });
    assert.deepEqual(idEpisodi(await dopo.apri()), video);
    assert.ok(dopo.stato.richieste.length <= 31 - letti.length / 4 + 1);
});

test("LiveCamRips: copertina del profilo stabile e link paginato riconosciuto", async () => {
    const memoria = new Map([["livecamrips_profile_covers", JSON.stringify([["7", "99"]])]]);
    const { est, apri } = profiloRips(elencoVideo(6), { memoria });
    assert.equal((await apri()).imageUrl, est.thumbnail(99));
    const incollato = await est.search("https://livecamrips.to/model/7/nome/2", 1, []);
    assert.equal(incollato.list.length, 1);
    assert.equal(incollato.list[0].link, "https://livecamrips.to/model/7/nome");
});

// Nodi minimi con la struttura delle schede del sito: la copertina apre un
// video o un profilo, sotto c'è sempre il collegamento al profilo.
function schedaRips(profilo, video = 0) {
    const nodo = (attributi, testo = "", figli = {}) => ({
        text: testo, attr: k => attributi[k] || "", selectFirst: s => figli[s] || null,
    });
    const indirizzo = `https://livecamrips.to/model/${profilo}/nome${profilo}`;
    const foto = nodo({ "data-thumb-id": String(video || profilo) });
    const apre = video ? `https://livecamrips.to/video/${video}` : indirizzo;
    return nodo({}, video ? "2026-01-02 03:04" : "", {
        "figure.tm-video-item a": nodo({ href: apre }, "", { img: foto }),
        'div.tm-text-gray a[href*="/model/"]': nodo({ href: indirizzo }, "nome" + profilo),
    });
}

function sitoRips(pagine, memoria, tv = false) {
    const { est } = carica("livecamrips", tv, memoria);
    est.richieste = [];
    est.page = async path => {
        est.richieste.push(path);
        assert.ok(pagine[path], "Pagina non prevista: " + path);
        const [schede, successiva] = pagine[path];
        return {
            select: s => s === "div.jc-caption" ? schede : [],
            selectFirst: s => s === "a.tm-btn-next" && successiva
                ? { attr: k => k === "href" ? "https://livecamrips.to" + successiva : "" } : null,
        };
    };
    return est;
}

test("LiveCamRips: il nome esatto e quello parziale mostrano una copertina per profilo", async () => {
    for (const tv of [false, true]) {
        const memoria = new Map();
        // Con il nome esatto il sito reindirizza ai video del profilo.
        const esatto = sitoRips({
            "/search/nome7": [[schedaRips(7, 71), schedaRips(7, 72), schedaRips(7, 73)], "/model/7/nome7/2"],
        }, memoria, tv);
        const trovato = await esatto.search("nome7", 1, esatto.getFilterList());
        assert.equal(trovato.list.length, 1);
        assert.equal(trovato.list[0].name, "nome7");
        assert.equal(trovato.list[0].link, "https://livecamrips.to/model/7/nome7");
        assert.equal(trovato.list[0].imageUrl, esatto.thumbnail(71));
        assert.equal(trovato.hasNextPage, false);
        assert.ok(![...memoria.values()].join().includes("nome7"), "La ricerca non va salvata");

        const parziale = sitoRips({
            "/search/nome": [[schedaRips(1), schedaRips(2)], "/search/nome/2"],
        }, memoria, tv);
        const profili = await parziale.search("nome", 1, []);
        assert.deepEqual(Array.from(profili.list, v => v.link.split("/")[4]), ["1", "2"]);
        assert.equal(profili.hasNextPage, true);
    }
});

test("LiveCamRips: sezioni e recenti non ripetono un profilo, nemmeno scorrendo o cambiando istanza", async () => {
    const pagine = {
        "/website/Cam4": [[schedaRips(1, 11), schedaRips(1, 12), schedaRips(2, 21)], "/website/Cam4/2"],
        "/website/Cam4/2": [[schedaRips(2, 22), schedaRips(1, 13)], "/website/Cam4/3"],
        "/website/Cam4/3": [[schedaRips(3, 31), schedaRips(2, 23)], "/website/Cam4/4"],
        "/website/Cam4/4": [[schedaRips(3, 32), schedaRips(4, 41)], ""],
        "/category/All": [[schedaRips(1, 14), schedaRips(1, 15)], "/category/All/2"],
    };
    for (const tv of [false, true]) {
        const memoria = new Map();
        const apri = async numero => {
            const est = sitoRips(pagine, memoria, tv);
            const filtri = est.getFilterList();
            const sezione = filtri.find(f => f.name === "Sezione");
            sezione.state = sezione.values.findIndex(v => v.value === "/website/Cam4");
            const esito = await est.search("", numero, filtri);
            const profili = Array.from(esito.list, v => v.link.split("/")[4]);
            return { profili, altre: esito.hasNextPage, richieste: est.richieste };
        };
        assert.deepEqual((await apri(1)).profili, ["1", "2"]);
        // La seconda pagina ha solo profili già visti: legge anche la terza.
        const seconda = await apri(2);
        assert.deepEqual(seconda.profili, ["3"]);
        assert.deepEqual(seconda.richieste, ["/website/Cam4/2", "/website/Cam4/3"]);
        const terza = await apri(3);
        assert.deepEqual(terza.profili, ["4"]);
        assert.deepEqual(terza.richieste, ["/website/Cam4/4"]);
        assert.equal(terza.altre, false);
        // Un altro elenco non eredita i profili già mostrati e la prima pagina riparte.
        const recenti = await sitoRips(pagine, memoria, tv).getLatestUpdates(1);
        assert.equal(recenti.list.length, 1);
        assert.equal(recenti.list[0].link, "https://livecamrips.to/model/1/nome1");
        assert.deepEqual((await apri(1)).profili, ["1", "2"]);
        assert.ok(![...memoria.values()].join().includes("nome1"));
    }
});

test("Cataloghi: il 429 è un limite, non un elenco vuoto né un errore JSON", async () => {
    for (const nome of ["animeworld", "hentaiworld", "hypnotube", "pmvhaven", "noodlemagazine", "pervertium"]) {
        for (const metodo of ["getPopular", "getLatestUpdates"]) {
            const motore = carica(nome);
            motore.Document = class {
                constructor() {
                    throw new Error("Non si deve analizzare una pagina di errore");
                }
            };
            const est = motore.est;
            if (est.ensureSession) est.ensureSession = async () => {};
            if (est.surpriseOn) est.surpriseOn = () => false;
            let chiamate = 0;
            est.client.get = async () => {
                chiamate++;
                return { statusCode: 429, body: "Too Many Requests" };
            };
            await assert.rejects(est[metodo](1), /HTTP 429/, nome + ": " + metodo);
            assert.equal(chiamate, 1, nome + ": nessun secondo tentativo dopo il 429");
        }
    }
});

// Contratto della versione di Adam: più operazioni possono usare runtime diversi.
function ambienteApi4({ build = 135, senza = [] } = {}) {
    const flags = new Set([
        "episodes", "partialEpisodes", "stableEpisodeIds", "filtersOnLists", "dependentFilters",
        "homeSections", "webview", "imageHeaders", "cache", "http", "related", "login", "polyfills",
    ].filter(flag => !senza.includes(flag)));
    const dati = new Map();
    return {
        apiVersion: 4, appVersion: "0.9.98", build, os: "ios",
        has: flag => flags.has(flag),
        cache: {
            get(key) {
                const voce = dati.get(key);
                return voce && voce.scadenza > Date.now() ? voce.valore : null;
            },
            set(key, value, ttl) {
                assert.equal(typeof value, "string");
                assert.ok(ttl > 0);
                dati.set(key, { valore: value, scadenza: Date.now() + ttl });
            },
            remove(key) { dati.delete(key); },
            clear() { dati.clear(); },
        },
    };
}

function caricaApi4(nome, api = ambienteApi4(), memoria = new Map(), origine = null) {
    const motore = carica(nome, false, memoria, origine);
    motore.mangayomi = api;
    return motore.est;
}

test("API 4: inizializzazione sincrona dei filtri e avvio senza nuove API obbligatorie", () => {
    for (const voce of indice) {
        const nome = voce.sourceCodeUrl.split("/").pop().replace(/\.js$/, "");
        const motore = carica(nome, false, new Map(), voce);
        const { est } = motore;
        assert.equal(est.hasApi("episodes"), false, nome);
        motore.mangayomi = {};
        assert.equal(est.hasApi("episodes"), false, nome);
        motore.mangayomi = ambienteApi4();
        assert.ok(est.hasApi("episodes"), nome);
        if (typeof est.getFilterList === "function") {
            const filtri = est.getFilterList();
            assert.ok(Array.isArray(filtri), nome);
            for (const voce of filtri) {
                if (voce.type_name !== "SelectFilter") continue;
                assert.ok(voce.values[voce.state], `${nome}: ${voce.name}`);
                if (!voce.dependsOn) continue;
                const padre = filtri.find(v => v.name === voce.dependsOn);
                assert.ok(padre?.values?.[Number(voce.showWhen)], `${nome}: ${voce.name}`);
            }
        }
    }
});

test("API 4: Gofile offre il catalogo alla prima apertura, senza Reset o griglie di categorie", async () => {
    const memoria = new Map();
    const api = ambienteApi4();
    const est = caricaApi4("gofile", api, memoria);
    const richieste = [];
    const catalogo = Array.from({ length: 172 }, (_, i) => voceCategoriaBk(`sezione-${i}`, `Raccolta ${i}`, i + 1));
    est.bkHtml = async path => {
        richieste.push(path);
        if (path === "/categories") return "<main>" + catalogo.join("") + "</main>";
        if (path === "/category/sezione-171") return cartaBk("Ultimo") + '<a href="/category/sezione-171/2">Next</a>';
        if (path === "/category/sezione-171/2") return cartaBk("Altro");
        throw new Error("Pagina non prevista: " + path);
    };
    const iniziali = est.getFilterList();
    assert.ok(Array.isArray(iniziali));
    assert.equal(iniziali[1].name, "Categoria Bunkr Search");
    assert.equal(iniziali[1].values.length, 4);
    assert.equal(richieste.length, 0);
    const filtri = await est.getFilterList({ filters: iniziali });
    assert.equal(filtri[1].values.length, catalogo.length + 4);
    assert.ok(!filtri.some(f => /Reset/.test(f.name)));
    const ordine = filtri.find(f => f.name === "Ordine Gofile-douga");
    assert.equal(ordine.dependsOn, "Cosa cerco");
    assert.equal(filtri[0].values[Number(ordine.showWhen)].value, "douga");
    scegliBk(filtri, "Categoria Bunkr Search", "sezione-171");
    const popolari = await est.getPopular(1, filtri);
    assert.deepEqual(Array.from(popolari.list, c => c.link), ["/bk/bk~a~Ultimo"]);
    assert.equal(popolari.hasNextPage, true);
    const recenti = await est.getLatestUpdates(2, filtri);
    assert.deepEqual(Array.from(recenti.list, c => c.link), ["/bk/bk~a~Altro"]);
    assert.equal(recenti.hasNextPage, false);
    const riaperta = caricaApi4("gofile", api, memoria);
    riaperta.bkHtml = est.bkHtml;
    const salvati = await riaperta.getFilterList({ filters: filtri });
    assert.equal(riaperta.selectValue(salvati, "Categoria Bunkr Search"), "sezione-171");
    assert.deepEqual(richieste, ["/categories", "/category/sezione-171", "/category/sezione-171/2"]);
});

test("API 4: Gofile conserva la categoria per valore e riusa la copia locale in caso di errore", async () => {
    const memoria = new Map();
    const apri = () => caricaApi4("gofile", ambienteApi4(), memoria);
    const scadi = () => {
        const indice = JSON.parse(memoria.get("gofile_bk_covers_2"));
        indice.at = Date.now() - 2 * 86400000;
        memoria.set("gofile_bk_covers_2", JSON.stringify(indice));
    };
    const est = apri();
    est.bkHtml = async () => copertineBk;
    const prima = await est.getFilterList({ filters: [] });
    scegliBk(prima, "Categoria Bunkr Search", "asian");
    scadi();
    const nuova = apri();
    nuova.bkHtml = async () => voceCategoriaBk("asian", "Asia", 200) + voceCategoriaBk("nuova", "Nuova", 5);
    const dopo = await nuova.getFilterList({ filters: prima });
    assert.notEqual(prima[1].state, dopo[1].state);
    assert.equal(nuova.selectValue(dopo, "Categoria Bunkr Search"), "asian");
    scadi();
    const offline = apri();
    offline.bkHtml = async () => { throw new Error("HTTP 503"); };
    const copia = await offline.getFilterList({ filters: dopo });
    assert.equal(offline.selectValue(copia, "Categoria Bunkr Search"), "asian");
    assert.ok(copia.some(f => /Categorie salvate/.test(f.name)));
    const vuota = caricaApi4("gofile");
    vuota.bkHtml = offline.bkHtml;
    const senzaRete = await vuota.getFilterList({ filters: [] });
    assert.ok(senzaRete.some(f => /Riapri Filtri/.test(f.name)));
    assert.equal(senzaRete[1].values.length, 4);
});

test('Gofile 139 e 140: Reset usa valori iniziali separati dalla selezione corrente', async () => {
    for (const build of [139, 140]) {
        const est = caricaApi4('gofile', ambienteApi4({ build }));
        est.bkHtml = async () => copertineBk;
        const scelte = await est.getFilterList({ filters: [] });
        scegliBk(scelte, 'Categoria Bunkr Search', 'asian');
        scegliBk(scelte, 'Cosa cerco', 'gofile-feed');
        scegliBk(scelte, 'Consigliati', 'it');
        scegliBk(scelte, 'Ordine Gofile-douga', '24h');
        const copia = JSON.stringify(scelte);
        const iniziali = await est.getFilterList({ filters: scelte });
        assert.equal(JSON.stringify(scelte), copia);
        assert.equal(est.searchMode(iniziali), 'all');
        assert.equal(est.selectValue(iniziali, 'Categoria Bunkr Search'), '');
        assert.equal(est.selectValue(iniziali, 'Consigliati'), '');
        assert.equal(est.dougaOrder(iniziali), 'new');
        assert.equal(est.useListingFilters(iniziali), false);
        assert.ok(iniziali[1].values.some(opzione => opzione.value === 'asian'));
    }
});

test('Gofile Feed prevale su una categoria e su Consigliati rimasti selezionati', async () => {
    const api = ambienteApi4({ build: 140 });
    const est = caricaApi4('gofile', api);
    est.bkHtml = async () => copertineBk;
    const filtri = await est.getFilterList({ filters: [] });
    scegliBk(filtri, 'Categoria Bunkr Search', 'asian');
    scegliBk(filtri, 'Consigliati', 'it');
    scegliBk(filtri, 'Cosa cerco', 'gofile-feed');
    const posts = Array.from({ length: 26 }, (_, i) => {
        const link = `https://gofile.io/d/Prova${i}`;
        return { gofile_links: [link], gofile_titles: { [link]: `Viaggio ${i}` } };
    });
    let richieste = 0;
    let sincronizzazioni = 0;
    est.settleRemote = async () => { sincronizzazioni++; };
    est.bkHtml = async () => { throw new Error('Categoria non richiesta'); };
    est.chineseAlbums = async () => { throw new Error('Consigliati non richiesti'); };
    est.client.get = async url => {
        assert.ok(url.endsWith('/data/gofile-feed.json'));
        richieste++;
        return { statusCode: 200, body: JSON.stringify({ posts }) };
    };
    const pagina = await est.search('', 1, filtri);
    assert.equal(pagina.list.length, 25);
    assert.equal(pagina.hasNextPage, true);
    const altra = await est.getLatestUpdates(2, filtri);
    assert.equal(altra.list.length, 1);
    assert.equal(altra.list[0].name, 'Viaggio 25');
    assert.equal(altra.hasNextPage, false);
    assert.equal((await est.getPopular(1, filtri)).list[0].name, 'Viaggio 0');
    assert.equal((await est.search('viaggio 18', 1, filtri)).list[0].name, 'Viaggio 18');
    assert.equal((await est.search('https://gofile.io/d/Diretto', 1, filtri)).list[0].link, '/d/Diretto');
    assert.equal(sincronizzazioni, 0);
    assert.equal(richieste, 1);
});

test('Gofile Feed: una risposta senza cartelle non blocca il tentativo successivo', async () => {
    const est = caricaApi4('gofile', ambienteApi4({ build: 140 }));
    const link = 'https://gofile.io/d/Visita1';
    const post = { gofile_links: [link], gofile_titles: { [link]: 'Viaggio' } };
    let richieste = 0;
    est.client.get = async () => ({ status: 200, body: { posts: ++richieste === 1 ? [] : [post] } });
    await assert.rejects(est.gofileFeed('', 1), /Gofile Feed/);
    assert.equal((await est.gofileFeed('', 1)).list[0].name, 'Viaggio');
    assert.equal((await est.gofileFeed('nessuna corrispondenza', 1)).list.length, 0);
    assert.equal(richieste, 2);
});

test('Gofile: titoli tecnici e categoria non sostituiscono i controlli sui singoli album', async () => {
    const est = caricaApi4('gofile', ambienteApi4({ build: 140 }));
    const catalogo = voceCategoriaBk('leaks', 'Leaks', 6);
    est.bkHtml = async path => {
        if (path === '/categories') return catalogo;
        assert.equal(path, '/category/leaks');
        return cartaBk('Uno', 'Memory leaks in Dart') + cartaBk('Due', 'Water leaks') +
            cartaBk('Tre', 'Raccolta di prova') + cartaBk('Quattro', 'Private leaks') +
            cartaBk('Cinque', 'Memory leaks - hidden camera') + cartaBk('Sei', 'Underage');
    };
    const filtri = await est.getFilterList({ filters: [] });
    scegliBk(filtri, 'Categoria Bunkr Search', 'leaks');
    const pagina = await est.search('', 1, filtri);
    assert.deepEqual(Array.from(pagina.list, r => r.link), ['/bk/bk~a~Uno', '/bk/bk~a~Due', '/bk/bk~a~Tre']);
    assert.equal(est.bkExclude('Memory leaks - leaks'), true);
    assert.equal(est.bkExclude('Leaked'), true);
});

test("API 4: Gofile non usa il titolo o l'indirizzo temporaneo come identità", () => {
    const est = caricaApi4("gofile");
    const primo = est.chapterFields("Prova", "https://a.gofile.io/download/web/demo/dati.mp4?x=1", "", 10);
    const secondo = est.chapterFields("Altro", "https://b.gofile.io/download/web/demo/altro.mp4?x=2", "", 20);
    assert.equal(primo.id, "gf:demo");
    assert.equal(primo.id, secondo.id);
    assert.notEqual(primo.url, secondo.url);
    assert.equal(est.chapterFields("Prova", "https://example.invalid/movie.mp4", "", 10).id, undefined);
});

function schedaPaginata(api, memoria, richieste) {
    const est = caricaApi4("livecamrips", api, memoria);
    est.page = async path => {
        richieste.push(path);
        const numero = Number(path.match(/nome\/(\d+)/)?.[1] || 1);
        return {
            numero,
            selectFirst: s => s === "h1" ? { text: "Nome" } : s === "small" ? { text: `Page ${numero} of 3` } : null,
        };
    };
    est.rows = doc => [{
        id: String(10 - doc.numero), date: "2026-01-02 03:04", site: "Cam4", duration: "01:02", category: "Demo",
    }];
    return est;
}

test("API 4: LiveCamRips apre una sola pagina e riprende anche in un nuovo runtime", async () => {
    const api = ambienteApi4(), memoria = new Map(), richieste = [];
    const caricaPagina = () => schedaPaginata(api, memoria, richieste);
    const path = "/model/7/nome";
    const scheda = await caricaPagina().getDetail(path);
    assert.equal(scheda.kind, "profile");
    assert.equal(scheda.chapters.length, 1);
    const prima = await caricaPagina().getEpisodes(scheda.link, 1, null);
    assert.deepEqual(richieste, [path]);
    assert.equal(prima.episodes[0].id, "lcr:9");
    assert.equal(prima.episodes[0].url, scheda.chapters[0].url);
    assert.ok(prima.episodes[0].url.endsWith("/video/9"));
    assert.equal(prima.episodes[0].duration, "01:02");
    assert.doesNotMatch(prima.episodes[0].name, /01:02/);
    assert.equal(prima.pagesTotal, 3);
    assert.equal(prima.partial, true);
    assert.equal(prima.hasNextPage, true);
    api.cache.clear();
    const seconda = await caricaPagina().getEpisodes(path, 2, prima.cursor);
    assert.equal(seconda.episodes[0].id, "lcr:8");
    assert.equal(seconda.pagesDone, 2);
    const terza = await caricaPagina().getEpisodes(path, 3, seconda.cursor);
    assert.equal(terza.episodes[0].id, "lcr:7");
    assert.equal(terza.cursor, "");
    assert.equal(terza.partial, false);
    assert.equal(terza.hasNextPage, false);
    assert.deepEqual(richieste, [path, `${path}/2`, `${path}/3`]);
    assert.equal(await caricaPagina().getEpisodes("/video/1", 1, null), null);
});


test("LiveCamRips 142: riprende dalla pagina mancante, anche se la scheda è su un altro worker", async () => {
    const api = ambienteApi4({ build: 142 });
    const memoria = new Map(), richieste = [];
    const link = "https://livecamrips.to/model/7/nome";
    let resume = null;
    const caricaPagina = () => schedaPaginata({
        ...api,
        has: flag => ["episodesAutoContinue", "episodeResume"].includes(flag) || api.has(flag),
        episodeResume: url => {
            assert.equal(url, link);
            return resume;
        },
    }, memoria, richieste);
    const prima = (await caricaPagina().getDetail(link)).episodePage;
    assert.equal(prima.episodes.length, 1);
    assert.equal(prima.autoContinue, true);
    assert.equal(prima.pagesDone, 1);
    assert.ok(prima.nextDelayMs >= 850);
    assert.equal(prima.episodes[0].id, "lcr:9");
    const seconda = await caricaPagina().getEpisodes(link, 2, prima.cursor);
    assert.equal(seconda.pagesDone, 2);
    resume = seconda.cursor;
    api.cache.clear();
    const riletta = (await caricaPagina().getDetail(link)).episodePage;
    assert.equal(riletta.pagesDone, 2);
    assert.equal(riletta.hasNextPage, true);
    const ultima = await caricaPagina().getEpisodes(link, 3, riletta.resumeCursor);
    assert.equal(ultima.episodes[0].id, "lcr:7");
    assert.equal(ultima.hasNextPage, false);
    resume = ultima.cursor;
    api.cache.clear();
    const completa = (await caricaPagina().getDetail(link)).episodePage;
    assert.equal(completa.pagesDone, 3);
    assert.equal(completa.hasNextPage, false);
    const nuovo = caricaPagina();
    const leggi = nuovo.rows.bind(nuovo);
    nuovo.rows = doc => doc.numero === 1 ? [{ ...leggi(doc)[0], id: "14" }] : leggi(doc);
    const aperta = (await nuovo.getDetail(link)).episodePage;
    assert.equal(aperta.pagesDone, 1);
    assert.equal(aperta.hasNextPage, true);
    const dopo = await nuovo.getEpisodes(link, 4, aperta.resumeCursor);
    assert.equal(dopo.pagesDone, 2);
    assert.equal(dopo.episodes[0].id, "lcr:8");
    memoria.set("livecamrips_profile_order", "oldest");
    const inverso = (await caricaPagina().getDetail(link)).episodePage;
    assert.equal(inverso.oldestFirst, true);
    assert.equal(inverso.pagesDone, 1);
    await assert.rejects(caricaPagina().getEpisodes(link, 3, seconda.cursor), /aggiorna/);
    memoria.set("livecamrips_profile_order", "views");
    const classifica = (await caricaPagina().getDetail(link)).episodePage;
    assert.notEqual(classifica.autoContinue, true);
    assert.equal(classifica.hasNextPage, true);
    assert.deepEqual(richieste.slice(0, 5), [
        "/model/7/nome", "/model/7/nome/2", "/model/7/nome", "/model/7/nome/3", "/model/7/nome",
    ]);
    assert.ok(!richieste.some(p => p.includes("/video/")));
});

test('LiveCamRips: il rinvio di MixDrop conserva il codice e non invia dati della sorgente', async () => {
    const frame = 'https://mdzsmutpcvykb.net/e/Esempio';
    const target = 'https://mixdroop.net/e/Esempio';
    for (const tv of [true, false]) {
        const {est} = carica('livecamrips', tv);
        for (const location of [target, target + 'Altro', target + '?id=123', 'https://altri.example.org/e/Esempio']) {
            const calls = [];
            est.client.get = async (url, headers) => {
                calls.push({url, headers});
                return url === frame
                    ? {statusCode:302, headers:{location}}
                    : {statusCode:200, body:'Pagina del lettore'};
            };
            const result = est.request(frame, est.getHeaders(), 'MixDrop');
            if (location === target) {
                assert.equal(await result, 'Pagina del lettore');
                assert.deepEqual(calls.map(c => c.url), [frame, target]);
                assert.deepEqual(Object.keys(calls[1].headers), ['User-Agent']);
            } else {
                await assert.rejects(result, /302/);
                assert.equal(calls.length, 1);
            }
        }
    }
});

test("LiveCamRips: una pagina duplicata non avanza il punto di lettura", async () => {
    const est = schedaPaginata(ambienteApi4({build: 138}), new Map(), []);
    const link = "/model/7/nome";
    const prima = await est.getEpisodes(link, 1, null);
    const page = est.page.bind(est);
    est.page = () => page(link);
    await assert.rejects(est.getEpisodes(link, 2, prima.cursor), /pagina del profilo diversa/i);
    est.page = page;
    const seconda = await est.getEpisodes(link, 2, prima.cursor);
    assert.equal(seconda.episodes[0].id, "lcr:8");
    assert.equal(seconda.pagesDone, 2);
    assert.equal(seconda.autoContinue, undefined);
});

test("API 4: LiveCamRips non confonde profili e ordini e non segue cursori arbitrari", async () => {
    const memoria = new Map(), richieste = [];
    const est = schedaPaginata(ambienteApi4({ senza: ["cache"] }), memoria, richieste);
    const path = "/model/7/nome";
    const prima = await est.getEpisodes(path, 1, null);
    await assert.rejects(est.getEpisodes("/model/8/nome", 2, prima.cursor), /aggiorna/);
    await assert.rejects(est.getEpisodes(path, 2, "https://example.invalid/"), /aggiorna/);
    memoria.set("livecamrips_profile_order", "views");
    await assert.rejects(est.getEpisodes(path, 2, prima.cursor), /aggiorna/);
    assert.deepEqual(richieste, [path]);
    const nuova = await est.getEpisodes(path, 1, null);
    assert.equal(nuova.episodes[0].id, prima.episodes[0].id);
    assert.equal(richieste.at(-1), path + "?sort=views");
    const vecchia = caricaApi4("livecamrips", ambienteApi4({ senza: ["partialEpisodes"] }));
    assert.equal(await vecchia.getEpisodes(path, 1, null), null);
    assert.ok(vecchia.getSourcePreferences().some(p => p.key === "livecamrips_profile_load"));
});

function discussioneDimostrativa(completa = false) {
    return {
        path: "/threads/esempio.77/", time: Date.now(), checked: Date.now(), count: 1,
        last: completa ? 1 : 4, complete: completa, data: { 1: { ids: ["p1"], videos: [], other: [] } },
        info: { name: "Titolo temporaneo", cover: "https://example.invalid/copertina.jpg?scadenza=1", genre: [] },
    };
}

test("API 4: SimpCity non mostra sezioni in home, conserva i progressi senza titoli e li cancella senza sessione", () => {
    const api = ambienteApi4(), memoria = new Map();
    const est = caricaApi4("simpcity", api, memoria);
    assert.equal(est.getHomeSections, undefined);
    assert.equal(est.getSection, undefined);
    est._viewer = "100";
    const esempio = discussioneDimostrativa();
    est.saveProgress(esempio);
    assert.doesNotMatch(memoria.get("simpcity_progress_v1"), /Titolo temporaneo|scadenza|esempio/);
    const ritorno = caricaApi4("simpcity", api, memoria);
    ritorno._viewer = "100";
    const salvato = ritorno.loadProgress(esempio.path);
    assert.equal(salvato.complete, false);
    assert.equal(salvato.last, 4);
    ritorno._viewer = "200";
    assert.equal(ritorno.loadProgress(esempio.path), null);
    assert.doesNotMatch(est.loginError().message, /webview/i);
    assert.equal(memoria.get("simpcity_progress_v1"), "");
});

test("API 4: SimpCity usa campi nativi e un id indipendente dall'ordine, senza cambiare l'URL salvato", () => {
    const nuovo = caricaApi4("simpcity"), classico = carica("simpcity").est;
    const video = {
        player: { name: "Demo", key: "demo:77", url: "https://example.invalid/77" },
        timestamp: 1700000000, thumb: "https://example.invalid/77.jpg",
    };
    for (const est of [nuovo, classico]) {
        est._metadata[video.player.key] = { size: "75 MiB", resolution: "720p", duration: "03:00" };
    }
    const vecchia = classico.chaptersFor([video])[0];
    const attuale = nuovo.chaptersFor([video])[0];
    assert.match(vecchia.name, /03:00/);
    assert.equal(attuale.name, "Video 1 · Demo");
    assert.equal(attuale.duration, "03:00");
    assert.equal(attuale.resolution, "720p");
    assert.equal(attuale.downloadSize, "75 MiB");
    assert.equal(attuale.url, vecchia.url);
    assert.equal(attuale.dateUpload, vecchia.dateUpload);
    assert.equal(attuale.id, "sc:demo:77");
    const altro = { player: { name: "Demo", key: "demo:88", url: "https://example.invalid/88" }, timestamp: 1700000001 };
    const lista = nuovo.chaptersFor([altro, video, video]);
    assert.equal(lista.length, 2);
    assert.equal(lista.find(item => item.url === vecchia.url).id, attuale.id);
});

test("API 4: Asian usa la fonte scelta, con Recenti se non esiste la classifica", async () => {
    const est = caricaApi4("asian");
    const filtri = est.getFilterList();
    const sezione = filtri.find(f => f.name === "Korz · Sezione");
    const fonte = filtri.find(f => f.name === "Fonte");
    assert.equal(sezione.dependsOn, "Fonte");
    assert.equal(fonte.values[Number(sezione.showWhen)].value, "korz");
    scegliBk(filtri, "Fonte", "korz");
    scegliBk(filtri, "Korz · Sezione", "free");
    const accessi = [];
    est.korzList = async (pagina, testo, classifica, scelta) => {
        accessi.push(["korz", pagina, classifica, scelta.value]);
        return { list: [{ link: "/prova/1", name: "Prova" }], hasNextPage: false };
    };
    est.directList = async (fonte, pagina, testo, classifica) => {
        accessi.push([fonte.key, pagina, classifica]);
        return { list: [{ link: "/prova/2", name: "Seconda" }], hasNextPage: false };
    };
    assert.equal((await est.getPopular(1, filtri)).list.length, 1);
    scegliBk(filtri, "Fonte", "kpm");
    assert.equal((await est.getPopular(1, filtri)).list.length, 1);
    assert.equal(est.listingChoice(filtri).section, "all");
    assert.deepEqual(accessi, [["korz", 1, false, "free"], ["kpm", 1, false]]);
});

test("API 4: XChina mantiene Popolari e Recenti distinti e usa i filtri dalla build 135", async () => {
    for (const build of [null, 134, 135, "135"]) {
        const est = caricaApi4("xchina", ambienteApi4({ build }));
        const filtri = est.getFilterList();
        const righe = [];
        est.inItalian = dati => dati;
        est.ranking = async (pagina, ordine) => righe.push(ordine);
        est.listing = async (pagina, sezione) => righe.push(sezione.value);
        await est.getPopular(1, filtri);
        await est.getLatestUpdates(1, filtri);
        scegliBk(filtri, "Sezione", "cn");
        await est.getPopular(1, filtri);
        await est.getLatestUpdates(1, filtri);
        assert.deepEqual(righe, Number(build) >= 135 ? ["read", "new", "cn", "cn"] : ["read", "new", "read", "new"]);
        assert.doesNotMatch(est.verification().message, /webview/i);
    }
});

test("API 4: senza capacità o numero di build i filtri attivi non sostituiscono Popolari", async () => {
    for (const nome of ["animeworld", "animesaturn", "hentaisaturn", "hentaiworld"]) {
        const est = caricaApi4(nome);
        const iniziali = est.getFilterList();
        assert.equal(est.activeFilters(iniziali), false, nome);
        const scelta = [{ type_name: "SelectFilter", state: 1 }];
        assert.equal(est.activeFilters(scelta), true, nome);
        est.search = async (testo, pagina, filtri) => ({ testo, pagina, filtri });
        const prova = await est.getPopular(3, scelta);
        assert.equal(prova.testo, "");
        assert.equal(prova.pagina, 3);
        assert.equal(prova.filtri, scelta);
        assert.equal(caricaApi4(nome, ambienteApi4({ build: null })).activeFilters(scelta), false);
        assert.equal(caricaApi4(nome, ambienteApi4({ senza: ["filtersOnLists"] })).activeFilters(scelta), false);
    }
});

test("BongaCams: la richiesta dell'elenco dichiara lo user agent", async () => {
    const { est } = carica("bongacams");
    let inviate;
    est.client.get = async (url, headers) => {
        inviate = headers;
        return { statusCode: 200, body: '{"models":[],"total_count":0}' };
    };
    await est.listing("female", {}, 0, 40);
    assert.match(inviate["User-Agent"], /iPhone/);
    assert.equal(inviate["User-Agent"], est.getHeaders()["User-Agent"]);
    assert.equal(inviate["X-Requested-With"], "XMLHttpRequest");
});

test("API 4: BongaCams non ripete la qualità nella descrizione e riconosce la stessa diretta", async () => {
    const est = caricaApi4("bongacams");
    let sessione = 1;
    est.findModel = async () => ({
        username: "Demo", viewers: 12, vq: "1280x720", esid: sessione, thumb_image: "https://example.invalid/demo.jpg",
    });
    const prima = await est.getDetail("/Demo");
    sessione++;
    const seconda = await est.getDetail("/demo");
    assert.equal(prima.chapters[0].kind, "live");
    assert.equal(prima.chapters[0].resolution, "720p");
    assert.doesNotMatch(prima.description, /720p/);
    assert.match(prima.description, /12 spettatori/);
    assert.equal(prima.chapters[0].id, seconda.chapters[0].id);
    assert.notEqual(prima.chapters[0].url, seconda.chapters[0].url);
});

test("API 4: schede con data mancante, data del sito e dimensioni reali", async () => {
    for (const [nome, url] of [["pervertium", "/videos/22/"], ["noodlemagazine", "/watch/22_44"]]) {
        const est = caricaApi4(nome);
        est.fetchText = async () => "<title>Demo</title><h1>Demo</h1>";
        const prima = (await est.getDetail(url)).chapters[0];
        assert.ok(prima.id);
        assert.equal(prima.dateUpload, undefined);
        est.fetchText = async () => '<h1>Demo</h1><script>{"uploadDate":"2026-01-10T12:00:00Z"}</script>';
        const seconda = (await est.getDetail(url)).chapters[0];
        assert.equal(prima.id, seconda.id);
        assert.equal(seconda.dateUpload, String(Date.parse("2026-01-10T12:00:00Z")));
    }
    const est = caricaApi4("iwara");
    est.getJson = async () => ({ id: "demo", title: "Demo", file: { size: 10485760 } });
    const capitolo = (await est.getDetail("/video/demo")).chapters[0];
    assert.equal(capitolo.downloadSize, "10.0 MiB");
    assert.equal(capitolo.id, "iwara:demo");
});

test("Dirette: Chaturbate distingue privacy, gruppo, pausa e flusso assente senza riprodurli", async () => {
    const est = caricaApi4("chaturbate");
    const stati = [
        ["public", "https://example.invalid/prova", "Diretta"],
        ["public", "", "Flusso non disponibile"],
        ["hidden", "", "Privata"],
        ["private", "", "Privata"],
        ["group", "", "Di gruppo"],
        ["away", "", "In pausa"],
        ["offline", "", "Offline"],
        ["ended", "", "Diretta terminata"],
        [null, "", "Stato non disponibile"],
    ];
    for (const [stato, flusso, etichetta] of stati) {
        est.context = async () => ({ room_status: stato, hls_source: flusso, num_viewers: 29 });
        const scheda = await est.getDetail("/demo/");
        assert.equal(scheda.chapters[0].name, etichetta);
        assert.equal(scheda.chapters[0].id, "live:demo");
        assert.equal(scheda.status === 0, etichetta === "Diretta");
        assert.equal(scheda.description.includes("spettatori"), etichetta === "Diretta");
        if (!flusso) assert.equal(est._firstPlay, null);
    }
    est.json = async () => ({ rooms: [{ username: "demo", is_following: true, current_show: "private", num_users: 7 }] });
    const seguite = await est.rooms(1, { follow: true, offline: true });
    assert.equal(seguite.list[0].name, "demo · Privata");
    assert.equal((await est.rooms(1, {})).list.length, 0);
});

test("Dirette: Stripchat non scambia stanze private o non trovate per dirette aperte", async () => {
    const est = caricaApi4("stripchat");
    const stati = [
        [{ status: "private" }, "Privata"], [{ status: "p2pVoice" }, "Privata"],
        [{ status: "virtualPrivate" }, "Privata"], [{ status: "groupShow" }, "Di gruppo"],
        [{ status: "idle" }, "In pausa"], [{ status: "off" }, "Offline"],
        [{ status: "public", isOnline: false }, "Offline"], [{ status: "public", isLive: false }, "Non in diretta"],
        [{ status: "public", isLive: true }, "Diretta"], [null, "Stato non disponibile"],
    ];
    for (const [stato, etichetta] of stati) {
        est.model = async () => stato && { username: "Demo", viewersCount: 22, ...stato };
        const dettaglio = await est.getDetail("/Demo");
        assert.equal(dettaglio.chapters[0].name, etichetta);
        assert.equal(dettaglio.status === 0, etichetta === "Diretta");
        assert.equal(dettaglio.description.includes("spettatori"), etichetta === "Diretta");
        if (etichetta !== "Diretta") await assert.rejects(est.getVideoList(dettaglio.link));
    }
    const bonga = caricaApi4("bongacams");
    bonga.findModel = async () => null;
    const incerta = await bonga.getDetail("/Demo");
    assert.equal(incerta.chapters[0].name, "Stato non disponibile");
    assert.doesNotMatch(incerta.description, /offline|privat/i);
});

test("Dirette: PandaTV separa registrazione in onda, trasmissione terminata, blocco e accesso riservato", async () => {
    const est = caricaApi4("pandatv");
    const stati = [
        [{ media: { isLive: true, liveType: "rec" } }, "Registrazione", true],
        [{ media: { isLive: true, liveType: "live" } }, "Diretta", true],
        [{ media: { isLive: false } }, "Offline", false],
        [{ errorData: { code: "castEnd" } }, "Diretta terminata", false],
        [{ errorData: { code: "needPw" } }, "Protetta da password", false],
        [{ errorData: { code: "block" } }, "Non disponibile", false],
        [{ media: { type: "fan" } }, "Solo fan", false],
        [{ result: false }, "Stato non disponibile", false],
    ];
    for (const [play, nome, disponibile] of stati) {
        est.loadRoom = async () => ({
            userId: "Demo", title: "Cinema", nick: "Demo", info: {}, play, media: play.media || {},
            known: { isLive: true, liveType: "rec" },
        });
        const scheda = await est.getDetail("/play/Demo");
        assert.equal(scheda.chapters[0].name, nome);
        assert.equal(scheda.chapters[0].kind, nome === "Registrazione" ? "video" : "live");
        assert.equal(scheda.status === 0, disponibile);
        if (!disponibile) assert.doesNotMatch(scheda.description, /In diretta adesso|Registrazione in onda/);
    }
});

for (const fonte of ["asian", "xchina"]) {
    test(`${fonte}: traduce titolo e trama, conserva l'autore e cerca solo il titolo anche al riavvio`, async () => {
        const memoria = new Map();
        const motore = carica(fonte, false, memoria);
        motore.mangayomi = ambienteApi4();
        const { est } = motore;
        const autore = "星野";
        const titolo = "星野 · 海边";
        const trama = "星野 · 明天";
        const detail = { name: titolo, genre: ["Film", autore], author: autore, description: "" };
        const inviati = [];
        function risposta(body) {
            inviati.push(new URLSearchParams(body).get("q"));
            return JSON.stringify({ sentences: [{ trans: "[1] QZX1XZQ · Mare.\n[2] QZX1XZQ · Domani." }] });
        }
        let scheda;
        if (fonte === "asian") {
            est.directInfo = async () => ({ detail, authors: [autore], plot: [trama] });
            est.read = async (site, url, headers, body) => risposta(body);
            scheda = await est.directDetail({ key: "kpm" }, "scheda");
        } else {
            est.info = async () => ({ detail, plot: trama, facts: "", master: true });
            motore.Client = class {
                async post(url, headers, body) {
                    return { statusCode: 200, body: risposta(body) };
                }
            };
            scheda = await est.getDetail("scheda");
        }
        assert.equal(inviati.length, 1);
        assert.doesNotMatch(inviati[0], /星野/);
        assert.equal(inviati[0].match(/QZX1XZQ/g).length, 2);
        assert.equal(scheda.name, "星野 · Mare");
        assert.equal(scheda.author, autore);
        assert.ok(scheda.genre.includes(autore));
        assert.match(scheda.description, /Trama: 星野 · Domani/);
        const riaperta = caricaApi4(fonte, ambienteApi4(), memoria);
        assert.equal(riaperta.original("  星野 ·  MARE "), titolo);
        assert.equal(riaperta.original("星野 · Domani"), "星野 · Domani");
        assert.equal(riaperta.original(titolo), titolo);
    });

    test(`${fonte}: rifiuta segnaposti persi o duplicati e non invia indirizzi o nomi isolati`, () => {
        const est = caricaApi4(fonte);
        const nomi = ["星野", "A+B"];
        const maschera = testo => est.translationLine(testo, nomi, new Map());
        const piano = maschera("星野 · A+B · 海边");
        assert.equal(piano.line, "QZX1XZQ · QZX2XZQ · 海边");
        assert.equal(est.restoreNames("QZX2XZQ e QZX1XZQ al mare", piano), "A+B e 星野 al mare");
        assert.equal(est.restoreNames("QZX2XZQ al mare", piano), "");
        assert.equal(est.restoreNames("QZX1XZQ QZX2XZQ QZX1XZQ", piano), "");
        assert.equal(maschera("星野"), null);
        assert.equal(maschera("星野 https://esempio.invalid/"), null);
        assert.equal(maschera("星野海边").line, "星野海边");
    });
}

function apiDiscussioni() {
    const api = ambienteApi4();
    return { ...api, has: chiave => chiave === "forumPosts" || api.has(chiave) };
}

function schedaDiscussione() {
    return { ...discussioneDimostrativa(true), errors: [], albums: {} };
}

test("SimpCity: Discussione è facoltativa, nessuna lettura aggiuntiva nelle schede Video, TV e app precedenti", async () => {
    for (const [tv, api, attiva] of [
        [false, undefined, false], [false, ambienteApi4(), false], [true, apiDiscussioni(), false],
        [false, apiDiscussioni(), true],
    ]) {
        const motore = carica("simpcity", tv);
        motore.mangayomi = api;
        const { est } = motore;
        const scheda = schedaDiscussione();
        est.page = async () => assert.fail("La scheda non deve avviare la lettura dei messaggi");
        est.openThread = async () => est.presentThread(scheda, true, false);
        const dati = await est.getDetail(scheda.path);
        assert.equal(dati.hasDiscussion, attiva ? true : undefined);
        assert.equal(dati.chapters.length, 0);
        if (!attiva) assert.equal(await est.getForumPosts(scheda.path, 1, ""), null);
    }
});

test("SimpCity: salta direttamente alla pagina richiesta, non segue URL arbitrari e rispetta gli errori di accesso", async () => {
    const est = caricaApi4("simpcity", apiDiscussioni());
    const path = schedaDiscussione().path;
    const richieste = [];
    est.page = async indirizzo => {
        richieste.push(indirizzo);
        return {
            select: selettore => selettore.includes("pageNav") ? [{ attr: () => path + "page-4" }] : [],
        };
    };
    await assert.rejects(est.getForumPosts("https://example.invalid/threads/96/", 1, ""), /non riconosciuto/);
    await assert.rejects(est.getForumPosts(path, 1, "https://example.invalid/"), /non valida/);
    await assert.rejects(est.getForumPosts(path, -1, ""), /non valida/);
    assert.deepEqual(richieste, []);
    const terza = await est.getForumPosts(path, 3, "");
    assert.equal(terza.page, 3);
    assert.equal(terza.pagesTotal, 4);
    assert.equal(terza.hasNextPage, true);
    assert.equal(terza.cursor, "4");
    const ultima = await est.getForumPosts(path, 4, terza.cursor);
    assert.equal(ultima.hasNextPage, false);
    assert.equal(ultima.cursor, "");
    await est.getForumPosts(path);
    assert.deepEqual(richieste, [path + "page-3", path + "page-4", path]);
    est.page = async () => { throw new Error("Accesso richiesto"); };
    await assert.rejects(est.getForumPosts(path, 2, ""), /Accesso richiesto/);
});

test("SimpCity: testo, citazioni e media in ordine, ID video condiviso, niente contenuti nascosti o richieste agli album", async () => {
    const memoria = new Map();
    const motore = carica("simpcity", false, memoria);
    motore.mangayomi = apiDiscussioni();
    motore.Document = class {
        constructor(html) {
            this.body = { text: html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&") };
        }
    };
    const { est } = motore;
    const scheda = schedaDiscussione();
    const video = "https://example.invalid/video/1", album = "https://example.invalid/album/2";
    const citato = "https://example.invalid/video/3", nascosto = "https://example.invalid/video/4";
    est.player = url => [video, album, citato, nascosto].includes(url)
        ? { name: "Demo", key: "demo:" + url.slice(-1), url, album: url === album } : null;
    const selettoreVideo = "iframe[src], a[href], video";
    const nodo = (localName, className, testo, attributi = {}) => ({
        localName, className, text: testo,
        outerHtml: `<${localName} class="${className}" href="${attributi.href || ""}">${testo}</${localName}>`,
        attr: nome => attributi[nome] || "", hasAttr: nome => nome in attributi,
        select: () => [], selectFirst: () => null,
    });
    const link = url => nodo("a", "link--external", "Esempio", { href: url });
    const vecchio = link(citato), diretto = link(video), raccolta = link(album), privato = link(nascosto);
    const citazione = nodo("blockquote", "bbCodeBlock--quote", "Messaggio precedente" + vecchio.outerHtml, { "data-quote": "Sara" });
    citazione.select = selettore => selettore === selettoreVideo ? [vecchio] : [];
    citazione.selectFirst = selettore => selettore === ".bbCodeBlock-expandContent"
        ? { text: "Messaggio precedente", selectFirst: () => null } : null;
    const escluso = nodo("div", "bbCodeSpoiler", "Riservato" + privato.outerHtml);
    const interno = nodo("a", "link--internal", "Altra discussione", { href: "/threads/due.88/" });
    const pezzi = ["Prima &amp; dopo", citazione, "Ora", diretto, "Fine", raccolta, escluso, interno];
    const corpo = {
        innerHtml: pezzi.map(p => p.outerHtml || p).join(""),
        select(selettore) {
            if (selettore === ".bbCodeBlock--quote") return [citazione];
            if (selettore === selettoreVideo) return [vecchio, diretto, raccolta, privato];
            if (selettore.includes("[hidden]")) return [citazione, vecchio, diretto, raccolta, escluso, privato, interno];
            return [];
        },
    };
    function messaggio(id, contenuto) {
        return {
            attr: nome => ({ id: `js-post-${id}`, "data-author": "Carla" }[nome] || ""),
            selectFirst(selettore) {
                if (selettore === "article.message-body .bbWrapper") return contenuto;
                if (selettore === "time.u-dt") return { attr: () => "1710000000" };
                if (selettore === ".message-avatar img") return nodo("img", "", "", { src: "/avatar.png?x=1" });
                return null;
            },
        };
    }
    const primo = messaggio(101, corpo);
    const secondo = messaggio(102, { innerHtml: "Solo testo<br>seconda riga", select: () => [] });
    const doc = { select: selettore => selettore === "article.message--post" ? [primo, primo, secondo] : [] };
    est.page = async () => doc;
    est.readAlbum = est.external = async () => assert.fail("Nessuna richiesta agli host esterni");
    const { posts } = await est.getForumPosts(scheda.path, 1, "");
    assert.equal(posts.length, 2);
    const [misto, semplice] = posts;
    assert.equal(misto.id, "101");
    assert.equal(misto.author, "Carla");
    assert.equal(misto.dateUpload, "1710000000000");
    assert.equal(misto.avatarUrl, "https://simpcity.cr/avatar.png");
    assert.equal(misto.originalUrl, "https://simpcity.cr/posts/101/");
    assert.equal(misto.quote.author, "Sara");
    assert.equal(misto.quote.text, "Messaggio precedente");
    assert.equal(misto.text, "Prima & dopo\nOra\nFine\nAltra discussione");
    assert.deepEqual(Array.from(misto.blocks, b => b.type), ["text", "quote", "text", "video", "text", "link", "link"]);
    assert.equal(misto.blocks[5].url, album);
    assert.equal(misto.blocks[5].title, "Album Demo");
    assert.equal(misto.url, misto.originalUrl);
    assert.equal(misto.avatar, misto.avatarUrl);
    assert.match(misto.date, /^9 mar 2024$/);
    assert.equal(misto.blocks[3].url, video);
    assert.equal(misto.blocks[3].title, misto.episodes[0].name);
    assert.equal(misto.episodes.length, 1);
    assert.doesNotMatch(JSON.stringify(misto), /Riservato|demo:3|demo:4/);
    const capitolo = est.chaptersFor(est.postVideos(doc, 1, "").filter(v => v.player.url === video), "")[0];
    assert.equal(capitolo.id, "sc:demo:1");
    assert.equal(misto.episodes[0].id, capitolo.id);
    assert.equal(misto.blocks[3].episodeId, capitolo.id);
    assert.equal(capitolo.postId, misto.id);
    assert.equal(capitolo.postUrl, misto.originalUrl);
    assert.equal(semplice.text, "Solo testo\nseconda riga");
    assert.equal(semplice.quote, null);
    assert.equal(semplice.episodes.length, 0);
    assert.equal(memoria.size, 0);
});

// Build 135: il provider riceve i campi una volta e restituisce la sessione
// all'app. Questi client non fanno rete e non leggono dati del dispositivo.
function accessoFittizio(nome, risposte = []) {
    const memoria = new Map(), richieste = [];
    const motore = carica(nome, false, memoria);
    motore.mangayomi = ambienteApi4();
    const { est } = motore;
    motore.Client = class {
        constructor(opzioni) { this.opzioni = opzioni; }
        get(url, headers, timeout, options) {
            return this.invia('GET', url, headers, null, timeout, options);
        }
        post(url, headers, body, timeout, options) {
            return this.invia('POST', url, headers, body, timeout, options);
        }
        async invia(method, url, headers, body, timeout, options) {
            richieste.push({ method, url, headers, body, timeout, options, client: this.opzioni });
            const risposta = risposte.shift();
            if (risposta instanceof Error) throw risposta;
            if (!risposta) throw new Error('Richiesta inattesa');
            return risposta;
        }
    };
    if (nome === 'simpcity') {
        motore.Document = class {
            constructor(testo) { this.html = testo; }
            selectFirst(selettore) {
                if (selettore !== 'input[name="_xfToken"]') return null;
                const trovato = /<input name="_xfToken" value="([^"]+)"/.exec(this.html);
                return trovato ? { attr: k => k === 'value' ? trovato[1] : '' } : null;
            }
        };
    }
    return { motore, est, memoria, richieste };
}

const campiDemo = { username: '  prova + è  ', email: ' demo+test@example.invalid ', password: ' p +&=%è ' };
const moduloForum = {
    statusCode: 200,
    body: '<html data-logged-in="false"><form><input name="_xfToken" value="prova+/="></form></html>',
    headers: { 'Set-Cookie': 'xf_csrf=csrf-demo; Secure; Path=/, xf_session=iniziale; HttpOnly' },
};

test('Login nativo: solo i due campi previsti, password mascherata, nessuna credenziale nelle preferenze', async () => {
    for (const [nome, campo, tipo] of [
        ['simpcity', 'username', 'text'], ['pmvhaven', 'email', 'email'], ['hypnotube', 'username', 'text'],
    ]) {
        const { est, richieste } = accessoFittizio(nome);
        assert.equal(est.supportsLogin(), true);
        assert.deepEqual(Array.from(est.getLoginFields(), f => [f.key, f.type]), [[campo, tipo], ['password', 'password']]);
        assert.ok(est.getLoginFields().every(f => f.label && !f.optional));
        assert.ok(est.getSourcePreferences().every(p => !/username|email|password|_session/.test(p.key)));
        await assert.rejects(est.login({ [campo]: 'prova' }), /password/i);
        await assert.rejects(est.login({ [campo]: '   ', password: 'demo' }), /password/i);
        assert.equal(richieste.length, 0);
    }
});

test('SimpCity: token del modulo, cookie aggiornati dopo il redirect e verifica della pagina autenticata', async () => {
    const { est, memoria, richieste } = accessoFittizio('simpcity', [
        moduloForum,
        { statusCode: 303, headers: {
            location: 'https://simpcity.cr/',
            'set-cookie': [
                'xf_user=utente-demo==; Expires=Tue, 01 Jan 2097 00:00:00 GMT; HttpOnly',
                'xf_session=nuova; Path=/; Secure',
            ],
        } },
        { statusCode: 200, body: '<html data-logged-in="true"></html>', headers: { 'set-cookie': 'xf_session=ultima; Path=/' } },
    ]);
    const dati = await est.login(campiDemo);
    assert.deepEqual(richieste.map(r => [r.method, r.url]), [
        ['GET', 'https://simpcity.cr/login'], ['POST', 'https://simpcity.cr/login/login'], ['GET', 'https://simpcity.cr/'],
    ]);
    assert.ok(richieste.every(r => !r.client.followRedirects && r.client.verifyCertificates && !r.options.retry));
    // xf_user= vuoto: l'app non deve aggiungere la sessione salvata di prima.
    assert.equal(richieste[1].headers.Cookie, 'xf_csrf=csrf-demo; xf_session=iniziale; xf_user=');
    assert.equal(richieste[0].headers.Cookie, 'xf_user=; xf_session=');
    assert.equal(richieste[1].headers.Origin, 'https://simpcity.cr');
    assert.equal(richieste[1].headers.Referer, 'https://simpcity.cr/login');
    assert.deepEqual(Object.fromEntries(new URLSearchParams(richieste[1].body)), {
        login: campiDemo.username.trim(), password: campiDemo.password, remember: '1', _xfToken: 'prova+/=',
    });
    assert.match(richieste[2].headers.Cookie, /xf_session=nuova/);
    assert.equal(dati.cookies, 'xf_csrf=csrf-demo; xf_session=ultima; xf_user=utente-demo==');
    assert.deepEqual(Object.keys(dati), ['cookies']);
    await est.logout();
    assert.doesNotMatch(JSON.stringify([...memoria]), /csrf-demo|utente-demo|prova|xf_|ultima/);
    assert.match(est.loginError().message, /Accedi.*impostazioni/);
});

test('SimpCity: non autentica un ospite, un redirect esterno o una verifica; rispetta il limite del forum', async () => {
    for (const [risposte, errore, numero] of [
        [[{ statusCode: 200, body: '<html></html>' }], /incompleto/i, 1],
        [[moduloForum, { statusCode: 200, body: '<html data-logged-in="false"></html>' }], /LOGIN_FAILED/, 2],
        [[moduloForum, { statusCode: 302, headers: { location: 'https://example.invalid/' } }], /reindirizzamento/, 2],
        [[moduloForum, { statusCode: 302, headers: { location: '//example.invalid/' } }], /reindirizzamento/, 2],
        [[moduloForum, { statusCode: 303, headers: { location: '/login/two-step' } }], /verifica/, 2],
        [[{ statusCode: 403, headers: { 'cf-mitigated': 'challenge' } }], /verifica/, 1],
        [[{ statusCode: 403 }], /403/, 1],
        [[{ statusCode: 429, headers: { 'Retry-After': '30' } }], /limitato/, 1],
    ]) {
        const { est, richieste } = accessoFittizio('simpcity', risposte);
        await assert.rejects(est.login(campiDemo), errore);
        if (est.pausedUntil()) await assert.rejects(est.login(campiDemo), /limitato/);
        assert.equal(richieste.length, numero);
    }
});

test('PMVHaven: Better Auth, sessione nativa, profilo e preferiti invitano ad Accedi senza la sessione', async () => {
    const { est, memoria, richieste } = accessoFittizio('pmvhaven', [{
        statusCode: 200, body: { user: { id: 'demo' } },
        headers: { 'Set-Cookie': 'lingua=it; Path=/, __Secure-better-auth.session_token=demo==; HttpOnly; Secure' },
    }]);
    const sessione = await est.login(campiDemo);
    assert.equal(sessione.cookies, '__Secure-better-auth.session_token=demo==');
    assert.equal(richieste.length, 1);
    assert.equal(richieste[0].url, 'https://pmvhaven.com/api/auth/sign-in/email');
    assert.equal(richieste[0].method, 'POST');
    assert.ok(richieste[0].client.verifyCertificates && !richieste[0].client.followRedirects);
    assert.deepEqual({ ...richieste[0].body }, { email: campiDemo.email.trim(), password: campiDemo.password, rememberMe: true });
    assert.equal(est.headers().Cookie, undefined);
    assert.equal(memoria.size, 0);
    await est.logout();
    est.client.get = async () => ({ statusCode: 200, body: '{}' });
    est.client.put = async () => ({ statusCode: 401 });
    const voce = (await est.myProfile(1)).list[0];
    const scheda = await est.getDetail(voce.link);
    for (const messaggio of [voce.name, scheda.description]) {
        assert.match(messaggio, /Accedi.*impostazioni/);
        assert.doesNotMatch(messaggio, /webview|password/i);
    }
    await assert.rejects(est.toggleFavorite('demo'), /NOT_LOGGED_IN.*Accedi/);
});

test('HypnoTube: accetta solo conferma del sito con sessione, anche con più Set-Cookie', async () => {
    const { est, memoria, richieste } = accessoFittizio('hypnotube', [{
        statusCode: 302, headers: { location: '/my-profile', 'Set-Cookie': ['lingua=it', 'PHPSESSID=demo; Secure'] },
    }]);
    const sessione = await est.login(campiDemo);
    assert.equal(sessione.cookies, 'PHPSESSID=demo');
    assert.equal(richieste.length, 1);
    assert.equal(richieste[0].url, 'https://hypnotube.com/login');
    assert.ok(!richieste[0].client.followRedirects && richieste[0].client.verifyCertificates);
    assert.deepEqual(Object.fromEntries(new URLSearchParams(richieste[0].body)), {
        ahd_username: campiDemo.username.trim(), ahd_password: campiDemo.password, Submit: 'Login',
    });
    await est.logout();
    assert.equal(est.headers().Cookie, undefined);
    assert.equal(memoria.size, 0);
});

test('Login nativo: nessun invio a domini modificati, nessun salvataggio con credenziali errate o risposta incompleta', async () => {
    for (const nome of ['pmvhaven', 'hypnotube']) {
        const prova = accessoFittizio(nome);
        prova.memoria.set(nome + '_base_url', 'https://example.invalid');
        await assert.rejects(prova.est.login(campiDemo), /dominio ufficiale/);
        assert.equal(prova.richieste.length, 0);
        for (const [risposta, messaggio] of [
            [{ statusCode: 401 }, /LOGIN_FAILED/],
            [{ statusCode: 429 }, /429/],
            [{ statusCode: 200, body: '' }, /sessione|LOGIN_FAILED/],
            [{ statusCode: 302, headers: { location: 'https://example.invalid/my-profile', 'set-cookie': 'PHPSESSID=demo' } }, /302|LOGIN_FAILED/],
        ]) {
            const { est, memoria, richieste } = accessoFittizio(nome, [risposta]);
            await assert.rejects(est.login(campiDemo), messaggio);
            assert.equal(richieste.length, 1);
            assert.equal(memoria.size, 0);
        }
    }
    for (const nome of ['simpcity', 'pmvhaven', 'hypnotube']) {
        const { est } = accessoFittizio(nome, [new Error('non mostrare ' + campiDemo.password)]);
        await assert.rejects(est.login(campiDemo), e => /connessione/i.test(e.message) && !e.message.includes(campiDemo.password));
    }
});

test('Gofile Feed: copertina immediata, nomi omonimi distinti, apertura solo al tocco e riuso della miniatura', async () => {
    const api = ambienteApi4(), memoria = new Map(), visite = [];
    function istanza() {
        const motore = carica('gofile', false, memoria);
        motore.mangayomi = api;
        motore.est.settleRemote = motore.est.refreshRemote = async () => {};
        motore.evaluateJavascriptViaWebview = async url => {
            visite.push(url);
            return JSON.stringify({ title: 'Alpi', rows: [
                { type: 'folder', name: 'Lago', code: 'Lago135', id: 'Lago135' },
                { type: 'file', name: 'Primo.mp4', dl: 'https://store1.gofile.io/download/web/primo/Primo.mp4' },
                { type: 'file', name: 'Secondo.mp4', img: 'https://example.invalid/secondo.jpg', dl: 'https://store1.gofile.io/download/web/secondo/Secondo.mp4' },
            ] });
        };
        return motore.est;
    }
    const elenco = istanza();
    const filtri = elenco.getFilterList();
    scegliBk(filtri, 'Cosa cerco', 'gofile-feed');
    const posts = ['Alpi135', 'Alpi136'].map(codice => {
        const link = 'https://gofile.io/d/' + codice;
        return { gofile_links: [link], gofile_titles: { [link]: 'Alpi' } };
    });
    let indici = 0;
    elenco.client.get = async () => {
        indici++;
        return { statusCode: 200, body: JSON.stringify({ posts }) };
    };
    const pagina = await elenco.search('', 1, filtri);
    assert.equal(pagina.list.length, 2);
    assert.ok(pagina.list.every(r => r.imageUrl.startsWith('https://')));
    assert.notEqual(pagina.list[0].name, pagina.list[1].name);
    assert.deepEqual(visite, []);
    const voce = pagina.list[1];
    const scheda = await istanza().getDetail(voce.link);
    assert.equal(scheda.link, voce.link);
    assert.equal(scheda.name, voce.name);
    assert.equal(scheda.chapters[0].kind, 'folder');
    assert.equal(scheda.chapters[0].url, '/d/Lago135');
    assert.equal(scheda.chapters.length, 3);
    assert.equal(scheda.imageUrl, 'https://example.invalid/secondo.jpg');
    const riaperta = await istanza().search('Alpi', 1, filtri);
    assert.equal(riaperta.list[1].imageUrl, scheda.imageUrl);
    assert.equal(indici, 1);
    assert.deepEqual(visite, ['https://gofile.io/d/Alpi136']);
});

test('Gofile: una scheda contiene video, non comandi, anche su TV e versioni precedenti', async () => {
    for (const versione of ['api4', 'classica', 'tv']) {
        const memoria = new Map();
        const motore = carica('gofile', versione === 'tv', memoria);
        if (versione === 'api4') motore.mangayomi = ambienteApi4();
        const { est } = motore;
        const video = 'https://store1.gofile.io/download/web/primo/Primo.mp4';
        est.refreshRemote = async () => {};
        est.readOne = async () => ({
            title: 'Alpi', rows: [{ type: 'file', name: 'Primo.mp4', dl: video }],
        });
        const scheda = await est.getDetail('/d/Alpi135');
        assert.deepEqual(Array.from(scheda.chapters, c => c.url), [video], versione);
        assert.match(scheda.description, /https:\/\/gofile\.io\/d\/Alpi135/);
        assert.equal(memoria.has('gofile_push_pending'), false);
        est.cachedRemote = () => [{ code: 'Alpi135', name: 'Alpi' }];
        const condivisa = await est.getDetail(scheda.link);
        assert.deepEqual(Array.from(condivisa.chapters, c => c.url), [video]);
        assert.match(condivisa.description, /Già nella lista condivisa/);
    }
});

test('Gofile: vecchie azioni e cartelle non avviano né la condivisione né il lettore', async () => {
    const memoria = new Map();
    const est = caricaApi4('gofile', ambienteApi4(), memoria);
    const chiamate = [];
    est.pushSharedOnly = est.pushToRemote = est.client.get = async () => {
        chiamate.push('operazione non prevista');
    };
    for (const voce of ['save:remote:Alpi135', 'save:remote:Alpi135:have', 'save:local:Alpi135']) {
        await assert.rejects(est.getVideoList(voce), /Salva un link/);
    }
    for (const link of ['/d/Lago135', 'https://gofile.io/d/Lago135']) {
        await assert.rejects(est.getVideoList(link), /cartella, non un video/);
    }
    assert.deepEqual(chiamate, []);
    assert.equal(memoria.size, 0);
});

test('Gofile: salvataggio esplicito nelle impostazioni, nessun invio aprendo la scheda', async () => {
    const memoria = new Map();
    const est = caricaApi4('gofile', ambienteApi4(), memoria);
    let invii = 0;
    est.refreshRemote = async () => {};
    est.pushToRemote = async () => {
        invii++;
        return true;
    };
    est.readOne = async () => ({
        title: 'Alpi', rows: [{ type: 'folder', name: 'Lago', id: 'id-lago_135' }],
    });
    const campo = est.getSourcePreferences().find(p => p.key === est.addKey());
    assert.match(campo.editTextPreference.title, /Salva un link/);
    memoria.set(campo.key, 'https://gofile.io/d/id-lago_135 | Lago');
    est.getSourcePreferences();
    assert.deepEqual(JSON.parse(memoria.get('gofile_push_pending')), ['id-lago_135']);
    const scheda = await est.getDetail('/d/Alpi135');
    assert.equal(invii, 0);
    assert.equal(scheda.chapters.length, 1);
    assert.equal(scheda.chapters[0].kind, 'folder');
    assert.equal(scheda.chapters[0].url, '/d/id-lago_135');
    assert.deepEqual(JSON.parse(memoria.get('gofile_push_pending')), ['id-lago_135']);
});

test('Gofile: due livelli a richiesta, stessa scheda per percorso, link completo e vecchia cache', async () => {
    const memoria = new Map(), visite = [];
    const dati = {
        Alpi135: [{ type: 'folder', id: 'id-lago', code: 'Lago135', name: 'Lago' }],
        Lago135: [{ type: 'folder', id: 'id-monte_135', name: 'Monte', videoCount: 1 }],
        'id-monte_135': [{ type: 'file', name: 'Primo.mp4', dl: 'https://store1.gofile.io/download/web/primo/Primo.mp4' }],
    };
    function istanza() {
        const motore = carica('gofile', false, memoria);
        motore.mangayomi = ambienteApi4();
        motore.est.refreshRemote = async () => {};
        motore.evaluateJavascriptViaWebview = async url => {
            const codice = url.split('/').pop();
            visite.push(codice);
            return JSON.stringify({ title: 'Archivio', rows: dati[codice] });
        };
        return motore.est;
    }
    const est = istanza();
    const radice = await est.getDetail('/d/Alpi135');
    assert.deepEqual(visite, ['Alpi135']);
    assert.equal(radice.chapters.length, 1);
    const lago = radice.chapters[0];
    assert.equal(lago.id, 'gf:folder:id-lago');
    assert.equal(lago.url, '/d/Lago135');
    const cache = est.filesMap();
    cache.Alpi135.subfolders[0].url = 'https://gofile.io/d/Lago135';
    memoria.set('gofile_folder_files', JSON.stringify(cache));
    const riaperta = await istanza().getDetail(radice.link);
    assert.equal(riaperta.chapters[0].url, lago.url);
    assert.equal(riaperta.chapters[0].id, lago.id);
    assert.deepEqual(visite, ['Alpi135']);
    const figlia = await istanza().getDetail(lago.url);
    assert.equal(figlia.link, lago.url);
    assert.deepEqual(visite, ['Alpi135', 'Lago135']);
    const nipote = figlia.chapters[0];
    assert.equal(nipote.videoCount, 1);
    assert.equal(nipote.url, '/d/id-monte_135');
    const ultima = await istanza().getDetail(nipote.url);
    assert.equal(ultima.link, nipote.url);
    assert.equal(ultima.chapters.length, 1);
    assert.equal(ultima.chapters[0].id, 'gf:primo');
    const vecchioLink = await istanza().getDetail('https://gofile.io/d/Lago135');
    assert.equal(vecchioLink.link, lago.url);
    assert.equal(vecchioLink.chapters[0].id, nipote.id);
    assert.deepEqual(visite, ['Alpi135', 'Lago135', 'id-monte_135']);
});

test('Gofile: una WebView vuota non genera quattro letture e non salva una cartella vuota', async () => {
    const motore = carica('gofile');
    motore.mangayomi = ambienteApi4();
    const { est } = motore;
    est.settleRemote = est.refreshRemote = async () => {};
    const limiti = [];
    motore.evaluateJavascriptViaWebview = async (url, headers, scripts, durata) => {
        limiti.push(durata);
        return '';
    };
    const scheda = await est.getDetail('/d/Prova135');
    assert.ok(limiti.length > 0 && limiti.length <= 2);
    assert.ok(limiti.reduce((totale, secondi) => totale + secondi, 0) < 40);
    assert.match(scheda.description, /non risponde/);
    assert.ok(scheda.imageUrl);
    assert.equal(est.filesMap().Prova135, undefined);
});

test('Iwara: una richiesta bloccata termina entro i 45/50 s voluti e prima del limite di 120 s dell app', { timeout: 1500 }, async () => {
    const motore = carica('iwara');
    motore.mangayomi = ambienteApi4();
    const tempi = [];
    motore.setTimeout = (fn, ms) => {
        tempi.push(ms);
        return setImmediate(fn);
    };
    motore.clearTimeout = clearImmediate;
    let chiamate = 0;
    motore.est.client.get = (url, headers, timeout, opzioni) => {
        chiamate++;
        assert.ok(timeout >= 40000 && timeout < 120000);
        assert.equal(opzioni.retry, false);
        return new Promise(() => {});
    };
    await assert.rejects(motore.est.getPopular(1), /tempo di attesa/);
    assert.equal(chiamate, 1);
    assert.ok(tempi.length === 1 && tempi[0] >= 40000 && tempi[0] < 120000);
});

test('Iwara e LiveCamRips: accesso negato, verifica esplicita e limite HTTP sono casi distinti', async () => {
    for (const nome of ['iwara', 'livecamrips']) {
        for (const [risposta, previsto] of [
            [{ statusCode: 403, headers: { server: 'cloudflare' } }, /403/],
            [{ statusCode: 403, headers: { 'Cf-Mitigated': 'challenge' } }, /verifica/i],
            [new Error('Cloudflare browser check (HTTP 503)'), /verifica/i],
            [{ statusCode: 429, headers: { 'Retry-After': '22' } }, /HTTP 429/],
            [new Error('TimeoutException https://example.invalid/riservato'), /tempo di attesa/i],
        ]) {
            const est = caricaApi4(nome);
            let chiamate = 0;
            est.client.get = async () => {
                chiamate++;
                if (risposta instanceof Error) throw risposta;
                return risposta;
            };
            await assert.rejects(est.getPopular(1), e => previsto.test(e.message) && !e.message.includes('riservato'));
            assert.equal(chiamate, 1);
        }
    }
});

test('LiveCamRips: distingue problemi DNS, TLS, rete e risposta del server senza riportare credenziali', async () => {
    for (const [errore, messaggio] of [
        ['Failed host lookup: private.invalid', /DNS/],
        [{ cause: { code: 'ECONNRESET' } }, /interrotta/],
        [{ message: 'HandshakeException: bad certificate' }, /TLS/],
        [{ code: -1009 }, /rete non disponibile/],
        [{ response: { statusCode: 503 } }, /HTTP 503/],
        [new Error('https://private.invalid/test'), /Registro estensione/],
    ]) {
        const est = caricaApi4('livecamrips');
        est.client.get = async () => { throw errore; };
        await assert.rejects(est.getPopular(1), e => messaggio.test(e.message) && !e.message.includes('private.invalid'));
    }
});

// La build 135 applica il foglio Filtri senza cambiare scheda. Simuliamo
// il passaggio JSON del bridge, inclusa una pagina successiva alla prima.
test("API 4: Popolari e Recenti inoltrano la scelta in tutte le sorgenti", async () => {
    const casi = {
        animeworld: ["Ordine", "1"],
        animesaturn: ["Ordine", "az"],
        hentaisaturn: ["Ordine", "az"],
        hentaiworld: ["Ordine", "a-z"],
        hypnotube: ["Tipo", "playlist"],
        pmvhaven: ["Tipo", "profile"],
        linkuniversale: ["Ordine", "views"],
        chaturbate: ["Mostra", "new"],
        stripchat: ["Mostra", "new"],
        bongacams: ["Ordine", "popular"],
        pandatv: ["Ordine", "hot"],
        javguru: ["Classifica", "likes"],
        gofile: ["Cosa cerco", "gofile-feed"],
        iwara: ["Ordine", "views"],
        rule34tv: ["Sezione", "hot"],
        rule34video: ["Sezione", "votati"],
        noodlemagazine: ["Ordine", "week"],
        pervertium: ["Ordine", "latest"],
        simpcity: ["Navigazione", "latest"],
        livecamrips: ["Iniziale del profilo", "A"],
        asian: ["Fonte", "korz"],
        xchina: ["Sezione", "cn"],
    };
    for (const [nome, [campo, valore]] of Object.entries(casi)) {
        for (const metodo of ["getPopular", "getLatestUpdates"]) {
            const est = caricaApi4(nome);
            const filtri = JSON.parse(JSON.stringify(est.getFilterList()));
            scegliBk(filtri, campo, valore);
            const originali = JSON.stringify(filtri);
            const risultati = { list: [{ name: "Prova", link: "/prova" }], hasNextPage: true };
            let chiamate = 0;
            est.search = async (testo, pagina, ricevuti) => {
                chiamate++;
                assert.equal(testo, "");
                assert.equal(pagina, 2);
                assert.equal(JSON.stringify(ricevuti), originali);
                return risultati;
            };
            // Queste due fonti filtrano direttamente nel rispettivo catalogo.
            if (nome === "asian") {
                est.browse = async (pagina, testo, fonte) => {
                    chiamate++;
                    assert.deepEqual([pagina, testo, fonte], [2, "", valore]);
                    return risultati;
                };
            } else if (nome === "iwara") {
                est.browse = async (ordine, contenuti, categoria, pagina) => {
                    chiamate++;
                    assert.deepEqual([ordine, pagina], [valore, 2]);
                    return risultati;
                };
            }
            const risposta = await est[metodo](2, filtri);
            assert.equal(risposta, risultati, nome + " " + metodo);
            assert.equal(chiamate, 1, nome + " " + metodo);
            assert.equal(JSON.stringify(filtri), originali);
        }
    }
});

test("API 4: le liste ordinarie restano disponibili dopo Reset e sulle build senza filtri in elenco", () => {
    const nomi = [
        "bongacams", "chaturbate", "hypnotube", "javguru", "linkuniversale", "pandatv",
        "pmvhaven", "rule34tv", "rule34video", "stripchat", "pervertium", "noodlemagazine",
    ];
    for (const nome of nomi) {
        const est = caricaApi4(nome);
        const filtri = est.getFilterList();
        assert.equal(est.filteredList(filtri), false, nome);
        assert.equal(est.filteredList([]), false, nome);
        assert.equal(est.filteredList(), false, nome);
        const selezione = filtri.find(f => f.type_name === "SelectFilter" && f.values.length > 1);
        selezione.state = 1;
        assert.equal(est.filteredList(filtri), true, nome);
        assert.equal(est.filteredList(est.getFilterList()), false, nome);
        for (const opzioni of [{ build: 134 }, { build: null }, { senza: ["filtersOnLists"] }]) {
            assert.equal(caricaApi4(nome, ambienteApi4(opzioni)).filteredList(filtri), false, nome);
        }
        assert.equal(carica(nome, true).est.filteredList(filtri), false, nome);
    }
});

test("PMVHaven: il profilo usa la sessione, mostra preferiti e repost e non sovrascrive Popolari e Recenti", async () => {
    for (const metodo of ["getPopular", "getLatestUpdates"]) {
        const memoria = new Map([["pmvhaven_surprise_popular", false]]);
        const est = caricaApi4("pmvhaven", ambienteApi4(), memoria);
        const richieste = [];
        const video = { _id: "primo", title: "Video A" };
        const altro = { _id: "secondo", title: "Video B" };
        est.client.get = async url => {
            const percorso = new URL(url).pathname;
            richieste.push(percorso);
            if (percorso === "/api/auth/session") return { statusCode: 200, body: { user: { id: "demo" } } };
            if (percorso === "/api/users/demo/favorites") {
                return { statusCode: 200, body: { favorites: [{ video, addedAt: 1000 }] } };
            }
            if (percorso === "/api/users/demo/posts") {
                const posts = [
                    { isRepost: true, videoId: video, createdAt: 500 },
                    { isRepost: true, videoId: altro, createdAt: 2000 },
                ];
                return { statusCode: 200, body: { posts } };
            }
            assert.equal(percorso, "/api/videos");
            const ordine = metodo === "getPopular" ? "-views" : "-uploadDate";
            assert.equal(new URL(url).searchParams.get("sort"), ordine);
            return { statusCode: 200, body: { videos: [{ _id: "catalogo", title: "Catalogo" }] } };
        };
        const filtri = est.getFilterList();
        scegliBk(filtri, "Tipo", "profile");
        const risposta = await est[metodo](1, filtri);
        assert.deepEqual(Array.from(risposta.list, v => v.link), ["secondo", "primo"]);
        assert.equal(risposta.hasNextPage, false);
        assert.deepEqual(richieste, ["/api/auth/session", "/api/users/demo/favorites", "/api/users/demo/posts"]);
        const normale = await est[metodo](1, est.getFilterList());
        assert.equal(normale.list[0].link, "catalogo");
        assert.equal(richieste.length, 4);
    }
});

test("PMVHaven: profilo senza accesso, limite HTTP e interruzione parziale non sono elenchi vuoti", async () => {
    const est = caricaApi4("pmvhaven");
    const filtri = est.getFilterList();
    scegliBk(filtri, "Tipo", "profile");
    est.client.get = async () => ({ statusCode: 200, body: { session: null, user: null } });
    assert.equal((await est.getPopular(1, filtri)).list[0].link, "pmv:login");
    est.client.get = async () => ({ statusCode: 503 });
    await assert.rejects(est.getLatestUpdates(1, filtri), /HTTP 503/);
    const sessione = { statusCode: 200, body: { user: { id: "demo" } } };
    let risposte = [sessione, { statusCode: 429 }, { statusCode: 500 }];
    est.client.get = async () => risposte.shift();
    await assert.rejects(est.getPopular(1, filtri), /HTTP 429/);
    assert.equal(risposte.length, 1);
    risposte = [sessione, { statusCode: 502 }, { statusCode: 200, body: { posts: [] } }];
    await assert.rejects(est.getPopular(1, filtri), /HTTP 502/);
    risposte = [sessione, { statusCode: 200, body: { favorites: [{ _id: "A", title: "Prova" }] } }, { statusCode: 503 }];
    assert.equal((await est.getLatestUpdates(1, filtri)).list[0].link, "A");
});

test("SimpCity: distingue verifica interattiva, modulo rifiutato e credenziali respinte", async () => {
    const verifica = { statusCode: 403, headers: { "cf-mitigated": "challenge" } };
    const controllo = accessoFittizio("simpcity", [verifica]);
    await assert.rejects(controllo.est.login(campiDemo), /NEEDS_USER_VERIFICATION https:\/\/simpcity\.cr\/ /);
    assert.equal(controllo.richieste.length, 1);
    const precedente = accessoFittizio("simpcity", [verifica]);
    precedente.motore.mangayomi = ambienteApi4({ build: 134 });
    await assert.rejects(precedente.est.login(campiDemo), e => /verifica/.test(e.message) && !/NEEDS_USER_VERIFICATION/.test(e.message));
    const negato = accessoFittizio("simpcity", [{ statusCode: 403, body: "Accesso negato" }]);
    const registro = [];
    negato.motore.console = { warn: riga => registro.push(riga) };
    await assert.rejects(negato.est.login(campiDemo), e => {
        assert.match(e.message, /apertura del modulo.*HTTP 403.*non sono stati inviati/);
        assert.doesNotMatch(e.message, /NEEDS_USER_VERIFICATION|LOGIN_FAILED/);
        return true;
    });
    assert.deepEqual(negato.richieste.map(r => r.method), ["GET"]);
    assert.equal(registro.length, 1);
    assert.match(registro[0], /SimpCity.*HTTP 403/);
    assert.ok(!registro[0].includes(campiDemo.password) && !registro[0].includes(campiDemo.username.trim()));
    const accesso = accessoFittizio("simpcity", [moduloForum, { statusCode: 401 }]);
    await assert.rejects(accesso.est.login(campiDemo), /LOGIN_FAILED/);
    assert.deepEqual(accesso.richieste.map(r => r.method), ["GET", "POST"]);
});

function forumFittizio(risposte) {
    const prova = accessoFittizio("simpcity", risposte);
    prova.est.client = {
        async get(url) {
            prova.richieste.push({ method: "GET", url });
            const risposta = risposte.shift();
            if (!risposta) throw new Error("Richiesta inattesa");
            return risposta;
        },
    };
    return prova;
}

test("SimpCity: una pagina 200 senza sessione riconoscibile si ritenta una volta e non viene chiamata verifica", async () => {
    const buona = '<html id="XF" data-logged-in="true" data-template="forum_list"><head><title>SimpCity</title></head><body></body></html>';
    const ddg = '<!doctype html><html><head><title>DDoS-Guard</title></head><body data-ddg-origin="true"><h1>Checking your browser before accessing</h1></body></html>';
    const vuota = forumFittizio([{ statusCode: 200, body: "" }, { statusCode: 200, body: buona }]);
    vuota.motore.Document = class { constructor() { this.select = () => []; } };
    assert.ok(await vuota.est.page("/"));
    assert.equal(vuota.richieste.length, 2);
    const singoli = forumFittizio([{ statusCode: 200, body: buona.replace('"true"', "'true'") }]);
    singoli.motore.Document = class { constructor() { this.select = () => []; } };
    assert.ok(await singoli.est.page("/"));
    assert.equal(singoli.richieste.length, 1);
    const guardia = forumFittizio([{ statusCode: 200, body: ddg }, { statusCode: 200, body: ddg }]);
    guardia.motore.mangayomi = ambienteApi4();
    await assert.rejects(guardia.est.page("/"), /verifica/);
    assert.equal(guardia.richieste.length, 2);
    const strana = { statusCode: 200, headers: { "content-type": "text/html; charset=utf-8" }, body: '<html data-template="error"><head><title>Oops pagina</title></head></html>' };
    const ignota = forumFittizio([strana, strana]);
    await assert.rejects(ignota.est.page("/"), e => {
        assert.match(e.message, /pagina non riconosciuta \(HTTP 200, \d+ caratteri, tipo text\/html, titolo «Oops pagina», modello error\)/);
        assert.doesNotMatch(e.message, /verifica/);
        return true;
    });
    assert.equal(ignota.richieste.length, 2);
    const ospite = forumFittizio([{ statusCode: 200, body: "<html data-logged-in='false'></html>" }, { statusCode: 200, body: "<html data-logged-in='false'></html>" }]);
    await assert.rejects(ospite.est.page("/"), /Accedi|accesso/);
});

test("SimpCity: il captcha seguito fino alla pagina 200 chiede la verifica con un indirizzo del forum e non cancella i progressi", async () => {
    const captcha = "https://simpcity.cr/captcha?id=0123456789abcdef0123456789abcdef&dir=L3RocmVhZHM&ref=abc";
    const risposta = { statusCode: 200, body: '<html id="XF" data-template="captcha"><head><title>Captcha</title></head><body><form action="/captcha/submit"></form></body></html>',
        request: { url: captcha } };
    const prova = forumFittizio([risposta]);
    prova.motore.mangayomi = apiDiscussioni();
    prova.memoria.set("simpcity_progress_v1", "progressi");
    await assert.rejects(prova.est.page("/threads/esempio.77/page-90"), e => {
        assert.match(e.message, /^NEEDS_USER_VERIFICATION https:\/\/simpcity\.cr\/captcha\?id=0123456789abcdef0123456789abcdef/);
        assert.doesNotMatch(e.message, /non può completare/);
        return true;
    });
    assert.equal(prova.richieste.length, 1);
    assert.equal(prova.memoria.get("simpcity_progress_v1"), "progressi");
    // Senza indirizzo finale: riconosciuto dal modello della pagina, si apre la pagina richiesta.
    const senzaUrl = forumFittizio([{ statusCode: 200, body: risposta.body }]);
    senzaUrl.motore.mangayomi = apiDiscussioni();
    await assert.rejects(senzaUrl.est.page("/threads/esempio.77/page-90"), /^Error: NEEDS_USER_VERIFICATION https:\/\/simpcity\.cr\/threads\/esempio\.77\/page-90 /);
    // Redirect 302 verso il captcha non seguito.
    const redirect = forumFittizio([{ statusCode: 302, headers: { location: "/captcha?id=abc" } }]);
    redirect.motore.mangayomi = apiDiscussioni();
    await assert.rejects(redirect.est.page("/threads/esempio.77/"), /^Error: NEEDS_USER_VERIFICATION https:\/\/simpcity\.cr\/captcha\?id=abc /);
});

test("SimpCity: la verifica durante l'accesso apre la home, che porta al captcha, non /login", async () => {
    const prova = forumFittizio([{ statusCode: 302, headers: { location: "/captcha?id=abc" } }]);
    prova.motore.mangayomi = ambienteApi4({ build: 138 });
    await assert.rejects(prova.est.login(campiDemo), /^Error: NEEDS_USER_VERIFICATION https:\/\/simpcity\.cr\/ /);
});


test('LiveCamRips 143: apri il catalogo che ha chiesto il controllo, senza inviare ricerche o parametri', async () => {
    const base = 'https://livecamrips.to';
    for (const caso of ['risposta', 'client']) {
        const est = caricaApi4('livecamrips', ambienteApi4({build:143}));
        const richieste = [];
        est.client.get = async url => {
            richieste.push(url);
            if (caso === 'risposta') return {statusCode:403, headers:{'cf-mitigated':'challenge'}};
            throw Object.assign(new Error('Verifica Cloudflare richiesta (HTTP 403).'), {response:{statusCode:403}});
        };
        const destinazione = path => errore => {
            assert.equal(errore.status, 403);
            assert.ok(errore.message.startsWith('NEEDS_USER_VERIFICATION ' + base + path + ' '));
            assert.doesNotMatch(errore.message, /riservato|parametro|esempio\.test/);
            return true;
        };
        await assert.rejects(est.getPopular(1), destinazione('/models'));
        await assert.rejects(est.getPopular(2), destinazione('/models/featured/2'));
        await assert.rejects(est.getLatestUpdates(1), destinazione('/category/All'));
        assert.deepEqual(richieste, [base + '/models', base + '/models/featured/2', base + '/category/All']);
        for (const [path, risultato] of [
            ['/models/A', '/models/A'], ['/models?parametro=riservato', '/models'],
            ['/search/riservato', '/'], ['/model/23/riservato', '/'],
            ['/video/42', '/'], ['/models/riservato', '/'], ['/account', '/'],
        ]) {
            await assert.rejects(est.request(base + path, {}, 'LiveCamRips'), destinazione(risultato));
        }
        await assert.rejects(est.request('https://esempio.test/models', {}, 'Esterno'), errore => {
            assert.doesNotMatch(errore.message, /NEEDS_USER_VERIFICATION/);
            return true;
        });
    }
});

test('Cataloghi: il titolo da solo su HTTP 200 non attiva il controllo interattivo', () => {
    const titolo = '<head><title>Un attimo...</title></head>';
    for (const nome of ['livecamrips', 'iwara', 'xchina', 'stripchat']) {
        const { est } = carica(nome);
        const normale = titolo + '<body><h1>Catalogo</h1></body>';
        assert.equal(est.browserCheck({body:normale}, 200), false, nome);
        assert.equal(est.browserCheck({body:titolo}, 200), false, nome);
        assert.equal(est.browserCheck({body:titolo + '<body>_cf_chl_opt</body>'}, 200), true, nome);
        assert.equal(est.browserCheck({body:titolo, headers:{'cf-mitigated':'challenge'}}, 200), true, nome);
        assert.equal(est.browserCheck({body:titolo, headers:{'cf-mitigated':'block'}}, 403), false, nome);
        assert.equal(est.browserCheck({body:JSON.stringify({name:titolo})}, 200), false, nome);
    }
});

test('LiveCamRips 138 e 139: solo la verifica esplicita apre il sito, mai dalla TV', async () => {
    for (const tv of [false, true]) {
        for (const build of [138, 139]) {
            const motore = carica('livecamrips', tv);
            motore.mangayomi = ambienteApi4({ build });
            const est = motore.est;
            for (const risposta of [
                { statusCode: 403, headers: { 'cf-mitigated': 'challenge' } },
                { statusCode: 200, body: '<title>Just a moment...</title><body>_cf_chl_opt</body>' },
                new Error('Verifica Cloudflare richiesta (HTTP 403).'),
            ]) {
                let chiamate = 0;
                est.client.get = async () => {
                    chiamate++;
                    if (risposta instanceof Error) throw risposta;
                    return risposta;
                };
                await assert.rejects(est.getPopular(1), errore => {
                    assert.equal(errore.message.startsWith('NEEDS_USER_VERIFICATION https://livecamrips.to/models '), !tv);
                    return /verifica/.test(errore.message);
                });
                assert.equal(chiamate, 1);
            }
            est.client.get = async () => ({ statusCode: 403, body: '<title>Attention Required!</title>' });
            await assert.rejects(est.getPopular(1), e => /403/.test(e.message) && !/NEEDS_USER_VERIFICATION/.test(e.message));
        }
    }
});


function forumConBuild(build, memoria = new Map(), resume = null, cache = null, nome = 'simpcity') {
    const vm = carica(nome, false, memoria);
    const api = ambienteApi4({ build });
    vm.mangayomi = {
        ...api,
        has: flag => flag === 'forumPosts' || (build >= 141 && flag === 'forumMedia') ||
      (build >= 140 && ['forumFolders', 'forumPreviews'].includes(flag)) ||
            (build >= 139 && ['forumCursor', 'episodesAutoContinue', 'episodeResume'].includes(flag)) || api.has(flag),
        episodeResume: () => resume,
        cache: cache || api.cache,
    };
    vm.Document = class {
        constructor(html) {
            this.body = { text: html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&') };
        }
    };
    return vm.est;
}

test('SimpCity 138 e 139: ordine recente, continuazione senza doppie letture e salto senza usare il vecchio cursore', async () => {
    const path = schedaDiscussione().path;
    for (const build of [138, 139]) {
        const est = forumConBuild(build);
        const richieste = [];
        est.page = async url => {
            richieste.push(url);
            return { select: selector => selector.includes('pageNav') ? [{ attr: () => path + 'page-174' }] : [1, 2] };
        };
        est.forumPost = (n, page) => ({ id: `${page}-${n}` });
        const prima = await est.getForumPosts(path, 1, '');
        assert.deepEqual(Array.from(prima.posts, p => p.id), ['174-2', '174-1']);
        assert.equal(prima.totalPages, 174);
        assert.equal(prima.page, build === 138 ? 1 : 174);
        const seconda = await est.getForumPosts(path, build === 138 ? 2 : 173, prima.cursor);
        assert.equal(seconda.posts[0].id, '173-2');
        assert.deepEqual(richieste, [path, path + 'page-174', path + 'page-173']);
        const salto = await est.getForumPosts(path, 80, build === 138 ? seconda.cursor : 'goto');
        assert.equal(salto.posts[0].id, '80-2');
        if (build === 139) {
            const inizio = await est.getForumPosts(path, 1, 'goto');
            assert.equal(inizio.posts[0].id, '1-2');
            assert.equal(inizio.hasNextPage, false);
        }
        est.oldestFirst = () => true;
        const ordine = await est.getForumPosts(path, 1, '');
        assert.equal(ordine.posts[0].id, '1-1');
        assert.equal((await est.getForumPosts(path, 2, ordine.cursor)).posts[0].id, '2-1');
        await assert.rejects(est.getForumPosts(path, 1, 'https://example.invalid'), /non valida/);
    }
});

test('SimpCity: niente testi finti, una frase per il link in linea, una sola anteprima per un video già riconosciuto', () => {
    const est = forumConBuild(138);
    const link = {
        localName: 'a', className: '', outerHtml: '<a href="https://esempio.test/">Autore</a>',
        text: 'Autore', hasAttr: () => false, attr: key => key === 'href' ? 'https://esempio.test/' : '',
    };
    const corpo = { innerHtml: 'Credit ~ ' + link.outerHtml + ' from SEG<br>Click here to load redgifs media', select: () => [link] };
    const video = { type: 'video', url: 'https://esempio.test/1', thumbnailUrl: 'https://esempio.test/1.png' };
    const blocchi = est.forumBlocks(corpo, new Map([['1', video]]));
    assert.equal(blocchi.length, 2);
    assert.equal(blocchi[0].text, 'Credit ~ Autore from SEG');
    assert.equal(blocchi[1].thumbnailUrl, video.thumbnailUrl);
    assert.equal(est.forumText('<video>Your browser is not able to display this video.</video>'), '');
    assert.equal(est.linkLabel('https://www.instagram.com/nome/?a=b', 'Login • Instagram', true), 'instagram.com/nome');
    assert.equal(est.linkLabel('https://gofile.io/d/ESEMPIO', ''), 'Album Gofile');
});


function pagineSimpCity({ totale, visitatore = '42', richieste, cursor, errore, vuota = 0, cache }) {
    // Ogni istanza perde la memoria: solo il cursore dell'app può collegare due letture.
    const est = forumConBuild(139, new Map(), cursor, cache);
    const path = schedaDiscussione().path;
    est.page = async url => {
        const numero = url === path ? 1 : Number(url.split('page-')[1]);
        assert.equal(url, numero === 1 ? path : path + 'page-' + numero);
        richieste.push(numero);
        if (errore) throw errore;
        est._viewer = visitatore;
        return {
            select: selettore => {
                if (selettore.includes('pageNav')) return [{ attr: () => path + 'page-' + totale }];
                if (selettore === 'article.message--post') return [{ attr: () => 'js-post-' + numero }];
                return [];
            },
        };
    };
    est.threadInfo = () => ({ name: 'Discussione', genre: ['Forum'], section: 'Forum', cover: '' });
    est.postVideos = (_, numero) => numero === vuota ? [] : [{
        player: { url: '/video/' + numero, key: 'esempio-' + numero, name: 'Esempio' },
        page: numero, row: 1, post: numero, position: 0, timestamp: 1700000000 + numero,
    }];
    est.updatePreviews = async () => {};
    return est;
}

test('SimpCity 139: 174 pagine, ripartenza senza memoria, pagina vuota e nuovi messaggi', async () => {
    const path = schedaDiscussione().path;
    const richieste = [];
    const apri = (cursor, totale = 174) => pagineSimpCity({ totale, richieste, cursor, vuota: 171 }).getDetail(path);
    const leggi = (pagina, cursor, totale = 174) => pagineSimpCity({ totale, richieste, vuota: 171 }).getEpisodes(path, pagina, cursor);
    const prima = await apri(null);
    assert.equal(prima.hasDiscussion, true);
    assert.equal(prima.name, 'Discussione');
    let dati = prima.episodePage;
    assert.equal(dati.autoContinue, true);
    assert.equal(dati.pagesDone, 2);
    assert.equal(dati.pagesTotal, 174);
    assert.equal(dati.nextDelayMs, 5000);
    assert.deepEqual(Array.from(dati.episodes, v => v.id), ['sc:esempio-174', 'sc:esempio-1']);
    assert.match(dati.episodes[0].name, /Pagina 174/);
    assert.deepEqual(richieste, [1,174]);
    const letti = new Set(dati.episodes.map(v => v.id));
    for (let pagina = 2; pagina <= 173; pagina++) {
        const precedente = dati.cursor;
        dati = await leggi(pagina, precedente);
        assert.equal(dati.pagesDone, pagina + 1);
        assert.equal(dati.hasNextPage, pagina < 173);
        assert.equal(dati.partial, dati.hasNextPage);
        assert.notEqual(dati.cursor, precedente);
        if (pagina === 4) assert.equal(dati.episodes.length, 0);
        for (const video of dati.episodes) letti.add(video.id);
    }
    assert.equal(dati.nextDelayMs, 6000);
    assert.equal(letti.size, 173);
    assert.equal(new Set(richieste).size, 174);
    assert.equal(richieste.length, 174);
    assert.ok(dati.cursor.length < 120);
    assert.doesNotMatch(dati.cursor, /https|cookie|Titolo|Discussione|video/i);
    richieste.length = 0;
    const completa = (await apri(dati.cursor)).episodePage;
    assert.equal(completa.hasNextPage, false);
    assert.equal(completa.pagesDone, 174);
    assert.deepEqual(richieste, [174]);
    const aggiornata = (await apri(completa.cursor, 177)).episodePage;
    assert.equal(aggiornata.pagesDone, 175);
    assert.equal(aggiornata.resumeCursor, aggiornata.cursor);
    const penultima = await leggi(174, aggiornata.cursor, 177);
    const ultima = await leggi(175, penultima.cursor, 177);
    assert.equal(ultima.pagesDone, 177);
    assert.equal(ultima.hasNextPage, false);
    assert.deepEqual(richieste, [174,174,177,176,175]);
});

test('SimpCity 139: una verifica o un errore non consumano la pagina; ripresa solo per account e discussione corretti', async () => {
    const path = schedaDiscussione().path;
    const richieste = [];
    const prova = (opzioni = {}) => pagineSimpCity({ totale: 20, richieste, ...opzioni });
    let dati = (await prova().getDetail(path)).episodePage;
    for (let i = 2; i <= 10; i++) dati = await prova().getEpisodes(path, i, dati.cursor);
    assert.equal(dati.pagesDone, 11);
    const riaperta = (await prova({ cursor: dati.cursor }).getDetail(path)).episodePage;
    assert.equal(riaperta.pagesDone, 11);
    assert.equal(riaperta.resumeCursor, dati.cursor);
    richieste.length = 0;
    for (const messaggio of ['NEEDS_USER_VERIFICATION', '429', '404', '422', 'timeout']) {
        const errore = new Error(messaggio);
        await assert.rejects(prova({ errore }).getEpisodes(path, 11, dati.cursor), e => e === errore);
    }
    await assert.rejects(prova({ visitatore: '15' }).getEpisodes(path, 11, dati.cursor), /account/);
    await assert.rejects(prova().getEpisodes('/threads/esempio.88/', 11, dati.cursor), /ripresa/);
    await assert.rejects(prova().getEpisodes(path, 11, 'non valido'), /ripresa/);
    const passo = await prova().getEpisodes(path, 11, dati.cursor);
    assert.equal(passo.pagesDone, 12);
    assert.deepEqual(richieste, Array(7).fill(10));
});

test('SimpCity 138 e TV: rimangono le liste classiche e si vede il tempo da attendere', async () => {
    const path = schedaDiscussione().path;
    for (const tv of [false, true]) {
        const vm = carica('simpcity', tv);
        vm.mangayomi = { ...ambienteApi4({build: tv ? 139 : 138}), has: () => true, episodeResume: () => assert.fail() };
        const est = vm.est;
        est.page = async () => assert.fail('Non deve aprire altre pagine');
        est._threads = [{ ...discussioneDimostrativa(false), errors: [], albums: {} }];
        const scheda = await est.getDetail(path);
        assert.equal(scheda.episodePage, undefined);
        assert.deepEqual(Array.from(scheda.chapters), []);
        assert.match(scheda.description, /tra (?:1[012]|[1-9]) s/);
        assert.equal(await est.getEpisodes(path, 1, ''), null);
    }
});


test('SimpCity 139: riusa i dati validi della 138 e conserva i video anche se un album non risponde', async () => {
    const richieste = [];
    const path = schedaDiscussione().path;
    const est = pagineSimpCity({ totale: 4, richieste });
    est.loadProgress = () => ({ last: 4, data: {
        1: { ids: ['js-post-1'] },
        3: { videos: est.postVideos(null, 3) },
    } });
    const scheda = await est.getDetail(path);
    assert.equal(scheda.episodePage.pagesDone, 3);
    assert.deepEqual(richieste, [1, 4]);
    assert.deepEqual(Array.from(scheda.episodePage.episodes, v => v.url), ['/video/4', '/video/3', '/video/1']);
    est.expandAlbums = async videos => ({ videos, failed: 1 });
    const ultima = await est.getEpisodes(path, 2, scheda.episodePage.cursor);
    assert.deepEqual(richieste, [1, 4, 2]);
    assert.equal(ultima.episodes[0].url, '/video/2');
    assert.match(ultima.pageError, /incompleta/);
});


test('SimpCity 139: il doppio passaggio di Aggiorna conserva 11 pagine su 17 e non rilegge il forum', async () => {
    const richieste = [];
    const path = schedaDiscussione().path;
    const cache = ambienteApi4({ build: 139 }).cache;
    const istanza = (cursor, totale = 17) => pagineSimpCity({ totale, richieste, cursor, cache });
    let dati = (await istanza(null).getDetail(path)).episodePage;
    for (let i = 2; i <= 10; i++) dati = await istanza(null).getEpisodes(path, i, dati.cursor);
    assert.equal(dati.pagesDone, 11);
    richieste.length = 0;
    const aggiornata = (await istanza(dati.cursor).getDetail(path)).episodePage;
    const conferma = await istanza(null).getEpisodes(path, 1, null);
    assert.deepEqual(richieste, [17]);
    assert.equal(conferma.pagesDone, 11);
    assert.equal(conferma.pagesTotal, 17);
    assert.equal(conferma.resumeCursor, dati.cursor);
    assert.equal(conferma.cursor, aggiornata.cursor);
    assert.deepEqual(Array.from(conferma.episodes, video => video.url), ['/video/17']);
    const prossima = await istanza(null).getEpisodes(path, 11, conferma.resumeCursor);
    assert.equal(prossima.pagesDone, 12);
    assert.deepEqual(richieste, [17, 7]);
    // La lettura è monouso: una richiesta senza scheda non può riavvolgere il cursore.
    const ulteriore = await istanza(null).getEpisodes(path, 1, null);
    assert.equal(ulteriore.resumeCursor, undefined);
});

test('SimpCity 139: cache separata o scaduta non azzera il contatore di una discussione completa', async () => {
    const path = schedaDiscussione().path;
    const richieste = [];
    const crea = cursor => pagineSimpCity({ totale: 4, richieste, cursor });
    let dati = (await crea(null).getDetail(path)).episodePage;
    for (let p = 2; p <= 3; p++) dati = await crea(null).getEpisodes(path, p, dati.cursor);
    assert.equal(dati.hasNextPage, false);
    assert.equal(dati.pagesDone, 4);
    const scheda = (await crea(dati.cursor).getDetail(path)).episodePage;
    assert.equal(scheda.resumeCursor, dati.cursor);
    const esterna = await crea(null).getEpisodes(path, 1, null);
    assert.equal(esterna.resumeCursor, undefined);
    assert.equal(esterna.resumeCursor ?? dati.cursor, dati.cursor);
    assert.ok(esterna.episodes.length);
});

test('SimpCity 139: le novità dopo un aggiornamento si uniscono mantenendo i buchi e il cursore precedente', async () => {
    const richieste = [];
    const path = schedaDiscussione().path;
    const cache = ambienteApi4({ build: 139 }).cache;
    const crea = (totale, cursor) => pagineSimpCity({ totale, richieste, cursor, cache });
    const prima = (await crea(4, null).getDetail(path)).episodePage;
    const parziale = await crea(4, null).getEpisodes(path, 2, prima.cursor);
    const aggiorna = (await crea(6, parziale.cursor).getDetail(path)).episodePage;
    const dati = await crea(6, null).getEpisodes(path, 1, null);
    assert.equal(dati.pagesDone, 4);
    assert.equal(dati.pagesTotal, 6);
    assert.equal(dati.resumeCursor, aggiorna.resumeCursor);
    assert.deepEqual(richieste, [1, 4, 3, 4, 6]);
    const penultima = await crea(6, null).getEpisodes(path, 3, dati.resumeCursor);
    const ultima = await crea(6, null).getEpisodes(path, 4, penultima.cursor);
    assert.deepEqual(richieste.slice(-2), [5, 2]);
    assert.equal(ultima.hasNextPage, false);
    assert.equal(ultima.pagesDone, 6);
});


test("Stripchat: la scheda usa l'ID anche quando la ricerca per nome ha models nullo", async () => {
    const est = caricaApi4("stripchat");
    const calls = [];
    est.client.get = async url => {
        const path = new URL(url).pathname;
        calls.push(path);
        const data = path === "/api/front/models/96231" ? {
            username: "Prova", id: 96231, isLive: true, isOnline: true, status: "public",
            isBlocked: false, isApprovedModel: true, isDeleted: false,
        } : { models: null, totalCount: 0, fw: true };
        return { statusCode: 200, body: JSON.stringify(data) };
    };
    const scheda = await est.getDetail("/Prova#id=96231");
    assert.equal(scheda.status, 0);
    assert.deepEqual(calls, ["/api/front/models/96231"]);
    assert.equal(await est.frontByName("Altra", "96231"), null);
    assert.equal(await est.frontByName("Prova", ""), null);
    est.seen.prova._at -= 10000;
    est.client.get = async () => ({ statusCode: 200, body: JSON.stringify({
        username: "Prova", id: 96231, status: "private",
    }) });
    await assert.rejects(est.getVideoList(scheda.link), /privata/);
});

test('Stripchat 146 v2: una playlist principale non cancella le qualità già offerte', () => {
    const est = caricaApi4('stripchat', ambienteApi4({ build: 146 }));
    const base = 'https://video.example.org/12345/';
    const row = {
        id: 12345, username: 'Prova', status: 'public', isLive: true,
        hlsPlaylist: base + 'master.m3u8',
        stream: { urls: { '720p': base + '720.m3u8' } },
    };
    const first = est.withStream(row);
    assert.equal(first.stream.url, base + 'master.m3u8');
    assert.equal(first.stream.urls['720p'], base + '720.m3u8');
    assert.equal(est.watchable([first], 'girls').length, 1);
    assert.equal(est.watchable([{ ...first, status: 'private' }], 'girls').length, 0);
    assert.equal(est.watchable([{ ...first, isOnline: false }], 'girls').length, 0);
    assert.equal(est.hasStreamUrl({ urls: { image: base + 'foto.jpg' } }), false);
    assert.equal(est.hasStreamUrl({ urls: { '720p': 'http://video.example.org/prova.m3u8' } }), false);
    assert.equal(est.hasStreamUrl({ url: 'https://utente@video.example.org/prova.m3u8' }), false);
});

test('Stripchat 146 v2: qualità senza master, passaggio scheda-lettore e stato privato', async () => {
    const api = ambienteApi4({ build: 146 });
    const lista = caricaApi4('stripchat', api);
    const url = 'https://video.example.org/12345/720.m3u8';
    const stanza = {
        id: 12345, username: 'Prova', status: 'public', isLive: true,
        stream: { urls: { '720p': url } },
    };
    const righe = lista.watchable([stanza], 'girls');
    assert.equal(righe.length, 1);
    const scheda = lista.card(righe[0]);
    const lettore = caricaApi4('stripchat', api);
    let stato = 'public';
    lettore.model = async () => ({ ...stanza, status: stato, stream: { urls: {} } });
    const richieste = [];
    lettore.client.get = async target => {
        richieste.push(target);
        assert.equal(target, url);
        return { statusCode: 200, body: '#EXTM3U\n#EXTINF:3,\n12345_01.ts' };
    };
    const tracks = await lettore.getVideoList(scheda.link);
    assert.equal(tracks.length, 1);
    assert.equal(tracks[0].quality, '720p');
    assert.equal(tracks[0].url, url);
    stato = 'private';
    await assert.rejects(lettore.getVideoList(scheda.link), /privata/i);
    assert.deepEqual(richieste, [url]);
});

test("Stripchat: seleziona la variante pubblica migliore anche con righe intermedie", async () => {
    const est = caricaApi4("stripchat");
    const root = "https://video.example.invalid/12345/";
    const calls = [];
    est.card({ username: "Demo", id: 12345, status: "public", stream: { url: root + "master.m3u8" } });
    est.client.get = async url => {
        calls.push(url);
        const main = "#EXTM3U\n#EXT-X-STREAM-INF:RESOLUTION=360x480,BANDWIDTH=500\n480.m3u8\n" +
            "#EXT-X-STREAM-INF:RESOLUTION=1080x1920,BANDWIDTH=900\n\n#nota\n1920.m3u8";
        return { statusCode: 200, body: url.includes("master") ? main : "#EXTM3U\n#EXTINF:2,\n12345_001.mp4" };
    };
    const [prima] = await est.getVideoList("/Demo#id=12345");
    assert.equal(prima.url, root + "1920.m3u8");
    assert.equal(prima.quality, "1920p");
    assert.deepEqual(calls, [root + "master.m3u8", prima.url]);
    for (const row of ["#EXT-X-KEY:METHOD=AES-128", "#EXT-X-MOUFLON:URI", "#EXT-X-ENDLIST"]) {
        est.client.get = async () => ({ statusCode: 200, body: "#EXTM3U\n" + row + "\n#EXTINF:2,\n12345_001.mp4" });
        assert.equal(await est.playable(root + "live.m3u8", {}), false);
    }
});


test('SimpCity 140: immagini adiacenti, citazioni e sottocartelle senza letture anticipate', async () => {
    const est = forumConBuild(140);
    const chiamate = [];
    est.client.get = async url => {
        chiamate.push(url);
        return { statusCode: 200, body: JSON.stringify({ image: { medium_url: 'https://cdn.example/img.jpg' } }) };
    };
    const nodo = (href, text, img) => ({
        localName: 'a', className: 'link--external', text,
        outerHtml: `<a href="${href}">${text}</a>`, hasAttr: () => false,
        attr: k => k === 'href' ? href : '', select: () => [],
        selectFirst: () => img ? { attr: k => k === 'src' ? img : '' } : null,
    });
    const a = 'https://goonbox.cr/img/Im1', b = 'https://goonbox.cr/img/Im2';
    const cartella = 'https://gofile.io/d/Esempio';
    const archivio = 'https://filester.me/d/soloDati';
    const links = [nodo(a, a), nodo(b, b, 'https://cdn.example/b.jpg'), nodo(cartella, 'Cartella'),
        nodo(archivio, 'Files.ZIP'), nodo('https://turbo.cr/v/demo1', 'Video')];
    const quote = {
        localName: 'blockquote', className: 'bbCodeBlock--quote', hasAttr: () => false,
        outerHtml: '<blockquote>Testo iniziale Click to expand...</blockquote>',
        text: 'Testo iniziale Click to expand...', selectFirst: () => null, attr: () => '', select: () => [],
    };
    const corpo = {
        innerHtml: quote.outerHtml + links.map(l => '<span>' + l.outerHtml + '</span>').join(''),
        select(key) {
            if (key === 'iframe[src], a[href], video') return links;
            if (key.includes('[hidden]')) return [quote, ...links];
            return [];
        },
    };
    const post = {
        attr: k => k === 'id' ? 'js-post-44' : '',
        selectFirst: k => k === 'article.message-body .bbWrapper' ? corpo : null,
    };
    const doc = { select: () => [post] };
    const righe = est.chaptersFor(est.postVideos(doc, 4, ''), 'https://example.test/cover.jpg', true);
    const messaggio = est.forumPost(post, 4, 1);
    assert.deepEqual(Array.from(messaggio.blocks, b => b.type), ['quote', 'photo', 'photo', 'folder', 'link', 'video']);
    assert.equal(messaggio.quote.text, 'Testo iniziale');
    assert.equal(messaggio.blocks[2].thumbnailUrl, 'https://cdn.example/b.jpg');
    assert.equal(messaggio.blocks[3].url, cartella);
    assert.match(messaggio.blocks[4].title, /Archivio ZIP/);
    assert.equal(messaggio.episodes.length, 1);
    assert.equal(righe.length, 2);
    assert.equal(righe[0].kind, 'folder');
    assert.equal(righe[0].id, 'sc:Gofile:d:Esempio');
    assert.equal(righe[0].url, cartella);
    assert.equal(righe[1].name, 'Video 1 · Pagina 4 · Turbo');
    assert.equal(righe[1].thumbnailUrl, undefined);
    assert.equal(righe[1].id, messaggio.episodes[0].id);
    assert.equal(await est.getThumbnail(cartella), null);
    assert.equal(await est.getThumbnail('https://goonbox.cr.invalid/img/Im1'), null);
    assert.equal(await est.getThumbnail('https://goonbox.cr/img/../Im1'), null);
    assert.equal(est.player('https://gofile.io.example/d/Esempio'), null);
    assert.equal(est.player('https://gofile.io/d/Esempio/x'), null);
    assert.equal(forumConBuild(139).player(cartella), null);
    const testi = forumConBuild(139).forumBlocks({ innerHtml: a + b, select: () => [] }, new Map());
    assert.deepEqual(Array.from(testi, link => link.url), [a, b]);
    assert.equal(chiamate.length, 0);
    const doppia = await Promise.all([est.getThumbnail(a), est.getThumbnail(a)]);
    assert.deepEqual(doppia, ['https://cdn.example/img.jpg', 'https://cdn.example/img.jpg']);
    assert.equal(await est.getThumbnail(a), doppia[0]);
    assert.deepEqual(chiamate, ['https://goonbox.cr/api/images/Im1']);
});

test('SimpCity: Filester rifiuta un archivio anche da una riga già salvata', async () => {
    const est = forumConBuild(140);
    let chiamate = 0;
    est.external = async () => {
        chiamate++;
        return { success: true, file: 'raccolta.zip' };
    };
    const url = 'https://filester.me/d/Archivio';
    await assert.rejects(est.getVideoList(url), /Archivio ZIP.*non è un video/);
    await assert.rejects(est.getVideoList(url), /non è un video/);
    assert.equal(chiamate, 1);
    assert.equal(est.chaptersFor([{ player: est.player(url), timestamp: 123 }]).length, 0);
    assert.equal(est.attachmentLabel(est.player(url), 'Cartella zip con 10 filmati'), '');
    assert.equal(est.attachmentLabel(est.player(url), 'film.zip.mp4'), '');
});

test('SimpCity: le miniature risolte si riusano tra istanze senza memorizzare URL firmati', async () => {
    const cache = ambienteApi4({ build: 140 }).cache;
    const est = forumConBuild(140, new Map(), null, cache);
    const urls = ['https://turbo.cr/v/fileUno', 'https://turbo.cr/v/fileDue'];
    est.previewInfo = async p => ({ thumb: 'https://img.example/p.jpg' + (p.url.endsWith('Due') ? '?scade=123' : '') });
    for (const url of urls) assert.ok(await est.getThumbnail(url));
    const altro = forumConBuild(140, new Map(), null, cache);
    altro.previewInfo = async () => ({ thumb: 'https://img.example/nuova.jpg' });
    assert.equal(await altro.getThumbnail(urls[0]), 'https://img.example/p.jpg');
    assert.equal(await altro.getThumbnail(urls[1]), 'https://img.example/nuova.jpg');
});


test('145: solo il segnale del server identifica una verifica nei 4 cataloghi', () => {
    const pagina = '<head><title>Just a moment...</title></head><body>_cf_chl_opt</body>';
    for (const nome of ['livecamrips', 'iwara', 'stripchat', 'xchina']) {
        const est = caricaApi4(nome, ambienteApi4({ build: 145 }));
        for (const status of [200, 403, 503]) {
            for (const body of ['<title>Just a moment...</title>', pagina]) {
                const response = { body, headers: { server: 'cloudflare' } };
                assert.equal(est.browserCheck(response, status, ''), false, nome);
                assert.equal(est.browserCheck(response, status, 'Verifica Cloudflare richiesta'), false, nome);
            }
            const conferma = { body: '', headers: { 'Cf-Mitigated': ' Challenge ' } };
            assert.equal(est.browserCheck(conferma, status, ''), true, nome);
            assert.equal(est.browserCheck({ ...conferma, body: '{"results":[]}' }, status, ''), false, nome);
            assert.equal(est.browserCheck({ body: pagina, headers: { 'cf-mitigated': 'block' } }, status, ''), false, nome);
        }
    }
});

test('145: LiveCamRips conserva il codice HTTP senza richiedere una verifica per il solo HTML', async () => {
    const est = caricaApi4('livecamrips', ambienteApi4({ build: 145 }));
    let richieste = 0;
    for (const statusCode of [403, 503]) {
        est.client.get = async () => {
            richieste++;
            return { statusCode, body: '<title>Un attimo...</title>', headers: { server: 'cloudflare' } };
        };
        await assert.rejects(est.getPopular(1), errore => {
            assert.match(errore.message, new RegExp('HTTP ' + statusCode));
            assert.doesNotMatch(errore.message, /NEEDS_USER_VERIFICATION|verifica/i);
            return true;
        });
    }
    est.client.get = async () => {
        richieste++;
        return { statusCode: 403, body: '', headers: { 'cf-mitigated': 'challenge' } };
    };
    await assert.rejects(est.getPopular(1), /NEEDS_USER_VERIFICATION https:\/\/livecamrips\.to\/models /);
    assert.equal(richieste, 3);
});

test('141: i quattro elenchi distinguono dati, blocchi, errori temporanei e conferme', async () => {
    const controllo = { 'Cf-Mitigated': 'challenge' };
    const titolo = '<title>Just a moment...</title>';
    for (const nome of ['livecamrips', 'iwara', 'xchina', 'stripchat']) {
        const { est } = carica(nome);
        for (const body of [JSON.stringify({ descrizione: titolo }), { results: [] }]) {
            assert.equal(est.browserCheck({ body, headers: controllo }, 200), false, nome);
        }
        for (const status of [401, 404, 429, 451]) {
            assert.equal(est.browserCheck({ body: titolo, headers: controllo }, status), false, nome);
        }
        assert.equal(est.browserCheck({ body: '<title>Just a moment - Anteprima</title>' }, 200), false, nome);
        assert.equal(est.browserCheck({ body: '<html><body>' + titolo + '</body></html>' }, 200), false, nome);
        assert.equal(est.browserCheck({ body: '<title>Attention Required!</title>' }, 403), false, nome);
        assert.equal(est.browserCheck({ headers: controllo }, 403), true, nome);
        assert.equal(est.browserCheck({ body: titolo }, 503), true, nome);
    }
    const iwara = carica('iwara').est;
    iwara.client.get = async () => ({ statusCode: 200, headers: controllo, body: '{"count":0,"results":[]}' });
    assert.equal((await iwara.getPopular(1)).list.length, 0);
    const live = carica('livecamrips').est;
    live.client.get = async () => ({ statusCode: 200, body: '<title>Just a moment - Anteprima</title>' });
    assert.match(await live.request('https://livecamrips.to/models', {}, 'LiveCamRips'), /Anteprima/);
});

test('141: un solo avviso sulla fonte giusta, mai sul dominio esterno o sulla TV', async () => {
    for (const tv of [false, true]) {
        for (const nome of ['xchina', 'stripchat']) {
            const ctx = carica(nome, tv);
            const api = ambienteApi4({ build: 141 });
            ctx.mangayomi = { ...api, has: flag => flag === 'browserVerification' || api.has(flag) };
            const est = ctx.est;
            const get = address => nome === 'stripchat' ? est.checkedGet(address, {}) : est.read(address, {});
            let chiamate = 0;
            est.client.get = async () => {
                chiamate++;
                throw new Error('Verifica Cloudflare richiesta (HTTP 403).');
            };
            await assert.rejects(get(ctx.meta.baseUrl + '/'), err => {
                assert.equal(err.message.includes('NEEDS_USER_VERIFICATION'), !tv, nome);
                return /verifica/.test(err.message);
            });
            assert.equal(chiamate, 1);
            await assert.rejects(get('https://esempio.test/'), err => !err.message.includes('NEEDS_USER_VERIFICATION'));
            est.client.get = async () => ({ statusCode: 403, body: '<title>Attention Required!</title>' });
            await assert.rejects(get(ctx.meta.baseUrl + '/'), err => /403/.test(err.message) && !/NEEDS_USER_VERIFICATION/.test(err.message));
        }
    }
});


test('Stripchat: la scheda in una nuova istanza usa i metadati appena letti, non il lettore', async () => {
    const api = ambienteApi4({build:141});
    const prima = carica('stripchat');
    prima.mangayomi = api;
    const voce = prima.est.card({id:12345,username:'Prova',status:'public',viewersCount:7});
    const seconda = carica('stripchat');
    seconda.mangayomi = api;
    let chiamate = 0;
    seconda.est.client.get = async () => {
        chiamate++;
        return { statusCode:403, body:'Accesso negato' };
    };
    const scheda = await seconda.est.getDetail(voce.link);
    assert.match(scheda.description,/7 spettatori/);
    assert.equal(chiamate,0);
    assert.equal(seconda.est.recentCard({id:'12345',name:'Altra'}),null);
    await assert.rejects(seconda.est.getVideoList(voce.link), /403/);
    assert.equal(chiamate,1);
    api.cache.remove('card:12345');
    await assert.rejects(seconda.est.getDetail(voce.link), /403/);
});


test('SimpCity 141: anteprime di foto e album solo su richiesta, senza ricorsione', async () => {
  const est = forumConBuild(141);
  const album = 'https://filester.me/f/Raccolta';
  const photo = 'https://goonbox.cr/img/Test';
  const chiamate = [];
  est.client.get = async url => {
    chiamate.push(url);
    if (url === album) return { statusCode: 200, body: 'pagina iniziale' };
    return { statusCode: 200, body: JSON.stringify({ image: {
      medium_url: 'non valido', original_url: '//cdn.example/original.jpg',
    } }) };
  };
  est.albumGrid = (body, item) => {
    assert.equal(body, 'pagina iniziale');
    assert.equal(item.url, album);
    return { last: 7, files: [{ thumb: '' }, { thumb: 'https://cdn.example/album.jpg' }] };
  };
  const saved = { name: 'Filester', url: album, type: 'album', thumbnailUrl: 'https://cdn.example/front.jpg' };
  const blocks = est.forumBlocks({ innerHtml: '', select: () => [] }, new Map([['a',saved]]));
  assert.equal(blocks[0].thumbnailUrl, saved.thumbnailUrl);
  assert.equal(blocks[0].title, 'Album Filester');
  assert.equal(chiamate.length, 0);
  assert.equal(await forumConBuild(140).getThumbnail(album), null);
  assert.equal(await est.getThumbnail('https://filester.me.invalid/f/Test'), null);
  assert.deepEqual(await Promise.all([est.getThumbnail(album), est.getThumbnail(album)]),
    ['https://cdn.example/album.jpg', 'https://cdn.example/album.jpg']);
  assert.equal(await est.getThumbnail(photo), 'https://cdn.example/original.jpg');
  assert.deepEqual(chiamate, [album, 'https://goonbox.cr/api/images/Test']);
  assert.equal(Object.keys(est.getImageHeaders('https://cdn.example/img')).length, 0);
  est.client.get = async () => ({statusCode: 200, body: '{"is_deleted":true,"image":{"original_url":"/a.jpg"}}'});
  assert.equal(await est.getThumbnail(photo), null);
});

function socialConPagine({ build = 142, accesso = false, cursor = null, cache = null } = {}) {
    const est = forumConBuild(build, new Map(), cursor, cache, 'socialmediagirls');
    const richieste = [];
    const url = '/threads/prova.42/';
    est.thread = async (link, number) => {
        richieste.push(number);
        const media = 'https://media.example.org/archivio/film-' + number + '.mp4';
        const title = `Video 1 · Pagina ${number} · MP4`;
        const thumbnailUrl = 'https://media.example.org/' + number + '.jpg';
        const blocks = [{ type: 'video', episodeId: media, url: media, title, thumbnailUrl }];
        return {
            name: 'Discussione', signedIn: accesso, link, number, last: 5,
            posts: [{ id: String(number), author: 'Prova', blocks }],
            episodes: [{ kind: 'video', id: media, url: media, name: title, thumbnailUrl }],
        };
    };
    return { est, richieste, url };
}

test('SocialMediaGirls: pubblici prima e ultima, pagina letta in Discussione riusata in Video senza rete', async () => {
    const {est, richieste, url} = socialConPagine();
    const scheda = await est.getDetail(url);
    const primo = scheda.episodePage;
    assert.equal(primo.autoContinue, false);
    assert.equal(primo.pagesDone, 2);
    assert.equal(primo.pagesTotal, 5);
    assert.equal(primo.hasNextPage, true);
    assert.deepEqual(richieste, [1, 5]);
    assert.equal(scheda.imageUrl, 'https://media.example.org/5.jpg');
    assert.deepEqual(Array.from(primo.episodes, row => row.name), ['Video 1 · Pagina 5 · MP4', 'Video 1 · Pagina 1 · MP4']);
    const ultima = await est.getForumPosts(url, 1, null);
    assert.equal(ultima.page, 5);
    assert.equal(ultima.posts[0].blocks[0].episodeId, primo.episodes[0].id);
    assert.deepEqual(richieste, [1, 5]);
    const letta = await est.getForumPosts(url, 3, '3');
    const copiata = await est.getEpisodes(url, 2, primo.cursor);
    assert.equal(copiata.episodes[0].id, letta.posts[0].blocks[0].episodeId);
    assert.equal(copiata.pagesDone, 3);
    assert.deepEqual(richieste, [1, 5, 3]);
    const resto = await est.getEpisodes(url, 3, copiata.cursor);
    const fine = await est.getEpisodes(url, 4, resto.cursor);
    assert.deepEqual(richieste, [1, 5, 3, 4, 2]);
    assert.equal(fine.hasNextPage, false);
    assert.equal(fine.pagesDone, 5);
    assert.equal(fine.partial, false);
    assert.ok(!fine.cursor.includes('https://'));
});

test('SocialMediaGirls: ripresa utente, sessione scaduta e riapertura da ospite non saltano i messaggi', async () => {
    const utente = socialConPagine({ accesso: true });
    const prima = (await utente.est.getDetail(utente.url)).episodePage;
    assert.equal(prima.autoContinue, true);
    const seconda = await utente.est.getEpisodes(utente.url, 2, prima.cursor);
    assert.equal(seconda.pagesDone, 3);
    const riapri = socialConPagine({ accesso: true, cursor: seconda.cursor });
    assert.equal((await riapri.est.getDetail(utente.url)).episodePage.pagesDone, 3);
    assert.deepEqual(riapri.richieste, [5]);
    const scaduta = socialConPagine({cursor: seconda.cursor});
    await assert.rejects(scaduta.est.getEpisodes(utente.url, 3, seconda.cursor), /Accedi/);
    const limitata = (await scaduta.est.getDetail(utente.url)).episodePage;
    assert.equal(limitata.autoContinue, false);
    assert.equal(limitata.pagesDone, 1);
    assert.equal(JSON.parse(limitata.resumeCursor).guest, true);
    const nuovoAccesso = socialConPagine({ accesso: true, cursor: limitata.cursor });
    const aggiornata = (await nuovoAccesso.est.getDetail(utente.url)).episodePage;
    assert.equal(aggiornata.autoContinue, true);
    assert.equal(aggiornata.pagesDone, 1);
    const compatibile = socialConPagine({ build: 138 });
    const classica = await compatibile.est.getDetail(utente.url);
    assert.equal(classica.episodes.length, 1);
    assert.equal(classica.episodePage, undefined);
    assert.deepEqual(compatibile.richieste, [1]);
});

test('SocialMediaGirls: se la pagina successiva richiede accesso, non perdere la prima e non mascherare i 429', async () => {
    const {est, url} = socialConPagine();
    const leggi = est.thread;
    est.thread = async (link, n) => {
        if (n === 1) return leggi(link,n);
        return est.page(link + 'page-' + n);
    };
    est.client.get = async () => ({ statusCode: 401, body: '' });
    const detail = await est.getDetail(url);
    assert.match(detail.description, /Accedi/);
    assert.equal(detail.episodePage.episodes.length, 1);
    assert.equal(detail.episodePage.hasNextPage, false);
    assert.equal(detail.episodePage.partial, true);
    est.client.get = async () => ({ statusCode: 429, headers: { 'Retry-After': '2' } });
    await assert.rejects(est.getDetail(url), /limitato le richieste/);
});


test('SocialMediaGirls: i video visibili dopo un’etichetta non diventano testo, neanche sulla 138', () => {
    for (const build of [138, 143, 144]) {
        const est = forumConBuild(build, new Map(), null, null, 'socialmediagirls');
        const righe = new Map();
        let chiamateDom = 0;
        const messaggio = {
            innerHtml: 'Video:https://turbo.cr/embed/Esempio\nReplica:turbo.cr/v/Esempio\n' +
                'Secondo：https://filester.me/d/Secondo\nSolo testo: https://example.org/pagina',
            select() {
                chiamateDom++;
                return [];
            },
        };
        const blocchi = est.blocks(messaggio, righe, '', 8);
        const video = blocchi.filter(b => b.type === 'video');
        assert.equal(video.length, 2);
        assert.equal(righe.size, 2);
        assert.match(video[0].title, /^Video 1 · Pagina 8/);
        assert.match(video[1].title, /^Video 2 · Pagina 8/);
        assert.equal(chiamateDom, 0);
        assert.ok(blocchi.some(b => (b.text || '').includes('example.org/pagina')));
    }
});

test('SocialMediaGirls: file e album Bunkr con www, senza doppioni o lettura di pagine esterne', () => {
    const est = forumConBuild(146, new Map(), null, null, 'socialmediagirls');
    const righe = new Map();
    const messaggio = {
        innerHtml: 'https://www.bunkr.cr/v/ProvaVideo\n' +
            'https://bunkr.cr/f/ProvaVideo\n' +
            'https://www.bunkr.cr:443/a/ProvaAlbum\n' +
            'https://bunkr.cr/a/ProvaAlbum',
    };
    const blocchi = est.blocks(messaggio, righe, '', 1);
    assert.equal(righe.size, 2);
    assert.deepEqual(Array.from(righe.values(), row => row.id), [
        'https://bunkr.cr/f/ProvaVideo', 'folder:Bunkr:a:ProvaAlbum',
    ]);
    assert.equal(blocchi.filter(item => item.type === 'video').length, 1);
    assert.equal(blocchi.filter(item => item.type === 'folder').length, 0);
    assert.equal(blocchi.filter(item => item.type === 'text' && /Filmati nella scheda Video/.test(item.text)).length, 1);
    for (const url of [
        'https://www.bunkr.cr/i/Immagine',
        'https://www.bunkr.cr/f/Archivio.zip',
        'https://www.bunkr.cr/f/Foto.jpg',
        'https://www.bunkr.cr/a/ProvaAlbum?session=demo',
        'https://www.bunkr.cr:8443/f/ProvaVideo',
        'https://www.bunkr.cr@media.example.org/f/ProvaVideo',
        'https://www.bunkr.cr.example.org/f/ProvaVideo',
        'https://www.bunkr.example/f/ProvaVideo',
        'https://www.bunkr.cr/f/Prova%2FVideo',
        'https://www.bunkr.cr/f/%2e%2e',
    ]) {
        assert.equal(est.player(url), null, url);
    }
});

test('SocialMediaGirls 146 v2: zero righe nelle pagine lette non significa discussione vuota', async () => {
    const { est, url, richieste } = socialConPagine({ build: 146 });
    const leggi = est.thread;
    est.thread = async (link, number) => {
        const page = await leggi(link, number);
        if (number === 1 || number === 5) {
            page.episodes = [];
            page.posts[0].blocks = [{ type: 'link', url: 'https://example.org/pagina' }];
        }
        return page;
    };
    const scheda = await est.getDetail(url);
    assert.equal(scheda.episodePage.episodes.length, 0);
    assert.equal(scheda.episodePage.hasNextPage, true);
    assert.match(scheda.description, /pagine lette/i);
    assert.deepEqual(richieste, [1, 5]);
    const next = await est.getEpisodes(url, 2, scheda.episodePage.cursor);
    assert.equal(next.episodes.length, 1);
    assert.deepEqual(richieste, [1, 5, 4]);
});

test('SocialMediaGirls: nelle schede distingue il logo dal file e mantiene separata la conferma', () => {
    const est = forumConBuild(144, new Map(), null, null, 'socialmediagirls');
    function collegamento(href, text) {
        return {
            localName: 'a', className: '', text,
            attr: key => key === 'href' ? href : '', hasAttr: key => key === 'href',
            outerHtml: `<a href="${href}">${text}</a>`, selectFirst: () => null,
        };
    }
    function scheda(links) {
        const testo = links.map(a => a.outerHtml).join('');
        return {
            localName: 'div', className: 'bbCodeBlock--unfurl',
            hasAttr: () => false, attr: () => '', outerHtml: `<div class="bbCodeBlock--unfurl">${testo}</div>`,
            selectFirst: s => s === 'a[href]' ? links[0] : null,
            select: s => s === 'a[href]' ? links : [],
        };
    }
    const link = [collegamento('https://turbo.cr/', 'Logo'), collegamento('https://turbo.cr/embed/Test', 'Primo')];
    const secondo = collegamento('turbo.cr/v/Successivo', 'Secondo');
    const conferma = collegamento('/goto/link-confirmation/', 'https://turbo.cr/embed/DaConfermare');
    const esterno = collegamento('https://example.org/', 'Sito');
    const nascosto = collegamento('https://turbo.cr/embed/NonScelto', 'Altro');
    const prima = scheda(link);
    const altra = scheda([conferma, nascosto]);
    const terza = scheda([esterno, nascosto]);
    const dom = {
        innerHtml: prima.outerHtml + secondo.outerHtml + altra.outerHtml + terza.outerHtml,
        select: () => [prima, altra, terza, ...link, secondo, conferma, nascosto, esterno, nascosto],
    };
    const righe = new Map();
    const blocchi = est.blocks(dom, righe, '', 4);
    assert.deepEqual(Array.from(righe.values(), r => r.url), [
        'https://turbo.cr/embed/Test', 'https://turbo.cr/embed/Successivo',
    ]);
    assert.equal(blocchi.filter(b => b.type === 'link').length, 2);
    assert.ok(blocchi.some(b => b.type === 'link' && /conferma/.test(b.title)));
});

test('SocialMediaGirls: i collegamenti video non sono normali pagine; emoji, conferme e foto non diventano episodi', () => {
    const est = forumConBuild(143, new Map(), null, null, 'socialmediagirls');
    function nodo(tipo, attrs, text = '', immagine = null) {
        const tags = Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ');
        return {
            localName: tipo, className: attrs.class || '', text,
            attr: key => attrs[key] || '', hasAttr: key => key in attrs,
            outerHtml: `<${tipo} ${tags}>${text}</${tipo}>`,
            selectFirst: key => key === 'img' ? immagine : null,
        };
    }
    const miniatura = nodo('img', {src:'https://img.example.org/p.jpg',srcset:'https://img.example.org/g.jpg 2x'});
    const nodes = [
        nodo('img', { class: 'smilie smilie--emoji', alt: ':)', src: 'https://img.example.org/emoji.png' }),
        nodo('a', {href:'//turbo.cr/embed/Esempio'}, 'Guarda'),
        nodo('a', {href:'https://turbo.cr/d/Esempio'}, 'Secondo link', miniatura),
        nodo('a', {href:'https://gofile.io/d/Cartella'}, 'Cartella'),
        nodo('a', {href:'https://bunkr.pk/a/Demo'}, 'Raccolta'),
        nodo('a', {href:'/goto/link-confirmation'}, 'video.mp4'),
        nodo('a', {href:'https://media.example.org/img.png'}, 'Foto', miniatura),
    ];
    const html = nodes.map(element => element.outerHtml).join('') + '<br>turbo.cr/embed/Altro';
    const rows = new Map();
    const blocks = est.blocks({innerHtml: html, select: () => nodes}, rows, '1710000000000', 3);
    assert.equal(blocks.filter(b => b.type === 'video').length, 2);
    assert.equal(blocks.find(b => b.type === 'video').thumbnailUrl, 'https://img.example.org/g.jpg');
    assert.equal(blocks.filter(b => b.type === 'folder').length, 0);
    assert.equal(blocks.filter(b => b.type === 'text' && /Filmati nella scheda Video/.test(b.text)).length, 2);
    assert.equal(blocks.filter(b => b.type === 'photo').length, 1);
    assert.equal(blocks.filter(b => b.type === 'link').length, 1);
    assert.match(blocks.find(b => b.type === 'link').title, /conferma/);
    assert.deepEqual(Array.from(rows.values()).filter(r => r.kind === 'video').map(r => r.id), Array.from(blocks.filter(b => b.episodeId), b => b.episodeId));
});

for (const forum of ['socialmediagirls', 'simpcity']) {
    test(forum + ': file pubblici senza anteprime preventive, anche in TV', async () => {
        for (const tv of [false, true]) {
            const {est} = carica(forum, tv);
            for (const formato of ['mp4', 'webm', 'm4v']) {
                const url = 'https://media.example.org/archivio/film.' + formato;
                const [video] = await est.getVideoList(url);
                assert.equal(video.url, url);
                assert.equal(video.originalUrl, url);
                assert.deepEqual(Object.keys(video.headers), ['User-Agent']);
                assert.equal(await est.getThumbnail(url), null);
            }
            for (const link of ['http://media.example.org/f.mp4', 'https://localhost/f.mp4',
                'https://127.0.0.1/f.mp4', 'https://media.example.org/f.mp4?token=demo',
                'https://forums.socialmediagirls.com/goto/link-confirmation/f.mp4',
                'https://simpcity.cr/goto/link-confirmation/f.mp4', 'https://example.org/f.mp4.zip']) {
                assert.equal(est.directClip(link), null);
            }
        }
    });
    test(forum + ': ordine HLS, percorsi relativi, audio separato e rifiuto del sito', async () => {
        const {est} = carica(forum);
        const home = 'https://media.example.org/test/master.m3u8';
        const master = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=900,RESOLUTION=640x360\nsmall.m3u8\n' +
            '#EXT-X-STREAM-INF:BANDWIDTH=2100,RESOLUTION=1920x1080\n/main.m3u8';
        let risposta = {statusCode:200, body:master};
        est.client.get = async (url, headers) => {
            assert.equal(url, home);
            assert.deepEqual(Object.keys(headers), ['User-Agent']);
            return risposta;
        };
        const lista = await est.getVideoList(home);
        assert.deepEqual(Array.from(lista,v => v.quality), ['1080p', '360p']);
        assert.deepEqual(Array.from(lista,v => v.url), ['https://media.example.org/main.m3u8',
            'https://media.example.org/test/small.m3u8']);
        assert.ok(lista.every(v => v.originalUrl === home));
        risposta.body = master + '\n#EXT-X-MEDIA:TYPE=AUDIO,URI="music.m3u8"';
        assert.equal((await est.getVideoList(home))[0].url,home);
        risposta = {statusCode:403,body:'Accesso negato'};
        await assert.rejects(est.getVideoList(home), /HTTP 403/);
        risposta = {statusCode:200,body:'<html>Errore</html>'};
        await assert.rejects(est.getVideoList(home), /playlist/);
    });
}

// Nell'app selectFirst restituisce sempre un oggetto: se l'elemento non c'è, testo e
// attributi sono vuoti. Un documento finto che desse null nasconderebbe l'errore.
const elementoAssente = {
    text: "", outerHtml: "", innerHtml: "", getHref: "", getSrc: "",
    attr: () => "", hasAttr: () => false, select: () => [], selectFirst: () => elementoAssente,
};

function elementoApp(attributi = {}, testo = "", figli = {}) {
    return {
        text: testo, outerHtml: "<a>", getHref: attributi.href || "", getSrc: attributi.src || "",
        attr: nome => attributi[nome] || "", hasAttr: nome => nome in attributi,
        select: s => figli[s] || [], selectFirst: s => (figli[s] || [])[0] || elementoAssente,
    };
}

const documentoApp = figli => elementoApp({}, "", figli);

test("HentaiWorld: senza collegamento alla pagina dopo la ricerca finisce lì", () => {
    const est = caricaApi4("hentaiworld");
    const scheda = elementoApp({ href: "/hentai/prova-uno" }, "", {
        ".ar-title": [elementoApp({}, "Prova Uno")], img: [elementoApp({ src: "https://example.org/1.jpg" })],
    });
    const ultima = est.parseArchive(documentoApp({ "a.ar": [scheda] }));
    assert.equal(ultima.list.length, 1);
    assert.equal(ultima.hasNextPage, false);
    const altra = elementoApp({ href: "/archive?page=2" });
    assert.equal(est.parseArchive(documentoApp({ "a.ar": [scheda], 'a[rel="next"]': [altra] })).hasNextPage, true);
    assert.equal(est.parseArchive(documentoApp({ 'a[rel="next"]': [altra] })).hasNextPage, false);
});

test("HentaiWorld: la classifica Estremi si ferma all'ultima pagina e la pagina 2 usa il salvataggio", async () => {
    const memoria = new Map();
    const richieste = [];
    const avvia = () => {
        const motore = carica("hentaiworld", false, memoria);
        motore.mangayomi = ambienteApi4();
        // L'app scrive dopo un istante: chi non aspetta ritrova il valore vecchio.
        motore.SharedPreferences = class {
            get(k) { return memoria.get(k); }
            getString(k, d) { return memoria.get(k) ?? d; }
            async setString(k, v) {
                await new Promise(risolvi => setTimeout(risolvi, 5));
                memoria.set(k, v);
            }
        };
        motore.est.archive = async (params, pagina) => {
            richieste.push(params + "|" + pagina);
            const genere = params.match(/genre%5B%5D=([a-z-]+)/)[1];
            const list = Array.from({ length: 20 }, (_, i) => ({
                name: `${genere} ${pagina}-${i}`, imageUrl: "", link: `/hentai/${genere}-${pagina}-${i}`,
            }));
            return { list, hasNextPage: pagina < 2 };
        };
        return motore.est;
    };
    const prima = await avvia().extremeListing(1, "");
    assert.equal(prima.list.length, 20);
    assert.equal(richieste.length, 20, "10 generi da 2 pagine");
    const seconda = await avvia().extremeListing(2, "");
    assert.equal(seconda.list.length, 20);
    assert.equal(richieste.length, 20, "La pagina 2 non rilegge il sito");
});

test("HypnoTube: playlist con il titolo nel collegamento e fine elenco riconosciuta", () => {
    const est = caricaApi4("hypnotube");
    const playlist = elementoApp({}, "", {
        'a[href*="/playlist/"]': [elementoApp({ href: "https://hypnotube.com/playlist/7/prova/", title: "Prova" })],
        img: [elementoApp({ src: "https://example.org/7.jpg" })],
    });
    const video = elementoApp({}, "", {
        'a[href*="/video/"]': [elementoApp({ href: "https://hypnotube.com/video/prova-1.html", title: "Video" })],
        "span.time": [elementoApp({}, "12:30")],
    });
    // Le altre pagine compaiono anche sull'ultima: conta solo «Next».
    const numeri = { 'a[href*="page"]': [elementoApp({ href: "/playlists/page1.html" })] };
    const raccolte = est.parsePlaylists(documentoApp({ "div.playlist-item": [playlist], ...numeri }));
    assert.deepEqual(Array.from(raccolte.list, v => v.name), ["Prova"]);
    assert.equal(raccolte.hasNextPage, false);
    assert.equal(est.parseList(documentoApp({ "div.item-col": [video], ...numeri })).hasNextPage, false);
    const avanti = { 'a[rel="next"]': [elementoApp({ href: "/most-viewed/page2.html" })] };
    assert.equal(est.parseList(documentoApp({ "div.item-col": [video], ...avanti })).hasNextPage, true);
    assert.equal(est.parsePlaylists(documentoApp({ "div.playlist-item": [playlist], ...avanti })).hasNextPage, true);
});

test("HypnoTube: la ricerca respinta si ripete e le pagine dopo continuano la stessa", async () => {
    const api = ambienteApi4();
    const richieste = [];
    let rifiuti = 1;
    const avvia = () => {
        const motore = carica("hypnotube");
        motore.mangayomi = api;
        motore.Document = class {
            constructor(html) { Object.assign(this, documentoApp(JSON.parse(html.slice(html.indexOf("{"))))); }
        };
        const pagina = numero => "pagina" + JSON.stringify({}) + numero;
        const est = motore.est;
        est.sleep = async ms => { richieste.push("attesa"); assert.ok(ms > 0 && ms <= 21000); };
        est.ensureSession = async () => {};
        est.searchResults = html => ({ html });
        est.client.post = async url => {
            richieste.push("POST " + new URL(url).pathname);
            return { statusCode: 303, headers: { location: "https://hypnotube.com/search/videos/prova/" }, body: "" };
        };
        est.client.get = async url => {
            richieste.push("GET " + new URL(url).pathname);
            if (rifiuti-- > 0) return { statusCode: 200, body: "Please wait 2 second(s) before your next search." };
            return { statusCode: 200, body: pagina(url) };
        };
        return est;
    };
    await avvia().loadSearch("prova", "videos", 1, false, "");
    assert.equal(richieste.filter(r => r === "POST /search").length, 2, "La ricerca rifiutata va inviata di nuovo");
    richieste.length = 0;
    const seconda = await avvia().loadSearch("prova", "videos", 2, false, "");
    assert.match(seconda.html, /page2\.html/);
    assert.deepEqual(richieste.filter(r => r !== "attesa"), ["GET /search/videos/prova/page2.html"]);
});

test("HypnoTube: con la sessione scaduta la pagina 2 rifà la ricerca", async () => {
    const api = ambienteApi4();
    const richieste = [];
    const est = caricaApi4("hypnotube", api);
    est.memory("search:videos|prova", JSON.stringify({ path: "/search/videos/prova/", session: "vecchia" }));
    est.sleep = async () => {};
    est.ensureSession = async () => {};
    est.searchResults = html => ({ html });
    est.client.post = async () => {
        richieste.push("POST");
        return { statusCode: 303, headers: { location: "/search/videos/prova/" }, body: "" };
    };
    est.client.get = async url => {
        richieste.push(new URL(url).pathname);
        if (richieste.length === 1) return { statusCode: 404, body: "" };
        return { statusCode: 200, body: "elenco" };
    };
    const pagina = await est.loadSearch("prova", "videos", 2, false, "");
    assert.equal(pagina.html, "elenco");
    assert.deepEqual(richieste, [
        "/search/videos/prova/page2.html", "POST", "/search/videos/prova/", "/search/videos/prova/page2.html",
    ]);
});

test("LiveCamRips: una ricerca senza profili è un elenco vuoto, non un errore", async () => {
    const est = caricaApi4("livecamrips");
    est.page = async () => documentoApp({ h1: [elementoApp({}, "Search")] });
    const esito = await est.search("nessuno", 1, []);
    assert.equal(esito.list.length, 0);
    assert.equal(esito.hasNextPage, false);
});

test("Stripchat: la diretta usa il servizio partner, non l'annuncio indicato dalla home", async () => {
    const annuncio = "https://edge-hls.example.net/hls/12345/master/12345_240p.m3u8";
    const diretta = "https://edge-hls.example.org/hls/12345/master/12345_480p.m3u8";
    const stanza = () => ({ id: 12345, username: "Prova", status: "public", isLive: true, hlsPlaylist: annuncio });
    let partner = [{ id: 12345, username: "Prova", status: "public", stream: { url: diretta, urls: { "480p": diretta, original: diretta } } }];
    const richieste = [];
    const avvia = () => {
        const est = caricaApi4("stripchat");
        est.model = async () => stanza();
        est.presetInfo = async () => [];
        est.client.get = async url => {
            richieste.push(url);
            if (url.startsWith("https://go.stripchat.com/")) {
                const query = new URL(url).searchParams;
                assert.equal(query.get("modelsList"), "Prova");
                assert.equal(query.get("strict"), "1");
                return { statusCode: 200, body: JSON.stringify({ models: partner }) };
            }
            if (url === annuncio) return { statusCode: 200, url: "https://edge.example.net/cpa/v4/stream.m3u8", body: "#EXTM3U\n#EXTINF:3,\nspot.ts" };
            return { statusCode: 200, body: "#EXTM3U\n#EXTINF:3,\n12345_01.ts" };
        };
        return est;
    };
    const video = await avvia().getVideoList("/Prova#id=12345");
    assert.deepEqual(Array.from(video, v => v.url), [diretta]);
    assert.ok(!richieste.includes(annuncio));
    // Una stanza diversa con lo stesso nome non va mai usata.
    partner = [{ ...partner[0], id: 99999 }];
    await assert.rejects(avvia().getVideoList("/Prova#id=12345"), /annuncio/);
});

test("Stripchat: negli elenchi della home restano le stanze che si aprono", async () => {
    const est = caricaApi4("stripchat");
    const nomi = ["Uno", "Due", "Tre"];
    const home = () => nomi.map((username, i) => ({
        id: 101 + i, username, status: "public", isLive: true, gender: "female",
        hlsPlaylist: `https://edge.example.net/${101 + i}.m3u8`,
    }));
    let risposta = { models: [101, 103].map((id, i) => ({
        id, username: nomi[i * 2], status: "public", stream: { url: `https://edge.example.org/${id}.m3u8` },
    })) };
    est.client.get = async url => {
        assert.equal(new URL(url).searchParams.get("modelsList"), "Uno,Due,Tre");
        return { statusCode: risposta ? 200 : 500, body: JSON.stringify(risposta) };
    };
    const aperte = await est.openable(home());
    assert.deepEqual(Array.from(aperte, m => m.id), [101, 103]);
    assert.equal(aperte[0].stream.url, "https://edge.example.org/101.m3u8");
    // Se il servizio non risponde l'elenco resta quello della home.
    risposta = null;
    assert.equal((await est.openable(home())).length, 3);
    const foto = "https://static.example.org/avatar.jpg";
    assert.equal(est.thumb({ id: 5, avatarUrl: foto }), foto);
    assert.match(est.thumb({ id: 5, avatarUrl: foto, snapshotTimestamp: 1700000000 }), /\/thumbs\/1700000000\/5$/);
});

test("PMVHaven: il preset con più gruppi legge solo le pagine che servono", async () => {
    const est = caricaApi4("pmvhaven");
    const richieste = [];
    est.api = async path => {
        const query = new URL("https://pmvhaven.com" + path).searchParams;
        const gruppo = query.get("tags"), pagina = Number(query.get("page"));
        richieste.push(gruppo + "|" + pagina);
        const data = Array.from({ length: 32 }, (_, i) => ({
            // Ogni gruppo arriva già ordinato; il primo video è in tutti i gruppi.
            _id: i || pagina > 1 ? `${gruppo}-${pagina}-${i}` : "comune", title: `${gruppo} ${pagina} ${i}`,
            views: 10000 - ((pagina - 1) * 32 + i) * 10 - gruppo.length,
        }));
        return { data, pagination: { hasNext: pagina < 9, totalPages: 9 } };
    };
    const gruppi = ["a,b", "a,c", "a,d"], ordine = { sort: "-views", random: false };
    const prima = await est.anyOfGroups(gruppi, [], ordine, 0, 1, false);
    assert.equal(prima.list.length, 32);
    assert.equal(richieste.length, 3);
    richieste.length = 0;
    const seconda = await est.anyOfGroups(gruppi, [], ordine, 0, 2, false);
    assert.equal(richieste.length, 6);
    const viste = new Set(Array.from(prima.list, v => v.link));
    assert.ok(seconda.list.every(v => !viste.has(v.link)), "La pagina 2 non ripete la 1");
    assert.equal(viste.size, 32);
    est.api = async () => { throw new Error("PMVHaven: troppe richieste (HTTP 429). Riprova più tardi."); };
    await assert.rejects(est.anyOfGroups(gruppi, [], ordine, 0, 1, false), /429/);
});

test("PMVHaven: l'elenco Asiatiche si conserva e riprende le ricerche respinte", async () => {
    const memoria = new Map();
    let limite = 20;
    const richieste = [];
    const avvia = () => {
        const est = caricaApi4("pmvhaven", ambienteApi4(), memoria);
        est.api = async path => {
            const parola = new URL("https://pmvhaven.com" + path).searchParams.get("q");
            richieste.push(parola);
            if (richieste.length > limite) {
                const errore = new Error("PMVHaven: troppe richieste (HTTP 429).");
                errore.status = 429;
                throw errore;
            }
            return { data: [{ _id: "v" + parola, title: "美 " + parola, thumbnailUrl: "https://example.org/a.jpg" }], pagination: {} };
        };
        return est;
    };
    const prima = await avvia().cjkVideos("all", [], null, "recent", 0, 1, false, "");
    assert.equal(prima.list.length, 20);
    const fatte = richieste.length;
    await avvia().cjkVideos("zh", [], null, "recent", 0, 2, false, "");
    await avvia().cjkVideos("ja", [], null, "recent", 0, 1, false, "");
    assert.equal(richieste.length, fatte, "Le altre viste usano l'elenco salvato");
    // Dopo un minuto riprende da dove il sito si era fermato, dodici per volta.
    const salvato = JSON.parse(memoria.get("pmvhaven_asiatiche"));
    memoria.set("pmvhaven_asiatiche", JSON.stringify({ ...salvato, at: salvato.at - 61000 }));
    limite = 1000;
    await avvia().cjkVideos("all", [], null, "recent", 0, 1, false, "");
    assert.equal(richieste.length, fatte + 12);
    assert.equal(JSON.parse(memoria.get("pmvhaven_asiatiche")).rows.length, 32);
    // L'ordine casuale è lo stesso per tutte le pagine della stessa apertura.
    const uno = await avvia().cjkVideos("all", [], null, "random", 0, 1, false, "");
    const due = await avvia().cjkVideos("all", [], null, "random", 0, 1, false, "");
    assert.equal(uno.list.length, 32);
    assert.equal(new Set(Array.from(due.list, v => v.link)).size, 32);
    const est = avvia();
    const righe = [1, 2, 3, 4, 5, 6, 7, 8];
    assert.deepEqual(est.cjkShuffle(righe, 77), est.cjkShuffle(righe, 77));
});

test("Link universale: più siti letti insieme non si cancellano le pagine successive", async () => {
    const memoria = new Map();
    const avvia = () => {
        const motore = carica("linkuniversale", false, memoria);
        motore.mangayomi = ambienteApi4();
        const lento = class {
            get(k) { return memoria.get(k); }
            getString(k, d) { return memoria.get(k) ?? d; }
            async setString(k, v) {
                await new Promise(risolvi => setTimeout(risolvi, 5));
                memoria.set(k, v);
            }
        };
        motore.est.prefs = new lento();
        return motore.est;
    };
    const est = avvia();
    await Promise.all(["a", "b", "c"].map(async sito => {
        await new Promise(risolvi => setTimeout(risolvi, 1));
        await est.rememberNext(`https://${sito}.example/#2`, `https://${sito}.example/2`);
    }));
    const dopo = avvia();
    for (const sito of ["a", "b", "c"]) assert.equal(dopo.nextPages()[`https://${sito}.example/#2`], `https://${sito}.example/2`);
});

test("Link universale: le qualità non comprendono le anteprime di altri video", () => {
    const est = caricaApi4("linkuniversale");
    const base = "https://cdn.example.com/videos/202612/";
    const mio = base + "18/73209375/1080P_73209375.mp4/master.m3u8";
    const url = [mio, base + "18/73209375/240P_73209375.mp4", base + "11/72423085/360P_72423085_fb.mp4",
        "https://altro.example.org/videos/11/72423085/360P.mp4", "https://cdn.example.com/diretto.mp4"];
    const tenuti = est.onlyThisVideo(url.map(u => ({ url: u })));
    assert.deepEqual(Array.from(tenuti, v => v.url), [url[0], url[1], url[3], url[4]]);
    const senzaNumero = [{ url: "https://cdn.example.com/a.mp4" }, { url: url[2] }];
    assert.equal(est.onlyThisVideo(senzaNumero).length, 2);
    assert.equal(est.onlyThisVideo([]).length, 0);
});

test("JAV Guru: pagina e lettore dichiarano la stessa lingua e un server lento non blocca gli altri", async () => {
    const est = caricaApi4("javguru");
    assert.equal(est.headers("https://jav.guru/")["Accept-Language"], est.playerHeaders("https://maxstream.org/")["Accept-Language"]);
    const attesa = (valore, ms) => new Promise(risolvi => setTimeout(() => risolvi(valore), ms));
    const motore = carica("javguru");
    motore.setTimeout = setTimeout;
    motore.clearTimeout = clearTimeout;
    const inizio = Date.now();
    const esito = await motore.est.firstReady([attesa([], 1), attesa(["pronto"], 10), attesa(["lento"], 4000), Promise.reject(new Error("502"))], 60);
    assert.ok(Date.now() - inizio < 1500);
    assert.deepEqual(Array.from(esito.flat()), ["pronto"]);
    assert.equal((await motore.est.firstReady([], 10)).length, 0);
    assert.equal((await motore.est.firstReady([Promise.reject(new Error("502"))], 10)).flat().length, 0);
});

test("Rule34Video: elenco degli utenti con foto e personaggi con immagine", async () => {
    const motore = carica("rule34video");
    const { est } = motore;
    const utente = (id, nome) => `<div class="cp-pr"><span class="cp-av"><img src="https://rule34video.com/contents/avatars/1/${id}.png" alt=""></span>` +
        `<div class="cp-pr__b"><a class="cp-pr__n" href="/members/${id}/">${nome}</a></div></div>`;
    const richieste = [];
    est.getHtml = async url => {
        richieste.push(url);
        return { body: utente(7, "Autore") + utente(8, "Altra") + '<a href="/members/?view=all&amp;page=3">3</a>' };
    };
    const pagina = await est.directory("member", 2);
    assert.match(richieste[0], /\/members\/\?view=all&sort=subscribers&page=2$/);
    assert.deepEqual(Array.from(pagina.list, v => v.name), ["Autore", "Altra"]);
    assert.equal(pagina.list[0].imageUrl, "https://rule34video.com/contents/avatars/1/7.png");
    assert.equal(pagina.hasNextPage, true);
    const righe = motore.parseCharacters(
        '<a href="/tags/prima-serie/" class="cs-top"><img src="https://rule34video.com/foto.jpg"><b class="cs-top__n">Prima</b><span>7.6M views</span></a>' +
        '<ol><li><a href="/tags/seconda-serie/" class="cs-nm">Seconda</a></li></ol>');
    assert.deepEqual(Array.from(righe, v => [v.name, v.img]), [["Prima", "https://rule34video.com/foto.jpg"], ["Seconda", ""]]);
});

test("NoodleMagazine e Pervertium: una ricerca vuota non mostra consigli, la scheda ha durata e tag", async () => {
    const noodle = caricaApi4("noodlemagazine");
    const voce = '<div class="item"><a href="/watch/-1_2"><img data-src="https://example.org/a.jpg" alt="Consigliato"></a></div>';
    assert.equal(noodle.cards('<span data-i18n="nothing_found">Nothing Found</span>' + voce).list.length, 0);
    assert.equal(noodle.cards(voce).list.length, 1);
    noodle.fetchText = async () => '<meta property="og:title" content="Prova"><meta property="video:duration" content="3737"/>' +
        '<meta property="video:tag" content="uno, due, uno"><div class="meta"><span>6.05M <span data-i18n="views">views</span></span></div>';
    const scheda = await noodle.getDetail("/watch/-1_2");
    assert.equal(scheda.chapters[0].duration, "1:02:17");
    assert.equal(scheda.description, "6.05M visualizzazioni");
    assert.deepEqual(Array.from(scheda.genre), ["uno", "due"]);
    const perv = caricaApi4("pervertium");
    const riga = '<div class="item  "><a href="https://www.pervertium.com/videos/5/prova/" title="Prova"><img data-original="https://example.org/a.jpg"></a></div>';
    const vuoto = '<div id="list_videos_videos_list_search_result_items"> <div class="empty-content">There is no data in this list.</div></div>';
    assert.equal(perv.cards(vuoto + riga).list.length, 0);
    assert.equal(perv.cards(riga).list.length, 1);
    perv.fetchText = async () => "<h1>Prova</h1> video_categories: 'Uno', video_tags: 'due, tre'" +
        '<i class="icon-time"></i> <em>2:01:51</em> <i class="icon-view"></i> <em>1.4M</em> <span class="voters" data-x="">81%</span>';
    const altra = await perv.getDetail("https://www.pervertium.com/videos/5/prova/");
    assert.equal(altra.chapters[0].duration, "2:01:51");
    assert.equal(altra.description, "Voto 81% · 1.4M visualizzazioni");
    assert.deepEqual(Array.from(altra.genre), ["Uno", "due", "tre"]);
});

test("Asian: i siti si leggono insieme e restano nello stesso ordine", async () => {
    const est = caricaApi4("asian");
    let attivi = 0, massimo = 0;
    const riga = nome => ({ list: [{ name: nome, link: "https://example.org/" + nome, imageUrl: "" }], hasNextPage: false });
    const lento = (nome, ms) => async () => {
        massimo = Math.max(massimo, ++attivi);
        await new Promise(risolvi => setTimeout(risolvi, ms));
        attivi--;
        if (nome === "korz") throw new Error("Korz: prova");
        return riga(nome);
    };
    est.directList = async site => lento(site.key, site.key === "kbj" ? 30 : 5)();
    est.korzList = lento("korz", 1);
    est.sifangList = lento("sifang", 1);
    est.italianNames = async () => {};
    est.catalogCard = (site, item) => ({ ...item });
    const pagina = await est.browse(1, "", "", true, "");
    assert.ok(massimo >= 3, "Le letture devono sovrapporsi");
    assert.deepEqual(Array.from(pagina.list, v => v.name), ["kbj", "cams", "sifang"]);
});

test("PandaTV: aprendo il video si riusa il canale già letto, non lo stato della diretta", async () => {
    const api = ambienteApi4();
    const richieste = [];
    const avvia = () => {
        const est = caricaApi4("pandatv", api);
        est.apiPost = async path => {
            richieste.push(path);
            return path === "/v1/member/bj"
                ? { result: true, bjInfo: { idx: 42, nick: "Prova", thumbUrl: "https://example.org/a.jpg" } }
                : { result: true, media: { isLive: true, title: "Prova" } };
        };
        return est;
    };
    await avvia().loadRoom("prova");
    const stanza = await avvia().loadRoom("prova");
    assert.equal(stanza.info.nick, "Prova");
    assert.deepEqual(richieste, ["/v1/member/bj", "/v1/live/play", "/v1/live/play"]);
});

test("JAV Guru: un server che dà solo un indirizzo morto non fa scartare quello buono più lento", async () => {
    const motore = carica("javguru");
    motore.setTimeout = (funzione, ms) => setTimeout(funzione, ms / 50);
    motore.clearTimeout = clearTimeout;
    const { est } = motore;
    const richieste = [];
    est.client.get = async url => {
        richieste.push(url);
        const pagina = { "https://jav.guru/1/prova/": ["rapido", "lento"].map(n => `<iframe src="https://${n}.example/embed"></iframe>`).join("") };
        if (pagina[url]) return { statusCode: 200, body: "<h1>Prova</h1>" + pagina[url] };
        const nome = new URL(url).hostname.split(".")[0];
        if (url.endsWith("/embed")) {
            // 120 ms qui valgono sei secondi: oltre la tolleranza di due secondi e mezzo.
            if (nome === "lento") await new Promise(risolvi => setTimeout(risolvi, 120));
            return { statusCode: 200, body: `<source src="https://${nome}.example/hls/master.m3u8">` };
        }
        return nome === "lento"
            ? { statusCode: 200, body: "#EXTM3U\n#EXT-X-STREAM-INF:RESOLUTION=1280x720\n720.m3u8" }
            : { statusCode: 502, body: "" };
    };
    const video = await est.getVideoList("/1/prova/");
    assert.equal(video[0].url, "https://lento.example/hls/720.m3u8");
    assert.equal(richieste.filter(url => url.endsWith("master.m3u8")).length, 2);
});

test("LiveCamRips: Vidara può cambiare dominio dei file, ma le qualità restano sullo stesso", async () => {
    const est = caricaApi4("livecamrips");
    const player = est.vidaraPlayer("https://vidara.to/abc123");
    assert.equal(player.filecode, "abc123");
    const nuovo = "https://89x.cdn-nuovo.live/hls2/abc123/master.m3u8?token=1";
    let risposta = { streaming_url: nuovo };
    est.request = async () => JSON.stringify(risposta);
    assert.equal(await est.vidaraSource("https://vidara.to/abc123", player), nuovo);
    assert.equal(est.mediaUrl("720/index.m3u8", player, nuovo), "https://89x.cdn-nuovo.live/hls2/abc123/720/index.m3u8");
    assert.equal(est.mediaUrl("https://12y.cdn-nuovo.live/a.m3u8", player, nuovo), "https://12y.cdn-nuovo.live/a.m3u8");
    assert.equal(est.mediaUrl("https://altrove.example/a.m3u8", player, nuovo), "");
    for (const streaming_url of ["http://89x.cdn-nuovo.live/master.m3u8", "https://router.local/master.m3u8", "https://192.168.1.1/master.m3u8", "https://cdn.example/pagina.html", null]) {
        risposta = { streaming_url };
        assert.equal(await est.vidaraSource("https://vidara.to/abc123", est.vidaraPlayer("https://vidara.to/abc123")), "", String(streaming_url));
    }
});

test("Link universale: indirizzi KVS riordinati, pagine di accesso e riquadri pubblicitari ignorati", async () => {
    const motore = carica("linkuniversale");
    const { est, kvsFile } = motore;
    const mescolato = "function/0/https://video.example/get_file/7/0123456789abcdefghijklmnopqrstuv9f8e7d6c5b/12000/12345/12345_720p.mp4/?br=900";
    const vero = "https://video.example/get_file/7/9hj4il73stuvb06mokp1a82rdfgqc5en9f8e7d6c5b/12000/12345/12345_720p.mp4/?br=900";
    assert.equal(kvsFile(mescolato, "$518203746912853"), vero);
    // Senza il codice della pagina, o se l'indirizzo è già in chiaro, resta com'è.
    assert.equal(kvsFile(mescolato, ""), mescolato.replace("function/0/", ""));
    assert.equal(kvsFile(vero, "$518203746912853"), vero);

    const pagina = "https://tubo.example/video/12345/prova/";
    const html = `<script>var flashvars = { license_code: '$518203746912853', video_url: '${mescolato}', video_url_text: '720p',
        video_alt_url: 'https://tubo.example/?login', video_alt_url_text: '1080p' };</script>
        <iframe src="https://tubo.example/get_file/1/anteprima.mp4/"></iframe><iframe src="https://annunci.example/riquadro?zone=12"></iframe>
        <iframe src="https://lettore.example/embed/5"></iframe>`;
    assert.deepEqual(Array.from(est.directCandidates(html, pagina), v => [v.url, v.quality]).filter(v => v[0] !== "https://tubo.example/get_file/1/anteprima.mp4/"), [[vero, 720]]);
    const aperti = [];
    est.videosFromFrame = async indirizzo => {
        aperti.push(indirizzo);
        return [];
    };
    const video = await est.videosFromHtml(html, pagina, 0);
    assert.ok(video.some(v => v.url === vero) && !video.some(v => /login/.test(v.url)));
    assert.deepEqual(aperti, ["https://lettore.example/embed/5"]);
});

test("Link universale: le intestazioni restano leggibili dai server", () => {
    const { est } = carica("linkuniversale");
    assert.equal(est.headers("https://example.org/città/動画/").Referer, "https://example.org/citt%C3%A0/%E5%8B%95%E7%94%BB/");
    assert.equal(est.headers("https://example.org/gi%C3%A0/?a=1").Referer, "https://example.org/gi%C3%A0/?a=1");
    const x = est.video("https://video.twimg.com/ext_tw_video/1/pu/vid/720x1280/a.mp4", "X", 720, "https://example.org/post");
    assert.equal(x.headers.Referer, undefined);
    assert.equal(est.video("https://cdn.example.org/a.mp4", "Sito", 720, "https://example.org/post").headers.Referer, "https://example.org/post");
});

test("Link universale: una home di sole categorie apre i più visti e le pagine dopo non ripetono le schede", async () => {
    const memoria = new Map();
    for (const condivisa of [false, true]) {
        const motore = carica("linkuniversale");
        if (condivisa) motore.mangayomi = {
            has: nome => nome === "cache",
            cache: { get: k => memoria.get(k) ?? null, set: (k, v) => { memoria.set(k, String(v)); } },
        };
        const { est } = motore;
        const sito = "https://tubo.example";
        est.siteFromFilters = () => sito;
        const scheda = link => ({ name: "Scheda", imageUrl: "", link: sito + link });
        est.listing = async indirizzo => ({
            list: indirizzo === sito + "/" ? [scheda("/categories/amatoriali/")] : [scheda("/video/1/uno")], hasNextPage: false,
        });
        est.siteSection = async (s, tipo) => est.listing(s + "/" + tipo);
        assert.deepEqual(Array.from((await est.search("", 1, [])).list, v => v.link.split("#")[0]), [sito + "/video/1/uno"]);

        const pagine = { 1: ["/video/1/a", "/video/2/b"], 2: ["/video/1/a", "/video/3/c"], 3: ["/video/1/a", "/video/3/c", "/video/4/d"] };
        const leggi = (elenco, pagina) => Array.from(est.onlyNew(elenco, pagina, pagine[pagina].map(scheda)), v => v.link.split("/")[4]);
        assert.deepEqual([1, 2, 3].map(n => leggi("recenti", n)), [["1", "2"], ["3"], ["4"]]);
        // Una pagina richiesta di nuovo non si svuota, un altro elenco riparte da zero, la prima pagina azzera.
        assert.deepEqual(leggi("recenti", 2), ["3"]);
        assert.deepEqual(leggi("altro", 2), ["1", "3"]);
        assert.deepEqual(leggi("recenti", 1), ["1", "2"]);
    }
});

test("Rule34TV: la pagina 2 dei recenti non ripete i video della prima", async () => {
    const scheda = n => `<article class="post-card"><a href="https://rule34tv.com/video/video-${n}"><img class="post-card__image" src="https://cdn.example/${n}.jpg"></a>
        <h3 class="post-card__title"><a href="https://rule34tv.com/video/video-${n}">Video ${n}</a></h3></article>`;
    const pagina = (da, a) => Array.from({ length: a - da + 1 }, (_, i) => scheda(da + i)).join("") + `<a class="pagination-next" href="?page=9">`;
    const { est } = carica("rule34tv");
    est.client.get = async url => ({ statusCode: 200, body: /page=2/.test(url) ? pagina(3, 7) : pagina(1, 5) });
    const numeri = async n => Array.from((await est.getLatestUpdates(n)).list, v => Number(v.link.split("-").pop()));
    assert.deepEqual(await numeri(1), [1, 2, 3, 4, 5]);
    assert.deepEqual(await numeri(2), [6, 7]);
    assert.deepEqual(await numeri(2), [6, 7]);
    assert.deepEqual(await numeri(1), [1, 2, 3, 4, 5]);
});

test("Link universale: la prima ricerca senza risultati non guasta le successive", async () => {
    const memoria = new Map();
    const sito = "https://tubo.example";
    const schede = (titolo, da) => Array.from({ length: 12 }, (_, i) => {
        const nome = `${titolo} ${da + i}`;
        return `<a href="/video/${da + i}/${nome.replace(/ /g, "-")}" title="${nome}"><img src="https://cdn.example/${da + i}.jpg"></a>`;
    }).join("");
    let aperture = 0, ricerca = "/video/search?search=";
    const richieste = [];
    const avvia = () => {
        const { est } = carica("linkuniversale", false, memoria);
        est.siteFromFilters = () => sito;
        est.client.get = async url => {
            const percorso = url.slice(sito.length);
            richieste.push(percorso);
            // Come Pornhub: il modulo riporta alla home, che cambia a ogni apertura.
            if (/^\/(?:\?(?:search_text|s|search|k)=.*)?$/.test(percorso)) return {
                statusCode: 200,
                body: `<title>Tubo</title><form action="/"><input name="search_text"></form>` + schede("consigliato", 1000 * ++aperture),
            };
            const parola = percorso.startsWith(ricerca) ? percorso.slice(ricerca.length) : "";
            if (!parola || parola === "zqxjkvwzq") return { statusCode: 404, body: "" };
            return { statusCode: 200, body: `<title>${parola}</title>` + schede(parola, 500000) };
        };
        return est;
    };
    const nomi = async parola => Array.from((await avvia().search(parola, 1, [])).list, v => v.name);
    assert.deepEqual(await nomi("zqxjkvwzq"), []);
    for (const parola of ["milf", "blonde"]) {
        const trovati = await nomi(parola);
        assert.equal(trovati.length, 12);
        assert.ok(trovati.every(nome => nome.startsWith(parola)));
    }
    richieste.length = 0;
    await nomi("blonde");
    assert.deepEqual(richieste.sort(), ["/", ricerca + "blonde"]);
    assert.deepEqual(await nomi("zqxjkvwzq"), []);
    // Il sito cambia indirizzo: lo si cerca di nuovo, non si risponde «niente» per sempre.
    ricerca = "/search?q=";
    assert.equal((await nomi("blonde")).length, 12);
    richieste.length = 0;
    await nomi("milf");
    assert.deepEqual(richieste.sort(), ["/", ricerca + "milf"]);
});

test("Link universale: i siti pronti conoscono già la loro ricerca", async () => {
    const motore = carica("linkuniversale");
    const { est, searchAddress } = motore;
    const siti = Array.from(est.getFilterList()).filter(f => /^Sito/.test(f.name)).flatMap(f => Array.from(f.values, v => v.value)).filter(v => /^http/.test(v));
    assert.ok(siti.length > 60);
    // Eporner chiede la verifica dell'età: la sua ricerca non si è potuta provare.
    assert.deepEqual(siti.filter(sito => !est.searchPattern(sito)), ["https://www.eporner.com"]);
    for (const sito of siti) {
        const indirizzo = searchAddress(est.searchPattern(sito) || "/{dash}", sito, "due parole");
        assert.match(indirizzo, /^https:\/\/[^\s{}]+$/);
        assert.match(indirizzo, /due(?:\+|%20|-)parole/);
    }
    // HentaiFreak compone la home solo nel browser: si parte da un suo elenco.
    assert.equal(await est.sectionUrl("https://hentaifreak.org", "latest"), "https://hentaifreak.org/search/hentai");
    assert.equal(est.startOf("https://www.pornmz.com"), "https://www.pornmz.com/");
    est.siteFromFilters = () => "https://www.pornmz.com";
    const richieste = [];
    est.client.get = async url => {
        richieste.push(url);
        return { statusCode: 200, body: "<title>Prova</title>" };
    };
    await est.search("prova", 1, []);
    assert.ok(richieste.length === 2 && richieste.includes("https://pornmz.com/?s=prova") && richieste.includes("https://www.pornmz.com/"));
});

test("Link universale: «nessun risultato» non diventa un elenco di video consigliati", () => {
    const { foundNothing } = carica("linkuniversale");
    const consigliati = [{ name: "Altro video" }, { name: "Uno qualsiasi" }];
    const pagina = testo => `<html><head><title>zqx: no results</title></head><body><script>var t = "no results";</script>${testo}</body></html>`;
    for (const testo of [
        "<h1>zqx Porn Videos</h1><p>No results found for this criteria.</p><b>10:01</b> Altro video",
        "<h1>Videos for: ZQX</h1><ul><li>Most Viewed</li></ul> There is no data in this list. <b>13:44</b> Altro video",
        "Nessun risultato trovato per &quot;zqx&quot;. Cercavi zqx? Nessun risultato",
        "zqx : Video Search Results 0 video found Sorry, but nothing matched your search terms.",
        "No results found. We couldn't find any videos matching your search.",
        "<h1>zqx</h1> Filtri, voto 2:10, in ordine. Con la parola “zqx” non c'&egrave; nulla! Scopri di più",
    ]) assert.equal(foundNothing("zqx", pagina(testo), consigliati), true, testo);
    // Ci sono video prima dell'avviso (qui riguarda le foto), o un titolo contiene la parola, o l'avviso non c'è.
    const conVideo = pagina("<h1>Videos for: zqx</h1>" + "<b>10:01</b> Altro video ".repeat(4) + "<h2>Galleries for: zqx</h2> There is no data in this list.");
    assert.equal(foundNothing("zqx", conVideo, consigliati), false);
    assert.equal(foundNothing("zqx", pagina("zqx: no results"), [{ name: "Un ZQX vero" }]), false);
    assert.equal(foundNothing("zqx", pagina("<h1>zqx</h1><b>10:01</b> Altro video"), consigliati), false);
    assert.equal(foundNothing("zqx", pagina("Altro video"), consigliati), false);
});

test("Link universale: pagina successiva dei siti KVS, anche dopo un rinvio e oltre la seconda", () => {
    const { est } = carica("linkuniversale");
    const pulsante = (blocco, valori) => `<a href="#search" data-action="ajax" data-container-id="x" data-block-id="${blocco}" data-parameters="${valori}">02</a>`;
    const coda = blocco => "?mode=async&function=get_block&block_id=" + blocco;
    const cerca = "list_videos_videos_list_search_result";
    const prima = "https://tubo.example/search_videos/?q=due%20parole";
    const html = pulsante("list_comments_comments", "from:02") + pulsante(cerca, "q:due parole;category_ids:;sort_by:;from_videos+from_albums:02");
    const seconda = "https://tubo.example/search_videos/" + coda(cerca) + "&q=due%20parole&category_ids=&sort_by=&from_videos=02&from_albums=02";
    assert.equal(est.nextPageOf(html, prima, 1), seconda);
    assert.equal(est.nextPageOf(pulsante(cerca, "q:due parole;from_videos+from_albums:3"), seconda, 2),
        "https://tubo.example/search_videos/" + coda(cerca) + "&q=due%20parole&from_videos=3&from_albums=3");
    const rinvio = indirizzo => `<link rel="canonical" href="${indirizzo}">` + pulsante("list_videos_common", "sort_by:;from:2");
    assert.equal(est.nextPageOf(rinvio("https://tubo.example/tags/milf/"), "https://tubo.example/s/milf/", 1),
        "https://tubo.example/tags/milf/" + coda("list_videos_common") + "&sort_by=&from=2");
    // Un indirizzo dichiarato male o di un altro sito non vale.
    for (const sbagliato of ["https://tubo.example/search//", "https://altro.example/search/milf/"]) {
        assert.equal(est.nextPageOf(rinvio(sbagliato), "https://tubo.example/search/milf/", 1),
            "https://tubo.example/search/milf/" + coda("list_videos_common") + "&sort_by=&from=2");
    }
    assert.equal(est.nextPageOf(pulsante(cerca, "q:x;from_videos:12"), prima, 1), "");
    // PornWhite: rel=next anche sui numeri già passati. Uno solo senza numero resta valido.
    const numeri = `<a rel="next" href="/c/milf/">1</a><a rel="next" href="/c/milf/4/">4</a><a rel="next" href="/c/milf/3/">Next</a>`;
    assert.equal(est.nextPageOf(numeri, "https://tubo.example/c/milf/2/", 2), "https://tubo.example/c/milf/3/");
    assert.equal(est.nextPageOf(`<link rel="next" href="/c/milf/?dopo=abc">`, "https://tubo.example/c/milf/", 1), "https://tubo.example/c/milf/?dopo=abc");
    // ThisVid: il numero sta nel percorso; TubeV: pulsanti senza indirizzo.
    assert.equal(est.nextPageOf(`<a class="selective" href="/search/2/?q=milf" >2</a>`, "https://tubo.example/search/?q=milf", 1), "https://tubo.example/search/2/?q=milf");
    const tubev = `<div id='paginator_block' data-pgjs='1' data-s='/find?q=milf&amp;x=1'><a class='pgjs' data-p='2'>2</a></div>`;
    assert.equal(est.nextPageOf(tubev, "https://tubo.example/find?q=milf", 1), "https://tubo.example/find?q=milf&x=1&p=2");
    assert.equal(est.nextPageOf(tubev, "https://tubo.example/find?q=milf", 2), "");
    // Dove il pulsante ha già un indirizzo resta quello.
    assert.equal(est.nextPageOf(`<a class="next" href="/search/milf/2/">Next</a>` + html, "https://tubo.example/search/milf/", 1), "https://tubo.example/search/milf/2/");
});

test("Link universale: le pagine dopo continuano l'elenco della prima, anche se le categorie note cambiano", async () => {
    const memoria = new Map();
    const sito = "https://tubo.example";
    const scheda = n => ({ name: "Voce " + n, imageUrl: "", link: `${sito}/video/${n}` });
    let categoria = "";
    const lette = [];
    const avvia = () => {
        const { est } = carica("linkuniversale", false, memoria);
        est.siteFromFilters = () => sito;
        est.categoryMatch = () => categoria;
        est.searchPattern = () => "/search?q={q}";
        est.homeLinks = async () => ({});
        est.fetchHtml = async url => {
            lette.push(url.slice(sito.length));
            return url;
        };
        est.cardsOf = html => [1, 2, 3, 4, 5, 6].map(n => scheda(html.length * 100 + n));
        est.nextPageOf = (html, url, pagina) => url.replace(/&p=\d+$/, "") + "&p=" + (pagina + 1);
        return est;
    };
    // Alla prima pagina la categoria non è ancora nota, poi il sito la mostra.
    await avvia().search("milf", 1, []);
    categoria = sito + "/categorie/milf?x=1";
    await avvia().search("milf", 2, []);
    await avvia().search("milf", 3, []);
    assert.deepEqual(lette, ["/search?q=milf", "/search?q=milf&p=2", "/search?q=milf&p=3"]);
    lette.length = 0;
    await avvia().search("milf", 1, []);
    categoria = "";
    await avvia().search("milf", 2, []);
    assert.deepEqual(lette, ["/categorie/milf?x=1", "/categorie/milf?x=1&p=2"]);
});

test("Link universale: gli apostrofi scritti in esadecimale non restano nei titoli", () => {
    const { decodeEntities } = carica("linkuniversale");
    assert.equal(decodeEntities("My Girlfriend&#x27;s Friend &#x1F600; &#39;ok&#039; &#8217;"), "My Girlfriend's Friend \u{1f600} 'ok' ’");
});

test("Link universale: link di xVideos completi, canali e pagine legali fuori dai video, episodi solo dove ci sono", async () => {
    const { est, isContentPath, dropSideCards } = carica("linkuniversale");
    const sito = "https://tubo.example";
    const scheda = (link, titolo, immagine) => `<a href="${link}" title="${titolo}"><img data-src="https://cdn.example/${immagine}"></a>`;
    const video = Array.from({ length: 6 }, (_, n) => scheda(`/video.abc${n}/618586${n}/THUMBNUM/un_titolo_lungo_${n}`, "Titolo " + n, `xv_THUMBNUM_${n}.jpg`)).join("");
    const canali = scheda("/sites/mylf/", "Mylf", "a.jpg") + scheda("/label/familyswap/", "Family", "b.jpg") + scheda("/paysite/familyswap/", "Family", "d.jpg") + scheda("/doggystyle.porn", "Doggystyle", "c.jpg");
    const schede = Array.from(dropSideCards(est.cardsOf(video + canali, sito + "/")));
    assert.equal(schede.length, 6);
    assert.ok(schede.every(c => /^https:\/\/tubo\.example\/video\.abc\d\/618586\d\/1\/un_titolo_lungo_\d$/.test(c.link) && /\/xv_1_\d\.jpg$/.test(c.imageUrl)));
    for (const pagina of ["/it/privacy-policy/", "/it/terms-and-conditions/", "/safety-compliance/", "/terms-of-service", "/it/complaints-content-removal/"]) assert.equal(isContentPath(pagina), false);
    for (const pagina of ["/it/private-lesson-episode-1/", "/video/terminal"]) assert.equal(isContentPath(pagina), true);

    const numeri = base => [2, 3, 4].map(n => `<a href="${base}${n}/">${n}</a>`).join("");
    assert.equal(est.episodesOf(numeri(sito + "/sites/mylf/"), sito + "/sites/mylf/").length, 0);
    assert.equal(est.episodesOf(numeri(sito + "/anime/prova/"), sito + "/anime/prova/").length, 3);
    // Una pagina «…-episode-02» è il video: i link del menu con un'icona non sono episodi.
    const menu = ["hentai-news", "porn-games", "porn-news"].map(nome => scheda("/" + nome, nome, nome + ".png")).join("");
    est.fetchPage = async () => `<title>Prova Episode 2</title>${menu}<iframe src="/frames/prova.html"></iframe>`;
    est.startPrefetch = () => {};
    const dettaglio = await est.getDetail(sito + "/prova-episode-02");
    assert.deepEqual(Array.from(dettaglio.chapters, c => c.url.split("#")[0]), [sito + "/prova-episode-02"]);
});

// Pagina di una serie: un blocco di testa con i dati e un elenco lungo di episodi.
function paginaConEpisodi(quanti, episodio) {
    return Array.from({ length: quanti }, (_, i) => episodio(i + 1)).join("\n");
}

test("AnimeWorld: gli episodi si leggono dal testo, in ordine, senza doppioni fra i server", async () => {
    const motore = carica("animeworld");
    const { splitEpisodes, tagAttribute } = motore;
    const riga = (n, server) => `<li class="episode"><a data-episode-id="${n}" data-id="c${n}" data-episode-num="${n}"` +
        ` href="/play/serie.x/${server}${n}" class="active">${n}</a></li>`;
    const pagina = '<div class="widget info"><div class="desc">Trama</div></div><ul class="episodes">' +
        paginaConEpisodi(3, n => riga(n, "a")) + "</ul><ul>" + paginaConEpisodi(3, n => riga(n, "b")) +
        '</ul><li class="episode-note"><a href="/altro">Nota</a></li><p>Coda</p>';
    const { rows, html } = splitEpisodes(pagina);
    assert.equal(rows.length, 6);
    assert.equal(tagAttribute(rows[0].tag, "href"), "/play/serie.x/a1");
    assert.equal(tagAttribute(rows[5].tag, "data-id"), "c3");
    assert.equal(rows[2].text, "3");
    // Il resto della pagina arriva intero al documento, compresi i nomi simili.
    assert.ok(html.includes("Trama") && html.includes("Coda") && html.includes("episode-note"));
    assert.ok(!html.includes("data-episode-num"));
    assert.equal(tagAttribute('<a title="Tom &amp; Jerry&#039;s &quot;Show&quot;" x-title="no">', "title"), 'Tom & Jerry\'s "Show"');
});

test("AnimeWorld: AniList non trattiene la scheda e alla riapertura è già pronto", async () => {
    const api = ambienteApi4();
    let chiamate = 0, rispondi = null;
    const avvia = () => {
        const motore = carica("animeworld");
        motore.mangayomi = api;
        motore.setTimeout = (funzione, ms) => setTimeout(funzione, ms / 100);
        motore.est.client.post = () => {
            chiamate++;
            return new Promise(risolvi => { rispondi = risolvi; });
        };
        return motore.est;
    };
    const lenta = avvia().anilistEpisodes("21");
    assert.deepEqual(Object.keys(await lenta), [], "Dopo due secondi si prosegue senza date");
    rispondi({ statusCode: 200, body: JSON.stringify({ data: { Page: { airingSchedules: [{ episode: 5, airingAt: 1700000000 }] } } }) });
    await new Promise(risolvi => setTimeout(risolvi, 5));
    const pronta = await avvia().anilistEpisodes("21");
    assert.equal(pronta[5].date, "1700000000000");
    assert.equal(chiamate, 1);
});

test("AnimeSaturn: i riquadri degli episodi non pesano sul documento", () => {
    const { splitEpisodes, tagAttribute } = carica("animesaturn");
    const pagina = '<h1>Serie</h1><a class="ep-tile-all" href="/tutti">Tutti</a>' + paginaConEpisodi(4, n =>
        `<a href="/episode/serie-x/ep-${n}" class="grid ep-tile" title="Episodio ${n}"> ${n} <span><svg></svg></span></a>`) +
        '<a class="ep-tile" href="/episode/serie-x/ep-5">5</a><footer>Coda</footer>';
    const { tiles, before, html } = splitEpisodes(pagina);
    assert.deepEqual(Array.from(tiles, t => tagAttribute(t.tag, "href")), [1, 2, 3, 4, 5].map(n => `/episode/serie-x/ep-${n}`));
    assert.equal(tagAttribute(tiles[0].tag, "title"), "Episodio 1");
    assert.equal(tagAttribute(tiles[4].tag, "title"), "");
    assert.equal(tiles[4].text, "5");
    assert.ok(before.startsWith("<h1>Serie</h1>") && !before.includes("ep-1"));
    assert.ok(html.includes("/tutti") && html.includes("Coda") && !html.includes("/ep-"));
});

test("Link universale: i collegamenti letti dal testo sono gli stessi dell'espressione regolare", () => {
    const { anchorsOf, shortAnchors, matchAnchors, fileAddresses, metaTags, metaContent } = carica("linkuniversale");
    const pagine = [
        '<article><a href="/1" title="Uno"><img src="/1.jpg"></a><a\nhref="/2">Due <b>x</b></a></article><abbr>no</abbr><a href="/3">aperto',
        '<A HREF="/1">Maiuscolo</A><a href="/2">misto</A>',
        '<a href="/aperto"><div>mai chiuso</div><a href="/3">Tre</a><address>via</address>',
        "nessun collegamento",
    ];
    for (const pagina of pagine) {
        assert.deepEqual(JSON.parse(JSON.stringify(anchorsOf(pagina))), JSON.parse(JSON.stringify(matchAnchors(pagina))));
    }
    // Un collegamento lasciato aperto non nasconde il pulsante che segue.
    const lunga = '<a href="/aperto">' + "x".repeat(400) + '<a class="next" href="/pagina/2">Avanti</a>';
    const brevi = shortAnchors(lunga, 240);
    assert.equal(brevi.length, 1);
    assert.match(brevi[0].attrs, /\/pagina\/2/);
    assert.equal(brevi[0].inner, "Avanti");

    const testo = 'x="https://a.test/v/1.mp4?t=1&amp;b=2" //b.test/2.m3u8 https://c.test/3.mp4.jpg \'/relativo/4.mp4\' https://d.test/5.MP4) https://e.test/mp4';
    const attesi = testo.match(/(?:https?:)?\/\/[^\s"'<>\\()]+?\.(?:m3u8|mp4|webm|mkv|mov|m4v)(?:\?[^\s"'<>\\()]*)?(?=[\s"'<>\\()]|$)/gi);
    assert.deepEqual(Array.from(fileAddresses(testo), f => f[0]), attesi);

    const grande = "<head>" + " ".repeat(30000) + '<meta property="og:title" content="Titolo > vero"></head>' + "<p>testo</p>".repeat(2000) +
        '<meta itemprop="thumbnailUrl" content="/a.jpg">';
    assert.ok(metaTags(grande).length < 9000);
    assert.equal(metaContent(grande, ["og:title"]), "Titolo > vero");
    assert.equal(metaContent(grande, ["og:image", "thumbnailUrl"]), "/a.jpg");
});

test("Link universale: il video si apre con quello che la scheda ha già letto", async () => {
    const api = ambienteApi4();
    const richieste = [];
    const pagina = '<html><head><meta property="og:title" content="Prova"><meta property="og:type" content="video.other"></head>' +
        '<script>var media={"videoUrl":"https:\\/\\/file.example\\/hls\\/720P.mp4\\/master.m3u8"},' +
        '"embedUrl":"&amp;lt;iframe src=&amp;quot;https:\\/\\/sito.example\\/embed\\/1&amp;quot;"</script></html>';
    const avvia = () => {
        const est = caricaApi4("linkuniversale", api);
        est.client.get = async url => {
            richieste.push(url);
            return { statusCode: 200, body: pagina, request: { url } };
        };
        return est;
    };
    const scheda = await avvia().getDetail("https://sito.example/video/12345/prova");
    assert.equal(scheda.chapters.length, 1);
    assert.equal(richieste.length, 1);
    const video = await avvia().getVideoList(scheda.chapters[0].url);
    assert.equal(video[0].url, "https://file.example/hls/720P.mp4/master.m3u8");
    assert.equal(richieste.length, 1, "Né la pagina né il codice da incorporare si riaprono");
    // Senza la memoria dell'app, o per un altro video, la pagina si legge.
    await avvia().getVideoList("https://sito.example/video/99999/altro");
    assert.equal(richieste.length, 2);
});

test("Link universale: la versione nella lingua del telefono si apre senza rinvii ripetuti", async () => {
    const api = ambienteApi4();
    const richieste = [];
    const avvia = () => {
        const est = caricaApi4("linkuniversale", api);
        est.client.get = async url => {
            richieste.push(url);
            const finale = url.replace("https://www.sito.example", "https://it.sito.example");
            return { statusCode: url.includes("/rotta") ? 404 : 200, body: "<title>x</title>", request: { url: finale } };
        };
        return est;
    };
    await avvia().getWithRetry("https://www.sito.example/rotta", {});
    await avvia().getWithRetry("https://www.sito.example/video?o=1", {});
    await avvia().getWithRetry("https://www.sito.example/video?o=2", {});
    assert.deepEqual(richieste, [
        "https://www.sito.example/rotta", "https://www.sito.example/video?o=1", "https://it.sito.example/video?o=2",
    ]);
    // Un rinvio a un'altra pagina o a un altro sito non vale come versione linguistica.
    const est = caricaApi4("linkuniversale");
    est.noteHost("https://www.sito.example/a", { statusCode: 200, request: { url: "https://it.sito.example/accesso" } });
    est.noteHost("https://www.sito.example/a", { statusCode: 200, request: { url: "https://altro.example/a" } });
    assert.equal(est.localHost("https://www.sito.example/a"), "https://www.sito.example/a");
});

test("Link universale: la raccolta non aspetta il sito più lento", async () => {
    const motore = carica("linkuniversale");
    motore.mangayomi = ambienteApi4();
    motore.setTimeout = (funzione, ms) => setTimeout(funzione, ms / 50);
    const { est } = motore;
    est.sites = () => [];
    est.searchUrl = async sito => sito + "/cerca";
    est.homeLinks = async () => ({});
    est.listing = async url => {
        const nome = new URL(url).hostname;
        if (/sunporno|xozilla/.test(nome)) await new Promise(risolvi => setTimeout(risolvi, 2000));
        return { list: [{ name: "PMV " + nome, link: url + "/1", imageUrl: "" }], hasNextPage: true };
    };
    const inizio = Date.now();
    const { list } = await est.gooning("", 1);
    assert.equal(list.length, 8);
    assert.ok(Date.now() - inizio < 1000);
});

test("PMVHaven: i simili si chiedono insieme alla scheda e non la trattengono", async () => {
    const api = ambienteApi4();
    const video = n => ({ _id: "v" + n, title: "Video " + n, top5Tags: ["Uno", "Due", "Tre"], thumbnailUrl: "https://example.org/a.jpg" });
    let richieste = [], lento = false;
    const avvia = () => {
        const motore = carica("pmvhaven");
        motore.mangayomi = api;
        motore.setTimeout = (funzione, ms) => setTimeout(funzione, ms / 20);
        motore.est.api = async path => {
            richieste.push(path.split("&")[0]);
            if (path === "/api/auth/session") return {};
            if (path.startsWith("/api/videos/")) return { data: video(1) };
            if (lento) await new Promise(risolvi => setTimeout(risolvi, 3000));
            return { data: [video(1), video(7), video(8)] };
        };
        return motore.est;
    };
    avvia().toList({ videos: [1, 2, 3, 4].map(video) });
    const nomi = scheda => Array.from(scheda.chapters, c => c.url);
    const prima = await avvia().getDetail("v1");
    assert.deepEqual(nomi(prima), ["v8", "v7", "v1"]);
    // I tag erano già nell'elenco: le ricerche partono prima dei dati del video.
    assert.ok(richieste.indexOf("/api/videos?tags=Uno%2CDue") < richieste.indexOf("/api/videos/v1"));
    richieste = [];
    lento = true;
    const inizio = Date.now();
    const seconda = await avvia().getDetail("v1");
    assert.ok(Date.now() - inizio < 1000);
    assert.deepEqual(nomi(seconda), ["v4", "v3", "v2", "v1"], "In ritardo si prosegue con l'elenco di partenza");
    assert.ok(!richieste.includes("/api/auth/session"), "L'accesso non si ricontrolla a ogni scheda");
});

test("PandaTV: una richiesta per la prima pagina, le altre insieme, scheda e canale in parallelo", async () => {
    const api = ambienteApi4();
    const diretta = n => ({ userId: "bj" + n, userIdx: n, userNick: "Nome " + n, title: "Titolo " + n, user: 1000 - n, type: "free", category: "ind", isLive: true });
    const tutte = Array.from({ length: 230 }, (_, i) => diretta(i + 1));
    let richieste = [], aperte = 0, massimo = 0;
    const avvia = () => {
        const est = caricaApi4("pandatv", api);
        est.apiPost = async (path, campi) => {
            richieste.push(path + (campi.offset ? " " + campi.offset : ""));
            massimo = Math.max(massimo, ++aperte);
            await new Promise(risolvi => setTimeout(risolvi, 5));
            aperte--;
            if (path === "/v1/member/bj") return { result: true, bjInfo: { idx: Number(campi.userId.slice(2)), nick: "Nome" } };
            if (path === "/v1/live/play") return { result: true, media: { isLive: true, title: "Prova" } };
            return { result: true, list: tutte.slice(Number(campi.offset), Number(campi.offset) + 100), page: { total: 230 } };
        };
        return est;
    };
    const prima = await avvia().getPopular(1);
    assert.equal(prima.list.length, 24);
    assert.ok(prima.hasNextPage);
    assert.deepEqual(richieste, ["/v1/live 0"]);
    richieste = [];
    const seconda = await avvia().getPopular(2);
    assert.deepEqual(richieste, ["/v1/live 0", "/v1/live 100", "/v1/live 200"]);
    assert.equal(massimo, 2, "Le pagine dopo la prima si chiedono insieme");
    assert.equal(seconda.list[0].link, "/play/bj25");
    richieste = [];
    await avvia().getPopular(3);
    assert.deepEqual(richieste, [], "Scorrendo, l'elenco appena letto si riusa");
    massimo = 0;
    await avvia().loadRoom("bj5");
    assert.deepEqual(richieste.sort(), ["/v1/live/play", "/v1/member/bj"]);
    assert.equal(massimo, 2);
});

test("JAV Guru: Dood si apre dalla pagina già letta e un server lento passa dietro", async () => {
    const motore = carica("javguru");
    motore.setTimeout = setTimeout;
    motore.clearTimeout = clearTimeout;
    const { est } = motore;
    const intestazioni = {};
    est.client.get = async (url, headers) => {
        intestazioni[url] = headers;
        if (url === "https://jav.guru/1/prova/") {
            return { statusCode: 200, body: '<h1>Prova</h1><iframe src="https://dood.example/e/abc"></iframe>' };
        }
        if (url === "https://dood.example/e/abc") {
            return { statusCode: 200, body: "$.get('/pass_md5/12-34/segno', f); return a + \"?token=segno&expiry=\" + Date.now();", request: { url } };
        }
        if (url === "https://dood.example/pass_md5/12-34/segno") return { statusCode: 200, body: "https://file.example/u5kj/" };
        return { statusCode: 404, body: "" };
    };
    const [video] = await est.getVideoList("/1/prova/");
    assert.match(video.url, /^https:\/\/file\.example\/u5kj\/[A-Za-z0-9]{10}\?token=segno&expiry=\d+$/);
    assert.equal(video.headers.Referer, "https://dood.example/");
    assert.equal(intestazioni["https://dood.example/pass_md5/12-34/segno"].Referer, "https://dood.example/e/abc");

    est.videosFromHtml = async () => {
        est._tried = { x: true };
        return [
            { url: "https://lento.example/1080.m3u8", quality: "1080p · lento", _slow: true },
            { url: "https://uno.example/480.m3u8", quality: "480p · uno" },
            { url: "https://due.example/720.m3u8", quality: "720p · due" },
            { url: "https://tre.example/file?token=1", quality: "Dood" },
            { url: "https://due.example/master.m3u8", quality: "Auto · due" },
        ];
    };
    const ordine = Array.from(await est.getVideoList("/1/prova/"), v => v.quality);
    assert.deepEqual(ordine, ["720p · due", "1080p · lento", "Dood", "480p · uno", "Auto · due"]);
});

test("HypnoTube: il controllo di accesso non si ripete a ogni passo", async () => {
    const api = ambienteApi4();
    let controlli = 0, scaduto = false;
    const avvia = () => {
        const est = caricaApi4("hypnotube", api);
        est.client.post = async () => {
            controlli++;
            scaduto = false;
            return { statusCode: 200, headers: {}, body: '{"ok":true}' };
        };
        est.client.get = async () => ({ statusCode: 200, headers: {}, body: scaduto ? "Checking access" : "<p>pagina</p>" });
        return est;
    };
    for (let passo = 0; passo < 3; passo++) await avvia().getPage("https://hypnotube.com/video/1", {});
    assert.equal(controlli, 1);
    scaduto = true;
    assert.match(await avvia().getPage("https://hypnotube.com/video/1", {}), /pagina/);
    assert.equal(controlli, 2);
    await avvia().getPage("https://hypnotube.com/video/2", {});
    assert.equal(controlli, 2);
});
