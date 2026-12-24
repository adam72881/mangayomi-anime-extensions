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

test("LiveCamRips: una copertina, lettura progressiva e nessuna apertura anticipata dei video", async () => {
    for (const tv of [false, true]) {
        const memoria = new Map();
        const percorso = "/model/1/nome";
        const pagine = [];
        function profili() {
            const { est } = carica("livecamrips", tv, memoria);
            est.page = async path => {
                pagine.push(path);
                const gruppo = path === "/models";
                const numero = path === percorso ? 1 : Number(path.split("/").pop());
                return {
                    gruppo, numero,
                    selectFirst(s) {
                        if (s === "h1") return { text: "nome" };
                        if (s === "small") return { text: "Page 1 of 5" };
                        if (s !== "a.tm-btn-next" || gruppo || numero >= 5) return null;
                        return { attr: k => k === "href" ? percorso + "/" + (numero + 1) : "" };
                    },
                };
            };
            est.rows = doc => doc.gruppo
                ? [{ name: "nome", link: percorso, imageUrl: est.thumbnail(99), coverId: "99" }]
                : [{ id: String(doc.numero), name: "nome", imageUrl: est.thumbnail(doc.numero) }];
            return est;
        }
        const popolari = await profili().getPopular(1);
        const copertina = popolari.list[0];
        assert.ok(copertina.link.endsWith(percorso));
        const prima = await profili().getDetail(copertina.link);
        assert.equal(prima.imageUrl, copertina.imageUrl);
        assert.equal(prima.chapters.length, tv ? 3 : 4);
        const completa = await profili().getDetail(copertina.link);
        assert.equal(new Set(completa.chapters.map(c => c.url)).size, 5);
        assert.ok(!pagine.some(p => p.includes("/video/")));
        const incollato = await profili().search(copertina.link + "/2", 1, []);
        assert.equal(incollato.list.length, 1);
        assert.equal(incollato.list[0].link, copertina.link);
    }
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
