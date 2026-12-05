// Sulla TV getVideoList non scarica la playlist: il CDN risponde 403 senza
// Referer e Origin. Restituisce il master con quegli header, per il lettore Samsung.
import { readFileSync } from "fs";
import vm from "vm";

const code = readFileSync(new URL("../src/pandatv.js", import.meta.url), "utf8");
const MASTER = [
  "#EXTM3U",
  '#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,FRAME-RATE=30',
  "https://cdn.example/360.m3u8",
  '#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080,FRAME-RATE=60',
  "https://cdn.example/1080.m3u8",
  "",
].join("\n");

function load(tv) {
  const calls = { get: 0, post: 0 };
  class Client {
    async post(url, headers, body) {
      calls.post++;
      const text = String(body || "");
      if (String(url).includes("/member/bj")) {
        return { statusCode: 200, body: JSON.stringify({ result: true, bjInfo: { idx: 42, id: "bj1", nick: "비제이" } }) };
      }
      if (String(url).includes("/live/play")) {
        if (!/action=watch/.test(text) || !/userId=42/.test(text)) {
          return { statusCode: 400, body: JSON.stringify({ result: false, message: "richiesta sbagliata" }) };
        }
        return {
          statusCode: 200,
          body: JSON.stringify({
            result: true,
            media: { title: "diretta", userNick: "비제이", userId: "bj1", isLive: true, isAdult: false, isPw: false, type: "free", sizeHeight: 1080, category: "ind" },
            PlayList: { hls: [{ url: "http://cdn.example/master.m3u8?t=1" }], hls2: [{ url: "https://cdn.example/master.m3u8?t=1" }] },
          }),
        };
      }
      return { statusCode: 404, body: "{}" };
    }
    async get() {
      calls.get++;
      return { statusCode: 200, body: MASTER };
    }
  }
  class MProvider {}
  const sandbox = { MProvider, Client, console, Date, encodeURIComponent, URL, parseInt, parseFloat, Object, String, Error, RegExp };
  if (tv) sandbox.Mly = { runtime: {} };
  vm.createContext(sandbox);
  vm.runInContext(code + "\nthis.ext = new DefaultExtension();", sandbox);
  sandbox.calls = calls;
  return sandbox;
}

function fail(msg) { console.error("FAIL", msg); process.exitCode = 1; }
function ok(cond, msg) { if (cond) console.log("PASS", msg); else fail(msg); }

const tv = load(true);
const videos = await tv.ext.getVideoList("/play/bj1");
ok(tv.calls.get === 0, "sulla TV la playlist non viene scaricata");
ok(videos.length === 1 && videos[0].url === "https://cdn.example/master.m3u8?t=1", "master https, una sola voce");
ok(videos[0].quality === "1080p", "qualità dall'altezza del sito");
ok(videos[0].headers.Referer === "https://www.pandalive.co.kr/play/bj1/" && videos[0].headers.Origin === "https://www.pandalive.co.kr", "Referer e Origin nel video");
ok(!/auto/i.test(videos[0].quality), "niente Auto");

const phone = load(false);
const list = await phone.ext.getVideoList("/play/bj1");
ok(phone.calls.get === 1, "sul telefono il master si legge");
ok(list.length === 2 && list[0].quality === "1080p60" && list[1].quality === "360p", "sul telefono la più alta è la prima");
ok(!list.some((v) => /auto/i.test(v.quality)), "niente Auto sul telefono");
