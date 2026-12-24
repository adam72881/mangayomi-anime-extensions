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
const traccia = base + hls.replace("master.m3u8", "index.m3u8");
const queryProva = "?esempio=caso%2Buno%3D&valore=due+tre";
const playlist = "#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-STREAM-INF:BANDWIDTH=676095,RESOLUTION=1280x720\nindex.m3u8" + queryProva;
const chiave = base + "/hls/key/" + id + ".1.prova";
// Sedici caratteri, uno per byte, con i valori più facili da rovinare.
const byteChiave = "\u0000\u00ff\u0080\n\r\"\\ ABCDEFGH";
const segmento = "https://cdn.xchina.download/v/prova/seg_0.ts?expires=1&md5=a_b-c";
const segmenti = [
    "#EXTM3U", "#EXT-X-VERSION:3", "#EXT-X-TARGETDURATION:6",
    `#EXT-X-KEY:METHOD=AES-128,URI="${new URL(chiave).pathname}",IV=0x${"0a".repeat(16)}`,
    "#EXTINF:6,", segmento, "#EXTINF:6,", "seg_1.ts", "#EXT-X-ENDLIST",
].join("\n");

// La playlist viaggia dentro l'indirizzo: la decodifica come farà il lettore.
function contenuto(indirizzo) {
    const inizio = "data://application/vnd.apple.mpegurl;name=video.m3u8?;base64,";
    assert.ok(indirizzo.startsWith(inizio));
    return Buffer.from(indirizzo.slice(inizio.length), "base64").toString("utf8");
}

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

function paginaElenco(contesto, successiva, paginazione = null) {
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
            return nodo({}, "", {
                main: [pagina],
                "a[href]": successiva ? [nodo({ href: successiva })] : [],
                "form[data-page-jump]": paginazione ? [nodo(paginazione)] : [],
            });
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
        if (url === traccia + queryProva) return { statusCode: 200, body: segmenti };
        if (url === chiave) return { statusCode: 200, body: byteChiave };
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

function sezione(contesto, scelta) {
    const filtri = contesto.est.getFilterList();
    const filtro = filtri.find(f => f.name === "Sezione");
    filtro.state = filtro.values.findIndex(x => x.value === scelta);
    assert.ok(filtro.state >= 0);
    return filtri;
}

function classifica(contesto, url, lunghezze) {
    const percorso = new URL(url);
    assert.equal(percorso.origin, base);
    assert.equal(percorso.search, "?sort=read");
    const match = /^\/video-category\/(cn|movie|other)(?:\/(\d+))?$/.exec(percorso.pathname);
    assert.ok(match);
    const nome = match[1];
    const numero = Number(match[2] || 1);
    const totale = lunghezze[nome];
    assert.ok(numero >= 1 && numero <= totale);
    const radice = "/video-category/" + nome;
    const successiva = numero < totale ? radice + "/" + (numero + 1) + "?sort=read" : "";
    paginaElenco(contesto, successiva, {
        "data-first": radice + "?sort=read",
        "data-current": String(numero),
        "data-total": String(totale),
    });
    return { statusCode: 200, body: "Classifica" };
}

test("XChina: scorrimento completo dei più visti, una richiesta per pagina anche al cambio di sezione", async () => {
    for (const tv of [false, true]) {
        const memoria = new Map();
        const lunghezze = { cn: 671, movie: 5, other: 8 };
        const attese = [];
        for (let p = 1; p <= Math.max(...Object.values(lunghezze)); p++) {
            for (const [nome, limite] of Object.entries(lunghezze)) {
                if (p > limite) continue;
                const suffisso = p === 1 ? "" : "/" + p;
                attese.push(base + "/video-category/" + nome + suffisso + "?sort=read");
            }
        }
        const chiamate = [];
        let contesto;
        for (let numero = 1; numero <= attese.length; numero++) {
            // Il cambio di istanza non deve far ripartire la lista da pagina uno.
            if (numero <= 5 || numero % 100 === 0) {
                contesto = avvia(tv, memoria);
                contesto.est.client.get = async url => {
                    chiamate.push(url);
                    return classifica(contesto, url, lunghezze);
                };
            }
            const risultato = await contesto.est.getPopular(numero);
            assert.equal(risultato.hasNextPage, numero < attese.length);
            assert.equal(risultato.list.length, 1);
            assert.equal(risultato.list[0].imageUrl, copertina);
            assert.equal(risultato.list[0].link, link);
        }
        assert.equal((await contesto.est.getPopular(attese.length + 1)).list.length, 0);
        assert.deepEqual(chiamate, attese);
        assert.equal(new Set(chiamate).size, 684);
        assert.ok([...memoria.values()].every(x => /^\d+$/.test(x)));
    }
});

test("XChina: salto diretto, lunghezze variabili e nessuna richiesta simultanea", async () => {
    const contesto = avvia();
    const richieste = [];
    let attive = 0;
    contesto.est.client.get = async url => {
        richieste.push(url);
        assert.equal(++attive, 1);
        await Promise.resolve();
        attive--;
        return classifica(contesto, url, { cn: 3, movie: 1, other: 5 });
    };
    const ultima = await contesto.est.getPopular(9);
    assert.equal(ultima.hasNextPage, false);
    assert.equal(ultima.list.length, 1);
    assert.deepEqual(richieste, [
        base + "/video-category/cn?sort=read",
        base + "/video-category/movie?sort=read",
        base + "/video-category/other?sort=read",
        base + "/video-category/other/5?sort=read",
    ]);
    assert.equal((await contesto.est.getPopular(6)).hasNextPage, true);
    assert.equal(richieste.at(-1), base + "/video-category/cn/3?sort=read");
});

test("XChina: non ripete una classifica se il sito restituisce una pagina o un ordine errato", async () => {
    const contesto = avvia();
    contesto.est.client.get = async () => {
        paginaElenco(contesto, "/video-category/cn/2?sort=read", {
            "data-first": "/video-category/cn", "data-current": "1", "data-total": "6",
        });
        return { statusCode: 200, body: "Pagina diversa" };
    };
    await assert.rejects(contesto.est.getPopular(1), /paginazione/);
});

test("XChina: In evidenza conserva la selezione della home, i recenti restano separati e paginati", async () => {
    for (const tv of [false, true]) {
        const contesto = avvia(tv);
        const { est } = contesto;
        paginaElenco(contesto, "/videos/new/2");
        const richieste = [];
        est.client.get = async url => {
            richieste.push(url);
            return { statusCode: 200, body: "Elenco" };
        };
        const filtro = sezione(contesto, "popular");
        const evidenza = await est.search("", 1, filtro);
        assert.equal(evidenza.list.length, 1);
        assert.equal(evidenza.list[0].name, "Viaggio");
        assert.equal(evidenza.list[0].imageUrl, copertina);
        assert.equal(evidenza.list[0].link, link);
        assert.equal(evidenza.hasNextPage, false);
        assert.equal((await est.search("", 2, filtro)).list.length, 0);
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
    assert.equal(video[0].originalUrl, traccia + queryProva);
    assert.match(scheda.description, /^Se il video non parte/);
    assert.equal(video[0].quality, "720p · XChina");
    for (const richiesta of richieste.slice(1)) assert.equal(richiesta.headers.Referer, link);
    assert.equal(video[0].headers.Referer, link);
    assert.equal(richieste[0].headers["User-Agent"], video[0].headers["User-Agent"]);
    assert.deepEqual(richieste.map(v => v.url), [link, base + hls, traccia + queryProva, chiave]);
});

test("XChina: su telefono la playlist è completa di chiave, su Tizen la master va al lettore", async () => {
    for (const tv of [false, true]) {
        const contesto = avvia(tv);
        const richieste = paginaVideo(contesto);
        let servizio = 0;
        contesto.createHlsProxyUrl = async () => { servizio++; };
        const [video] = await contesto.est.getVideoList(link);
        // Il sito nega la chiave al servizio HLS dell'app, che non va più usato.
        assert.equal(servizio, 0);
        if (tv) {
            assert.equal(video.url, base + hls);
            assert.equal(video.originalUrl, base + hls);
            assert.equal(video.quality, "HLS · XChina");
            assert.equal(richieste.length, 1);
            assert.equal(Object.keys(richieste[0].headers).length, 0);
            continue;
        }
        const testo = contenuto(video.url);
        const dati = /URI="data:application\/octet-stream;base64,([^"]+)",IV=0x(?:0a){16}/.exec(testo);
        assert.equal(Buffer.from(dati[1], "base64").toString("latin1"), byteChiave);
        assert.ok(!testo.includes("/hls/key/"));
        assert.deepEqual(testo.split("\n").filter(r => r && r[0] !== "#"), [segmento, base + "/hls/" + id + "/seg_1.ts"]);
        assert.deepEqual(Object.keys(video.headers).sort(), ["Referer", "User-Agent"]);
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
        est.client.get = async () => {
            letture++;
            return risposta;
        };
        await assert.rejects(est.getVideoList(link), atteso);
        assert.equal(letture, 1);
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

test("XChina: chiave negata o rovinata, un solo tentativo e nessun indirizzo nell'errore", async () => {
    for (const [risposta, atteso] of [
        [{ statusCode: 403, headers: {}, body: "" }, /accesso negato alla chiave del video \(HTTP 403\)/],
        [{ statusCode: 200, headers: {}, body: "troppo corta" }, /chiave del video non valida/],
        [{ statusCode: 200, headers: {}, body: "\ufffd".repeat(16) }, /chiave del video non valida/],
    ]) {
        const contesto = avvia();
        const richieste = paginaVideo(contesto);
        const lettura = contesto.est.client.get;
        let letture = 0;
        contesto.est.client.get = async (url, headers) => {
            if (url !== chiave) return lettura(url, headers);
            letture++;
            return risposta;
        };
        await assert.rejects(contesto.est.getVideoList(link), e => atteso.test(e.message) && !/\/hls\/|https?:/.test(e.message));
        assert.equal(letture, 1);
        assert.deepEqual(richieste.map(r => r.url), [link, base + hls, traccia + queryProva]);
    }
});

test("XChina: completa solo playlist note, legge una volta ogni chiave e rifiuta il resto", async () => {
    const contesto = avvia();
    const richieste = paginaVideo(contesto);
    const { est } = contesto;
    const riga = segmenti.split("\n")[3];
    const mista = segmenti
        .replace("#EXTINF:6,\nseg_1.ts", riga + "\n#EXTINF:6,Titolo 电影\n./seg_1.ts\n#EXT-X-KEY:METHOD=NONE\n#EXTINF:6,\n/hls/finale.ts")
        .replace("#EXTINF:6,", '#EXT-X-MAP:URI="init.mp4"\n#EXTINF:6,');
    const completa = Buffer.from(await est.completePlaylist(mista, traccia + queryProva, {}), "latin1").toString("utf8");
    assert.deepEqual(richieste.map(r => r.url), [chiave]);
    assert.equal(completa.match(/URI="data:/g).length, 2);
    assert.ok(completa.includes(`#EXT-X-MAP:URI="${base}/hls/${id}/init.mp4"`));
    assert.ok(completa.includes("#EXT-X-KEY:METHOD=NONE\n") && completa.includes("Titolo 电影"));
    assert.ok(completa.includes(`${base}/hls/${id}/seg_1.ts`) && completa.includes(base + "/hls/finale.ts"));
    for (const [prima, dopo, atteso] of [
        ["METHOD=AES-128", "METHOD=SAMPLE-AES", /cifratura/],
        [new URL(chiave).pathname, "https://example.invalid/chiave", /indirizzo della chiave/],
        ["seg_1.ts", "file:///etc/passwd", /non riconosciuto nella playlist/],
        ["#EXTINF:6,", "", /vuota o non riconosciuta/],
    ]) {
        await assert.rejects(est.completePlaylist(segmenti.replaceAll(prima, dopo), traccia, {}), atteso);
    }
    // Con l'audio separato il lettore deve ricevere la master originale.
    const lettura = est.client.get;
    const audio = '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="it",URI="audio.m3u8"\n#EXT-X-STREAM-INF';
    est.client.get = async (url, headers) => {
        const risposta = await lettura(url, headers);
        if (url === base + hls) risposta.body = playlist.replace("#EXT-X-STREAM-INF", audio);
        return risposta;
    };
    const [separato] = await est.getVideoList(link);
    assert.equal(separato.url, base + hls);
    assert.equal(separato.quality, "Auto fino a 720p · HLS · XChina");
});

test("XChina: usa la risoluzione massima e conserva la query senza riscriverla", async () => {
    const { est } = avvia();
    const master = base + hls;
    const dati = [
        "#EXTM3U",
        "#EXT-X-STREAM-INF:BANDWIDTH=6000000,RESOLUTION=1280x720",
        "index.m3u8?prova=prima",
        "#EXT-X-STREAM-INF:BANDWIDTH=3500000,RESOLUTION=1920x1080",
        "index.m3u8?prova=seconda",
        "#EXT-X-STREAM-INF:BANDWIDTH=3900000,RESOLUTION=1920x1080",
        "# Commento di prova",
        "index.m3u8" + queryProva,
        "#EXT-X-STREAM-INF:BANDWIDTH=1000000,RESOLUTION=854x480",
        "index.m3u8?prova=ultima",
    ].join("\r\n");
    const scelta = est.choosePlaylist(dati, master);
    assert.equal(scelta.url, traccia + queryProva);
    assert.equal(scelta.label, "1080p · ");
    for (const riferimento of [traccia, new URL(traccia).pathname, "./index.m3u8", "index.m3u8"]) {
        const url = est.choosePlaylist(playlist.replace("index.m3u8", riferimento), master).url;
        assert.equal(url, traccia + queryProva);
    }
});

test("XChina: preserva la master se l'audio è separato e riconosce una playlist multimediale", () => {
    const { est } = avvia();
    const master = base + hls;
    const audio = '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="it",URI="audio.m3u8"';
    const multipla = playlist.replace("#EXTM3U", "#EXTM3U\n" + audio);
    assert.equal(est.choosePlaylist(multipla, master).url, master);
    assert.equal(est.choosePlaylist("#EXTM3U\n#EXTINF:6,\nprova.ts\n#EXT-X-ENDLIST", master).url, master);
    assert.throws(() => est.choosePlaylist("#EXTM3U\n#EXTINF:4,", master), /incompleta/);
});

test("XChina: rifiuta varianti estranee, ambigue o ricorsive", () => {
    const { est } = avvia();
    for (const variante of [
        "https://example.invalid/index.m3u8", "//example.invalid/index.m3u8", "../index.m3u8",
        "master.m3u8", "./master.m3u8", "file.html", "javascript:void(0)",
        traccia.replace(id, "f".repeat(13)), "index.m3u8#frammento",
    ]) {
        const dati = playlist.replace("index.m3u8", variante);
        assert.throws(() => est.choosePlaylist(dati, base + hls), /traccia HLS/);
    }
});

test("XChina: un doppio tocco usa un solo avvio; alla riapertura variante e chiave vengono rilette", async () => {
    const contesto = avvia();
    const richieste = paginaVideo(contesto);
    const { est } = contesto;
    const lettura = est.client.get;
    let aperture = 0;
    est.client.get = async (url, headers) => {
        if (url.startsWith(traccia)) {
            richieste.push({ url, headers });
            return { statusCode: 200, body: segmenti };
        }
        const risposta = await lettura(url, headers);
        if (url === base + hls) risposta.body = playlist.replace(queryProva, "?lettura=" + (++aperture));
        return risposta;
    };
    const primi = await Promise.all([est.getVideoList(link), est.getVideoList(percorso)]);
    assert.deepEqual(primi.map(v => v[0].originalUrl), [traccia + "?lettura=1", traccia + "?lettura=1"]);
    assert.equal((await est.getVideoList(link))[0].originalUrl, traccia + "?lettura=2");
    assert.deepEqual(richieste.map(r => r.url), [
        link, base + hls, traccia + "?lettura=1", chiave, base + hls, traccia + "?lettura=2", chiave,
    ]);
});

test("XChina: i timer fermano l'attesa JS, anche senza clearTimeout come nell'app", async () => {
    for (const punto of ["playlist", "chiave"]) {
        for (const annullabili of [true, false]) {
            const contesto = avvia();
            const { est } = contesto;
            const richieste = paginaVideo(contesto);
            await est.getDetail(link);
            const lettura = est.client.get;
            const attese = [];
            contesto.setTimeout = (fn, durata) => {
                attese.push(durata);
                return setTimeout(fn, 4);
            };
            if (annullabili) contesto.clearTimeout = clearTimeout;
            const bloccata = punto === "chiave" ? chiave : base + hls;
            est.client.get = async (url, headers) => {
                const risposta = await lettura(url, headers);
                return url === bloccata ? new Promise(() => {}) : risposta;
            };
            await assert.rejects(est.getVideoList(link), new RegExp("tempo scaduto.*" + punto));
            const previste = [link, base + hls, traccia + queryProva, chiave];
            assert.deepEqual(richieste.map(r => r.url), previste.slice(0, previste.indexOf(bloccata) + 1));
            assert.ok(attese.length > 0 && attese.every(ms => ms === 18000));
            assert.equal(Object.keys(est._pending).length, 0);
            assert.equal(Object.keys(est._opening).length, 0);
            est.client.get = lettura;
            assert.equal((await est.getVideoList(link))[0].originalUrl, traccia + queryProva);
        }
    }
});
