// Blocca il comportamento: sul telefono più qualità e partenza da 1080p;
// sulla TV una sola voce, la più alta, con l'audio, senza Auto.
import { readFileSync } from "fs";
import vm from "vm";

const code = readFileSync(new URL("../src/chaturbate.js", import.meta.url), "utf8");
const MASTER = [
  "#EXTM3U",
  "#EXT-X-VERSION:6",
  '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aac",NAME="Audio",DEFAULT=YES,AUTOSELECT=YES,URI="https://cdn.example/audio.m3u8"',
  '#EXT-X-STREAM-INF:BANDWIDTH=2500000,RESOLUTION=1280x720,AUDIO="aac",FRAME-RATE=30',
  "https://cdn.example/720.m3u8",
  '#EXT-X-STREAM-INF:BANDWIDTH=8000000,RESOLUTION=1920x1080,AUDIO="aac",FRAME-RATE=30',
  "https://cdn.example/1080.m3u8",
  '#EXT-X-STREAM-INF:BANDWIDTH=15000000,RESOLUTION=3840x2160,CODECS="hvc1.1.6.L150",AUDIO="aac",FRAME-RATE=60',
  "https://cdn.example/2160.m3u8",
  "",
].join("\n");

function load(tv) {
  class Client {
    async get(url) {
      if (String(url).includes("chatvideocontext")) {
        return { statusCode: 200, body: JSON.stringify({ room_status: "public", hls_source: "https://cdn.example/llhls.m3u8?token=1" }) };
      }
      if (String(url).includes("llhls.m3u8")) return { statusCode: 200, body: MASTER };
      return { statusCode: 200, body: "{}" };
    }
  }
  class MProvider {}
  class SharedPreferences { get() { return null; } }
  const sandbox = { MProvider, Client, SharedPreferences };
  if (tv) sandbox.Mly = { runtime: {} };
  vm.createContext(sandbox);
  vm.runInContext(code + "\nthis.ext = new DefaultExtension();", sandbox);
  return sandbox.ext;
}

function fail(msg) { console.error("FAIL", msg); process.exitCode = 1; }
function ok(cond, msg) { if (cond) console.log("PASS", msg); else fail(msg); }

const phone = await load(false).getVideoList("/nome/");
ok(phone.length === 3, "telefono: tre qualità");
ok(phone[0].quality === "1080p", "telefono: si parte da 1080p (" + (phone[0] && phone[0].quality) + ")");
ok(phone.some((v) => v.quality === "2160p60"), "telefono: il 2160p resta sceglibile");
ok(phone.every((v) => v.audios && v.audios[0].file.includes("audio.m3u8")), "telefono: audio collegato");
ok(!phone.some((v) => v.quality === "Auto"), "telefono: niente Auto se le varianti ci sono");
ok(load(false).erroreEta().includes("Webview"), "telefono: il messaggio resta quello della Webview");

const tv = await load(true).getVideoList("/nome/");
ok(tv.length === 1, "TV: una sola qualità");
ok(tv[0].quality === "2160p60", "TV: la più alta della stanza (" + (tv[0] && tv[0].quality) + ")");
ok(tv[0].url === "https://cdn.example/2160.m3u8", "TV: la variante, non il link usa-e-getta");
ok(tv[0].audios && tv[0].audios[0].file.includes("audio.m3u8"), "TV: audio della stessa stanza");
ok(tv[0].quality !== "Auto", "TV: niente Auto");
ok(load(true).erroreEta().includes("Accesso") && !load(true).erroreEta().includes("Webview"), "TV: il messaggio indica Accesso");

if (!process.exitCode) console.log("OK");
