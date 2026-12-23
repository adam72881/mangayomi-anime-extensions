// Prove locali e ripetibili. Il client non contatta né i siti né la rete P2P.
// Gli identificativi di esempio non rappresentano video o torrent reali.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const codice = readFileSync(new URL("../src/asian.js", import.meta.url), "utf8");
const indice = JSON.parse(readFileSync(new URL("../anime_index.json", import.meta.url), "utf8"));
const voce = indice.find(v => v.name === "Asian");

function avvia(tv = false, memoria = new Map()) {
    class MProvider {}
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
        this.est = new DefaultExtension();
        this.siti = DIRECT;
        this.forum = FORUM;`;
    vm.runInContext(codice + esponi, ambiente, { timeout: 1200 });
    return ambiente;
}

function filtro(est, nome) {
    const filtri = est.getFilterList();
    const scelta = filtri.find(f => f.name === "Fonte");
    scelta.state = scelta.values.findIndex(v => v.value === nome);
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
    for (const tv of [false, true]) {
        const { est, meta } = avvia(tv);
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
    const { est } = avvia();
    const lette = [];
    est.directList = async (sito, pagina) => {
        lette.push(sito.key);
        const prima = { link: sito.key + pagina };
        return { list: [prima, prima, { link: sito.key + pagina + "b" }], hasNextPage: sito.key !== "cams" };
    };
    est.korzList = async pagina => est.directList({ key: "korz" }, pagina);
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
    assert.deepEqual(lette, ["kbj", "cams", "kpm", "korz", "sifang"]);
    assert.equal(esito.list.length, 10);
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

test("98T: senza server la scheda spiega la configurazione, senza proporre un episodio non riproducibile", async () => {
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
        for (const valore of ["", "https://example.invalid/addon/manifest.json"]) {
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
        assert.deepEqual(richieste, [link, link, link]);
    }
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

test("Server locale: niente URL di installazione, parametri, indirizzi pubblici o porte non valide", () => {
    const memoria = new Map();
    const { est } = avvia(true, memoria);
    const chiave = est.getSourcePreferences()[0].key;
    for (const url of ["https://example.invalid:8080", "http://192.168.5.2:11470/manifest.json", "http://10.1.1.300:1", "http://127.0.0.1:0", "http://localhost:11470/?a=b"]) {
        memoria.set(chiave, url);
        assert.throws(() => est.localServer(), /indirizzo/);
    }
});

test("Stremio simulato: l'indice del file proviene dal server o esplicitamente dall'addon", async () => {
    const memoria = new Map();
    const { est } = avvia(true, memoria);
    const server = "http://127.0.0.1:11470";
    memoria.set(est.getSourcePreferences()[0].key, server + "/");
    const infoHash = "0".repeat(40);
    const stream = { infoHash, sources: ["dht:" + infoHash] };
    const richieste = [];
    est.client.get = async () => risposta({ streams: [stream] });
    est.client.post = async (url, headers, corpo) => {
        richieste.push({ url, headers, corpo: corpoJson(headers, corpo) });
        return risposta({ guessedFileIdx: 3 });
    };
    const percorso = est.forumPath("stream", riga(1).id);
    const primo = (await est.getVideoList(percorso))[0];
    assert.ok(primo.url.startsWith(server + "/" + infoHash + "/3?"));
    assert.equal(richieste[0].url, server + "/" + infoHash + "/create");
    assert.equal(richieste[0].headers["Content-Type"], "application/json");
    assert.equal(richieste[0].corpo.torrent.infoHash, infoHash);
    assert.deepEqual(richieste[0].corpo.guessFileIdx, {});
    assert.deepEqual(richieste[0].corpo.peerSearch.sources, ["dht:" + infoHash]);
    stream.fileIdx = 0;
    const secondo = (await est.getVideoList(percorso))[0];
    assert.ok(secondo.url.startsWith(server + "/" + infoHash + "/0?"));
    assert.equal(richieste[1].corpo.guessFileIdx, false);
    delete stream.fileIdx;
    est.client.post = async () => risposta({});
    await assert.rejects(est.getVideoList(percorso), /file video/);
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
        assert.equal(prima.list.length, 3);
        const seconda = await est.getLatestUpdates(2);
        assert.equal(seconda.list.length, 3);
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
    const pagina = await est.search("", 1, filtro(est, "korz"));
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
        const filtri = filtro(est, "korz");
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
    const filtri = filtro(est, "korz");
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
        assert.deepEqual(nomi(await est.getLatestUpdates(1)), titoli(completi));
        assert.deepEqual(nomi(await est.getPopular(1)), titoli(["Korean BJ", "Asian Cams", "Korz", "SifangKTV"]));
        assert.deepEqual(nomi(await est.search("", 1, filtro(est, "sifang"))), ["Titolo"]);
        assert.deepEqual(nomi(await est.search("", 1, filtro(est, "korz"))), ["Titolo"]);
        assert.deepEqual(nomi(await est.search("", 1, filtro(est, "98t"))), ["98T · Titolo"]);
        assert.deepEqual(nomi(await est.search("prova", 1, [])), titoli(completi));
        assert.deepEqual(nomi(await est.getLatestUpdates(1)), titoli(completi));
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
