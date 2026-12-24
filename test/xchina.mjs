// Campioni sintetici e nessuna richiesta di rete. I domini e il formato
// delle pagine sono quelli verificati sul sito, gli ID sono di prova.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const codice = readFileSync(new URL("../src/xchina.js", import.meta.url), "utf8");
const indice = JSON.parse(readFileSync(new URL("../anime_index.json", import.meta.url), "utf8"));
const voce = indice.find(v => v.name === "XChina");
const base = "https://xchina.co";
const id = "0".repeat(13);
const percorso = "/video/" + id;
const link = base + percorso;
const hls = "/hls/" + id + "/master.m3u8";
const copertina = "https://r2.xchina.download/prove/locandina.webp";
const playlist = "#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-STREAM-INF:BANDWIDTH=676095,RESOLUTION=1280x720\nindex.m3u8";

function avvia(tv = false, memoria = new Map()) {
    class MProvider {}
    class Client {
        async get() {
            throw new Error("Rete disattivata nelle prove");
        }
    }
    class SharedPreferences {
        getString(k, d) { return memoria.get(k) ?? d; }
        setString(k, v) { memoria.set(k, v); }
    }
    const contesto = { MProvider, Client, SharedPreferences };
    if (tv) contesto.Mly = { runtime: {} };
    vm.createContext(contesto, { codeGeneration: { strings: false, wasm: false } });
    vm.runInContext(codice + "\nthis.meta = mangayomiSources[0]; this.est = new DefaultExtension();", contesto);
    return contesto;
}

function nodo(attributi = {}, testo = "", figli = {}) {
    return {
        text: testo,
        attr: chiave => attributi[chiave] || "",
        select: selettore => figli[selettore] || [],
        selectFirst: selettore => figli[selettore]?.[0] || null,
    };
}

function paginaElenco(contesto, successiva) {
    const scheda = nodo({ href: percorso }, "", {
        "img[src]": [nodo({ src: copertina, alt: "Viaggio" })],
    });
    const fuori = nodo({ href: "https://example.invalid" + percorso }, "", {
        "img[src]": [nodo({ src: copertina, alt: "Esterna" })],
    });
    const gruppo = nome => nodo({}, nome, {
        h2: [nodo({}, nome)],
        "a[href]": [scheda, scheda, fuori],
    });
    const pagina = nodo({}, "Elenco", {
        section: [gruppo("Altro"), gruppo("近期热门")],
        "a[href]": [scheda, scheda, fuori, nodo({ href: "/photos" })],
    });
    contesto.Document = class {
        constructor() {
            return nodo({}, "", { main: [pagina], "a[href]": [nodo({ href: successiva })] });
        }
    };
}

function paginaVideo(contesto, sorgente = hls, modifiche = {}) {
    const data = {
        "@type": "VideoObject", identifier: id, name: "Titolo di prova", mainEntityOfPage: link,
        description: "Descrizione", actor: [{ name: "Interprete" }], thumbnailUrl: copertina,
        duration: "PT55M2S", uploadDate: "2026-03-01T09:12:30+08:00", ...modifiche,
    };
    const html = '<script type="application/ld+json">' + JSON.stringify(data) + '</script>';
    contesto.Document = class {
        constructor() {
            return nodo({}, "", { 'div[id="video-player"]': [nodo({ "data-src": sorgente })] });
        }
    };
    const richieste = [];
    contesto.est.client.get = async (url, headers) => {
        richieste.push({ url, headers });
        if (url === link) return { statusCode: 200, body: html };
        if (url === base + hls) return { statusCode: 200, body: playlist };
        throw new Error("Risorsa non prevista");
    };
    return richieste;
}

test("XChina: voce indipendente, ID univoco e dati allineati", () => {
    const { meta, est } = avvia();
    assert.equal(indice.filter(s => s.name === "XChina").length, 1);
    assert.equal(indice.filter(s => s.id === voce.id).length, 1);
    assert.equal(meta.id, 9284011657);
    for (const k of ["name", "id", "baseUrl", "version", "lang", "iconUrl", "typeSource", "itemType", "hasCloudflare", "isNsfw"]) {
        assert.equal(meta[k], voce[k]);
    }
    assert.equal(meta.isNsfw, true);
    assert.equal(meta.typeSource, "single");
    assert.equal(est.supportsLatest, true);
    assert.equal(est.getSourcePreferences().length, 0);
});

test("XChina: popolari e recenti con copertine, una richiesta a pagina e nessuna per i singoli video", async () => {
    for (const tv of [false, true]) {
        const contesto = avvia(tv);
        const { est } = contesto;
        paginaElenco(contesto, "/videos/new/2");
        const richieste = [];
        est.client.get = async url => {
            richieste.push(url);
            return { statusCode: 200, body: "Elenco" };
        };
        const classifica = await est.getPopular(1);
        assert.equal(classifica.list.length, 1);
        assert.equal(classifica.list[0].name, "Viaggio");
        assert.equal(classifica.list[0].imageUrl, copertina);
        assert.equal(classifica.list[0].link, link);
        assert.equal(classifica.hasNextPage, false);
        assert.equal((await est.getPopular(2)).list.length, 0);
        assert.equal((await est.getLatestUpdates(1)).hasNextPage, true);
        assert.equal((await est.getLatestUpdates(2)).hasNextPage, false);
        assert.deepEqual(richieste, [base + "/videos", base + "/videos/new", base + "/videos/new/2"]);
    }
});

test("XChina: filtri delle sezioni e testo di ricerca paginato senza alterare i caratteri", async () => {
    const contesto = avvia();
    const { est } = contesto;
    const richieste = [];
    est.client.get = async url => {
        richieste.push(url);
        return { statusCode: 200, body: "Elenco" };
    };
    const filtri = est.getFilterList();
    const filtro = filtri.find(s => s.name === "Sezione");
    filtro.state = filtro.values.findIndex(s => s.value === "cn");
    paginaElenco(contesto, "/video-category/cn/2");
    assert.equal((await est.search("", 1, filtri)).hasNextPage, true);
    const query = "电影 A+B & C";
    const ricerca = "/search?q=" + encodeURIComponent(query) + "&type=video";
    paginaElenco(contesto, ricerca.replaceAll("%20", "+") + "&page=2");
    assert.equal((await est.search(query, 1, filtri)).hasNextPage, true);
    assert.equal((await est.search(query, 2, filtri)).hasNextPage, false);
    assert.deepEqual(richieste, [base + "/video-category/cn", base + ricerca, base + ricerca + "&page=2"]);
});

test("XChina: scheda e Webview conservano l’indirizzo della pagina, il master viene letto solo al tocco", async () => {
    const contesto = avvia();
    const richieste = paginaVideo(contesto);
    const { est } = contesto;
    const scheda = await est.getDetail(percorso);
    assert.equal(richieste.length, 1);
    assert.equal(scheda.link, link);
    assert.equal(scheda.name, "Titolo di prova");
    assert.equal(scheda.artist, "Interprete");
    assert.equal(scheda.imageUrl, copertina);
    assert.match(scheda.description, /Webview/);
    assert.equal(scheda.chapters[0].name, "Guarda · 55:02");
    assert.equal(scheda.chapters[0].url, link);
    assert.equal(scheda.chapters[0].dateUpload, String(Date.parse("2026-03-01T01:12:30Z")));
    assert.ok(!JSON.stringify(scheda).includes(".m3u8"));
    const video = await est.getVideoList(scheda.chapters[0].url);
    assert.equal(video.length, 1);
    assert.equal(video[0].url, base + hls);
    assert.match(scheda.description, /^HLS diretto:/);
    assert.equal(video[0].quality, "720p · HLS diretto · XChina");
    assert.equal(richieste[1].headers.Referer, link);
    assert.equal(video[0].headers.Referer, link);
    assert.equal(richieste[0].headers["User-Agent"], video[0].headers["User-Agent"]);
    assert.deepEqual(richieste.map(v => v.url), [link, base + hls]);
});

test("XChina: il servizio nativo riceve solo la playlist pubblicata e non viene contattato su Tizen", async () => {
    for (const tv of [false, true]) {
        const contesto = avvia(tv);
        const richieste = paginaVideo(contesto);
        const locale = "http://127.0.0.1:42000/prova/playlist.m3u8";
        const servizio = [];
        contesto.createHlsProxyUrl = async (url, headers) => {
            servizio.push({ url, headers });
            return locale;
        };
        const scheda = await contesto.est.getDetail(link);
        assert.equal(scheda.description.includes("HLS app:"), !tv);
        assert.equal(servizio.length, 0);
        const video = await contesto.est.getVideoList(link);
        assert.equal(video[0].quality, tv ? "HLS · XChina" : "720p · HLS app · XChina");
        assert.equal(video[0].url, tv ? base + hls : locale);
        assert.equal(video[0].originalUrl, base + hls);
        assert.equal(servizio.length, tv ? 0 : 1);
        assert.equal(richieste.length, tv ? 1 : 2);
        if (!tv) {
            assert.equal(servizio[0].url, base + hls);
            assert.equal(servizio[0].headers.Referer, link);
            assert.equal(richieste[1].headers.Referer, link);
            assert.equal(servizio[0].headers["User-Agent"], richieste[1].headers["User-Agent"]);
            assert.deepEqual(Object.keys(servizio[0].headers).sort(), ["Referer", "User-Agent"]);
            assert.equal(Object.keys(video[0].headers).length, 0);
            contesto.createHlsProxyUrl = async () => "https://example.invalid/esterna.m3u8";
            await assert.rejects(contesto.est.getVideoList(link), /servizio HLS/);
        } else {
            assert.equal(Object.keys(richieste[0].headers).length, 0);
        }
    }
});

test("XChina: non crea player fittizi da ID diversi, incorporamenti esterni o sorgenti assenti", async () => {
    for (const src of ["", "https://example.invalid" + hls, hls.replace(id, "f".repeat(13)), "javascript:void(0)"]) {
        const contesto = avvia();
        const richieste = paginaVideo(contesto, src);
        const scheda = await contesto.est.getDetail(link);
        assert.equal(scheda.chapters.length, 0);
        assert.equal(scheda.link, link);
        await assert.rejects(contesto.est.getVideoList(link), /non offre/);
        assert.equal(richieste.length, 1);
    }
    const contesto = avvia();
    const richieste = paginaVideo(contesto, hls, { identifier: "1".repeat(13) });
    await assert.rejects(contesto.est.getDetail("https://example.invalid" + percorso), /non riconosciuto/);
    await assert.rejects(contesto.est.getDetail(link + "?altro=1"), /non riconosciuto/);
    await assert.rejects(contesto.est.getVideoList(base + hls), /non riconosciuto/);
    assert.equal(richieste.length, 0);
    await assert.rejects(contesto.est.getDetail(link), /scheda video richiesta/);
});

test("XChina: 403, controllo del browser, master vuoto o errato fermano la lettura senza nuove richieste", async () => {
    for (const [risposta, atteso] of [
        [{ statusCode: 403, headers: { server: "cloudflare" }, body: "Accesso negato" }, /playlist principale \(HTTP 403\)/],
        [{ statusCode: 403, headers: { "cf-mitigated": "challenge" }, body: "Controllo" }, /verifica/],
        [{ statusCode: 200, body: "<title>Just a moment...</title>" }, /verifica/],
        [{ statusCode: 200, body: "<html>Errore</html>" }, /playlist HLS/],
        [{ statusCode: 200, body: "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=10\n" }, /incompleta/],
    ]) {
        const contesto = avvia();
        paginaVideo(contesto);
        const { est } = contesto;
        await est.getDetail(link);
        let letture = 0;
        let aperture = 0;
        est.client.get = async () => {
            letture++;
            return risposta;
        };
        contesto.createHlsProxyUrl = async () => { aperture++; };
        await assert.rejects(est.getVideoList(link), atteso);
        assert.equal(letture, 1);
        assert.equal(aperture, 0);
    }
});

test("XChina: richieste uguali riunite, pausa HTTP 429 anche cambiando istanza", async () => {
    const memoria = new Map();
    const { est } = avvia(false, memoria);
    let chiamate = 0;
    est.client.get = async () => {
        chiamate++;
        return { statusCode: 429, headers: { "Retry-After": "45" }, body: "" };
    };
    const risposte = await Promise.allSettled([est.getDetail(link), est.getDetail(link)]);
    assert.ok(risposte.every(r => r.status === "rejected" && /429/.test(r.reason.message)));
    const altro = avvia(false, memoria).est;
    altro.client.get = est.client.get;
    await assert.rejects(altro.getLatestUpdates(1), /429/);
    assert.equal(chiamate, 1);
});

test("XChina: eccezioni del client, solo la conferma esplicita richiede la Webview", async () => {
    const { est } = avvia();
    est.client.get = async () => {
        throw new Error("HTTP 403, server: cloudflare");
    };
    await assert.rejects(est.getDetail(link), /Accesso negato \(HTTP 403\)/);
    est.client.get = async () => {
        const errore = new Error("HTTP 403");
        errore.response = { statusCode: 403, headers: { "CF-MITIGATED": " Challenge " } };
        throw errore;
    };
    await assert.rejects(est.getDetail(link), /completa la verifica/);
});

test("XChina: errore del lettore locale senza comunicare il suo indirizzo o cambiare sorgente", async () => {
    const contesto = avvia();
    const richieste = paginaVideo(contesto);
    let chiamate = 0;
    contesto.createHlsProxyUrl = async () => {
        chiamate++;
        throw new Error("Dettaglio interno non destinato alla scheda");
    };
    await assert.rejects(contesto.est.getVideoList(link), /impossibile avviare il lettore HLS integrato/);
    assert.equal(chiamate, 1);
    assert.deepEqual(richieste.map(r => r.url), [link, base + hls]);
});

test("XChina: la qualità riporta il percorso effettivo anche quando il servizio non è disponibile al tocco", async () => {
    const contesto = avvia();
    const richieste = paginaVideo(contesto);
    contesto.createHlsProxyUrl = async () => "http://127.0.0.1:42000/prova/playlist.m3u8";
    const scheda = await contesto.est.getDetail(link);
    assert.match(scheda.description, /^HLS app:/);
    delete contesto.createHlsProxyUrl;
    const elenco = await contesto.est.getVideoList(scheda.chapters[0].url);
    assert.equal(elenco[0].quality, "720p · HLS diretto · XChina");
    assert.equal(elenco[0].url, base + hls);
    assert.deepEqual(richieste.map(r => r.url), [link, base + hls]);
});
