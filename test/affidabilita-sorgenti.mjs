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
