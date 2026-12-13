# Mangayomi Anime Extensions

Estensioni anime e video per l'app [Mangayomi](https://github.com/kodjodevf/mangayomi) (iOS / Android / desktop).

🔞 Alcune sorgenti sono per soli maggiorenni.

> 🇬🇧 **English** — Anime and video extensions for Mangayomi: Italian anime sources (AnimeWorld, AnimeSaturn) and 18+ video sources (HentaiWorld, HypnoTube, PMVHaven and others). Add this anime repository in Mangayomi (**Settings → Browse → anime repository**):
>
> `https://raw.githubusercontent.com/adam72881/mangayomi-anime-extensions/main/anime_index.json`
>
> One-tap install link (open it on the device where Mangayomi is installed):
> `mangayomi://add-repo?repo_name=adam72881&repo_url=https://github.com/adam72881/mangayomi-anime-extensions&anime_url=https://raw.githubusercontent.com/adam72881/mangayomi-anime-extensions/main/anime_index.json`
>
> | Source | Site | Language | Highlights |
> |---|---|---|---|
> | AnimeWorld | animeworld.ac | IT (sub/dub) | sort, status, dub filter, 45 genres, episode air dates and thumbnails (AniList) |
> | AnimeSaturn | animesaturn.net | IT (sub/dub) | popular, latest, search, genres, year, status, type, season, audio, studio, full plot; mp4 without Referer once the link is known |
> | HentaiSaturn (18+) | hentaisaturn.tv | IT (sub/dub) | most viewed, newest, search, genres, year, status, type, audio, studio, sort; HentaiSaturn server + Streamtape; series tagged Loli/Shota are blocked |
> | HentaiWorld 🔞 | hentaiworld.me | IT/EN subs, IT dub | multi-select genres and languages, episode thumbnails and dates |
> | HypnoTube 🔞 | hypnotube.com | EN | channels, sorts, search, playlists; 720p with a (free) account |
> | PMVHaven 🔞 | pmvhaven.com | EN | tag filters with every sort, trending, playlists, HLS quality picker (360p–2160p), CJK-title filter |
> | Chaturbate 🔞 | chaturbate.com | any | live cams: popular, new, search, gender and hashtag filters, followed rooms with your account |
> | Stripchat 🔞 | stripchat.com | any | live cams: popular, new, gender and category filters, name search, quality picker |
> | BongaCams 🔞 | bongacams.com | any | live cams: most viewers first, new, gender and language filters (Italian speakers…), name search, up to 1080p |
| SOOP 🔞 | sooplive.com (ex AfreecaTV) | KO | live streams without games or sports: most viewers, just started, talk, music, radio, mukbang; one «Diretta» at the highest quality |
> | PandaTV 🔞 | pandalive.co.kr | KO | live: most viewers, newest, site sorts and categories, BJ or title search; one “Diretta” at the highest quality; 19+, fan, paid and password rooms stay closed; minor terms blocked |
> | JAV Guru 🔞 | jav.guru | EN | paginated most-viewed, latest, search, all site categories; detail with cover, description and tags; stream up to 1080p |
> | Rule34TV 🔞 | rule34tv.com | EN | 3D (MMD, Blender, SFM, Koikatsu): featured, hot, latest, artists, series, tags, search; one episode; minor terms blocked |
> | Rule34Video 🔞 | rule34video.com | EN | 3D archive: popular, latest, top rated, most viewed, artists, uploaders, tags, characters; MP4 up to 4K; minor terms blocked |
> | NoodleMagazine 🔞 | noodlemagazine.com | EN | month, latest, today, week, trending, explore, search; one video up to 720p; minor terms blocked |
> | Pervertium 🔞 | pervertium.com | EN | fetish tube: most viewed, latest, BDSM and niche categories, search; one video; minor terms blocked |
> | Link universale 🔞 | any site | any | save any site in the settings: popular, latest and search adapt to it; or paste a video, series or site link |
>
> No Cloudflare/anti-bot bypass: logins only use your own account.

## Link universale

Sorgente per i siti che non hanno un'estensione: si adatta da sola al sito.

**Impostazioni della sorgente:**
- **Siti già pronti**: 56 siti provati che funzionano da soli (Pornhub, xHamster, xVideos, xnxx, Eporner, Porntrex, HQporner, AlphaPorno, HellPorno, YesPorn, FetishShrine, Bdsmstreak, AnalVids, JavGuru, AnimeSaturn, AnimeWorld, HentaiWorld…), tutti attivi. Togli la spunta a quelli che non vuoi.
- **➕ Salva un sito**: scrivi il link della pagina principale. Aprendo la sorgente il sito è nel filtro Sito, insieme a quelli già salvati. Più link: spazio o virgola.
- **Sito principale**: quello di Popolari e Recenti (anche uno di quelli pronti).
- **Sito a sorpresa**: a ogni apertura Popolari e Recenti mostrano un sito a caso tra quelli attivi.
- **Togli i tuoi siti**: spunta quelli salvati da te da eliminare.

**Nella sorgente:**
- **Popolari** e **Recenti**: le liste «Più visti» e «Più recenti» del sito principale (se il sito non le ha, la home).
- **Ricerca**: scrivi una parola e scegli il sito nel filtro **Sito**; l'estensione trova da sola come cerca quel sito. Se la pagina del sito principale ha delle categorie, il filtro **Categoria** le elenca; se non le ha, il filtro non c'è.
- Puoi anche incollare nella ricerca il **link di un video, di una serie o di una pagina**.

Provata con Pornhub, xHamster, xVideos, xnxx, Eporner, YouPorn, RedTube (questi due solo 360p), Porntrex, AnimeSaturn, AnimeWorld e HentaiWorld.
Funziona anche con siti mai provati: legge il modulo di ricerca, le schede dei video e i player più comuni.
Se un sito chiede una verifica anti-bot, l'estensione lo dice: apri il sito una volta nella WebView di Mangayomi (icona del globo), superala e riprova. Non funziona con i siti che costruiscono tutto con JavaScript (es. txxx, beeg) o che cifrano apposta il link del video.

## Installazione

In Mangayomi: **Impostazioni → Browse → repository anime**, incolla:

```
https://raw.githubusercontent.com/adam72881/mangayomi-anime-extensions/main/anime_index.json
```

Poi in **Browse → Anime Extensions** installa le sorgenti che vuoi. Per gli aggiornamenti: refresh del repository e tocca aggiorna.

## Ultime novità

- **PandaTV 1.0.1** — sulla TV la playlist non si scarica più nel browser: il CDN vuole Referer e Origin, e li manda il lettore Samsung (app 0.3.11). Sul telefono si parte ancora dalla qualità più alta, senza Auto.
- **PandaTV 1.0.0** — nuova estensione per le dirette di pandalive.co.kr. Popolari sono quelle con più spettatori, Recenti le ultime andate in onda. Ordini del sito (spettatori, in evidenza, recenti, LIVE+, NEW BJ) e le sue categorie. Ricerca per BJ, titolo o link. Scheda con miniatura dal vivo, titolo, BJ, spettatori e categoria; il BJ è il primo tag e apre il canale. Un solo «Diretta», qualità più alta, senza Auto. 19+, fan, pagamento e password non si aprono. I minori sono sempre esclusi. Sulla TV Tizen l'elenco può non aprirsi, perché il sito non consegna questi dati a un altro indirizzo.
- **SOOP 1.0.1** — da Popolari, Recenti e dalla ricerca senza categoria escono i giochi e gli sport (anche esport, calcio e le sottocategorie). Nei filtri restano talk, virtual, musica, radio, mangiate e il resto. Le pagine si riempiono lo stesso, leggendo più pagine del sito.
- **SOOP 1.0.0** — nuova estensione per le dirette di SOOP (ex AfreecaTV, sooplive.com). Popolari sono le dirette con più spettatori, Recenti quelle appena iniziate. Le categorie sono quelle del sito. Si cerca per streamer o per titolo: la scheda ha miniatura dal vivo, titolo, nome, spettatori e categoria. Il primo tag è lo streamer e apre il suo canale. Un episodio «Diretta» parte dalla qualità più alta, senza Auto. Se è offline lo dice. Ci sono anche le repliche del canale. Le dirette 19+, a pagamento o con password non si aprono. I minori sono sempre esclusi.
- **Rule34Video 1.0.0** — nuova estensione per rule34video.com. Popolari è Più visti di sempre, Recenti gli ultimi caricati. Più visti e Più votati hanno oggi, settimana, mese e sempre. Tipo (Straight, Gay, Futa, Music, Iwara), durata, qualità, data di caricamento e chi ha caricato sono i filtri del sito. Artisti, utenti, tag, categorie e personaggi. La scheda ha un solo «Episodio 1», con miniatura, titolo, chi ha caricato, durata e visualizzazioni. Il video parte dalla qualità più alta (fino a 4K). I minori sono sempre esclusi. For you è solo per chi ha l'account, quindi non c'è.
- **Rule34TV 1.0.1** — la scheda di un video ha solo «Episodio 1». L'artista è un genere, senza «verified»: toccarlo (o cercare il nome) apre i suoi video. Stesso discorso per serie e tag. Niente compilation: il sito non ce l'ha.
- **Rule34TV 1.0.0** — nuova estensione per rule34tv.com. Popolari è Hot di sempre, Recenti gli ultimi caricati. In evidenza, Hot con i periodi del sito, artisti, serie e tag, con i video a pagine. Scheda con artista, durata e visualizzazioni. Il sito non ha più votati, durata minima né ordine casuale. I minori sono sempre esclusi.
- **PMVHaven 1.7.0** — filtro Asiatiche: solo titoli con scrittura cinese, coreana o giapponese (Tutte, Cinese, Coreano, Giapponese). Non è la ricerca «asian», che sul sito è in inglese.
- **JAV Guru 1.1.0** — Popolari è la classifica di tutti i più visti, con le pagine dopo (prima solo i 30 di oggi). Nel filtro ci sono tutte le categorie e i tag del sito: sceglierne una elenca i suoi video, pagina dopo pagina. Non ci sono minori, contenuti non consensuali, violenza, zoofilia e shock. Il video non cambia.
- **AnimeSaturn 1.0.2** — ogni episodio porta la locandina della serie in `thumbnailUrl`, lo stesso URL del dettaglio. Sulla TV 0.3.20 l'anteprima non è più un riquadro vuoto.
- **AnimeSaturn 1.0.1** — Ultimi sono gli episodi pubblicati dal più nuovo, come AnimeWorld: una serie una volta, anche se è nuova perché è appena uscito un episodio. Non più le schede vecchie appena messe in catalogo.
- **AnimeSaturn 1.0.0** — nuova estensione per animesaturn.net (non 18+). Popolari sono gli anime in corso, con le pagine dopo. Ricerca e filtri del sito: generi, anno, stato, tipo, stagione, audio, Doppiato ITA / Sub ITA, ordinamento e studio. Scheda con trama intera, generi, stato e studio. Il file è un mp4 che parte senza Referer. Non c'è un altro indirizzo del sito che lo dia senza il Referer di play.saturncdn.net: su telefono e computer l'estensione lo invia; sulla TV Tizen fetch non può impostarlo e l'episodio non si apre. AnimeSaturn resta anche in Link universale.
- **JAV Guru 1.0.0** — nuova estensione per jav.guru: Popolari, Recenti, ricerca, categorie e classifica. Scheda con titolo, copertina, descrizione e tag. Il video parte nell'app, fino a 1080p. JAV Guru resta anche in Link universale. Le categorie di minori e quelle non consensuali non ci sono.
- **Stripchat 1.1.0 / Chaturbate 1.2.0** — filtro Paese (Italiane…), solo dirette che si aprono, preferite di Stripchat con l'account.
- **Stripchat 1.0.0** — nuova estensione per le dirette: più viste, nuove, genere, categorie, ricerca per nome, più qualità.
- **Chaturbate 1.1.0** — accesso con il tuo account dalla Webview: le stanze che segui.
- **Chaturbate 1.0.0** — nuova estensione per le dirette: camgirl in diretta, nuove, ricerca, filtri per genere e hashtag.
- **Link universale 1.4.11** — «Salva un sito» torna al flusso precedente: il sito scritto entra nel filtro Sito aprendo la sorgente.
- **Link universale 1.4.9** — «Salva un sito» entra nell'elenco; niente interruttore per le immagini; categorie del sito principale quando la pagina le ha; la WebView della scheda resta sul video.
- **Link universale 1.4.8** — miniature e copertina di JavGuru; dopo la WebView una verifica rimasta non sembra più «nessun risultato».
- **Link universale 1.4.7** — i video di JavGuru partono nell'app (il player era nascosto nella pagina).
- **Link universale 1.4.6** — Bdsmstreak (BDSM) e AnalVids (hardcore) tra i siti pronti.
- **Link universale 1.4.5** — BravoPorn, HomeMovies e YourAmateur; filtro Categoria; siti salvati si possono nascondere senza cancellarli.
- **Link universale 1.4.4** — non si chiude più all'apertura (ciclo nelle impostazioni della 1.4.2).
- **Link universale 1.4.3** — 11 siti pronti in più (AlphaPorno, HellPorno, YesPorn, TokyoMotion, MegaTube…).
- **Link universale 1.4.2** — miniature vere (niente riquadro grigio o icona 18+), niente schede «Verify your age», qualità preferita, durata e data nella scheda.
- **Link universale 1.4.0** — il pulsante Webview apre il sito giusto (o l'elenco dei siti), non più DuckDuckGo.
- **Link universale 1.3.1** — miniature e titoli giusti nelle liste (niente più «Verify your age»).
- **Link universale 1.3.0** — «Sito a sorpresa»: un sito a caso a ogni apertura.
- **Link universale 1.2.3** — PornHat in versione italiana tra i siti pronti.
- **Link universale 1.2.2** — 5 siti pronti in più (anche FetishShrine per fetish e BDSM).
- **Link universale 1.2.1** — regole più ampie per i siti mai provati; messaggio chiaro per i siti con verifica anti-bot.
- **Link universale 1.2.0** — 34 siti già pronti nelle impostazioni, ricerca più precisa.
- **Link universale 1.1.0** — salvi i tuoi siti nelle impostazioni e l'estensione fa Popolari, Recenti e ricerca da sola.
- **Link universale 1.0.0** — nuova sorgente: incolli nella ricerca il link di un video, di una serie o di un sito e la apre come le altre (vedi sotto).
- **PMVHaven 1.6.0** — categoria Estremi (solo i video segnati dal sito come contenuto estremo).
- **HentaiWorld 2.8.0** — Raccolta → Estremi come classifica (più generi estremi insieme, i più rari pesano di più), con Scat, Watersports e Horror.
- **AnimeWorld 1.5.0** — «Più recente» uguale agli «Ultimi Episodi» della home del sito.
- **HentaiWorld 2.5.0** — «Più recente» uguale agli «Episodi usciti recentemente» della home del sito.
- **HypnoTube 1.4.1** — niente più doppioni scorrendo le playlist; «Casuale» va avanti in ordine invece di ripetere le pagine.
- **PMVHaven 1.5.2** — Qualità preferita con tutte le scelte del player: 4K, 2K, 1080p… e «Massima disponibile».
- **AnimeWorld 1.4.0 / HentaiWorld 2.4.0 / HypnoTube 1.4.0** — date e miniature degli episodi, generi e lingue a spunta su HentaiWorld, qualità preferita su HypnoTube.
- **PMVHaven 1.5.0 / HypnoTube 1.3.0 / AnimeWorld 1.3.0** — filtri e ordini sistemati: HMV + Più visti mostra davvero HMV, categorie e ordini funzionano insieme, Blacked su HypnoTube, genere cercando il nome su AnimeWorld.
- **PMVHaven 1.4.2** — categoria Blacked (al posto di Blackedraw): 941 playlist invece di 6; la lista playlist si ferma alla fine dei risultati.
- **HentaiWorld 2.2.0** — cercando il nome di un genere (es. «yuri») si apre tutto il genere, non solo i titoli con quella parola.
- **HypnoTube 1.2.1 / PMVHaven 1.4.1** — accesso salvato nelle impostazioni della sorgente: HypnoTube dà il 720p vero (basta l'account gratuito), PMVHaven apre Il mio profilo senza WebView.
- **HypnoTube 1.1.9 / PMVHaven 1.3.1** — playlist «in corso», così l'aggiornamento della libreria le controlla anche se salti le serie finite; HypnoTube mostra tutte le qualità che manda il sito.
- **PMVHaven 1.3.0** — scegli la qualità (360p…1080p, Auto, Originale); di default 720p, che carica a pezzi e non si blocca più ogni pochi secondi.
- **1 novembre 2026 — Repo dedicato.** Le estensioni hanno ora un repo tutto loro. Se avevi il vecchio indirizzo (`it-ext-repo/mangayomi/...`), sostituiscilo con quello qui sopra.
- **PMVHaven 1.2.0** — un solo filtro Ordine per video e playlist; categoria **Mai visti** per nascondere i video già aperti.
- **HypnoTube 1.1.8 / PMVHaven 1.1.9** — **Popular a sorpresa**: Popolari cambia ordine o categoria a ogni apertura (si spegne dalle impostazioni della sorgente).

Tutte le versioni: [CHANGELOG](CHANGELOG.md) · Stato tecnico e come continuare: [HANDOFF](HANDOFF.md)

## Sorgenti

| Sorgente | Versione | Sito | Lingua | Contenuto |
|---|---|---|---|---|
| **AnimeWorld** | 1.5.0 | animeworld.ac | IT | Anime sub/dub ITA: ordine, stato, lingua, 45 generi |
| **AnimeSaturn** | 1.0.2 | animesaturn.net | IT | Anime sub/dub ITA: generi, anno, stato, tipo, stagione, audio, studio, trama intera; Ultimi = episodi appena usciti; anteprima episodio = locandina |
| **HentaiSaturn** (18+) | 1.0.0 | hentaisaturn.tv | IT | Hentai sub/dub ITA: generi, anno, stato, tipo, audio, studio, ordine; serie Loli/Shota bloccate |
| **Gofile** | 1.10.0 | gofile.io, bunkr | IT | I tuoi link Gofile e Bunkr: ogni cartella o album è una scheda, i video sono gli episodi; stesso nome = una raccolta (Gofile usa la WebView, serve Mangayomi 0.9.96) |
| **HentaiWorld** | 2.8.0 | hentaiworld.me | IT | Hentai 18+: Sub ITA / Sub ENG / Dub ITA, generi, stato, trama |
| **HypnoTube** | 1.4.1 | hypnotube.com | EN | Video 18+: categorie, ordini, ricerca, playlist, profili |
| **PMVHaven** | 1.7.0 | pmvhaven.com | EN | PMV 18+: qualità a scelta, ordini, categorie, Asiatiche (titoli CJK), ricerca, playlist, profili, «Mai visti» |
| **Rule34TV** | 1.0.1 | rule34tv.com | EN | Animazioni 3D 18+: Hot, recenti, artisti, serie, tag; un solo episodio per video; minori esclusi |
| **Rule34Video** | 1.0.0 | rule34video.com | EN | Archivio 3D 18+: più visti, recenti, voti, artisti, utenti, tag, personaggi; MP4 fino a 4K; un solo episodio; minori esclusi |
| **NoodleMagazine** | 1.0.3 | noodlemagazine.com | EN | Video 18+: mese, recenti, categorie, ricerca; un solo video fino a 720p; minori esclusi |
| **Pervertium** | 1.0.1 | pervertium.com | EN | Video fetish 18+: più visti, ultimi, tutte le categorie del sito tranne Teens, ricerca; un solo video; minori esclusi |
| **SOOP** | 1.0.1 | sooplive.com | KO | Dirette 18+ senza giochi né sport: più spettatori, appena iniziate, talk, musica, radio, mangiate; «Diretta» alla qualità più alta |
| **PandaTV** | 1.0.1 | pandalive.co.kr | KO | Dirette 18+: più spettatori, recenti, categorie del sito, ricerca BJ o titolo; un solo «Diretta» alla qualità più alta; 19+, fan, pagamento e password chiusi; minori esclusi |

Se un sito cambia dominio: apri le impostazioni della sorgente e aggiorna il campo **Dominio**.

## Struttura

| File | Cosa |
|---|---|
| `anime_index.json` | Indice che legge l'app |
| `src/*.js` | Codice delle sorgenti (JavaScript, `DefaultExtension extends MProvider`) |
| `CHANGELOG.md` | Novità di ogni versione |
| `HANDOFF.md` | Stato del lavoro, dettagli tecnici e limiti dell'app |

Ogni modifica a un file `src/*.js` richiede di alzare `version` **sia nel file sia in `anime_index.json`**, altrimenti l'app non scarica il codice nuovo.

---

Le estensioni **manga** (Mihon / Tachimanga) sono in un repo separato: [manga-ita-extensions](https://github.com/adam72881/manga-ita-extensions) («Manga ITA»).
