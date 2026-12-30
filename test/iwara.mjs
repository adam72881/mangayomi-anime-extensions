// Prove locali di Iwara 1.1.6: via dalla vista web nascosta quando Cloudflare blocca.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const codice = readFileSync(new URL("../src/iwara.js", import.meta.url), "utf8");
const indice = JSON.parse(readFileSync(new URL("../anime_index.json", import.meta.url), "utf8"));
const SFIDA = { statusCode: 403, headers: { "Cf-Mitigated": "challenge" }, body: "<html><title>Just a moment...</title></html>" };

function avvia({ webview, memoria = new Map(), tv = false, os = "ios" } = {}) {
    class MProvider {}
    class Client { async get() { throw new Error("non previsto"); } }
    class SharedPreferences {
        get(k) { return memoria.get(k); }
        getString(k, d) { return memoria.has(k) ? memoria.get(k) : d; }
        setString(k, v) { memoria.set(k, v); }
    }
    const amb = { MProvider, Client, SharedPreferences, mangayomi: { build: 138, os, has: () => true } };
    if (tv) amb.Mly = { runtime: {} };
    if (webview) amb.evaluateJavascriptViaWebview = webview;
    vm.createContext(amb);
    vm.runInContext(codice + "\nthis.est = new DefaultExtension(); this.meta = mangayomiSources[0];", amb);
    return amb;
}
const risposta = d => ({ statusCode: 200, headers: {}, body: JSON.stringify(d) });
const daWeb = (status, testo) => JSON.stringify({ ok: status === 200, status, text: testo });

test("versione 1.1.6 nel file e nell'indice", () => {
    const a = avvia();
    assert.equal(a.meta.version, "1.1.6");
    assert.equal(indice.find(v => v.name === "Iwara").version, "1.1.6");
});

test("senza vista web (app vecchie) resta il messaggio di prima e nessuna chiamata extra", async () => {
    const a = avvia();
    let n = 0;
    a.est.client.get = async () => { n++; return SFIDA; };
    await assert.rejects(a.est.getPopular(1), /Iwara: verifica Cloudflare richiesta/);
    assert.equal(n, 1);
});

test("sulla TV la vista web non si usa", async () => {
    let w = 0;
    const a = avvia({ tv: true, webview: async () => { w++; return ""; } });
    a.est.client.get = async () => SFIDA;
    await assert.rejects(a.est.getPopular(1), /Iwara: verifica Cloudflare richiesta/);
    assert.equal(w, 0);
});

test("se la richiesta normale riesce, la vista web non si apre", async () => {
    let w = 0;
    const a = avvia({ webview: async () => { w++; return ""; } });
    a.est.client.get = async () => risposta({ count: 0, results: [] });
    const r = await a.est.getLatestUpdates(1);
    assert.equal(r.list.length, 0);
    assert.equal(w, 0);
});

test("con la sfida Cloudflare legge l'elenco dalla vista web, senza UA desktop, e lo ricorda", async () => {
    const chiamate = [];
    const memoria = new Map();
    const a = avvia({ memoria, webview: async (url, headers, scripts, time) => {
        chiamate.push({ url, headers, scripts, time });
        return daWeb(200, JSON.stringify({ count: 40, results: [{ id: "v1", title: "Uno", file: { id: "f1" } }] }));
    } });
    let n = 0;
    a.est.client.get = async () => { n++; return SFIDA; };
    const r = await a.est.getLatestUpdates(1);
    assert.equal(r.list[0].link, "/video/v1");
    assert.equal(chiamate.length, 1);
    assert.match(chiamate[0].url, /^https:\/\/api\.iwara\.tv\/videos\?/);
    assert.deepEqual(Object.keys(chiamate[0].headers), []);
    assert.ok(chiamate[0].time <= 40);
    assert.match(chiamate[0].scripts[0], /callHandler\('setResponse'/);
    assert.ok(Number(memoria.get("iwara_webview_until")) > Date.now());

    // Chiamata successiva: va subito dalla vista web, senza ritentare la richiesta bloccata.
    n = 0;
    await a.est.getLatestUpdates(2);
    assert.equal(n, 0);
    assert.equal(chiamate.length, 2);
});

test("se anche la vista web resta sul controllo, chiede la verifica all'utente", async () => {
    const a = avvia({ webview: async () => JSON.stringify({ ok: false, challenge: true, status: 0, why: "attesa" }) });
    a.est.client.get = async () => SFIDA;
    await assert.rejects(a.est.getPopular(1), /^Error: NEEDS_USER_VERIFICATION https:\/\/www\.iwara\.tv\/$/);
    const b = avvia({ webview: async () => "" });
    b.est.client.get = async () => SFIDA;
    await assert.rejects(b.est.getPopular(1), e => {
        assert.doesNotMatch(e.message, /NEEDS_USER_VERIFICATION/);
        return /nessuna risposta/.test(e.message);
    });
});

test("gli errori che non sono Cloudflare non passano dalla vista web", async () => {
    let w = 0;
    const a = avvia({ webview: async () => { w++; return ""; } });
    a.est.client.get = async () => ({ statusCode: 429, headers: {} });
    await assert.rejects(a.est.getPopular(1), /429/);
    assert.equal(w, 0);
});

test("se la via ricordata fallisce, riprova la richiesta normale", async () => {
    const memoria = new Map([["iwara_webview_until", String(Date.now() + 100000)]]);
    let w = 0;
    const a = avvia({ memoria, webview: async () => { w++; return JSON.stringify({ ok: false, challenge: true }); } });
    let n = 0;
    a.est.client.get = async () => { n++; return risposta({ count: 0, results: [] }); };
    await a.est.getPopular(1);
    assert.equal(w, 1);
    assert.equal(n, 1);
});

test("formati video: con la via ricordata li legge dalla vista web con X-Version", async () => {
    const memoria = new Map([["iwara_webview_until", String(Date.now() + 100000)]]);
    const chiamate = [];
    const a = avvia({ memoria, webview: async (url, headers) => {
        chiamate.push({ url, headers });
        if (url.includes("/video/")) return daWeb(200, JSON.stringify({ id: "v1", fileUrl: "https://files.iwara.tv/file/abc/abc.mp4?expires=123&hash=h" }));
        return daWeb(200, JSON.stringify([{ name: "Source", src: { view: "//cdn.iwara.tv/s.mp4" } }, { name: "preview", src: { view: "//cdn.iwara.tv/p.mp4" } }]));
    } });
    a.est.client.get = async () => { throw new Error("non deve usare la richiesta normale"); };
    const out = await a.est.getVideoList("/video/v1");
    assert.equal(out.length, 1);
    assert.equal(out[0].url, "https://cdn.iwara.tv/s.mp4");
    const f = chiamate.find(c => c.url.startsWith("https://files.iwara.tv/"));
    assert.ok(f);
    assert.match(f.headers["X-Version"], /^[0-9a-f]{40}$/);
    assert.equal(f.headers["User-Agent"], undefined);
});

test("formati video: se la richiesta normale fallisce dopo una sfida, passa dalla vista web", async () => {
    const a = avvia({ webview: async (url) => url.includes("files.") ? daWeb(200, JSON.stringify([{ name: "540", src: { view: "//cdn.iwara.tv/5.mp4" } }])) : "" });
    a.est.client.get = async (url) => {
        if (url.includes("files.")) return SFIDA;
        return risposta({ id: "v1", fileUrl: "https://files.iwara.tv/file/abc/abc.mp4?expires=123" });
    };
    // la scheda riesce normalmente, quindi la via non è ricordata; i file però sono bloccati
    const out = await a.est.getVideoList("/video/v1");
    assert.equal(out[0].quality, "Iwara · 540");
});


test("139: niente secondo controllo nella fonte, neppure con una preferenza della 138", async () => {
    const memoria = new Map([["iwara_webview_until", String(Date.now() + 600000)]]);
    let tentativi = 0;
    const a = avvia({ memoria, webview: async () => assert.fail("Controllo duplicato") });
    a.mangayomi.build = 139;
    a.est.client.get = async () => {
        tentativi++;
        throw new Error("Verifica Cloudflare richiesta (HTTP 403).");
    };
    await assert.rejects(a.est.getPopular(1), /NEEDS_USER_VERIFICATION https:\/\/www\.iwara\.tv\//);
    assert.equal(tentativi, 1);
    a.est.client.get = async () => ({ statusCode: 403, body: '<title>Attention Required!</title>' });
    await assert.rejects(a.est.getPopular(1), /accesso negato/);
});

test("138: una verifica vecchia non nasconde il vero errore della richiesta attuale", async () => {
    const memoria = new Map([["iwara_webview_until", String(Date.now() + 600000)]]);
    const a = avvia({ memoria, webview: async () => JSON.stringify({ ok: false, challenge: true }) });
    a.est.client.get = async () => ({ statusCode: 429 });
    await assert.rejects(a.est.getPopular(1), /HTTP 429/);
});

test("138: nessun nuovo tentativo sui formati rimossi o limitati", async () => {
    for (const statusCode of [404, 410, 429]) {
        const a = avvia({ webview: async () => assert.fail("Nessun nuovo tentativo") });
        a.est.client.get = async url => url.includes('files.')
            ? { statusCode } : risposta({ id: 'v1', fileUrl: 'https://files.iwara.tv/file/abc/abc.mp4?expires=123' });
        await assert.rejects(a.est.getVideoList('/video/v1'), new RegExp('HTTP ' + statusCode));
    }
});
