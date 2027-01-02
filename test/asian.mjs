// Prove locali e ripetibili. Il client non contatta né i siti né la rete P2P.
// Gli identificativi di esempio non rappresentano video o torrent reali.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const codice = readFileSync(new URL("../src/asian.js", import.meta.url), "utf8");
const indice = JSON.parse(readFileSync(new URL("../anime_index.json", import.meta.url), "utf8"));
const voce = indice.find(v => v.name === "Asian");

// Metadati conservati dalle app che avevano già installato le due vecchie
// voci. Non devono ricomparire nell'indice né essere necessari per Asian.
const installazioniPrecedenti = {
    Korz: { name: "Korz", id: 9284011655, typeSource: "single", baseUrl: "https://korz.one" },
    "98T P2P": { name: "98T P2P", id: 9284011656, typeSource: "torrent", baseUrl: voce.apiUrl },
};

function avvia(tv = false, memoria = new Map(), nome = "Asian") {
    const origine = nome === "Asian" ? voce : installazioniPrecedenti[nome];
    assert.ok(origine, nome);
    class MProvider {
        get source() { return tv ? this.__source || {} : origine; }
    }
    class Client {
        async get() {
            throw new Error("Rete disabilitata nelle prove");
        }
        async post() {
            throw new Error("P2P disabilitato nelle prove");
        }
    }
    class SharedPreferences {
        get(k) { return memoria.get(k); }
        getString(k, d) { return memoria.get(k) ?? d; }
        setString(k, v) { memoria.set(k, v); }
    }
    const ambiente = { MProvider, Client, SharedPreferences };
    if (tv) ambiente.Mly = { runtime: {} };
    vm.createContext(ambiente, { codeGeneration: { strings: false, wasm: false } });
    const esponi = `\nthis.meta = mangayomiSources[0];
        this.origini = mangayomiSources;
        this.est = new DefaultExtension();
        this.siti = DIRECT;
        this.forum = FORUM;`;
    vm.runInContext(codice + esponi, ambiente, { timeout: 1200 });
    if (tv) ambiente.est.__source = origine;
    return ambiente;
}

function filtro(est, nome) {
    const filtri = est.getFilterList();
    const scelta = filtri.find(f => f.name === "Fonte");
    scelta.state = scelta.values.findIndex(v => v.value === nome);
    assert.notEqual(scelta.state, -1);
    return filtri;
}

function sezioneKorz(est, valore) {
    const filtri = est.originMode === "korz" ? est.getFilterList() : filtro(est, "korz");
    const scelta = filtri.find(f => f.name === "Korz · Sezione");
    scelta.state = scelta.values.findIndex(v => v.value === valore);
    assert.notEqual(scelta.state, -1);
    return filtri;
}

function risposta(dati) {
    return { statusCode: 200, body: JSON.stringify(dati) };
}

// Simula il confine tra l'estensione e il client che codifica il corpo JSON.
// Accettare una stringa qui nasconderebbe la doppia codifica su mobile.
function corpoJson(headers, corpo) {
    assert.equal(headers["Content-Type"], "application/json");
    assert.ok(corpo && typeof corpo === "object" && !Array.isArray(corpo));
    return JSON.parse(JSON.stringify(corpo));
}

function riga(n) {
    return { id: "jstrm:prova_" + n, type: "Porn", name: "Titolo " + n, description: "825M · 国产原创" };
}

test("Asian: una sola voce, sorgenti previste e intestazioni compatibili con la TV", () => {
    assert.equal(indice.filter(v => v.name === "Asian").length, 1);
    assert.equal(voce.id, 9284011654);
    assert.equal(indice.filter(v => v.sourceCodeUrl === voce.sourceCodeUrl).length, 1);
    for (const precedente of Object.values(installazioniPrecedenti)) {
        assert.ok(!indice.some(v => v.id === precedente.id || v.name === precedente.name));
    }
    for (const tv of [false, true]) {
        const { est, meta, origini } = avvia(tv);
        assert.equal(origini.length, 1);
        assert.equal(meta.id, voce.id);
        assert.equal(est.originMode, "asian");
        for (const k of ["name", "lang", "baseUrl", "apiUrl", "iconUrl", "version", "typeSource", "isNsfw"]) {
            assert.equal(meta[k], voce[k]);
        }
        assert.equal(meta.typeSource, "single");
        assert.equal(meta.isNsfw, true);
        const headers = est.getHeaders(meta.baseUrl + "/");
        assert.equal(!!headers.Referer, !tv);
        assert.equal(!!headers["User-Agent"], !tv);
        const opzioni = est.getFilterList().find(v => v.name === "Fonte").values;
        assert.deepEqual(Array.from(opzioni, v => v.value), ["", "kbj", "cams", "kpm", "98t", "korz", "sifang"]);
    }
});

test("Solo sezioni richieste: niente JAV e nessuna confusione con la parola Java", () => {
    const { est } = avvia();
    for (const testo of ["JAV", "Titolo [JAV]", "Japan AV", "日本AV", "FC2-PPV"]) {
        assert.ok(est.jav(testo));
    }
    assert.equal(est.jav("Java"), false);
    assert.equal(est.jav("国产原创"), false);
});

test("Popolari: soltanto classifiche vere. Recenti: alternanza, fine pagina e niente duplicati", async () => {
    const memoria = new Map([["asian_stremio_local", "192.168.5.2"]]);
    const { est } = avvia(false, memoria);
    const lette = [];
    est.directList = async (sito, pagina) => {
        lette.push(sito.key);
        const prima = { link: sito.key + pagina };
        return { list: [prima, prima, { link: sito.key + pagina + "b" }], hasNextPage: sito.key !== "cams" };
    };
    est.korzList = async pagina => est.directList({ key: "korz" }, pagina);
    est.forumList = async pagina => est.directList({ key: "98t" }, pagina);
    est.sifangList = async (pagina, query, popolari) => {
        const risultati = await est.directList({ key: "sifang" }, pagina);
        return { ...risultati, hasNextPage: !popolari };
    };
    let esito = await est.getPopular(1);
    assert.deepEqual(lette, ["kbj", "cams", "korz", "sifang"]);
    assert.deepEqual(Array.from(esito.list, v => v.link), [
        "kbj1", "cams1", "korz1", "sifang1", "kbj1b", "cams1b", "korz1b", "sifang1b",
    ]);
    assert.equal(esito.hasNextPage, true);
    lette.length = 0;
    await est.getPopular(2);
    assert.deepEqual(lette, ["kbj", "korz"]);
    lette.length = 0;
    esito = await est.getLatestUpdates(1);
    // I post nuovi di Korean BJ non si aprono: nei Recenti misti non entrano.
    assert.deepEqual(lette, ["cams", "kpm", "korz", "sifang", "98t"]);
    assert.equal(esito.list.length, 10);
    for (const [query, filtri, attesi] of [
        ["prova", [], ["kbj", "cams", "kpm", "korz", "sifang", "98t"]], ["", filtro(est, "kbj"), ["kbj"]],
    ]) {
        lette.length = 0;
        await est.search(query, 1, filtri);
        assert.deepEqual(lette, attesi);
    }
    // Senza un server i torrent di 98T partono di rado: restano nel loro filtro.
    memoria.clear();
    lette.length = 0;
    await est.getLatestUpdates(1);
    assert.deepEqual(lette, ["cams", "kpm", "korz", "sifang"]);
});

test("98T: ricerca cinese paginata, esclusa la sezione mista, nessuna richiesta per episodio", async () => {
    const { est } = avvia();
    const richieste = [];
    est.client.get = async url => {
        richieste.push(url);
        const metas = Array.from({ length: 20 }, (_, i) => riga(i));
        metas[0].description = "altra sezione";
        metas[1].name = "JAV";
        metas[2] = metas[3];
        return risposta({ metas });
    };
    const pagina = await est.search("主播", 2, filtro(est, "98t"));
    assert.equal(pagina.list.length, 17);
    assert.ok(pagina.hasNextPage);
    assert.deepEqual(richieste, [voce.apiUrl + "/catalog/Porn/98tang_chinese/search=" + encodeURIComponent("主播") + "&skip=20.json"]);
    est.client.get = async () => risposta({ metas: [] });
    assert.equal((await est.search("主播", 3, filtro(est, "98t"))).hasNextPage, false);
});

function ambienteTelefono98() {
    const memoria = new Map();
    const ambiente = avvia(false, memoria);
    const { est } = ambiente;
    const meta = { ...riga(1), description: "Unknown | 10 MB | via 98tang" };
    const link = est.forumPath("meta", meta.id);
    const episodio = est.forumPath("stream", meta.id);
    const richieste = [];
    const controlli = [];
    const sorgente = {
        infoHash: "A".repeat(40),
        sources: ["tracker:udp://tracker.example.invalid:6969/announce"],
    };
    const telefono = {
        impostazioni: () => risposta({
            values: { serverVersion: "4.20.8", btMaxConnections: 32 },
            baseUrl: "https://example.invalid/",
        }),
    };
    // Risponde al controllo locale senza effettuare connessioni al dispositivo.
    ambiente.Client = class {
        constructor(opzioni) {
            this.opzioni = opzioni;
        }
        async get(url, headers) {
            controlli.push({ url, headers, opzioni: this.opzioni });
            return telefono.impostazioni();
        }
    };
    est.client.get = async url => {
        richieste.push(url);
        if (url === link) return risposta({ meta });
        if (url === episodio) return risposta({ streams: [sorgente] });
        throw new Error("Richiesta non prevista nella prova");
    };
    return { ambiente, est, memoria, link, episodio, richieste, controlli, telefono, sorgente };
}

test("98T: Stremio sul telefono, controllo locale solo in scheda e al tocco, nessun PC", async () => {
    const { est, link, episodio, controlli, richieste } = ambienteTelefono98();
    const preferenza = est.getSourcePreferences().find(p => p.key === "asian_98t_playback");
    assert.deepEqual(Array.from(preferenza.listPreference.entryValues), ["auto", "library", "catalog"]);
    assert.equal(preferenza.listPreference.valueIndex, 0);
    assert.ok(!avvia(true).est.getSourcePreferences().some(p => p.key === preferenza.key));
    filtro(est, "98t");
    assert.equal(controlli.length, 0);
    const scheda = await est.getDetail(link);
    assert.equal(scheda.chapters.length, 1);
    assert.equal(scheda.chapters[0].url, episodio);
    assert.match(scheda.chapters[0].name, /Stremio sul dispositivo/);
    assert.doesNotMatch(scheda.description, /magnet:\?/);
    assert.deepEqual(richieste, [link]);
    assert.equal(controlli.length, 1);
    const video = await est.getVideoList(episodio);
    assert.equal(video.length, 1);
    const destinazione = new URL(video[0].url);
    assert.equal(destinazione.origin, "http://127.0.0.1:11470");
    assert.equal(destinazione.pathname, "/" + "a".repeat(40) + "/-1");
    assert.deepEqual(destinazione.searchParams.getAll("tr"), [
        "dht:" + "a".repeat(40), "tracker:udp://tracker.example.invalid:6969/announce",
    ]);
    assert.deepEqual(richieste, [link, episodio]);
    assert.equal(controlli.length, 2);
    for (const { url, headers, opzioni } of controlli) {
        assert.equal(url, "http://127.0.0.1:11470/settings");
        assert.deepEqual({ ...headers }, { Accept: "application/json" });
        assert.equal(opzioni.followRedirects, false);
        assert.equal(opzioni.maxRedirects, 0);
        assert.equal(opzioni.noProxy, true);
        assert.ok(opzioni.connectTimeout > 0 && opzioni.timeout <= 2);
    }
});

test("98T: se iOS sospende Stremio si ferma prima del flusso e al rinnovo mostra il magnet", async () => {
    const { est, link, episodio, controlli, richieste, telefono } = ambienteTelefono98();
    const attiva = await est.getDetail(link);
    assert.equal(attiva.chapters.length, 1);
    telefono.impostazioni = () => { throw new Error("Servizio sospeso"); };
    await assert.rejects(est.getVideoList(attiva.chapters[0].url), /aggiorna la scheda/);
    assert.deepEqual(richieste, [link]);
    const scheda = await est.getDetail(link);
    assert.equal(scheda.chapters.length, 0);
    assert.match(scheda.emptyEpisodesMessage, /Stremio non raggiungibile/);
    assert.doesNotMatch(scheda.description, /rinuncia dopo 30 secondi/);
    assert.match(scheda.description, /Stremio non raggiungibile/);
    assert.match(scheda.description, /Streaming Torrent/);
    const ultimaRiga = scheda.description.split("\n").at(-1);
    const magnet = new URL(ultimaRiga);
    assert.equal(magnet.protocol, "magnet:");
    assert.equal(magnet.searchParams.get("xt"), "urn:btih:" + "a".repeat(40));
    assert.deepEqual(magnet.searchParams.getAll("tr"), ["udp://tracker.example.invalid:6969/announce"]);
    assert.deepEqual(richieste, [link, link, episodio]);
    assert.equal(controlli.length, 3);
});

test("98T: un altro servizio locale, un reindirizzamento o dati incompleti non diventano un lettore", async () => {
    for (const esito of [
        { statusCode: 200, body: "<html></html>" },
        risposta({ values: { serverVersion: "4.20.8" } }),
        risposta({ values: { btMaxConnections: 40 } }),
        { statusCode: 302, body: "", headers: { location: "https://example.invalid/" } },
    ]) {
        const { est, link, episodio, telefono, richieste, controlli } = ambienteTelefono98();
        telefono.impostazioni = () => esito;
        const scheda = await est.getDetail(link);
        assert.equal(scheda.chapters.length, 0);
        assert.match(scheda.description, /\n\nmagnet:\?xt=/);
        await assert.rejects(est.getVideoList(episodio), /aggiorna la scheda/);
        assert.deepEqual(richieste, [link, episodio]);
        assert.equal(controlli.length, 2);
    }
});

test("98T: su richiesta solo Biblioteca o solo catalogo, anche con un vecchio server rimasto in memoria", async () => {
    const { est, memoria, link, episodio, richieste, controlli, sorgente } = ambienteTelefono98();
    memoria.set("asian_stremio_local", "192.168.5.2");
    memoria.set("asian_98t_playback", "library");
    const scheda = await est.getDetail(link);
    assert.equal(scheda.chapters.length, 0);
    assert.match(scheda.description, /Biblioteca → Anime → ⋮ → Streaming Torrent.*URL torrent.*Aggiungi/);
    assert.match(scheda.description, /\n\nmagnet:\?xt=/);
    assert.doesNotMatch(scheda.description, /non raggiungibile/);
    await assert.rejects(est.getVideoList(episodio), /Biblioteca/);
    sorgente.infoHash = "incompleto";
    const errata = await est.getDetail(link);
    assert.match(errata.description, /torrent non disponibile/);
    assert.doesNotMatch(errata.description, /magnet:\?/);
    memoria.set("asian_98t_playback", "catalog");
    const catalogo = await est.getDetail(link);
    assert.equal(catalogo.chapters.length, 0);
    assert.match(catalogo.description, /Solo catalogo/);
    assert.doesNotMatch(catalogo.description, /magnet:\?/);
    await assert.rejects(est.getVideoList(episodio), /disattivata/);
    assert.deepEqual(richieste, [link, episodio, link, episodio, link]);
    assert.equal(controlli.length, 0);
});

test("98T: TV senza server o configurazione non valida, nessun episodio non riproducibile", async () => {
    for (const tv of [false, true]) {
        const memoria = new Map();
        const { est } = avvia(tv, memoria);
        const chiave = est.getSourcePreferences()[0].key;
        const meta = { ...riga(0), description: "Unknown | 825M | via 98tang" };
        const link = est.forumPath("meta", meta.id);
        const episodio = est.forumPath("stream", meta.id);
        const richieste = [];
        est.client.get = async url => {
            richieste.push(url);
            assert.equal(url, link);
            return risposta({ meta });
        };
        const valori = ["https://example.invalid/addon/manifest.json"];
        if (tv) valori.push("");
        for (const valore of valori) {
            memoria.set(chiave, valore);
            const scheda = await est.getDetail(link);
            assert.equal(scheda.chapters.length, 0);
            assert.match(scheda.description, /Stremio/);
            assert.match(scheda.description, /preferenze di Asian/i);
            assert.equal(scheda.link, link);
            // Anche il pulsante di una vecchia scheda salvata resta protetto.
            await assert.rejects(est.getVideoList(episodio), /preferenze di Asian/i);
        }
        memoria.set(chiave, "http://192.168.5.2:11470");
        const attiva = await est.getDetail(link);
        assert.equal(attiva.chapters.length, 1);
        assert.equal(attiva.chapters[0].url, episodio);
        assert.deepEqual(richieste, Array(valori.length + 1).fill(link));
    }
});

test("98T: senza server si sfoglia solo dal filtro, senza mescolarsi ai video che partono e senza contattare Stremio", async () => {
    const { est, memoria, richieste, controlli } = ambienteTelefono98();
    const vuota = async () => ({ list: [], hasNextPage: false });
    est.directList = vuota;
    est.korzList = vuota;
    est.sifangList = vuota;
    est.client.get = async url => {
        richieste.push(url);
        return risposta({ metas: [riga(2)] });
    };
    for (const modo of ["auto", "library", "catalog"]) {
        memoria.set("asian_98t_playback", modo);
        for (const pagina of [await est.getLatestUpdates(1), await est.search("prova", 1, []), await est.getPopular(1)]) {
            assert.equal(pagina.list.length, 0);
        }
        const scelta = await est.search("", 1, filtro(est, "98t"));
        assert.equal(scelta.list.length, 1);
        assert.equal(scelta.list[0].link, est.forumPath("meta", riga(2).id));
    }
    assert.equal(richieste.length, 3);
    // Con un server indicato in automatico torna anche negli elenchi misti.
    memoria.set("asian_98t_playback", "auto");
    memoria.set("asian_stremio_local", "192.168.5.2");
    for (const pagina of [await est.getLatestUpdates(1), await est.search("prova", 1, [])]) {
        assert.equal(pagina.list.length, 1);
        assert.equal(pagina.hasNextPage, false);
    }
    assert.ok(richieste.every(url => url.startsWith(voce.apiUrl + "/catalog/")));
    assert.equal(controlli.length, 0);
});

test("98T: un indirizzo non valido non attiva la fonte negli elenchi misti", async () => {
    const memoria = new Map();
    const { est } = avvia(false, memoria);
    const chiave = est.getSourcePreferences()[0].key;
    const vuoto = async () => ({ list: [], hasNextPage: false });
    est.directList = vuoto;
    est.korzList = vuoto;
    est.sifangList = vuoto;
    let accessi = 0;
    est.forumList = async () => {
        accessi++;
        return vuoto();
    };
    memoria.set(chiave, "https://example.invalid/manifest.json");
    await est.getLatestUpdates(1);
    await est.search("test", 1, []);
    assert.equal(accessi, 0);
    await est.search("", 1, filtro(est, "98t"));
    assert.equal(accessi, 1);
    memoria.set(chiave, "http://192.168.5.2:11470");
    await est.getLatestUpdates(1);
    assert.equal(accessi, 2);
});

test("Server locale: niente URL di installazione, parametri, indirizzi pubblici o porte non valide", async () => {
    const memoria = new Map();
    const { est } = avvia(true, memoria);
    const chiave = est.getSourcePreferences()[0].key;
    for (const url of ["https://example.invalid:8080", "http://192.168.5.2:11470/manifest.json", "http://10.1.1.300:1", "http://127.0.0.1:0", "http://localhost:11470/?a=b"]) {
        memoria.set(chiave, url);
        await assert.rejects(est.localServer(), /indirizzo/);
    }
});

test("98T dentro Asian: selezione automatica o file indicato, senza chiamare /create", async () => {
    for (const tv of [false, true]) {
        const memoria = new Map();
        const { est } = avvia(tv, memoria);
        const server = "http://192.168.5.2:11470";
        const chiave = est.getSourcePreferences()[0].key;
        assert.equal(chiave, "asian_stremio_local");
        memoria.set(chiave, "192.168.5.2");
        const hash = "a".repeat(40);
        const tracker = "tracker:udp://tracker.example.invalid:6969/announce";
        const stream = {
            infoHash: hash.toUpperCase(),
            sources: [tracker, tracker, "tracker:udp://host.local:123/announce", "dht:" + hash],
        };
        const episodio = est.forumPath("stream", riga(1).id);
        let letture = 0;
        est.client.get = async url => {
            letture++;
            assert.equal(url, episodio);
            return risposta({ streams: [stream] });
        };
        // Il client di prova non consente POST né accessi al server vero.
        for (const [indice, atteso] of [[undefined, -1], [null, -1], [-1, -1], [0, 0], [3, 3]]) {
            stream.fileIdx = indice;
            const video = await est.getVideoList(episodio);
            assert.equal(video.length, 1);
            const url = new URL(video[0].url);
            assert.equal(url.origin, server);
            assert.equal(url.pathname, `/${hash}/${atteso}`);
            assert.deepEqual(url.searchParams.getAll("tr"), ["dht:" + hash, tracker]);
            assert.equal(video[0].originalUrl, video[0].url);
            assert.equal(Object.keys(video[0].headers).length, 0);
        }
        assert.equal(letture, 5);
        for (const invalido of [-2, 1.5, "0/../", 1e25]) {
            stream.fileIdx = invalido;
            await assert.rejects(est.getVideoList(episodio), /indice del file/);
        }
        stream.infoHash = "non valido";
        await assert.rejects(est.getVideoList(episodio), /torrent non disponibile/);
    }
});

test("98T: IP privato, URL già salvati, porte predefinite e rifiuto di destinazioni estranee", async () => {
    const memoria = new Map();
    const { est } = avvia(false, memoria);
    const chiave = est.getSourcePreferences()[0].key;
    for (const [input, atteso] of [
        [" 192.168.1.12 ", "http://192.168.1.12:11470"],
        ["172.16.1.7:31470", "http://172.16.1.7:31470"],
        ["http://10.0.2.1:11470/", "http://10.0.2.1:11470"],
        ["http://127.0.0.1:11470", "http://127.0.0.1:11470"],
        ["https://esempio.stremio.rocks", "https://esempio.stremio.rocks:12470"],
    ]) {
        memoria.set(chiave, input);
        assert.equal(await est.localServer(), atteso);
    }
    for (const input of [
        "172.32.0.5", "10.0.0.999", "192.168.00.2", "192.168.1.1:65536", "10.1.2.3:0",
        "10.0.0.4/manifest.json", "192.168.1.2@example.invalid", "http://esempio.stremio.rocks",
        "https://esempio.stremio.rocks.evil.invalid", "https://e..stremio.rocks", "https://192.168.0.1/?chiave=1",
    ]) {
        memoria.set(chiave, input);
        await assert.rejects(est.localServer(), /indirizzo/);
    }
});

test("Asian: la fonte all'apertura si può cambiare dai filtri e non cambia mai il lettore della sorgente", async () => {
    for (const tv of [false, true]) {
        const memoria = new Map();
        const { est, meta } = avvia(tv, memoria);
        const preferenza = est.getSourcePreferences().find(p => p.listPreference);
        assert.deepEqual(Array.from(preferenza.listPreference.entryValues), ["mixed", "korz", "98t"]);
        const chiamate = [];
        function lista(chiave) {
            chiamate.push(chiave);
            return { list: [{ name: "Titolo", link: chiave }], hasNextPage: false };
        }
        est.forumList = async () => lista("98t");
        est.korzList = async (pagina, query, popolari, sezione) => lista(sezione?.value || "korz");
        est.sifangList = async () => lista("sifang");
        est.directList = async sito => lista(sito.key);
        assert.equal(est.homeSource(), "");
        memoria.set(preferenza.key, "98t");
        assert.equal(est.supportsLatest, false);
        const selezione = est.getFilterList().find(f => f.name === "Fonte");
        assert.equal(selezione.values[selezione.state].value, "98t");
        await est.getPopular(1);
        await est.search("prova", 1, []);
        assert.deepEqual(chiamate, ["98t", "98t"]);
        chiamate.length = 0;
        await est.search("", 1, sezioneKorz(est, "albums"));
        assert.deepEqual(chiamate, ["albums"]);
        chiamate.length = 0;
        memoria.set(preferenza.key, "korz");
        assert.equal(est.supportsLatest, true);
        await est.getPopular(1);
        await est.getLatestUpdates(1);
        assert.deepEqual(chiamate, ["popular", "all"]);
        chiamate.length = 0;
        await est.search("", 1, filtro(est, ""));
        assert.deepEqual(chiamate, ["cams", "kpm", "korz", "sifang"]);
        memoria.set(preferenza.key, "valore sconosciuto");
        assert.equal(est.homeSource(), "");
        assert.equal(meta.typeSource, "single");
    }
});

test("Richieste concorrenti uguali unite; HTTP 429 rispettato anche cambiando istanza", async () => {
    const memoria = new Map();
    const { est } = avvia(false, memoria);
    let chiamate = 0;
    est.client.get = async () => {
        chiamate++;
        return { statusCode: 429, headers: { "retry-after": "45" }, body: "" };
    };
    const filtroForum = filtro(est, "98t");
    const esito = await Promise.allSettled([est.search("", 1, filtroForum), est.search("", 1, filtroForum)]);
    assert.ok(esito.every(e => e.status === "rejected" && /429/.test(e.reason.message)));
    const altro = avvia(true, memoria).est;
    altro.client.get = est.client.get;
    await assert.rejects(altro.search("", 1, filtroForum), /429/);
    assert.equal(chiamate, 1);
});

// Fixture anonimizzate delle bacheche: nessuna richiesta alla CDN o agli account.
function videoKorz(cifra) {
    const guid = [8, 4, 4, 4, 12].map(n => cifra.repeat(n)).join("-");
    return {
        source: 2, media_type: 2, is_adult: 0, stream_guid: guid,
        file_path: "https://vz-959f8e2a-389.b-cdn.net/" + guid + "/playlist.m3u8",
        thumbnail_path: "",
    };
}

function pubblicoKorz(id, modifiche = {}) {
    return {
        id, visibility: 1, is_unlocked: true, price: 0,
        content: "Titolo di prova " + id, creator_name: "Autore " + id,
        created_at: "2026-01-01 12:00:00", media: [videoKorz("0")],
        ...modifiche,
    };
}

function feedKorz(richiesta, posts, total) {
    const { page, type } = richiesta;
    return risposta({ status: true, data: { page, type, total, posts } });
}

test("Catalogo: un accesso negato non blocca le altre fonti e non provoca tentativi a ogni pagina", async () => {
    for (const stato of [401, 403]) {
        const { est } = avvia(true);
        let chiamate = 0;
        est.directList = async (sito, pagina) => ({
            list: [{ link: sito.key + pagina }],
            hasNextPage: true,
        });
        est.client.post = async () => {
            chiamate++;
            return { statusCode: stato, body: "" };
        };
        est.client.get = est.client.post;
        const prima = await est.getLatestUpdates(1);
        assert.equal(prima.hasNextPage, true);
        assert.equal(prima.list.length, 2);
        const seconda = await est.getLatestUpdates(2);
        assert.equal(seconda.list.length, 2);
        assert.equal(chiamate, 2);
        for (const fonte of ["korz", "sifang"]) {
            await assert.rejects(est.search("", 1, filtro(est, fonte)), errore => errore.status === stato);
        }
        assert.equal(chiamate, 4);
    }
});

test("Korz: solo post gratuiti accessibili, non anteprime, elementi bloccati o JAV", async () => {
    const { est } = avvia();
    const dati = [
        pubblicoKorz(1),
        pubblicoKorz(2, { is_unlocked: false, public_preview: 1 }),
        pubblicoKorz(3, { visibility: 2 }),
        pubblicoKorz(4, { price: 10 }),
        pubblicoKorz(5, { media: [{ ...videoKorz("0"), file_path: "" }] }),
        pubblicoKorz(6, { content: "JAV" }),
        pubblicoKorz(7, { media: [{ ...videoKorz("1"), media_type: 1 }] }),
        pubblicoKorz(1),
    ];
    let richieste = 0;
    est.client.post = async (url, headers, corpo) => {
        richieste++;
        assert.equal(url, "https://korz.one/api/post/feed.php");
        const parametro = corpoJson(headers, corpo);
        assert.deepEqual(parametro, { type: 5, page: 1, limit: 12, media_filter: 2 });
        return feedKorz(parametro, dati, dati.length);
    };
    const pagina = await est.search("", 1, sezioneKorz(est, "free"));
    assert.equal(pagina.list.length, 1);
    assert.equal(pagina.hasNextPage, false);
    assert.equal(pagina.list[0].link, "https://korz.one/post_detail.php?id=1");
    assert.equal(richieste, 1);
});

test("Korz: la bacheca predefinita di tipo 1 non passa per la 5 né finisce in cache", async () => {
    for (const tv of [false, true]) {
        const { est } = avvia(tv);
        let post = 0;
        est.client.post = async (url, headers, corpo) => {
            const dati = corpoJson(headers, corpo);
            post++;
            assert.equal(dati.type, 5);
            if (post === 1) return feedKorz({ ...dati, type: 1 }, [pubblicoKorz(10)], 1);
            return feedKorz(dati, [pubblicoKorz(11)], 1);
        };
        const filtri = sezioneKorz(est, "free");
        await assert.rejects(est.search("", 1, filtri), /bacheca/);
        const seconda = await est.search("", 1, filtri);
        assert.equal(seconda.list.length, 1);
        assert.ok(seconda.list[0].link.endsWith("id=11"));
        assert.equal(post, 2);
    }
});

test("Korz: classifica e recenti concorrenti non si scambiano i risultati POST", async () => {
    const { est } = avvia();
    const tipi = [];
    est.client.post = async (url, headers, corpo) => {
        const richiesta = corpoJson(headers, corpo);
        tipi.push(richiesta.type);
        return feedKorz(richiesta, [pubblicoKorz(richiesta.type)], 1);
    };
    const [popolari, recenti, duplicata] = await Promise.all([
        est.korzList(1, "", true),
        est.korzList(1, "", false),
        est.korzList(1, "", false),
    ]);
    assert.deepEqual(tipi, [6, 5]);
    assert.ok(popolari.list[0].link.endsWith("id=6"));
    assert.ok(recenti.list[0].link.endsWith("id=5"));
    assert.equal(duplicata.list[0].link, recenti.list[0].link);
});

test("Korz: ricerca anche nella seconda pagina, massimo due letture e riuso delle pagine", async () => {
    const { est } = avvia();
    const pagine = [];
    est.client.post = async (url, headers, corpo) => {
        const richiesta = corpoJson(headers, corpo);
        pagine.push(richiesta.page);
        const items = Array.from({ length: 12 }, (_, i) => pubblicoKorz(i + 1 + 12 * (richiesta.page - 1)));
        return feedKorz(richiesta, items, 36);
    };
    const filtri = sezioneKorz(est, "free");
    const primo = await est.search("autore 23", 1, filtri);
    assert.equal(primo.list.length, 1);
    assert.equal(primo.hasNextPage, true);
    const altro = await est.search("Titolo di prova 15", 1, filtri);
    assert.equal(altro.list.length, 1);
    assert.deepEqual(pagine, [1, 2]);
});

test("Korz: più video nella stessa scheda, master soltanto al tocco, qualità verticali corrette", async () => {
    for (const tv of [false, true]) {
        const { est } = avvia(tv);
        const media = [videoKorz("0"), videoKorz("1")];
        let letture = 0;
        let playlist = 0;
        est.client.post = async (url, headers, corpo) => {
            letture++;
            assert.equal(url, "https://korz.one/api/post/detail.php");
            assert.deepEqual(corpoJson(headers, corpo), { id: 7 });
            return risposta({ status: true, data: pubblicoKorz(7, { status: 2, media }) });
        };
        est.client.get = async (url, headers) => {
            playlist++;
            assert.equal(url, media[1].file_path);
            assert.equal(headers.Referer, "https://korz.one/");
            return {
                statusCode: 200,
                body: [
                    "#EXTM3U",
                    "#EXT-X-STREAM-INF:BANDWIDTH=340000,RESOLUTION=366x640",
                    "360p/prova.m3u8",
                    "#EXT-X-STREAM-INF:BANDWIDTH=1210000,RESOLUTION=732x1280",
                    "720p/prova.m3u8",
                ].join("\n"),
            };
        };
        const scheda = await est.getDetail("https://korz.one/post_detail.php?id=7");
        assert.equal(scheda.chapters.length, 2);
        assert.notEqual(scheda.chapters[0].url, scheda.chapters[1].url);
        assert.equal(scheda.chapters[1].dateUpload, String(Date.parse("2026-01-01T04:00:00Z")));
        assert.equal(playlist, 0);
        const video = await est.getVideoList(scheda.chapters[1].url);
        assert.equal(letture, 1);
        assert.equal(video[0].headers.Referer, "https://korz.one/");
        if (tv) {
            assert.equal(playlist, 0);
            assert.equal(video[0].url, media[1].file_path);
        } else {
            assert.equal(playlist, 1);
            assert.ok(video[0].quality.startsWith("720p"));
            assert.ok(video[0].url.endsWith("/720p/prova.m3u8"));
            assert.ok(video[1].quality.startsWith("360p"));
        }
    }
});

test("Korz: non si riapre un video dopo la revoca dell'accesso pubblico", async () => {
    const { est } = avvia();
    est.client.post = async () => risposta({ status: true, data: pubblicoKorz(7, { is_unlocked: false }) });
    await assert.rejects(est.getDetail("https://korz.one/post_detail.php?id=7"), /non offre video pubblici/);
});

// Struttura delle pagine pubbliche ridotta ai soli campi usati. Gli identificativi
// sono di prova e non viene trasmesso né registrato alcun URL temporaneo reale.
const baseSifang = "https://sfktv66.com";
const postSifang = baseSifang + "/archives/123456/";
const hlsSifang = "https://op.orwebn.cn/" + "0".repeat(7) + "/" + "0".repeat(32) + "/" + "0".repeat(32) + ".m3u8?prova=a%2Bb&numero=2";

function nodoSifang(attributi = {}, testo = "", figli = {}) {
    return {
        text: testo,
        attr: nome => attributi[nome] || "",
        select: selettore => figli[selettore] || [],
        selectFirst: selettore => figli[selettore]?.[0] || null,
    };
}

function riproduttoreSifang(id, url, extra = {}) {
    return nodoSifang({
        "data-video_id": id,
        "data-post_id": "123456",
        "data-config": JSON.stringify({ video: { type: "hls", url } }),
        ...extra,
    });
}

function paginaSifang(lettori) {
    return nodoSifang({}, "", {
        ".novel-title h1": [nodoSifang({}, "Titolo di prova")],
        ".novel-info .title h2": [nodoSifang({}, "Autore")],
        ".text-content .dplayer[data-config]": lettori,
        'meta[property="og:image"]': [nodoSifang({ content: baseSifang + "/logo.png" })],
        'meta[property="article:published_time"]': [nodoSifang({ content: "2026-01-01T08:00:00+08:00" })],
    });
}

// Solo frasi di prova: non contattare siti, traduttori o lettori veri.
function traduttoreSifang(ambiente, rispondi) {
    const chiamate = [];
    ambiente.Client = class {
        constructor(opzioni) {
            this.opzioni = opzioni;
        }
        async post(url, headers, body) {
            const modulo = new URLSearchParams(body);
            chiamate.push({ url, headers, modulo, opzioni: this.opzioni });
            return rispondi(modulo.get("q"));
        }
    };
    return chiamate;
}

function testoSifang(ambiente, titoli) {
    const richieste = [];
    ambiente.est.client.get = async url => {
        richieste.push(url);
        return { statusCode: 200, body: "elenco" };
    };
    ambiente.Document = class {
        constructor() {
            const schede = titoli.map((titolo, n) => nodoSifang({
                href: "/archives/" + (n + 1) + "/", title: titolo,
            }, "", {
                ".is-video": [nodoSifang()],
                ".rank-card-content-content-name": [nodoSifang({}, titolo)],
            }));
            const autore = nodoSifang({ href: "/author/22/" }, "", {
                ".xqbj-list-rows-bottom-tags-text": [nodoSifang({}, "Autore 22")],
            });
            const righe = schede.map(link => nodoSifang({}, "", {
                ".xqbj-list-rows-image a[href]": [link],
                ".xqbj-list-rows-bottom-tags-tag": [autore],
            }));
            return nodoSifang({}, "", {
                "a.rank-card-two[href]": schede,
                ".meritvideo-list .xqbj-list-rows": righe,
                ".van-pagination1 a[href]": [nodoSifang({ href: "/order/today/page/2/" })],
            });
        }
    };
    return richieste;
}

function articoloCineseSifang(ambiente) {
    const lettore = riproduttoreSifang("10", hlsSifang);
    const richieste = [];
    ambiente.est.client.get = async url => {
        richieste.push(url);
        const body = url === postSifang ? "scheda" : "#EXTM3U\n#EXTINF:3,\n#EXT-X-ENDLIST";
        return { statusCode: 200, body };
    };
    ambiente.Document = class {
        constructor() {
            return nodoSifang({}, "", {
                ".novel-title h1": [nodoSifang({}, "海边散步")],
                ".novel-info .title h2": [nodoSifang({}, "Autore privato")],
                ".text-content .dplayer[data-config]": [lettore],
                ".tags-group2 a": ["摄影", "第一季", "Foto", "第一季"].map(t => nodoSifang({}, t)),
                'meta[property="og:description"]': [nodoSifang({ content: "两位朋友在海边拍摄日出。" })],
                'meta[property="article:published_time"]': [nodoSifang({ content: "2026-01-01T08:00:00+08:00" })],
            });
        }
    };
    return richieste;
}

test("SifangKTV: parole chiave sul dispositivo o testo originale a scelta, numeri cinesi, nessun invio", async () => {
    for (const tv of [false, true]) {
        const memoria = new Map();
        const ambiente = avvia(tv, memoria);
        const { est } = ambiente;
        const lingua = est.getSourcePreferences().find(p => p.key === "asian_translation");
        assert.equal(lingua.listPreference.valueIndex, 0);
        assert.deepEqual(Array.from(lingua.listPreference.entryValues), ["google", "local", "zh"]);
        assert.equal(est.language(), "google");
        memoria.set(lingua.key, "local");
        const originale = "AI短剧《旅行》第二十八期";
        const richieste = testoSifang(ambiente, [originale, "Titolo di prova"]);
        const chiamate = traduttoreSifang(ambiente, () => risposta({}));
        const locale = await est.search("", 1, filtro(est, "sifang"));
        assert.equal(locale.hasNextPage, true);
        assert.match(locale.list[0].name, /^Puntata 28 · Miniserie IA · Viaggio — AI短剧/);
        assert.ok(locale.list[0].name.endsWith(" · Autore 22"));
        assert.equal(locale.list[1].name, "Titolo di prova · Autore 22");
        assert.equal(est.sifangNumber("一百零三"), "103");
        assert.deepEqual(Array.from(est.sifangKeywords("第一季第十二集第9章", 3)), ["Stagione 1", "Episodio 12", "Capitolo 9"]);
        memoria.set(lingua.key, "zh");
        const ripristino = await est.search("", 1, filtro(est, "sifang"));
        assert.equal(ripristino.list[0].name, originale + " · Autore 22");
        assert.equal(chiamate.length, 0);
        assert.equal(richieste.length, 1);
        // Se la scelta non si può leggere, il testo non viene inviato.
        ambiente.SharedPreferences = class {
            get() { throw new Error("Preferenza non disponibile"); }
        };
        assert.equal(est.language(), "local");
    }
});

test("SifangKTV: una POST per pagina, anche per ricerca e popolari, senza contatti o URL nel corpo", async () => {
    for (const tv of [false, true]) {
        const memoria = new Map();
        const ambiente = avvia(tv, memoria);
        const { est } = ambiente;
        const titoli = ["海边散步", "海边散步", "Titolo", "第一季", "奇妙 https://example.invalid/", "照片 utente@example.invalid"];
        const richieste = testoSifang(ambiente, titoli);
        const chiamate = traduttoreSifang(ambiente, () => risposta({
            sentences: [{ trans: "[1] Passeggiata al mare\n" }, { trans: "[2] Stagione 1" }, { translit: "" }],
        }));
        const libere = await est.search("", 1, filtro(est, "sifang"));
        assert.equal(libere.list[0].name, "Passeggiata al mare · Autore 22");
        assert.equal(libere.list[1].name, libere.list[0].name);
        assert.notEqual(libere.list[1].link, libere.list[0].link);
        assert.equal(libere.list[3].name, "Stagione 1 · Autore 22");
        assert.equal(libere.hasNextPage, true);
        await est.search("", 1, filtro(est, "sifang"));
        assert.equal(chiamate.length, 1);
        const ricerca = await est.search("termine privato", 1, filtro(est, "sifang"));
        assert.equal(ricerca.list[3].name, "Stagione 1 · Autore 22");
        const popolari = await est.browse(1, "", "sifang", true);
        assert.equal(popolari.list[0].name, "Passeggiata al mare");
        // I titoli già tradotti non tornano al traduttore, neppure cambiando istanza.
        const altra = avvia(tv, memoria);
        testoSifang(altra, titoli);
        const nuove = traduttoreSifang(altra, () => risposta({}));
        assert.equal((await altra.est.search("", 1, filtro(altra.est, "sifang"))).list[3].name, "Stagione 1 · Autore 22");
        assert.equal(nuove.length, 0);
        assert.equal(chiamate.length, 1);
        assert.equal(richieste.length, 3);
        for (const { url, headers, modulo, opzioni } of chiamate) {
            assert.equal(new URL(url).origin, "https://translate.googleapis.com");
            assert.equal(new URL(url).searchParams.has("q"), false);
            assert.equal(modulo.get("sl"), "zh-CN");
            assert.equal(modulo.get("tl"), "it");
            assert.equal(modulo.get("q"), "[1] 海边散步。\n[2] 第一季。");
            assert.deepEqual(Object.keys(headers).sort(), ["Accept", "Content-Type"]);
            assert.match(headers["Content-Type"], /^application\/x-www-form-urlencoded/);
            assert.equal(opzioni.followRedirects, false);
        }
    }
});

test("SifangKTV: titolo, testo e tag in italiano senza alterare autore, data, URL e lettore", async () => {
    for (const tv of [false, true]) {
        const memoria = new Map();
        const ambiente = avvia(tv, memoria);
        const { est } = ambiente;
        const richieste = articoloCineseSifang(ambiente);
        const chiamate = traduttoreSifang(ambiente, () => risposta({
            sentences: [{ trans: "[1] Passeggiata al mare\n[2] Due amici fotografano l’alba in spiaggia.\n[3] Foto\n[4] Stagione 1" }],
        }));
        const d = await est.getDetail(postSifang);
        assert.equal(d.name, "Passeggiata al mare");
        assert.equal(d.description, "Due amici fotografano l’alba in spiaggia.\n\nTitolo originale: 海边散步");
        assert.equal(d.author, "Autore privato");
        assert.deepEqual(Array.from(d.genre), ["SifangKTV", "Cina", "Foto", "Stagione 1"]);
        assert.equal(d.link, postSifang);
        assert.equal(d.chapters[0].url, postSifang + "#video=10");
        assert.equal(d.chapters[0].dateUpload, String(Date.parse("2026-01-01T00:00:00Z")));
        assert.equal(chiamate[0].modulo.get("q"), "[1] 海边散步。\n[2] 两位朋友在海边拍摄日出。\n[3] 摄影。\n[4] 第一季。");
        await est.getDetail(postSifang);
        assert.equal(richieste.length, 1);
        const video = await est.getVideoList(d.chapters[0].url);
        assert.equal(video[0].url, hlsSifang);
        memoria.set("asian_translation", "zh");
        const originale = await est.getDetail(postSifang);
        assert.equal(originale.name, "海边散步");
        assert.equal(originale.description, "两位朋友在海边拍摄日出。");
        assert.equal(chiamate.length, 1);
    }
});

test("SifangKTV: un episodio già salvato non avvia traduzioni neppure con il servizio abilitato", async () => {
    const ambiente = avvia();
    const richieste = articoloCineseSifang(ambiente);
    const chiamate = traduttoreSifang(ambiente, () => risposta({}));
    await ambiente.est.getVideoList(postSifang + "#video=10");
    assert.deepEqual(richieste, [postSifang, hlsSifang]);
    assert.equal(chiamate.length, 0);
});

test("SifangKTV: traduzione interrotta o righe invertite, nessuna associazione al post sbagliato", async () => {
    for (const esito of [
        risposta({ sentences: [{ trans: "[2] Due\n[1] Uno\n[3] Tre\n[4] Quattro" }] }),
        risposta({ sentences: [{ trans: "[1] Titolo troncato" }] }),
        { statusCode: 200, body: "<html></html>" },
        { statusCode: 503, body: "" },
    ]) {
        const ambiente = avvia();
        articoloCineseSifang(ambiente);
        traduttoreSifang(ambiente, () => esito);
        const d = await ambiente.est.getDetail(postSifang);
        assert.ok(d.name.endsWith("海边散步"));
        assert.match(d.description, /Traduzione online non disponibile/);
        assert.match(d.description, /Parole chiave:/);
        assert.match(d.description, /Descrizione originale: 两位朋友在海边拍摄日出。/);
        assert.equal(d.chapters.length, 1);
    }
});

test("SifangKTV: HTTP 429 del traduttore non interrompe l’elenco o il lettore e non viene ritentato subito", async () => {
    const memoria = new Map();
    const ambiente = avvia(false, memoria);
    testoSifang(ambiente, ["海边散步"]);
    const chiamate = traduttoreSifang(ambiente, () => ({
        statusCode: 429, headers: { "retry-after": "90" }, body: "",
    }));
    const elenco = await ambiente.est.search("", 1, filtro(ambiente.est, "sifang"));
    assert.equal(elenco.list.length, 1);
    // Google blocca più a lungo chi insiste: senza indicazioni l'attesa è di 15 minuti.
    assert.ok(Number(memoria.get("asian_retry_translation")) > Date.now() + 80000);
    const senzaIndicazioni = avvia().est;
    senzaIndicazioni.errorFor({ key: "translation", name: "Prova", pause: 900000 }, 429, {});
    assert.ok(senzaIndicazioni._paused.translation > Date.now() + 890000);
    assert.ok(!memoria.has("asian_retry_sifang"));
    assert.equal(chiamate.length, 1);
    const altro = avvia(false, memoria);
    articoloCineseSifang(altro);
    const ripetizioni = traduttoreSifang(altro, () => risposta({}));
    const d = await altro.est.getDetail(postSifang);
    assert.match(d.description, /429/);
    assert.equal((await altro.est.getVideoList(d.chapters[0].url))[0].url, hlsSifang);
    assert.equal(ripetizioni.length, 0);
});

test("SifangKTV: se il traduttore cade, l’elenco arriva con le parole chiave e senza un secondo tentativo", async () => {
    const ambiente = avvia();
    testoSifang(ambiente, ["海边散步", "清晨"]);
    const chiamate = traduttoreSifang(ambiente, () => ({ statusCode: 503, body: "" }));
    const elenco = await ambiente.est.search("", 1, filtro(ambiente.est, "sifang"));
    assert.deepEqual(Array.from(elenco.list, v => v.name), ["Al mare · Passeggiata — 海边散步 · Autore 22", "清晨 · Autore 22"]);
    assert.equal(chiamate.length, 1);
});

test("SifangKTV: le parole chiave non sostituiscono un titolo ignoto e i recapiti non vanno al traduttore", async () => {
    const ambiente = avvia();
    const { est } = ambiente;
    const chiamate = traduttoreSifang(ambiente, () => risposta({}));
    const soloLocale = await est.italian(["清晨"], "local");
    assert.equal(est.sifangLabel("清晨", soloLocale, 3), "清晨");
    assert.deepEqual(Array.from(est.sifangKeywords("微电影《春天》", 3)), ["Cortometraggio"]);
    assert.deepEqual(Array.from(est.sifangKeywords("旅行摄影比赛", 4)), ["Gara", "Fotografia", "Viaggio"]);
    assert.deepEqual(Array.from(est.sifangKeywords("短劇第二十一集", 3)), ["Episodio 21", "Miniserie"]);
    await est.italian(["@utente 图文", "https://example.invalid/照片", "测试".repeat(3600)], "google");
    assert.equal(chiamate.length, 0);
});

// Traduttore finto: a ogni riga numerata, chiusa dal punto, risponde con la voce
// del dizionario e lo stesso punto, come fa il servizio vero.
function dizionario(ambiente, voci) {
    return traduttoreSifang(ambiente, testo => risposta({
        sentences: testo.split("\n").map((riga, i, tutte) => {
            const [, numero, originale] = /^(\[\d+\] )(.*?)[.。]$/.exec(riga);
            assert.ok(voci[originale], "Testo non previsto: " + originale);
            return { trans: numero + voci[originale] + "." + (i < tutte.length - 1 ? "\n" : "") };
        }),
    }));
}

test("Traduttore: righe chiuse dal punto, numeri persi tollerati, righe scambiate o rimaste in cinese scartate", async () => {
    const { est } = avvia();
    assert.equal(est.phrase("海边 散步  4K"), "海边，散步 4K。");
    assert.equal(est.phrase("【海边】 散步！"), "【海边】，散步！");
    assert.equal(est.phrase("바다 산책"), "바다 산책.");
    assert.equal(est.phrase("高校日常"), "大学日常。");
    const testi = ["海边散步", "日出。", "第三"];
    const coppie = righe => Array.from(est.pair(righe, testi), c => c[1]);
    assert.deepEqual(coppie(["[1] Mare.", "[2] Alba.", "[3] Terzo\u200b."]), ["Mare", "Alba.", "Terzo"]);
    assert.deepEqual(coppie(["[1] Mare.", "2. Alba.", "【3】 Terzo."]), ["Mare", "Alba.", "Terzo"]);
    assert.deepEqual(coppie(["[1] Mare.", "Alba.", "[3] 第三."]), ["Mare", "Alba."]);
    assert.throws(() => coppie(["[2] Alba.", "[1] Mare.", "[3] Terzo."]), /Numerazione/);
    assert.throws(() => coppie(["Mare.", "Alba.", "[3] Terzo."]), /Numerazione/);
    assert.throws(() => coppie(["[1] Mare.", "[2] Alba."]), /incomplete/);
});

test("Asian: titoli di tutte le fonti in italiano, una POST per lingua, autori e nomi d’arte invariati", async () => {
    for (const tv of [false, true]) {
        const memoria = new Map();
        const ambiente = avvia(tv, memoria);
        const { est } = ambiente;
        const elenchi = {
            cams: ["utente_7 — January 1, 2026"], kpm: ["A Walk by the Sea (2026)", "바다 산책"], "98t": ["海边散步 4K"],
        };
        // Le voci in memoria sono condivise con gli altri filtri: non vanno modificate.
        const elenco = chiave => ({
            list: elenchi[chiave].map((name, n) => Object.freeze({ name, link: chiave + n, imageUrl: "" })), hasNextPage: false,
        });
        est.serverSetting = () => "http://127.0.0.1:11470";
        est.directList = async sito => elenco(sito.key);
        est.forumList = async () => elenco("98t");
        est.sifangList = async () => ({ list: [], hasNextPage: false });
        est.client.post = async (url, headers, corpo) => feedKorz(corpoJson(headers, corpo), [
            pubblicoKorz(1, { creator_name: "海边", content: "海边散步\n第二行" }), pubblicoKorz(2, { creator_name: "海边", content: "海边" }),
        ], 2);
        const chiamate = dizionario(ambiente, {
            "바다 산책": "Passeggiata coreana", "A Walk by the Sea (2026)": "Una passeggiata sul mare (2026)",
            "海边散步 4K": "Passeggiata al mare 4K", "海边散步": "Passeggiata al mare",
        });
        const nomi = Array.from((await est.getLatestUpdates(1)).list, v => v.name);
        assert.deepEqual(nomi.map(n => n.replace(/ · \d\d\/\d\d\/\d{4}$/, "")), [
            "[Asian Cams] utente_7 — January 1, 2026", "[Film coreani] Una passeggiata sul mare (2026)",
            "[Korz] 海边 · Passeggiata al mare", "[98T] Passeggiata al mare 4K", "[Film coreani] Passeggiata coreana", "[Korz] 海边",
        ]);
        const inviati = Object.fromEntries(chiamate.map(c => [c.modulo.get("sl"), c.modulo.get("q")]));
        assert.deepEqual(inviati, {
            "zh-CN": "[1] 海边散步。\n[2] 海边散步 4K。\n[3] A Walk by the Sea (2026).", ko: "[1] 바다 산책.",
        });
        assert.equal(chiamate.length, 2);
        assert.equal((await est.search("", 1, filtro(est, "98t"))).list[0].name, "98T · Passeggiata al mare 4K");
        assert.equal(chiamate.length, 2);
        // Toccando un titolo o un tag in italiano si cerca quello pubblicato dal sito.
        assert.equal(est.original("Passeggiata coreana"), "바다 산책");
        assert.equal(est.original("98T · passeggiata al mare 4k"), "海边散步 4K");
        assert.equal(est.original("altro"), "altro");
        memoria.set("asian_translation", "zh");
        assert.equal((await est.search("", 1, filtro(est, "98t"))).list[0].name, "98T · 海边散步 4K");
        assert.equal(chiamate.length, 2);
    }
});

test("Asian: se il coreano non viene tradotto, il cinese della stessa pagina resta in italiano", async () => {
    const ambiente = avvia();
    traduttoreSifang(ambiente, testo => testo.includes("바다") ? { statusCode: 503, body: "" } :
        risposta({ sentences: [{ trans: "[1] Passeggiata al mare" }] }));
    const esito = await ambiente.est.italian(["바다 산책", "海边散步"], "google");
    assert.equal(esito.translated.get("海边散步"), "Passeggiata al mare");
    assert.equal(esito.translated.has("바다 산책"), false);
    assert.match(esito.notice, /non disponibile/);
});

test("Film coreani: la trama del sito compare in italiano, il titolo inglese resta in fondo", async () => {
    const indirizzo = "https://koreanpornmovie.com/esempio/";
    for (const lingua of ["google", "zh"]) {
        const ambiente = avvia(false, new Map([["asian_translation", lingua]]));
        const nodo = nodoSifang;
        ambiente.est.client.get = async () => ({ statusCode: 200, body: "<main></main>" });
        ambiente.Document = class {
            constructor() {
                return nodo({}, "", {
                    ".entry-title": [nodo({}, "A Walk by the Sea")],
                    "#video-actors a": [nodo({}, "Kim Prova")],
                    ".tags-list a": [nodo({}, "Romance"), nodo({}, "Kim Prova")],
                    ".video-description .desc p": [nodo({}, "This movie synopsis:"), nodo({}, "Two friends meet."), nodo({}, "They walk.")],
                });
            }
        };
        const chiamate = dizionario(ambiente, {
            "A Walk by the Sea": "Una passeggiata sul mare", "Two friends meet": "Due amici si incontrano",
            "They walk": "Camminano", "Romance": "Romantico",
        });
        const scheda = await ambiente.est.getDetail(indirizzo);
        if (lingua === "zh") {
            assert.equal(scheda.name, "A Walk by the Sea");
            assert.equal(scheda.description, "Film coreani · Kim Prova\n\nTrama: Two friends meet.\nThey walk.");
            assert.equal(chiamate.length, 0);
            continue;
        }
        assert.equal(scheda.name, "Una passeggiata sul mare");
        assert.equal(scheda.description, "Film coreani · Kim Prova\n\nTrama: Due amici si incontrano.\nCamminano.\n\nTitolo originale: A Walk by the Sea");
        assert.deepEqual(Array.from(scheda.genre), ["Film coreani", "Romantico", "Kim Prova"]);
        assert.equal(scheda.author, "Kim Prova");
        assert.equal(chiamate.length, 1);
        assert.ok(!chiamate[0].modulo.get("q").includes("Kim Prova"));
    }
});

test("Korz: nella scheda ogni riga del post è tradotta, la riproduzione legge l’originale senza traduttore", async () => {
    const ambiente = avvia();
    const { est } = ambiente;
    const post = pubblicoKorz(5, { creator_name: "海边", content: "海边散步\r\nhttps://example.invalid/海边\r\n第二行" });
    est.client.post = async () => risposta({ status: true, data: post });
    est.client.get = async () => ({ statusCode: 200, body: "#EXTM3U\n#EXTINF:3,\n#EXT-X-ENDLIST" });
    const chiamate = dizionario(ambiente, { "海边散步": "Passeggiata al mare", "第二行": "Seconda riga" });
    const scheda = await est.getDetail("https://korz.one/post_detail.php?id=5");
    assert.equal(scheda.name, "海边 · Passeggiata al mare");
    assert.equal(scheda.author, "海边");
    assert.equal(scheda.description, "Passeggiata al mare\nhttps://example.invalid/海边\nSeconda riga");
    assert.equal(chiamate.length, 1);
    est._last = null;
    est._italian = null;
    assert.equal((await est.getVideoList(scheda.chapters[0].url)).length, 1);
    assert.equal(chiamate.length, 1);
});

test("98T: scheda in italiano con il titolo del sito in testa e il magnet ancora in fondo", async () => {
    const memoria = new Map([["asian_98t_playback", "library"]]);
    for (const nome of ["Asian", "98T P2P"]) {
        const ambiente = avvia(false, memoria, nome);
        const { est } = ambiente;
        const meta = { ...riga(3), name: "海边散步", description: "Unknown | 10 MB | via 98tang" };
        est.client.get = async url => risposta(url.includes("/meta/") ? { meta } : { streams: [{ infoHash: "a".repeat(40) }] });
        const chiamate = dizionario(ambiente, { "海边散步": "Passeggiata al mare" });
        const scheda = await est.getDetail(est.forumPath("meta", meta.id));
        // Le vecchie installazioni non hanno preferenze: lì nessun testo viene inviato.
        if (nome !== "Asian") {
            assert.equal(est.language(), "zh");
            assert.equal(scheda.name, "98T · 海边散步");
            assert.equal(chiamate.length, 0);
            continue;
        }
        assert.equal(scheda.name, "98T · Passeggiata al mare");
        const righe = scheda.description.split("\n");
        assert.equal(righe[0], "Titolo originale: 海边散步");
        assert.match(righe.at(-1), /^magnet:\?xt=urn:btih:a{40}$/);
        assert.equal(chiamate.length, 1);
    }
});

test("Asian: titoli che richiamano minori o riprese senza consenso restano fuori da elenchi e schede", async () => {
    const ambiente = avvia();
    const { est } = ambiente;
    testoSifang(ambiente, ["萝莉 标题", "海边散步", "女高中生 标题", "AI换脸 标题", "偷拍 标题"]);
    dizionario(ambiente, { "海边散步": "Passeggiata al mare" });
    const elenco = await est.search("", 1, filtro(est, "sifang"));
    assert.deepEqual(Array.from(elenco.list, v => v.link), [baseSifang + "/archives/2/"]);
    est.client.get = async () => risposta({ metas: [{ ...riga(1), name: "未成年 标题" }, riga(2)] });
    assert.deepEqual(Array.from((await est.search("", 1, filtro(est, "98t"))).list, v => v.name), ["98T · Titolo 2"]);
    assert.equal(est.korzPost(pubblicoKorz(3, { content: "小學生" }), true), null);
    est.client.get = async () => risposta({ meta: { ...riga(1), name: "萝莉", description: "via 98tang" } });
    await assert.rejects(est.getDetail(est.forumPath("meta", riga(1).id)), /contenuto escluso/);
    // Le parole comuni che si somigliano e gli adulti non vengono scartati.
    for (const [testo, atteso] of [
        ["몰카 영상", true], ["私拍视频流出", true], ["17岁", true], ["十六岁", true], ["超嫩学生妹", true], ["高二女生", true], ["로리 영상", true],
        ["글로리", false], ["칼로리", false], ["无码流出", false], ["二十岁", false], ["19岁大学生", false], ["117岁", false], ["Titolo", false],
    ]) {
        assert.equal(est.banned(testo), atteso, testo);
    }
});

test("SifangKTV: l’avviso con i nuovi indirizzi del sito non entra fra i video in classifica", async () => {
    const ambiente = avvia();
    testoSifang(ambiente, ["回家的路", "Titolo di prova"]);
    const elenco = await ambiente.est.browse(1, "", "sifang", true);
    assert.deepEqual(Array.from(elenco.list, v => v.link), [baseSifang + "/archives/2/"]);
});

test("SifangKTV: classifica unica, aggiornamenti e ricerca negli articoli con pagine distinte", async () => {
    const ambiente = avvia();
    const { est } = ambiente;
    const leggi = [];
    const titolo = "AI短剧";
    const ricerca = "/search_contents/" + encodeURIComponent(titolo) + "/";
    est.client.get = async url => {
        leggi.push(url);
        return { statusCode: 200, body: url };
    };
    ambiente.Document = class {
        constructor(url) {
            const scheda = nodoSifang({ href: postSifang, title: "Esempio" }, "", {
                ".is-video": [nodoSifang()],
                ".rank-card-content-content-name": [nodoSifang({}, "Titolo in classifica")],
            });
            const errata = nodoSifang({ href: "https://example.invalid/archives/123456/", title: "Esterna" });
            const elemento = indirizzo => nodoSifang({}, "", { ".xqbj-list-rows-image a[href]": [indirizzo] });
            const seguenti = ["/order/today/page/2/", ricerca + "2/"].map(href => nodoSifang({ href }));
            return nodoSifang({}, "", {
                "a.rank-card-two[href]": [scheda],
                ".meritvideo-list .xqbj-list-rows": [elemento(scheda), elemento(scheda), elemento(errata), nodoSifang()],
                ".van-pagination1 a[href]": seguenti,
            });
        }
    };
    const filtri = filtro(est, "sifang");
    const classifica = await est.browse(1, "", "sifang", true);
    assert.equal(classifica.list[0].name, "Titolo in classifica");
    assert.equal(classifica.hasNextPage, false);
    assert.equal((await est.browse(2, "", "sifang", true)).list.length, 0);
    assert.equal((await est.search("", 1, filtri)).hasNextPage, true);
    assert.equal((await est.search("", 2, filtri)).hasNextPage, false);
    const prima = await est.search(titolo, 1, filtri);
    assert.equal(prima.list.length, 1);
    assert.equal(prima.hasNextPage, true);
    await est.search(titolo, 1, filtri);
    await est.search(titolo, 2, filtri);
    assert.deepEqual(leggi, ["/", "/order/today/", "/order/today/page/2/", ricerca, ricerca + "2/"].map(p => baseSifang + p));
});

// Tre post nell'elenco, con l'immagine cifrata scritta come sul sito.
function copertineSifang(ambiente, memoria = null) {
    const logo = baseSifang + "/logo.png";
    const cifrata = n => `https://pic.example/upload/${n}.png`;
    const chiamate = [];
    ambiente.est.client.get = async () => ({ statusCode: 200, body: "elenco" });
    ambiente.evaluateJavascriptViaWebview = async (url, headers, script, attesa) => {
        const lavoro = JSON.parse(/\)\((\{.*\})\)\.then\(/s.exec(script[0])[1]);
        chiamate.push({ url, script: script[0], attesa, lavoro });
        const esito = {};
        for (const [id, indirizzo] of lavoro.items) esito[id] = [indirizzo || cifrata(id), "data:image/jpeg;base64,COPERTINA" + id];
        delete esito["2"];
        return JSON.stringify(esito);
    };
    const schede = [1, 2, 3].map(n => nodoSifang({ href: `/archives/${n}/`, title: "Titolo " + n }, "", {
        ".is-video": [nodoSifang()],
        ".rank-card-content-content-name": [nodoSifang({}, "Titolo " + n)],
        "img[z-image-loader-url]": [nodoSifang({ "z-image-loader-url": "`" + cifrata(n) + "`" })],
    }));
    ambiente.Document = class {
        constructor() {
            return nodoSifang({}, "", {
                // La classifica del sito non ha immagini.
                "a.rank-card-two[href]": schede.map((s, i) => nodoSifang({ href: `/archives/${i + 1}/` }, "", {
                    ".rank-card-content-content-name": s.select(".rank-card-content-content-name"),
                })),
                ".meritvideo-list .xqbj-list-rows": schede.map(s => nodoSifang({}, "", { ".xqbj-list-rows-image a[href]": [s] })),
                'meta[property="og:image"]': [nodoSifang({ content: logo })],
            });
        }
    };
    return { logo, cifrata, chiamate };
}

test("SifangKTV: copertine decifrate con una sola Webview per pagina, logo dove mancano", async () => {
    const ambiente = avvia();
    const { logo, cifrata, chiamate } = copertineSifang(ambiente);
    const { est } = ambiente;
    const elenco = await est.search("", 1, filtro(est, "sifang"));
    assert.deepEqual(Array.from(elenco.list, v => v.imageUrl), ["data:image/jpeg;base64,COPERTINA1", logo, "data:image/jpeg;base64,COPERTINA3"]);
    assert.equal(chiamate.length, 1);
    assert.equal(chiamate[0].url, baseSifang + "/robots.txt");
    assert.deepEqual(chiamate[0].lavoro.items, [1, 2, 3].map(n => [String(n), cifrata(n)]));
    assert.ok(chiamate[0].attesa * 1000 > chiamate[0].lavoro.limit);
    // Il testo passato alla Webview è la funzione intera, senza dipendenze esterne.
    new vm.Script(chiamate[0].script);
    assert.match(chiamate[0].script, /^\(async function sifangThumbs\(job\) \{[\s\S]+JSON\.stringify\(found\);\s*\}\)\(\{/);

    // La classifica non ha immagini: la prima volta le trova negli articoli, poi le ricorda.
    await est.browse(1, "", "sifang", true);
    assert.deepEqual(chiamate[1].lavoro.items.map(i => i[1]), ["", "", ""]);
    est._sifang = null;
    await est.browse(1, "", "sifang", true);
    assert.deepEqual(chiamate[2].lavoro.items.map(i => i[1]), [cifrata(1), "", cifrata(3)]);
});

test("SifangKTV: Webview assente, fallita, rifiutata dalle preferenze o TV lasciano il logo", async () => {
    for (const caso of ["assente", "errore", "vuota", "preferenza", "tv"]) {
        const ambiente = avvia(caso === "tv");
        const { logo, chiamate } = copertineSifang(ambiente);
        if (caso === "assente") delete ambiente.evaluateJavascriptViaWebview;
        if (caso === "errore") ambiente.evaluateJavascriptViaWebview = async () => { throw new Error("Webview"); };
        if (caso === "vuota") ambiente.evaluateJavascriptViaWebview = async () => "";
        if (caso === "preferenza") {
            const Originale = ambiente.SharedPreferences;
            ambiente.SharedPreferences = class extends Originale {
                get(chiave) { return chiave === "asian_sifang_covers" ? "logo" : super.get(chiave); }
            };
        }
        const elenco = await ambiente.est.search("", 1, filtro(ambiente.est, "sifang"));
        assert.deepEqual(Array.from(elenco.list, v => v.imageUrl), [logo, logo, logo], caso);
        assert.equal(chiamate.length, 0, caso);
    }
});

test("SifangKTV: nella scheda l'immagine sta accanto all'episodio e la riproduzione non la richiede", async () => {
    const ambiente = avvia();
    const { chiamate, logo } = copertineSifang(ambiente);
    const { est } = ambiente;
    ambiente.Document = class {
        constructor() {
            const pagina = paginaSifang([riproduttoreSifang("10", hlsSifang)]);
            const cerca = pagina.selectFirst;
            pagina.selectFirst = s => s === ".text-content img[z-image-loader-url]"
                ? nodoSifang({ "z-image-loader-url": "https://pic.example/articolo.png" }) : cerca(s);
            return pagina;
        }
    };
    const scheda = await est.getDetail(postSifang);
    // Mangayomi salva la copertina solo se inizia con http: deve restare il logo.
    assert.equal(scheda.imageUrl, logo);
    assert.equal(scheda.chapters[0].thumbnailUrl, "data:image/jpeg;base64,COPERTINA123456");
    assert.deepEqual(chiamate[0].lavoro.items, [["123456", "https://pic.example/articolo.png"]]);
    est.client.get = async url => ({ statusCode: 200, body: url === postSifang ? "articolo" : "#EXTM3U\n#EXTINF:3,\n#EXT-X-ENDLIST" });
    est._last = null;
    await est.getVideoList(scheda.chapters[0].url);
    assert.equal(chiamate.length, 1);
});

test("SifangKTV: player appartenenti al post, niente script, duplicati o URL estranei", () => {
    const { est } = avvia();
    const valido = riproduttoreSifang("10", hlsSifang);
    const lettori = [
        valido, valido,
        riproduttoreSifang("11", hlsSifang, { "data-post_id": "123457" }),
        riproduttoreSifang("12", hlsSifang, { "data-config": "({ video: {} })" }),
        riproduttoreSifang("13", hlsSifang.replace("op.orwebn.cn", "op.orwebn.cn.example.invalid")),
        riproduttoreSifang("14", "javascript:void(0)"),
        riproduttoreSifang("15", hlsSifang.replace("numero=2", "numero=3")),
    ];
    const files = est.sifangFiles(paginaSifang(lettori), "123456");
    assert.deepEqual(Array.from(files, file => file.id), ["10", "15"]);
    assert.equal(files[0].url, hlsSifang);
});

test("SifangKTV: niente HLS prima del tocco, URL integro e intestazioni del lettore anche sulla TV", async () => {
    for (const tv of [false, true]) {
        const ambiente = avvia(tv);
        const { est } = ambiente;
        ambiente.Document = class {
            constructor() {
                return paginaSifang([riproduttoreSifang("10", hlsSifang)]);
            }
        };
        const richieste = [];
        est.client.get = async (url, headers) => {
            richieste.push({ url, headers });
            const body = url === postSifang ? "articolo" : "#EXTM3U\n#EXTINF:3,\n#EXT-X-ENDLIST";
            return { statusCode: 200, body };
        };
        const info = await est.getDetail(postSifang);
        assert.equal(info.chapters.length, 1);
        assert.equal(richieste.length, 1);
        assert.equal(info.chapters[0].url, postSifang + "#video=10");
        assert.equal(info.chapters[0].dateUpload, String(Date.parse("2026-01-01T00:00:00Z")));
        assert.ok(!JSON.stringify(info).includes(".m3u8"));
        const video = await est.getVideoList(info.chapters[0].url);
        assert.equal(video.length, 1);
        assert.equal(video[0].url, hlsSifang);
        assert.equal(video[0].originalUrl, hlsSifang);
        assert.equal(video[0].headers.Referer, baseSifang + "/");
        assert.ok(video[0].headers["User-Agent"]);
        assert.equal(richieste.length, tv ? 1 : 2);
        if (!tv) {
            assert.equal(richieste[1].url, hlsSifang);
            assert.equal(richieste[1].headers["User-Agent"], video[0].headers["User-Agent"]);
        }
        await assert.rejects(est.getVideoList(postSifang + "#video=12"), /non più presente/);
    }
});

test("SifangKTV: niente episodi fittizi quando sono presenti solo immagini", async () => {
    const ambiente = avvia();
    const { est } = ambiente;
    ambiente.Document = class {
        constructor() {
            return paginaSifang([]);
        }
    };
    const richieste = [];
    est.client.get = async url => {
        richieste.push(url);
        return { statusCode: 200, body: "post senza lettore" };
    };
    await assert.rejects(est.getDetail(postSifang), /non offre un video HLS diretto/);
    await assert.rejects(est.getDetail(postSifang + "?altro=1"), /non riconosciuto/);
    await assert.rejects(est.getVideoList(hlsSifang), /non riconosciuto/);
    assert.deepEqual(richieste, [postSifang]);
});

test("Elenchi misti: nomi delle sei fonti, cache invariata e titoli puliti col filtro", async () => {
    for (const tv of [false, true]) {
        const { est } = avvia(tv);
        est.serverSetting = () => "http://127.0.0.1:11470";
        const dati = new Map();
        function bacheca(key) {
            if (!dati.has(key)) {
                const item = Object.freeze({ name: "Titolo", link: key, imageUrl: "" });
                dati.set(key, { list: [item], hasNextPage: false });
            }
            return dati.get(key);
        }
        est.directList = async sito => bacheca(sito.key);
        est.sifangList = async () => bacheca("sifang");
        est.korzList = async () => bacheca("korz");
        est.forumList = async () => bacheca("98t");
        const nomi = esito => Array.from(esito.list, item => item.name);
        const completi = ["Korean BJ", "Asian Cams", "Film coreani", "Korz", "SifangKTV", "98T"];
        const titoli = elenco => elenco.map(sito => "[" + sito + "] Titolo");
        assert.deepEqual(nomi(await est.getLatestUpdates(1)), titoli(completi.slice(1)));
        assert.deepEqual(nomi(await est.getPopular(1)), titoli(["Korean BJ", "Asian Cams", "Korz", "SifangKTV"]));
        assert.deepEqual(nomi(await est.search("", 1, filtro(est, "sifang"))), ["Titolo"]);
        assert.deepEqual(nomi(await est.search("", 1, filtro(est, "korz"))), ["Titolo"]);
        assert.deepEqual(nomi(await est.search("", 1, filtro(est, "98t"))), ["98T · Titolo"]);
        assert.deepEqual(nomi(await est.search("prova", 1, [])), titoli(completi));
        assert.deepEqual(nomi(await est.getLatestUpdates(1)), titoli(completi.slice(1)));
    }
});

test("SifangKTV: autore e data dalla stessa riga, anche su mobile, senza aprire il post", async () => {
    const ambiente = avvia();
    const { est } = ambiente;
    const richieste = [];
    est.client.get = async url => {
        richieste.push(url);
        return { statusCode: 200, body: "elenco" };
    };
    function rigaPost(n, titolo, autore, giorno) {
        const testo = valore => nodoSifang({}, valore);
        const cella = (valore, extra, attr) => nodoSifang(attr, "", {
            ".xqbj-list-rows-bottom-tags-text": [testo(valore)], ...extra,
        });
        const link = nodoSifang({ href: "/archives/" + n + "/", title: titolo }, "", { ".is-video": [nodoSifang()] });
        return nodoSifang({}, "", {
            ".xqbj-list-rows-image a[href]": [link],
            ".xqbj-list-rows-bottom-tags-tag": [
                cella("12500", { ".xqbj-icon-view": [nodoSifang()] }),
                cella(autore, {}, { href: "/author/451/" }),
                cella("27", { ".xqbj-icon-comm": [nodoSifang()] }),
                cella(giorno, { ".xqbj-icon-time": [nodoSifang()] }),
            ],
        });
    }
    ambiente.Document = class {
        constructor() {
            return nodoSifang({}, "", {
                ".meritvideo-list .xqbj-list-rows": [
                    rigaPost(1, "Prima", "Canale A", "2026-01-02"),
                    rigaPost(2, "Canale B · Seconda", "Canale B", "2024年2月29日"),
                    rigaPost(3, "Terza", "", "2025-02-29"),
                ],
            });
        }
    };
    const risultati = await est.search("", 1, filtro(est, "sifang"));
    assert.deepEqual(Array.from(risultati.list, x => x.name), [
        "Prima · Canale A · 02/01/2026", "Canale B · Seconda · 29/02/2024", "Terza",
    ]);
    assert.equal(risultati.list[0].author, "Canale A");
    assert.equal(risultati.list[0].link, baseSifang + "/archives/1/");
    assert.deepEqual(richieste, [baseSifang + "/order/today/"]);
});

test("Korz: data locale del post anche dopo mezzanotte, senza duplicare autore o titolo in libreria", async () => {
    const { est } = avvia();
    const post = pubblicoKorz(42, { created_at: "2026-01-01 00:10:00" });
    const richieste = [];
    est.client.post = async (url, headers, corpo) => {
        richieste.push(url);
        if (url.endsWith("/feed.php")) return feedKorz(corpoJson(headers, corpo), [post], 1);
        return risposta({ status: true, data: post });
    };
    const esito = await est.search("", 1, filtro(est, "korz"));
    assert.equal(esito.list[0].name, "Autore 42 · Titolo di prova 42 · 01/01/2026");
    assert.equal(esito.list[0].author, "Autore 42");
    assert.equal(richieste.length, 1);
    const info = await est.getDetail(esito.list[0].link);
    assert.equal(info.name, "Autore 42 · Titolo di prova 42");
    assert.equal(info.chapters[0].dateUpload, String(Date.parse("2025-12-31T16:10:00Z")));
    assert.equal(richieste.length, 2);
});

test("Ricerca diretta: i video casuali della pagina senza risultati non sono corrispondenze", async () => {
    const ambiente = avvia();
    const { est } = ambiente;
    const nodo = nodoSifang;
    const filtri = filtro(est, "cams");
    est.client.get = async url => ({ statusCode: 200, body: "<main>" + url + "</main>" });
    ambiente.Document = class {
        constructor(html) {
            const suggeriti = html.includes("?s=assente");
            const link = nodo({ href: "/video/esempio/", title: "Esempio" });
            const scheda = nodo({}, "", { "a[href]": [link] });
            return nodo({}, "", {
                ".notfound-videos": suggeriti ? [scheda] : [],
                "article.loop-video": [scheda],
                ".pagination a[href]": [nodo({ href: "/page/2/" })],
            });
        }
    };
    const vuota = await est.search("assente", 1, filtri);
    assert.equal(vuota.list.length, 0);
    assert.equal(vuota.hasNextPage, false);
    const valida = await est.search("esempio", 1, filtri);
    assert.equal(valida.list.length, 1);
    assert.equal(valida.list[0].name, "Esempio");
    assert.equal(valida.hasNextPage, true);
});

test("Korean BJ: episodio solo per il lettore supportato, nessun tentativo sugli altri", async () => {
    const nodo = nodoSifang;
    const valido = "https://31cek.xyz/embed/kbj.php?v=prova";
    const esempio = "https://kbjclub.club/video/esempio/";
    for (const src of ["", "/embed/splay.php?v=prova", "https://example.invalid/embed/kbj.php?v=prova", valido]) {
        const ambiente = avvia();
        const { est } = ambiente;
        const richieste = [];
        est.client.get = async url => {
            richieste.push(url);
            if (url === valido) {
                return { statusCode: 200, body: 'source.src = "https://kbj.31cek.xyz/prova.mp4"' };
            }
            return { statusCode: 200, body: "<main></main>" };
        };
        ambiente.Document = class {
            constructor() {
                return nodo({}, "", {
                    ".entry-title": [nodo({}, "Esempio")],
                    ".video-player iframe": src ? [nodo({ src })] : [],
                    'meta[property="og:image"]': [nodo({ content: "/prova.webp" })],
                });
            }
        };
        const scheda = await est.getDetail(esempio);
        assert.deepEqual(richieste, [esempio]);
        assert.equal(scheda.imageUrl, "https://kbjclub.club/prova.webp");
        if (src === valido) {
            assert.equal(scheda.chapters.length, 1);
            const video = await est.getVideoList(scheda.chapters[0].url);
            assert.equal(video[0].url, "https://kbj.31cek.xyz/prova.mp4");
            assert.deepEqual(richieste, [esempio, valido]);
        } else {
            assert.equal(scheda.chapters.length, 0);
            assert.match(scheda.description, /lettore non compatibile/i);
            await assert.rejects(est.getVideoList(esempio), /lettore non compatibile/i);
            assert.deepEqual(richieste, [esempio]);
        }
    }
});

function anteprimaKorz(id, parametri = {}) {
    return pubblicoKorz(id, {
        visibility: 5, price: 50, is_unlocked: false,
        content: "Testo privato non utilizzabile",
        content_preview: "Anteprima di prova " + id,
        creator_avatar: "https://media.myfans.one/prova/avatar.jpg",
        media: [
            { media_type: 1, is_cover: 1, is_public: 1, file_path: "https://media.myfans.one/prova/pubblica.jpg" },
            videoKorz("a"),
        ],
        ...parametri,
    });
}

test("Korz: bacheca intera in Asian e nelle installazioni precedenti, senza fermarsi dopo 17 post", async () => {
    for (const nome of ["Asian", "Korz"]) {
        const { est } = avvia(false, new Map(), nome);
        const chiamate = [];
        est.client.post = async (url, headers, corpo) => {
            assert.equal(url, "https://korz.one/api/post/feed.php");
            const q = corpoJson(headers, corpo);
            assert.equal(q.type, 1);
            assert.equal(q.media_filter, 0);
            chiamate.push(q.page);
            const inizio = (q.page - 1) * q.limit;
            const posts = Array.from({ length: Math.min(184 - inizio, q.limit) }, (_, i) => {
                const id = inizio + i + 1;
                return id > 167 ? pubblicoKorz(id) : anteprimaKorz(id);
            });
            return feedKorz(q, posts, 184);
        };
        const filtri = nome === "Korz" ? est.getFilterList() : filtro(est, "korz");
        const risultati = [];
        for (let p = 1; p <= 4; p++) {
            const blocco = await est.search("", p, filtri);
            assert.equal(blocco.hasNextPage, p < 4);
            risultati.push(...blocco.list);
        }
        assert.equal(risultati.length, 184);
        assert.equal(new Set(risultati.map(s => s.link)).size, 184);
        assert.equal(risultati.filter(s => !s.name.startsWith("[Riservato]")).length, 17);
        assert.ok(risultati.every(s => s.imageUrl && !s.name.includes("Testo privato")));
        const ricercati = await est.search("autore 184", 1, filtri);
        assert.deepEqual(Array.from(ricercati.list, s => s.link), [risultati[183].link]);
        assert.deepEqual(chiamate, [1, 2, 3, 4]);
    }
});

test("Korz: tutti, video, album, popolari e gratuiti non condividono la fine pagina né la cache", async () => {
    for (const tv of [false, true]) {
        const { est } = avvia(tv, new Map(), "Korz");
        assert.equal(est.originMode, "korz");
        assert.equal(est.getSourcePreferences().length, 0);
        assert.equal(est.getFilterList().some(f => f.name === "Fonte"), false);
        const letture = [];
        est.client.post = async (url, headers, corpo) => {
            const q = corpoJson(headers, corpo);
            letture.push([q.type, q.media_filter, q.page]);
            if (q.media_filter === 1) {
                const img = { media_type: 1, file_path: "https://media.myfans.one/prova/album.jpg" };
                return feedKorz(q, [pubblicoKorz(2, { media: [img] })], 1);
            }
            if (q.type === 5) return feedKorz(q, [anteprimaKorz(1), pubblicoKorz(31)], 2);
            return feedKorz(q, [anteprimaKorz(100 * q.type + q.media_filter)], 1);
        };
        const album = await est.search("", 1, sezioneKorz(est, "albums"));
        assert.match(album.list[0].name, /^\[Album\]/);
        assert.ok(album.list[0].imageUrl.endsWith("album.jpg"));
        await est.search("", 1, sezioneKorz(est, "videos"));
        await est.getPopular(1);
        await est.getLatestUpdates(1);
        const gratis = await est.search("", 1, sezioneKorz(est, "free"));
        assert.equal(gratis.list.length, 1);
        assert.ok(gratis.list[0].link.endsWith("id=31"));
        assert.deepEqual(letture, [[1, 1, 1], [1, 2, 1], [6, 0, 1], [1, 0, 1], [5, 2, 1]]);
        await assert.rejects(est.getDetail("https://koreanpornmovie.com/prova/"), /Korz/);
        await assert.rejects(est.getVideoList("https://koreanpornmovie.com/prova/"), /Korz/);
    }
});

test("Korz: niente titoli riservati, immagini private o episodi fittizi nelle anteprime", async () => {
    const { est } = avvia(false, new Map(), "Korz");
    const blur = "https://media.myfans.one/prova/sfocata.jpg";
    const immagine = { media_type: 1, is_cover: 1, is_public: 0, file_path: "https://media.myfans.one/prova/privata.jpg" };
    const articoli = [
        anteprimaKorz(1),
        anteprimaKorz(2, { media: [{ ...immagine, blur_path: blur }, videoKorz("a")] }),
        anteprimaKorz(3, { media: [immagine] }),
        anteprimaKorz(4, { media: [{ ...immagine, is_public: 1, file_path: "https://example.invalid/esterna.jpg" }] }),
        anteprimaKorz(5, { media: [] }),
        anteprimaKorz(6, { status: 0 }),
        anteprimaKorz(7, { content_preview: "JAV" }),
    ];
    est.client.post = async (url, headers, corpo) => {
        const q = corpoJson(headers, corpo);
        if (url.endsWith("/feed.php")) return feedKorz(q, articoli, articoli.length);
        return risposta({ status: true, data: articoli[q.id - 1] });
    };
    const elenco = await est.getLatestUpdates(1);
    assert.equal(elenco.list.length, 5);
    assert.ok(elenco.list[0].imageUrl.endsWith("pubblica.jpg"));
    assert.equal(elenco.list[1].imageUrl, blur);
    assert.ok(elenco.list.slice(2).every(s => s.imageUrl.endsWith("avatar.jpg")));
    assert.doesNotMatch(JSON.stringify(est._korz), /privata|Testo privato|playlist\.m3u8/);
    const info = await est.getDetail("/post_detail.php?id=1");
    assert.equal(info.chapters.length, 0);
    assert.match(info.description, /Solo anteprima/);
    assert.doesNotMatch(JSON.stringify(info), /Testo privato|playlist\.m3u8/);
    await assert.rejects(est.getVideoList(info.link + "#video=" + videoKorz("a").stream_guid), /gratuitamente/);
});

test("Asian: gli elenchi misti non includono le anteprime riservate di Korz", async () => {
    const { est } = avvia();
    const vuota = async () => ({ list: [], hasNextPage: false });
    est.directList = vuota;
    est.sifangList = vuota;
    est.forumList = vuota;
    est.client.post = async (url, headers, corpo) => {
        const q = corpoJson(headers, corpo);
        return feedKorz(q, [anteprimaKorz(1), pubblicoKorz(2)], 2);
    };
    const tutto = await est.search("", 1, filtro(est, "korz"));
    assert.equal(tutto.list.length, 2);
    for (const misto of [await est.getLatestUpdates(1), await est.getPopular(1)]) {
        assert.equal(misto.list.length, 1);
        assert.ok(misto.list[0].link.endsWith("id=2"));
    }
});

test("Compatibilità con il vecchio ID 98T P2P: solo il lettore torrent riceve il magnet", async () => {
    const { est } = avvia(false, new Map(), "98T P2P");
    const sorgente = installazioniPrecedenti["98T P2P"];
    assert.equal(sorgente.typeSource, "torrent");
    assert.equal(est.originMode, "98t");
    assert.equal(est.getSourcePreferences().length, 0);
    assert.equal(est.supportsLatest, false);
    const esempio = riga(11);
    const richieste = [];
    const infoHash = "a".repeat(40);
    const annuncio = "udp://tracker.example.invalid:6969/announce";
    const sorgenti = [
        "tracker:" + annuncio, "tracker:" + annuncio,
        "tracker:udp://tracker.example.invalid:70000/announce",
        "tracker:udp://host.local:6969/announce",
        "tracker:udp://127.0.0.1:6969/announce",
        "tracker:udp://esempio.invalid:80/announce?token=non-valido",
        "dht:" + infoHash,
    ];
    est.serverSetting = () => { throw new Error("Non deve leggere il server di Asian"); };
    est.client.get = async url => {
        richieste.push(url);
        assert.ok(url.startsWith(sorgente.baseUrl + "/"));
        if (url.includes("/catalog/")) return risposta({ metas: [esempio] });
        if (url.includes("/meta/")) return risposta({ meta: { ...esempio, description: "10 MB | via 98tang" } });
        if (url.includes("/stream/")) return risposta({ streams: [{ infoHash, sources: sorgenti }] });
        assert.fail("Richiesta inattesa");
    };
    const risultato = await est.getPopular(1);
    assert.equal(risultato.list.length, 1);
    const scheda = await est.getDetail(risultato.list[0].link.slice(sorgente.baseUrl.length));
    assert.equal(scheda.chapters.length, 1);
    assert.match(scheda.description, /BitTorrent/);
    assert.match(scheda.description, /IP/);
    assert.match(scheda.chapters[0].name, /Mangayomi P2P/);
    assert.equal(richieste.length, 2);
    assert.ok(!richieste.some(u => u.includes("/stream/")));
    const video = await est.getVideoList(scheda.chapters[0].url.slice(sorgente.baseUrl.length));
    assert.equal(richieste.length, 3);
    assert.equal(video.length, 1);
    assert.equal(video[0].url, "magnet:?xt=urn:btih:" + infoHash + "&tr=" + encodeURIComponent(annuncio));
    assert.equal(video[0].originalUrl, video[0].url);
    assert.match(richieste[2], /\/stream\/Porn\/jstrm%3Aprova_11\.json$/);
    await assert.rejects(est.getDetail("https://korz.one/post_detail.php?id=1"), /98T/);
    await assert.rejects(est.getVideoList("https://koreanpornmovie.com/prova/"), /98T/);
    assert.equal(richieste.length, 3);
});

test("Vecchio ID 98T P2P: su TV solo catalogo, nessun magnet per un torrent assente o non valido", async () => {
    const demo = riga(5);
    for (const tv of [false, true]) {
        const { est } = avvia(tv, new Map(), "98T P2P");
        const url = est.forumPath("stream", demo.id);
        let flussi = 0;
        est.client.get = async link => {
            if (link.includes("/meta/")) return risposta({ meta: { ...demo, description: "via 98tang" } });
            flussi++;
            return risposta({ streams: [{ infoHash: "invalido" }] });
        };
        const scheda = await est.getDetail(est.forumPath("meta", demo.id));
        assert.equal(scheda.chapters.length, tv ? 0 : 1);
        if (tv) assert.match(scheda.description, /su TV|Su TV/);
        await assert.rejects(est.getVideoList(url), tv ? /su TV/ : /torrent non disponibile/);
        assert.equal(flussi, tv ? 0 : 1);
    }
});


test("98T: P2P integrato solo al tocco, senza Stremio e senza trasformare Asian in una fonte torrent", async () => {
    for (const build of [138, 139, 140]) {
        for (const os of ["ios", "android"]) {
            const { ambiente, est, link, episodio, controlli, richieste } = ambienteTelefono98();
            ambiente.mangayomi = { build, os, has: nome => nome === "http" };
            const scheda = await est.getDetail(link);
            assert.equal(scheda.chapters.length, 1);
            assert.equal(scheda.chapters[0].url, episodio);
            assert.match(scheda.chapters[0].name, /Mangayomi P2P/);
            assert.match(scheda.description, /IP/);
            assert.deepEqual(richieste, [link]);
            const [video] = await est.getVideoList(episodio);
            assert.equal(video.isTorrent, true);
            assert.equal(video.type, "torrent");
            assert.equal(video.originalUrl, episodio);
            assert.equal(new URL(video.url).searchParams.get("xt"), "urn:btih:" + "a".repeat(40));
            assert.deepEqual(richieste, [link, episodio]);
            assert.equal(controlli.length, 0);
            assert.equal(voce.typeSource, "single");
        }
    }
});

test("98T: le preferenze esplicite prevalgono sul lettore integrato anche dopo il salvataggio", async () => {
    const { ambiente, est, memoria, link, episodio, sorgente } = ambienteTelefono98();
    ambiente.mangayomi = { build: 139, os: "ios", has: () => true };
    memoria.set("asian_stremio_local", "192.168.5.2");
    assert.match((await est.getVideoList(episodio))[0].url, /^http:\/\/192\.168\.5\.2:/);
    memoria.set("asian_98t_playback", "catalog");
    assert.equal((await est.getDetail(link)).chapters.length, 0);
    await assert.rejects(est.getVideoList(episodio), /disattivata/);
    memoria.set("asian_98t_playback", "library");
    assert.match((await est.getDetail(link)).description, /magnet:\?xt=/);
    memoria.clear();
    sorgente.infoHash = "invalido";
    await assert.rejects(est.getVideoList(episodio), /torrent non disponibile/);
    const tv = avvia(true);
    tv.mangayomi = ambiente.mangayomi;
    assert.equal(tv.est.mixedPlayback(), false);
});


test("98T: installazione, vecchie scelte e ritorno ad Automatico non richiedono il server sul telefono", async () => {
    for (const build of [138, 140, 141]) {
        const { ambiente, est, memoria, link, controlli } = ambienteTelefono98();
        ambiente.mangayomi = { build, os: "ios", has: () => true };
        for (const mode of [undefined, "obsoleta", "catalog", "library", "auto"]) {
            memoria.set("asian_98t_playback", mode);
            const item = await est.getDetail(link);
            if (mode === "catalog" || mode === "library") {
                assert.equal(item.chapters.length, 0);
                assert.match(item.emptyEpisodesMessage, /Automatico/);
                assert.doesNotMatch(item.emptyEpisodesMessage, /magnet:\?/);
            } else {
                assert.equal(item.chapters.length, 1);
                assert.equal(item.emptyEpisodesMessage, "");
            }
        }
        assert.equal(controlli.length, 0);
    }
});
