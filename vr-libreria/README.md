# Libreria VR per DeoVR

Il browser del Pico mostra il JSON come testo. La Selection Scene si apre dal pulsante `deovr://`, come nella sezione 4 di [deovr.com/app/doc](https://deovr.com/app/doc).

## Pagina da aprire

Nel browser di DeoVR incolla:

```
https://raw.githack.com/adam72881/mangayomi-anime-extensions/827246975332fbbfb86a2f74cb462373847c9ebf/vr-libreria/index.html
```

Tocca **Apri la libreria**. Il deeplink è:

```
deovr://https://cdn.jsdelivr.net/gh/adam72881/mangayomi-anime-extensions@a02bff008d3d8123ecc45f8e9bb41815447a5eb8/vr-libreria/deovr.json
```

Lo SHA `a02bff0` è il commit dei JSON (jsDelivr non va usato col nome del branch: lo tiene in cache). Lo SHA non può stare dentro lo stesso commit, quindi la pagina è il commit dopo. Sotto ci sono i pulsanti dei singoli video (`video/1.json` …), sezione 5 della doc.

I link di questa raccolta scadono il **2026-12-12 alle 10:41 UTC**.

## Rigenerare

```
python3 vr-libreria/raccogli.py
git add vr-libreria/deovr.json vr-libreria/video vr-libreria/raccogli.py
git commit -m "Link VR nuovi"
python3 vr-libreria/raccogli.py pagina $(git rev-parse HEAD)
```

Poi commit di `index.html` e push. Apri DeoVR entro 3 ore.

Il filtro su titoli e tag non si spegne: teen, school, schoolgirl, student, JK, young, petite-young, barely, 学姐, 学妹, 学生, 萝莉, ロリ, 未成年, hidden cam, voyeur, spy, leak, video generati con IA, e i termini evidenti per minori.

## Formato

`deovr.json` segue l'esempio della doc: `scenes`, `authorized` stringa `"0"`, `id` numerico, `skipIntro` 0, `encodings` / `videoSources` / `title` / `screenType` / `stereoMode` / `thumbnailUrl` / `is3d` / `videoLength`. Niente anteprime o correzioni: non ci sono.

25 video. XVideos: 5 in 180 SBS, 5 in 360 SBS, 3 fisheye (mp4 fino a 360p). TNAFlix: 4 in 180 SBS, 2 in 360 SBS, 1 in 360 sopra/sotto, 5 fisheye (fino a 2160p).

HereSphere non ha uno schema JSON pubblico. Non c'è un secondo file.
