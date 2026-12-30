
// Gofile: un album Bunkr di sole foto non deve essere descritto come «Bunkr non risponde».
// Pagine finte, nessuna rete.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const sorgente = readFileSync(new URL("../src/gofile.js", import.meta.url), "utf8");

function card(name, slug, tipo) {
    return '<div class="relative group/item theItem" title="' + name + '"><span class="type-' + tipo + '"></span>' +
        '<img class="grid-images_box-img" src="https://static.scdn.st/t/' + slug + '.png">' +
        '<p class="truncate theName text-center">' + name + '</p>' +
        '<a class="after:absolute" href="/f/' + slug + '" aria-label="download"></a></div>';
}
function album(title, cards, pages) {
    let nav = "";
    for (let i = 2; i <= (pages || 1); i++) nav += '<a href="?page=' + i + '">' + i + '</a>';
    return "<html><head><title>" + title + " | Bunkr</title></head><body>" + cards.join("") + nav + "</body></html>";
}
function advanced(entries) {
    return "<html><head><title>x | Bunkr</title></head><body><script>window.albumFiles = [\n" + entries.map(e =>
        '{ id: 1, name: "n", original: "' + e.name + '", slug: "' + e.slug + '", type: "' + e.type + '", extension: ".x", size: 1, timestamp: "08:53:49 30/12/2026", thumbnail: "https://static.scdn.st/t.png" },').join("\n") +
        "\n];<\/script></body></html>";
}

function carica(risposte, opzioni = {}) {
    const memoria = new Map();
    const richieste = [];
    class MProvider {}
    class Client {
        async get(url) {
            richieste.push(url);
            const r = risposte(url);
            if (r instanceof Error) throw r;
            if (!r) return { statusCode: 404, body: "<html><head><title>Not found | Bunkr</title></head></html>", headers: {}, request: { url } };
            return { statusCode: r.status || 200, body: r.body != null ? r.body : r, headers: {}, request: { url } };
        }
    }
    class SharedPreferences {
        getString(k, d) { return memoria.has(k) ? memoria.get(k) : d; }
        setString(k, v) { memoria.set(k, v); }
        get(k) { return memoria.get(k); }
    }
    const motore = { MProvider, Client, SharedPreferences, console, setTimeout, clearTimeout };
    if (opzioni.galleria) motore.mangayomi = {
        build: opzioni.lettore ? 141 : 140,
        has(nome) { return ["episodes", "albumPhotos"].includes(nome) || (nome === "albumReader" && opzioni.lettore); }
    };
    if (opzioni.webview) motore.evaluateJavascriptViaWebview = async (url) => { richieste.push("WEBVIEW " + url); return JSON.stringify(opzioni.webview); };
    vm.createContext(motore);
    vm.runInContext(sorgente + "\nthis.est = new DefaultExtension();", motore);
    return { est: motore.est, richieste };
}

const foto1 = album("Solo foto", [card("a.jpg", "aaa", "Image"), card("b.jpg", "bbb", "Image"), card("c.rar", "ccc", "File")], 2);
const foto2 = album("Solo foto", [card("d.jpg", "ddd", "Image")], 2);

test("album Bunkr di sole foto: dice che non ci sono video, senza accusare la rete", async () => {
    const { est, richieste } = carica(url => {
        if (/\/a\/foto1\?page=2$/.test(url)) return foto2;
        if (/\/a\/foto1$/.test(url)) return foto1;
        if (/raw\.githubusercontent/.test(url)) return "";
        return null;
    }, { webview: { title: "Solo foto", files: [], items: 4 } });
    const d = await est.getDetail("/bk/bk~a~foto1");
    assert.equal(d.chapters.length, 0);
    assert.match(d.description, /non contiene video: ci sono solo foto/);
    assert.doesNotMatch(d.description, /non risponde/);
    const bunkr = richieste.filter(u => /bunkr/.test(u));
    assert.deepEqual(bunkr.map(u => u.replace(/^https:\/\/[^/]+/, "")), ["/a/foto1", "/a/foto1?page=2"]);
});

test("album Bunkr con video: i video restano", async () => {
    const v = album("Video", [card("a.jpg", "aaa", "Image"), card("v.mp4", "vvv", "Video")]);
    const { est } = carica(url => /\/a\/vid1$/.test(url) ? v : (/raw\.githubusercontent/.test(url) ? "" : null));
    const d = await est.getDetail("/bk/bk~a~vid1");
    assert.equal(d.chapters.length, 1);
    assert.match(d.description, /^1 video/);
});

test("Bunkr davvero irraggiungibile: resta il messaggio di rete, con i motivi", async () => {
    const { est } = carica(url => /raw\.githubusercontent/.test(url) ? "" : new Error("connessione rifiutata"));
    const d = await est.getDetail("/bk/bk~a~giu1");
    assert.equal(d.chapters.length, 0);
    assert.match(d.description, /Bunkr non risponde dal tuo telefono/);
    assert.doesNotMatch(d.description, /solo foto/);
});

test("pagina successiva non letta: la modalità avanzata distingue le sole foto", async () => {
    const { est } = carica(url => {
        if (/\/a\/foto2\?page=2$/.test(url)) return new Error("timeout");
        if (/\/a\/foto2\?advanced=1$/.test(url)) return advanced([{ name: "a.jpg", slug: "aaa", type: "image/jpeg" }, { name: "b.jpg", slug: "bbb", type: "image/jpeg" }]);
        if (/\/a\/foto2$/.test(url)) return foto1;
        if (/raw\.githubusercontent/.test(url)) return "";
        return null;
    });
    const d = await est.getDetail("/bk/bk~a~foto2");
    assert.match(d.description, /solo foto/);
});

test("pagina successiva non letta, ma la modalità avanzata trova video: li mostra", async () => {
    const { est } = carica(url => {
        if (/\/a\/mix1\?page=2$/.test(url)) return new Error("timeout");
        if (/\/a\/mix1\?advanced=1$/.test(url)) return advanced([{ name: "a.jpg", slug: "aaa", type: "image/jpeg" }, { name: "v.mp4", slug: "vvv", type: "video/mp4" }]);
        if (/\/a\/mix1$/.test(url)) return foto1;
        if (/raw\.githubusercontent/.test(url)) return "";
        return null;
    });
    const d = await est.getDetail("/bk/bk~a~mix1");
    assert.equal(d.chapters.length, 1);
});


test("Gofile 140: le foto sono ordinate, non sono episodi e non aprono altri file", async () => {
    const { est, richieste } = carica(url => {
        if (/\/a\/foto1\?page=2$/.test(url)) return foto2;
        if (/\/a\/foto1$/.test(url)) return foto1;
        if (/raw\.githubusercontent/.test(url)) return "";
        return null;
    }, { galleria: true });
    const d = await est.getDetail("/bk/bk~a~foto1");
    assert.equal(d.chapters.length, 0);
    assert.equal(d.name, "Solo foto");
    assert.equal(d.videoCount, 0);
    assert.equal(d.imageCount, 3);
    assert.deepEqual(Array.from(d.albumPhotos), ["aaa", "bbb", "ddd"].map(id => "https://static.scdn.st/t/" + id + ".png"));
    assert.equal(richieste.filter(u => /bunkr/.test(u)).length, 2);
    assert.ok(!richieste.some(u => /\/f\/|scdn\.st/.test(u)));
    assert.equal(est.onlyBunkrPhotos(est.knownBunkrPhotos(), "foto1", 4), true);
    assert.equal(est.onlyBunkrPhotos(est.knownBunkrPhotos(), "foto1", 5), false);
});

test("Gofile 140: un album misto, una lettura interrotta e uno ZIP non generano una galleria", async () => {
    for (const corpo of [album("Misto", [card("v.mp4", "vvv", "Video"), card("a.jpg", "aa", "Image")]), foto1, album("Altro", [card("a.zip", "zip", "File")])]) {
        const { est } = carica(url => /\/a\/mix1$/.test(url) ? corpo : null, { galleria: true });
        const d = await est.getDetail("/bk/bk~a~mix1");
        assert.equal(d.albumPhotos, undefined);
        assert.equal(est.onlyBunkrPhotos(est.knownBunkrPhotos(), "mix1"), false);
        assert.equal(d.chapters.length, corpo.includes("v.mp4") ? 1 : 0);
    }
});

test("Gofile: salta solo gli album noti nei tre indici senza scaricare schede", async () => {
    const items = ["letto", "parziale", "immagini", "video", "ignoto"].map(id => ({
        id, slug: id, name: id, title: id, count: 2, fileCount: 2
    }));
    items[1].previews = [{ kind: "image" }];
    items[2].previews = [{ kind: "image" }, { kind: "image" }];
    items[3].previews = [{ kind: "image" }, { kind: "video" }];
    const { est, richieste } = carica(() => JSON.stringify({ data: items, items, meta: { nextOffset: 24 }, totalPages: 3 }));
    est.bkList = async () => ({ rows: items, more: true });
    est.rememberBunkrPhotos("letto", 2);
    const titoli = await est.bunkrTitleSearch("musica", 1);
    const ultimi = await est.freebunkrLatest(1);
    const griglia = await est.bkAlbumGrid("_views", 1);
    for (const page of [titoli, ultimi, griglia]) {
        assert.equal(page.hasNextPage, true);
        assert.ok(!page.list.some(c => c.link.endsWith("letto")));
        assert.equal(page.list.length, page === titoli ? 3 : 4);
    }
    assert.deepEqual(Array.from(titoli.list, c => c.link.split("~").pop()), ["parziale", "video", "ignoto"]);
    assert.equal(richieste.length, 2);
});


test('141: riferimenti ordinati e caricamento al bisogno delle foto nel lettore', async () => {
    const { est, richieste } = carica(url => {
        if (url.endsWith('/a/foto1?page=2')) return foto2;
        if (url.endsWith('/a/foto1')) return foto1;
        if (url.endsWith('/f/bbb')) return '<title>Paesaggio</title><script>var jsCDN = "https://immagini.cdn.cr/g/foto.png";</script>';
        if (url.endsWith('/f/ddd')) return { status: 403, body: 'Accesso negato' };
        return null;
    }, { galleria:true, lettore:true });
    const detail = await est.getDetail('/bk/bk~a~foto1');
    assert.deepEqual(Array.from(detail.albumPhotos, value => value.split('/').pop()),['aaa','bbb','ddd']);
    assert.equal(detail.videoCount,0);
    assert.equal(richieste.filter(u=>u.includes('/f/')).length,0);
    const images = await est.getPageList(detail.albumPhotos[1]);
    assert.equal(images[0].url,'https://immagini.cdn.cr/g/foto.png');
    assert.deepEqual(richieste.filter(u=>u.includes('/f/')),[detail.albumPhotos[1]]);
    await assert.rejects(est.getPageList('https://bunkr.cr.nonvalido/f/ddd'),/galleria/);
    await assert.rejects(est.getPageList(detail.albumPhotos[2]),/403/);
    assert.equal(richieste.filter(u => u.endsWith('/f/ddd')).length,1);
});
