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

test("98T: la scheda non avvia un torrent. Senza server non si inventa un MP4", async () => {
    const { est } = avvia(true);
    const meta = { ...riga(0), description: "Unknown | 825M | via 98tang" };
    let letture = 0;
    est.client.get = async () => {
        letture++;
        return risposta({ meta });
    };
    const scheda = await est.getDetail(est.forumPath("meta", meta.id));
    assert.equal(scheda.chapters.length, 1);
    await assert.rejects(est.getVideoList(scheda.chapters[0].url), /preferenze di Asian/);
    assert.equal(letture, 1);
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
    est.client.post = async (url, headers, testo) => {
        richieste.push({ url, headers, corpo: JSON.parse(testo) });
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
        assert.equal(headers["Content-Type"], "application/json");
        const parametro = JSON.parse(corpo);
        assert.deepEqual(parametro, { type: 5, page: 1, limit: 12, media_filter: 2 });
        return feedKorz(parametro, dati, dati.length);
    };
    const pagina = await est.search("", 1, filtro(est, "korz"));
    assert.equal(pagina.list.length, 1);
    assert.equal(pagina.hasNextPage, false);
    assert.equal(pagina.list[0].link, "https://korz.one/post_detail.php?id=1");
    assert.equal(richieste, 1);
});

test("Korz: classifica e recenti concorrenti non si scambiano i risultati POST", async () => {
    const { est } = avvia();
    const tipi = [];
    est.client.post = async (url, headers, corpo) => {
        const richiesta = JSON.parse(corpo);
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
        const richiesta = JSON.parse(corpo);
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
            assert.deepEqual(JSON.parse(corpo), { id: 7 });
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
            const seguenti = ["/order/today/page/2/", ricerca + "2/"].map(href => nodoSifang({ href }));
            return nodoSifang({}, "", {
                "a.rank-card-two[href]": [scheda],
                ".meritvideo-list .xqbj-list-rows-image a[href]": [scheda, scheda, errata],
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
