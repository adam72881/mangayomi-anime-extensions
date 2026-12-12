# Libreria VR per DeoVR

File statico per il browser di DeoVR sul Pico 4 Ultra. Solo link e metadati: i video restano sui siti. Nessun server e nessun aggiornamento automatico. Il filtro su titoli e tag è nel codice e non si può spegnere.

Formato letto da [deovr.com/app/doc](https://deovr.com/app/doc) (sezioni 5, 6 e 10): `scenes` sono le schede in basso, ogni video ha `encodings.videoSources`, `thumbnailUrl`, `title`, `videoLength`, `screenType`, `stereoMode`, `is3d`, `id`. `authorized` è `"0"`.

## URL sul Pico

In DeoVR apri il browser e incolla:

```
https://raw.githubusercontent.com/adam72881/mangayomi-anime-extensions/cursor/vr-libreria-6dcd/vr-libreria/deovr.json
```

Dopo il merge su `main` l'indirizzo diventa:

```
https://raw.githubusercontent.com/adam72881/mangayomi-anime-extensions/main/vr-libreria/deovr.json
```

Deeplink della stessa doc: `deovr://` davanti all'URL. Se l'indirizzo non è solo il dominio, DeoVR lo richiede così com'è.

**Questo JSON scade il 12 dicembre 2026 alle 11:24 (ora italiana).** I link portano `secure=…,<unix>` e quel numero è 3 ore dopo la raccolta (misurato: da 10:24 a 10:25 UTC). Senza `secure` il CDN risponde 403. Una seconda lettura della pagina cambia il token.

## Rigenerare a mano

```
python3 vr-libreria/raccogli.py
```

Poi commit e push, e apri DeoVR entro 3 ore. Lo script riscrive `deovr.json`.

Esclude sempre, su titolo e tag: teen, school, schoolgirl, student, JK, young, petite-young, barely, 学姐, 学妹, 学生, 萝莉, ロリ, 未成年, hidden cam, voyeur, spy, leak, i video generati con IA, e i termini evidenti per minori (loli, shota, underage, preteen, jailbait, child). Anche le forme italiane adolescente, studente, giovane, minorenne.

## Cosa c'è dentro

25 video. Proiezione letta da titolo e tag. Se lo stereo non c'è, si usa SBS. `180` senza «fisheye» diventa `dome` (equirettangolare 180° della doc); «fisheye» diventa `fisheye`; `360` diventa `sphere`.

| Fonte | 180 SBS | 360 SBS | 360 sopra/sotto | fisheye |
|---|---:|---:|---:|---:|
| XVideos | 5 | 5 | 0 | 3 |
| TNAFlix | 4 | 2 | 1 | 5 |

XVideos, nel player, dà solo il mp4 progressivo fino a 360p (h264, `avc1`). TNAFlix arriva a 720p, 1080p e in due casi a 2160p. Copertina, titolo e durata ci sono.

## Verifica (eseguita, non solo letta)

Lo script ha fatto `Range` senza Referer: 206, `video/mp4`, `ftyp`, `avc1`, su due video per fonte. Le copertine sono JPEG. Senza `secure`: 403. Il token della stessa pagina, riletto, è diverso.

Controllate e non messe nel JSON:

- **XNXX**: stesso `secure` di XVideos, scadenza 3 ore. Stessa rete, quindi non duplicato.
- **Redtube**: `validto` a circa 1 ora.
- **Porntrex**: l'hash in `/get_file/` cambia a ogni richiesta; la GET risponde 410.
- **Eporner**: la pagina del video è «Age verification». L'API non ha il mp4. La verifica non è stata aggirata.
- **Pornhub**: nel HTML c'è la verifica dell'età e nessun video. Non aggirata.
- **YouPorn**: 403.
- **Spankbang, HQPorner, Porndoe**: pagina anti-bot. Non aggirata.

HereSphere: la [FAQ](https://heresphere.com/faq/) dice che il Web Stream vale per chi implementa la loro API, ma lo schema non è pubblico (lo sviluppatore lo tiene su Discord). Non ho inventato un JSON. La pagina di download cita Quest e Windows, non il Pico. DeoVR, sezione 17, cita Pico 4 e 4 Ultra.

## Problemi aperti

- I link di questo file muoiono alle 11:24 ora italiana. Va rigenerato.
- `raw.githubusercontent.com` risponde `content-type: text/plain` (controllato sull'`anime_index.json` di questo repo). La doc chiede un corpo JSON, non un MIME preciso. Se il Pico rifiuta il file, dillo.
- Su XVideos il 1080p c'è solo nella playlist HLS, non nel mp4. L'HLS non è nel JSON.
- Se un 180 è in realtà un fisheye e il titolo non lo dice, in DeoVR si vede storto. Si sistema dalla scheda del player.
- Le ricerche MKX200 e RF52 non hanno dato video.
- Non ho aspettato le 3 ore per vedere il 403 a scadenza: la scadenza è il timestamp nell'URL.
