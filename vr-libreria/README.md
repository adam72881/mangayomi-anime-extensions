# Libreria VR per DeoVR

La nuova app sul Pico 4 Ultra non apre più la libreria JSON né i link `deovr://`. Un file `.mp4` aperto nel browser interno parte nel player.

## Pagina da aprire

```
https://raw.githack.com/adam72881/mangayomi-anime-extensions/4d793ba388b4d8c4bd1437d6da56266da5b1f71d/vr-libreria/index.html
```

Tocca una scheda. Nel player imposta il formato arancione (180° SBS, 360° sopra/sotto, fisheye). Il file remoto non si può rinominare: il formato è solo scritto sulla scheda. Il link è il mp4 della qualità più alta.

I link di questa raccolta scadono il **2026-12-12 alle 10:48 UTC**.

In fondo alla pagina c’è una nota per DeoVR Classic. Sulla nuova app quei link non fanno nulla.

## Rigenerare

```
python3 vr-libreria/raccogli.py
```

Poi commit e push, e apri la pagina entro 3 ore. Lo script riscrive `deovr.json`, `video/*.json` e `index.html`.

Il filtro su titoli e tag non si spegne: teen, school, schoolgirl, student, JK, young, petite-young, barely, 学姐, 学妹, 学生, 萝莉, ロリ, 未成年, hidden cam, voyeur, spy, leak, video generati con IA, e i termini evidenti per minori.
