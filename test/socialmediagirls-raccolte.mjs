import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const fonte = readFileSync(new URL('../src/socialmediagirls.js', import.meta.url), 'utf8');
const discussione = '/threads/prova.42/';
const cartella = 'https://gofile.io/d/Prova';
const album = 'https://bunkr.cr/a/Album';

function estensione(extra = {}) {
    const runtime = vm.createContext({
        MProvider: class {},
        Client: class {},
        mangayomi: { has: () => true, episodeResume: () => null },
        ...extra,
    });
    vm.runInContext(fonte + '\nthis.est = new DefaultExtension(); this.script = gofileListingScript;', runtime);
    return runtime;
}

function preparaDiscussione(est, righe) {
    est.thread = async () => ({
        link: discussione, number: 1, last: 1, signedIn: true,
        name: 'Prova', posts: [{ blocks: [] }], episodes: righe,
    });
}

test('Gofile: più pagine, nessuna voce cartella, un riferimento stabile per file', async () => {
    let letture = 0;
    const runtime = estensione({ evaluateJavascriptViaWebview: async (url, _, [script]) => {
        assert.equal(url, cartella);
        if (script.endsWith('"FileDue");')) {
            return JSON.stringify({ file: 'https://store1.gofile.io/download/web/FileDue/secondo.mp4', token: 'visita-di-test' });
        }
        letture++;
        if (letture === 1) {
            assert.match(script, /\}\)\("Prova", 1, ""\);$/);
            return { rows: [{ id: 'FileUno', name: 'primo.mp4' }, { id: 'Foto', name: 'foto.jpg' }], more: true };
        }
        assert.match(script, /\}\)\("Prova", 2, ""\);$/);
        return { rows: [{ id: 'FileDue', name: 'secondo.mp4' }], more: false };
    } });
    const est = runtime.est;
    preparaDiscussione(est, [{ id: 'raccolta', kind: 'folder', url: cartella }, { id: 'ripetuta', kind: 'folder', url: cartella }]);
    const detail = await est.getDetail(discussione);
    assert.equal(detail.episodePage.episodes.length, 0);
    assert.equal(detail.episodePage.autoContinue, true);
    assert.equal(letture, 0);
    const prima = await est.getEpisodes(discussione, 2, detail.episodePage.cursor);
    assert.deepEqual(Array.from(prima.episodes, row => row.id), ['smg-gofile:FileUno']);
    const seconda = await est.getEpisodes(discussione, 3, prima.cursor);
    assert.deepEqual(Array.from(seconda.episodes, row => row.id), ['smg-gofile:FileDue']);
    assert.equal(seconda.hasNextPage, false);
    assert.equal(seconda.episodes[0].kind, 'video');
    const [video] = await est.getVideoList(seconda.episodes[0].url);
    assert.equal(video.url, 'https://store1.gofile.io/download/web/FileDue/secondo.mp4');
    assert.equal(video.headers.Cookie, 'accountToken=visita-di-test');
});

test('Bunkr: l’album produce un filmato per pagina, non foto o raccolte', async () => {
    function nodo(localName, attrs = {}, text = '') {
        return { localName, text, attr: key => attrs[key] || '', className: '' };
    }
    function scheda(id, titolo) {
        return { attr: () => titolo, selectFirst(selector) {
            if (selector === 'a[href^="/f/"]') return nodo('a', { href: '/f/' + id });
            if (selector === '.theName') return nodo('p', {}, titolo);
            return null;
        } };
    }
    class Document {
        constructor(html) {
            this.body = { select(selector) {
                if (selector === '.theItem') {
                    return [scheda(html === '1' ? 'Uno' : 'Due', 'video.mp4'), scheda('Foto', 'foto.jpg')];
                }
                return html === '1' ? [nodo('a', { href: '?page=2' })] : [];
            } };
        }
    }
    const { est } = estensione({ Document });
    const richieste = [];
    est.client.get = async url => {
        richieste.push(url);
        return { statusCode: 200, body: url.includes('?') ? '2' : '1' };
    };
    preparaDiscussione(est, [{ id: 'album', kind: 'folder', url: album }]);
    const detail = await est.getDetail(discussione);
    const prima = await est.getEpisodes(discussione, 2, detail.episodePage.cursor);
    const seconda = await est.getEpisodes(discussione, 3, prima.cursor);
    assert.deepEqual(richieste, [album, album + '?page=2']);
    assert.deepEqual(Array.from([...prima.episodes, ...seconda.episodes], row => row.url),
        ['https://bunkr.cr/f/Uno', 'https://bunkr.cr/f/Due']);
    assert.equal(seconda.hasNextPage, false);
});

test('Lo script Gofile non restituisce i file di una cartella riservata', async () => {
    const { script } = estensione();
    const risposte = [];
    const browser = vm.createContext({
        location: { origin: 'https://gofile.io' },
        localStorage: { getItem: () => null },
        document: { cookie: 'accountToken=visita' },
        navigator: { language: 'it' },
        generateWT: () => 'token-sito-di-test',
        fetch: async () => ({ ok: true, json: async () => ({ data: { type: 'folder', public: false } }) }),
        window: { flutter_inappwebview: { callHandler: (_, value) => risposte.push(JSON.parse(value)) } },
    });
    await vm.runInContext(script('Prova', 1), browser);
    assert.deepEqual(risposte, [{ error: 'access' }]);
});
