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
    assert.ok(scheda.chapters.some(ch => ch.url === 'bunkr:https://bunkr.cr/f/FileTest'));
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

test("Gofile: Tutti, pagine da 25, riuso dei blocchi e fine della classifica", async () => {
    const { est } = carica("gofile");
    assert.equal(est.searchMode(est.getFilterList()), "all");
    const chiamate = [];
    est.client.get = async url => {
        chiamate.push(url);
        const classifica = url.endsWith("/ranking-12h.json");
        const base = url.endsWith("/new-1.json") ? 200 : 0;
        const righe = Array.from({ length: classifica ? 54 : 200 }, (_, i) => ({
            gofileCode: "Prova" + (i + base), contentTitle: "Voce " + i, status: "active",
        }));
        return { statusCode: 200, body: JSON.stringify(righe) };
    };
    assert.equal((await est.dougaHome("new", 1)).list.length, 25);
    assert.equal((await est.dougaHome("new", 8)).list[0].link, "/d/Prova175");
    assert.equal((await est.dougaHome("new", 9)).list[0].link, "/d/Prova200");
    assert.equal(chiamate.length, 2);
    const fine = await est.dougaHome("12h", 3);
    assert.equal(fine.list.length, 4);
    assert.equal(fine.hasNextPage, false);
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
        assert.equal(scheda.chapters[0].name, "2026-01-02 03:04 · Cam4 · 01:00:20");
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
