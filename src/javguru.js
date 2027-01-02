const mangayomiSources = [
    {
        "name": "JAV Guru",
        "lang": "en",
        "baseUrl": "https://jav.guru",
        "apiUrl": "",
        "iconUrl": "https://www.google.com/s2/favicons?sz=64&domain=jav.guru",
        "typeSource": "single",
        "isNsfw": true,
        "itemType": 1,
        "version": "1.1.14",
        "dateFormat": "",
        "dateFormatLocale": "",
        "pkgPath": "anime/src/it/javguru.js",
    },
];

// JAV Guru (jav.guru), estensione a sé. Le liste sono l'HTML del sito:
//   recenti  / e /page/N/
//   popolari  /?orderby=views&order=DESC e /page/N/?orderby=views&order=DESC
//   più piaciuti  orderby=likes ; più commentati  orderby=comment_count
//   classifiche corte  /most-watched-rank/ (today, week, month, alltime: 30, senza pagina 2)
//   ricerca  /?s= e /page/N/?s=
//   categorie e tag  /category/<nome>/ e /tag/<nome>/
// Il player è quello già letto da Link universale: iframe_url in base64 e i
// pezzi data-* invertiti, come fa lo script della pagina. Non è un controllo
// anti-bot e non si aggira Cloudflare, un paywall o la verifica dell'età.
// Sulla TV il lettore riceve i link diretti di ogni server, senza WebView:
// la richiesta della pagina può non rimandare User-Agent e Referer, il
// download del video sì.
const BASE = "https://jav.guru";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
// Alcuni lettori (maxstream) firmano l'indirizzo del video anche con la lingua di chi
// ha aperto la pagina: se il lettore ne manda un'altra, rispondono 403.
const LANGUAGES = "en-US,en;q=0.9,it;q=0.8";
const VIDEO_EXT = "m3u8|mp4|webm|mkv|mov|m4v";

const NOT_THE_VIDEO = /\/tmb\/|\/plain\/|rs:fi(?:t|ll)|\/gifs?\/|thumb|preview|sprite|poster|teaser|trailer|\/pics\/|\/vp\/\d+\/|\/p\d{2,4}-\d{2,4}\.(?:mp4|webm)|test-videos\.co\.uk|big[_-]?buck|gtv-videos-bucket|sample-videos\.com/i;
// Il master su questi host parte con lo User-Agent di Chrome, senza Cookie né Referer.
const PREFERRED_HOST = /premilkyway|javclan|huntrexus/i;
const AD_HOSTS = /a-ads\.com|doubleclick|googlesyndication|googletagmanager|google-analytics|facebook\.com|twitter\.com|disqus|recaptcha|hcaptcha|cloudflare|wingsmob|exoclick|juicyads|trafficjunky|adsterra|popads|histats|gsrv\.dev|tsyndicate|magsrv|realsrv|ad-delivery|adnxs|adtng|\bvast\b|mayzaent\.com|pemsrv\.com/i;
const NOT_VIDEO_KEY = /image|img|thumb|poster|preview|mediabook|trailer|teaser|gif|sprite|avatar|banner/i;

// Player che Mangayomi sa già aprire (estrattori dell'app). Stessi di Link universale.
const KNOWN_HOSTS = [
    [/dood|ds2play|ds2video|d0000d|d000d|dooood|vidply/i, function (u) { return doodExtractor(u, "Dood"); }],
    [/streamtape|stape|strtape|streamta\.|tapecontent/i, function (u) { return streamTapeExtractor(u, "StreamTape"); }],
    [/filemoon|moonplayer|kerapoxy|smdfs/i, function (u) { return filemoonExtractor(u, "Filemoon ", ""); }],
    [/streamwish|wishembed|swdyu|wishfast|awish|dwish|sfastwish|strwish|embedwish|playerwish/i, function (u) { return streamWishExtractor(u, "StreamWish "); }],
    [/mp4upload/i, function (u) { return mp4UploadExtractor(u, null, "Mp4Upload ", ""); }],
    [/ok\.ru|odnoklassniki/i, function (u) { return okruExtractor(u); }],
    [/sendvid/i, function (u) { return sendVidExtractor(u, null, "SendVid "); }],
    [/yourupload/i, function (u) { return yourUploadExtractor(u, null, "YourUpload", ""); }],
    [/sibnet/i, function (u) { return sibnetExtractor(u, "Sibnet "); }],
    [/streamlare/i, function (u) { return streamlareExtractor(u, "Streamlare ", ""); }],
    [/vidbom|vidbam|vadbom/i, function (u) { return vidBomExtractor(u); }],
    [/voe\.sx|voe-|voeunblock|voe\./i, function (u) { return voeExtractor(u, "Voe "); }],
];

// Categorie del menu e tutti i tag di /jav-tags-list/ (19 novembre 2026).
// Fuori dal filtro: minori, non consensuale, violenza, zoofilia, shock.
// «girl» sul sito si chiama Teen. beautiful-girl e young-wife restano.
const CATEGORIES = [
    ["", "Tutte"],
    ["cat:english-subbed", "Sub inglese"],
    ["cat:jav", "JAV"],
    ["cat:decensored", "Senza mosaico"],
    ["cat:amateur", "Amateur"],
    ["cat:idol", "Idol"],
    ["cat:4k", "4K"],
    ["cat:FC2", "FC2"],
    ["tag:2-ejaculations", "2 Ejaculations"],
    ["tag:30-years-old", "30 Years Old"],
    ["tag:3d", "3D"],
    ["tag:3p", "3P"],
    ["tag:40-years-old", "40 Years Old"],
    ["tag:4hr", "4HR"],
    ["tag:4p", "4P"],
    ["tag:69", "69"],
    ["tag:action", "Action"],
    ["tag:adopted-daughter", "Adopted Daughter"],
    ["tag:adultery", "Adultery"],
    ["tag:affair", "Affair"],
    ["tag:age-difference", "age difference"],
    ["tag:ai-generated-works", "AI-Generated Works"],
    ["tag:amateur", "Amateur (tag)"],
    ["tag:anal", "Anal"],
    ["tag:anal-fuck", "Anal Fuck"],
    ["tag:anal-penetration", "anal penetration"],
    ["tag:anchorwoman", "Anchorwoman"],
    ["tag:anime-characters", "Anime Characters"],
    ["tag:aphrodisiac", "aphrodisiac"],
    ["tag:armpits", "Armpits"],
    ["tag:around-40", "Around 40"],
    ["tag:asmr", "ASMR"],
    ["tag:ass", "Ass"],
    ["tag:athlete", "Athlete"],
    ["tag:aunt", "Aunt"],
    ["tag:av-actress", "AV Actress"],
    ["tag:av-open", "AV OPEN"],
    ["tag:av-open-2014-middleweight", "AV OPEN 2014 Middleweight"],
    ["tag:av-open-2016-housewife-mature-women-category", "AV Open 2016 Housewife & Mature Women Category"],
    ["tag:av-open-2016-milf-housewife-dept", "AV OPEN 2016 MILF/Housewife Dept."],
    ["tag:av-open-2018-maniac-fetish-category", "AV Open 2018 Maniac Fetish Category"],
    ["tag:back", "Back"],
    ["tag:bareback", "Bareback"],
    ["tag:bath", "Bath"],
    ["tag:bathroom", "Bathroom"],
    ["tag:bbw", "BBW"],
    ["tag:beautiful-butt", "Beautiful Butt"],
    ["tag:beautiful-girl", "Beautiful Girl"],
    ["tag:beautiful-legs", "Beautiful legs"],
    ["tag:beautiful-pussy", "Beautiful Pussy"],
    ["tag:beautiful-skin", "Beautiful Skin"],
    ["tag:beautiful-witch", "Beautiful Witch"],
    ["tag:beautiful-woman", "Beautiful Woman"],
    ["tag:beauty-salon", "Beauty Salon"],
    ["tag:beauty-shop", "Beauty Shop"],
    ["tag:best-of-2016", "Best of 2016"],
    ["tag:best-of-2017", "Best of 2017"],
    ["tag:best-of-2018", "Best of 2018"],
    ["tag:best-of-2019", "Best of 2019"],
    ["tag:best-of-2020", "Best of 2020"],
    ["tag:best-of-2021", "Best of 2021"],
    ["tag:best-of-2022", "Best of 2022"],
    ["tag:best-of-2023", "Best of 2023"],
    ["tag:best-of-2024", "Best of 2024"],
    ["tag:best-of-2025", "Best of 2025"],
    ["tag:big-ass", "Big ass"],
    ["tag:big-butt", "Big Butt"],
    ["tag:big-cock", "Big cock"],
    ["tag:big-tits", "Big tits"],
    ["tag:bikini", "Bikini"],
    ["tag:bitch", "Bitch"],
    ["tag:black-actor", "Black Actor"],
    ["tag:blazer", "Blazer"],
    ["tag:blog", "blog"],
    ["tag:blonde", "Blonde"],
    ["tag:blow", "Blow"],
    ["tag:blowjob", "Blowjob"],
    ["tag:body-conscious", "Body Conscious"],
    ["tag:bodysuit", "Bodysuit"],
    ["tag:bondage", "Bondage"],
    ["tag:bonus", "Bonus"],
    ["tag:boob-job", "Boob Job"],
    ["tag:boobs", "Boobs fetish"],
    ["tag:booth-girl", "Booth Girl"],
    ["tag:breast-milk", "Breast Milk"],
    ["tag:breast-peeker", "Breast Peeker"],
    ["tag:breeding", "Breeding"],
    ["tag:bride", "Bride"],
    ["tag:bubble-socks", "Bubble socks"],
    ["tag:bukkake", "Bukkake"],
    ["tag:bunny-girl", "Bunny Girl"],
    ["tag:bus-guide", "Bus Guide"],
    ["tag:business-attire", "Business Attire"],
    ["tag:busty-fetish", "Busty fetish"],
    ["tag:butt", "butt"],
    ["tag:candle", "Candle"],
    ["tag:car-sex", "Car Sex"],
    ["tag:catgirl", "Catgirl"],
    ["tag:celebrity", "Celebrity"],
    ["tag:censored", "Censored"],
    ["tag:cervix", "Cervix"],
    ["tag:cfnm", "CFNM"],
    ["tag:charm", "Charm"],
    ["tag:cheating", "Cheating"],
    ["tag:cheating-wife", "Cheating Wife"],
    ["tag:cheerleader", "Cheerleader"],
    ["tag:cheongsam", "Cheongsam"],
    ["tag:chubby", "Chubby"],
    ["tag:close-contact", "Close contact"],
    ["tag:close-up", "Close Up"],
    ["tag:clothed-sex", "Clothed Sex"],
    ["tag:club-activities-manager", "Club Activities / Manager"],
    ["tag:coarse-hair", "Coarse hair"],
    ["tag:college-student", "College student"],
    ["tag:companion", "Companion"],
    ["tag:conceived", "Conceived"],
    ["tag:cosplay", "Cosplay"],
    ["tag:couple", "Couple"],
    ["tag:cowgirl", "Cowgirl"],
    ["tag:cram-school-teacher", "Cram school teacher"],
    ["tag:creampie", "Creampie"],
    ["tag:cross-dressing", "Cross Dressing"],
    ["tag:cruel-expression", "Cruel Expression"],
    ["tag:cuckold", "Cuckold"],
    ["tag:cum", "Cum"],
    ["tag:cum-between-tits", "Cum between tits"],
    ["tag:cum-eating", "Cum Eating"],
    ["tag:cum-in-mouth", "Cum in mouth"],
    ["tag:cumshots", "Cumshots"],
    ["tag:cunnilingus", "Cunnilingus"],
    ["tag:cusco", "Cusco"],
    ["tag:cute", "Cute"],
    ["tag:d-cup", "D cup"],
    ["tag:dance", "Dance"],
    ["tag:dark-system", "Dark System"],
    ["tag:date", "Date"],
    ["tag:daughter", "Daughter"],
    ["tag:debut-production", "Debut Production"],
    ["tag:deep-throat", "Deep Throat"],
    ["tag:deepthroat", "Deepthroat"],
    ["tag:delivery-health", "Delivery health"],
    ["tag:delivery-table", "Delivery table"],
    ["tag:delusion", "Delusion"],
    ["tag:delusion-tribe", "Delusion Tribe"],
    ["tag:digital-mosaic", "Digital Mosaic"],
    ["tag:dildo", "Dildo"],
    ["tag:dirty-talk", "Dirty Talk"],
    ["tag:dirty-words", "Dirty Words"],
    ["tag:documentary", "Documentary"],
    ["tag:doggy-style", "Doggy style"],
    ["tag:doll", "Doll"],
    ["tag:double-blowjob", "Double Blowjob"],
    ["tag:double-penetration", "Double Penetration"],
    ["tag:drama", "Drama"],
    ["tag:drinking-party", "Drinking Party"],
    ["tag:early-ejaculation", "Early ejaculation"],
    ["tag:eatpussy", "eatpussy"],
    ["tag:edgeplay", "Edgeplay"],
    ["tag:egg-vibrator", "Egg Vibrator"],
    ["tag:ejaculation", "Ejaculation"],
    ["tag:elder-male", "Elder Male"],
    ["tag:electric-massager", "Electric Massager"],
    ["tag:enema", "Enema"],
    ["tag:entertainer", "Entertainer"],
    ["tag:erotic-massage", "Erotic massage"],
    ["tag:erotic-wear", "Erotic Wear"],
    ["tag:evil", "Evil"],
    ["tag:exclusive-distribution", "Exclusive Distribution"],
    ["tag:experience-confession", "Experience Confession"],
    ["tag:exposure", "Exposure"],
    ["tag:eyeness", "Eyeness"],
    ["tag:f-cup", "F cup"],
    ["tag:face-sitting", "Face Sitting"],
    ["tag:facesitting", "Facesitting"],
    ["tag:facial", "Facial"],
    ["tag:facials", "Facials"],
    ["tag:fair-skin", "Fair skin"],
    ["tag:fake-penis", "Fake Penis"],
    ["tag:falling-for-pleasure", "Falling for pleasure"],
    ["tag:fan-appreciation", "Fan Appreciation"],
    ["tag:fantasy", "Fantasy"],
    ["tag:fat", "Fat"],
    ["tag:faux-skinned", "faux-skinned"],
    ["tag:fc2-pay-per-view", "FC2 Pay Per View"],
    ["tag:featured-actress", "Featured Actress"],
    ["tag:featured-creampie", "Featured Creampie"],
    ["tag:fellatio", "Fellatio"],
    ["tag:fellatio-q", "Fellatio q"],
    ["tag:female-boss", "Female Boss"],
    ["tag:female-college-student", "Female College Student"],
    ["tag:female-doctor", "Female Doctor"],
    ["tag:female-dominant", "Female Dominant"],
    ["tag:female-investigator", "Female investigator"],
    ["tag:female-ninja", "Female Ninja"],
    ["tag:female-streamer", "Female Streamer"],
    ["tag:female-teacher", "Female teacher"],
    ["tag:female-warrior", "Female Warrior"],
    ["tag:fetish", "Fetish"],
    ["tag:fetish-clan", "Fetish Clan"],
    ["tag:fighters", "Fighters"],
    ["tag:fighting-action", "Fighting Action"],
    ["tag:finger-fuck", "Finger Fuck"],
    ["tag:fingering", "Fingering"],
    ["tag:first-person", "First Person"],
    ["tag:first-shoot", "First Shoot"],
    ["tag:first-time", "First time"],
    ["tag:fisting", "Fisting"],
    ["tag:flexible", "Flexible"],
    ["tag:flirting", "Flirting"],
    ["tag:foot-fetish", "Foot Fetish"],
    ["tag:footjob", "Footjob"],
    ["tag:for-women", "For Women"],
    ["tag:foreign-objects", "Foreign Objects"],
    ["tag:french-kiss", "French kiss"],
    ["tag:full-service", "Full Service"],
    ["tag:futanari", "Futanari"],
    ["tag:g-cup", "G-cup"],
    ["tag:gag-%c2%b7-comedy", "Gag · Comedy"],
    ["tag:gal", "Gal"],
    ["tag:gangbang", "Gangbang"],
    ["tag:gay", "Gay"],
    ["tag:girl-gacha", "Girl Gacha"],
    ["tag:glasses", "Glasses"],
    ["tag:gokkun", "Gokkun"],
    ["tag:gonzo", "Gonzo"],
    ["tag:granny", "Granny"],
    ["tag:gym-clothes", "Gym Clothes"],
    ["tag:gymnastics-uniform", "Gymnastics Uniform"],
    ["tag:handjob", "Handjob"],
    ["tag:hardcore", "Hardcore"],
    ["tag:harem", "Harem"],
    ["tag:has-boyfriend", "Has boyfriend"],
    ["tag:have-boyfriend", "Have boyfriend"],
    ["tag:high-definition", "High Definition"],
    ["tag:historical-play", "Historical Play"],
    ["tag:home", "Home"],
    ["tag:horror", "Horror"],
    ["tag:hospital-clinic", "Hospital / Clinic"],
    ["tag:hostess", "Hostess"],
    ["tag:hostesses", "Hostesses"],
    ["tag:hot-girl", "Hot Girl"],
    ["tag:hot-spring", "Hot Spring"],
    ["tag:hotel", "Hotel"],
    ["tag:housewife", "Housewife"],
    ["tag:how-to", "How To"],
    ["tag:huge-butt", "Huge Butt"],
    ["tag:huge-cock", "huge cocks"],
    ["tag:huge-dick-large-dick", "Huge Dick - Large Dick"],
    ["tag:huge-tits", "Huge Tits"],
    ["tag:humiliation", "Humiliation"],
    ["tag:hyper-girimoza", "Hyper-Girimoza"],
    ["tag:idol-celebrity", "Idol & Celebrity"],
    ["tag:idol", "Idol (tag)"],
    ["tag:image-video", "Image video"],
    ["tag:immediate-oral", "Immediate Oral"],
    ["tag:impregnation", "Impregnation"],
    ["tag:impromptu-sex", "Impromptu Sex"],
    ["tag:improve-premature-ejaculation", "Improve premature ejaculation"],
    ["tag:incest", "incest"],
    ["tag:indies", "Indies"],
    ["tag:innocent", "Innocent"],
    ["tag:instructor", "Instructor"],
    ["tag:insult", "Insult"],
    ["tag:internal-ejaculation", "Internal Ejaculation"],
    ["tag:internet-cafe", "Internet cafe"],
    ["tag:interview", "Interview"],
    ["tag:intimate", "Intimate"],
    ["tag:j", "j"],
    ["tag:japanese-bondage", "Japanese Bondage"],
    ["tag:jd", "JD"],
    ["tag:kimono", "Kimono"],
    ["tag:kiss", "Kiss"],
    ["tag:kiss-kiss", "Kiss Kiss"],
    ["tag:kissing", "Kissing"],
    ["tag:knee-socks", "Knee Socks"],
    ["tag:lady", "Lady"],
    ["tag:landlady", "Landlady"],
    ["tag:leg-fetish", "Leg Fetish"],
    ["tag:leotard", "Leotard"],
    ["tag:lesbian", "Lesbian"],
    ["tag:lesbian-kiss", "Lesbian Kiss"],
    ["tag:lingerie", "Lingerie"],
    ["tag:long-boots", "Long Boots"],
    ["tag:look-alike", "Look-alike"],
    ["tag:loose-socks", "Loose Socks"],
    ["tag:lotion", "Lotion"],
    ["tag:lotion-oil", "Lotion Oil"],
    ["tag:love", "Love"],
    ["tag:lubricant", "Lubricant"],
    ["tag:m-girl", "M-girl"],
    ["tag:m-man", "M-man"],
    ["tag:magic-gal", "Magic Gal"],
    ["tag:maid", "Maid"],
    ["tag:male-squirting", "Male Squirting"],
    ["tag:man-squirting", "Man Squirting"],
    ["tag:married", "Married"],
    ["tag:married-woman", "Married Woman"],
    ["tag:masked", "Masked"],
    ["tag:masochist", "Masochist"],
    ["tag:massage", "Massage"],
    ["tag:masturbation", "Masturbation"],
    ["tag:masturbation-support", "Masturbation Support"],
    ["tag:masturbator", "Masturbator"],
    ["tag:mature", "Mature"],
    ["tag:mature-woman", "Mature Woman"],
    ["tag:mens-esthetic", "Men's esthetic"],
    ["tag:mens-esthetic-girl", "Men's Esthetic Girl"],
    ["tag:milf", "MILF"],
    ["tag:mini", "Mini"],
    ["tag:mini-skirt", "Mini Skirt"],
    ["tag:miniskirt", "Miniskirt"],
    ["tag:misfire", "Misfire"],
    ["tag:miss", "Miss"],
    ["tag:missionary", "Missionary"],
    ["tag:missionary-position", "missionary position"],
    ["tag:mistress", "Mistress"],
    ["tag:model", "Model"],
    ["tag:mom-friends", "Mom Friends"],
    ["tag:mom-on-top", "Mom on top"],
    ["tag:mother", "Mother"],
    ["tag:mourning", "Mourning"],
    ["tag:multiple-story", "Multiple Story"],
    ["tag:muscle", "Muscle"],
    ["tag:naked-apron", "Naked Apron"],
    ["tag:nampa", "Nampa"],
    ["tag:nasty", "Nasty"],
    ["tag:neglect", "Neglect"],
    ["tag:netori", "Netori"],
    ["tag:nice-tits", "Nice Tits"],
    ["tag:nipples", "Nipples"],
    ["tag:no", "No"],
    ["tag:no-bra", "No Bra"],
    ["tag:no-mosaic", "No mosaic"],
    ["tag:no-moss", "No moss"],
    ["tag:no-undies", "No Undies"],
    ["tag:nose-hook", "Nose Hook"],
    ["tag:ntr", "NTR"],
    ["tag:nude", "Nude"],
    ["tag:nude-apron", "Nude Apron"],
    ["tag:nun", "Nun"],
    ["tag:nurse", "Nurse"],
    ["tag:oil", "Oil"],
    ["tag:oil-massage", "Oil massage"],
    ["tag:ol", "OL"],
    ["tag:childhood-friend", "Old Friend"],
    ["tag:older-sister", "Older sister"],
    ["tag:older-woman", "Older Woman"],
    ["tag:omnibus", "Omnibus"],
    ["tag:onahole", "Onahole"],
    ["tag:only-a-few-left", "Only a few left"],
    ["tag:orgasm", "Orgasm"],
    ["tag:orgy", "Orgy"],
    ["tag:original", "Original"],
    ["tag:original-collaboration", "Original Collaboration"],
    ["tag:original-one-shot-uncut-individual-shooting", "Original one-shot uncut individual shooting"],
    ["tag:otaku", "Otaku"],
    ["tag:other", "Other"],
    ["tag:other-asian", "Other Asian"],
    ["tag:other-fetish", "Other fetish"],
    ["tag:other-fetishes", "Other Fetishes"],
    ["tag:others", "Others"],
    ["tag:outdoor", "Outdoor"],
    ["tag:outdoors", "Outdoors"],
    ["tag:over-16-hours", "Over 16 Hours"],
    ["tag:oversea-import", "Oversea Import"],
    ["tag:paipan", "Paipan"],
    ["tag:pajama", "Pajama"],
    ["tag:panty-flash", "Panty flash"],
    ["tag:panty-shot", "Panty Shot"],
    ["tag:panty-voyeur", "Panty Voyeur"],
    ["tag:pantyhose", "Pantyhose"],
    ["tag:pantyhose-tights", "Pantyhose/Tights"],
    ["tag:penis-caretaker", "Penis caretaker"],
    ["tag:personal-shooting", "Personal shooting"],
    ["tag:pervert", "Pervert"],
    ["tag:pet-walk", "Pet walk"],
    ["tag:petite", "Petite"],
    ["tag:photo-taken-with-smartphone", "Photo taken with smartphone"],
    ["tag:physical-education", "Physical Education"],
    ["tag:pick-up", "Pick Up"],
    ["tag:picking-up-girls", "Picking Up Girls"],
    ["tag:pickup", "Pickup"],
    ["tag:piss-drinking", "Piss Drinking"],
    ["tag:planning", "planning"],
    ["tag:plump", "Plump"],
    ["tag:plural", "plural"],
    ["tag:ponytail", "Ponytail"],
    ["tag:pornography", "Pornography"],
    ["tag:pov", "POV"],
    ["tag:prank", "Prank"],
    ["tag:pregnancy", "Pregnancy"],
    ["tag:pregnant", "Pregnant"],
    ["tag:pregnant-woman", "Pregnant Woman"],
    ["tag:premature-ejaculation", "Premature Ejaculation"],
    ["tag:priestess", "Priestess"],
    ["tag:princess", "Princess"],
    ["tag:private", "Private"],
    ["tag:promiscuity", "Promiscuity"],
    ["tag:prostitutes", "Prostitutes"],
    ["tag:ptm", "PtM"],
    ["tag:pubic-hair", "Pubic hair"],
    ["tag:pure", "Pure"],
    ["tag:pussy", "Pussy"],
    ["tag:race-queen", "Race Queen"],
    ["tag:rare", "Rare"],
    ["tag:raw", "Raw"],
    ["tag:raw-change-of-clothes", "Raw change of clothes"],
    ["tag:raw-sex", "Raw sex"],
    ["tag:rayya", "Rayya"],
    ["tag:real", "Real"],
    ["tag:realistic", "Realistic"],
    ["tag:receptionist", "Receptionist"],
    ["tag:reprinted-edition", "Reprinted Edition"],
    ["tag:resale", "Resale"],
    ["tag:reserved-role", "Reserved Role"],
    ["tag:restraint", "Restraint"],
    ["tag:restraints", "Restraints"],
    ["tag:reversed-role", "Reversed Role"],
    ["tag:risky-mosaic", "Risky Mosaic"],
    ["tag:rolling-back-eyes-fainting", "Rolling Back Eyes / Fainting"],
    ["tag:romance", "Romance"],
    ["tag:round-girl", "Round girl"],
    ["tag:sailor-uniform", "Sailor Uniform"],
    ["tag:same-sex-kissing", "Same-Sex Kissing"],
    ["tag:secretary", "Secretary"],
    ["tag:semen", "Semen"],
    ["tag:sensitive", "Sensitive"],
    ["tag:serious", "serious"],
    ["tag:serious-cosplay", "Serious cosplay"],
    ["tag:sex-conversion-feminized", "Sex Conversion / Feminized"],
    ["tag:sex-toys", "Sex Toys"],
    ["tag:sexy", "Sexy"],
    ["tag:sexy-lingerie", "Sexy lingerie"],
    ["tag:sf", "SF"],
    ["tag:shame", "Shame"],
    ["tag:shaved", "Shaved"],
    ["tag:shaved-pussy", "Shaved Pussy"],
    ["tag:shemale", "Shemale"],
    ["tag:shibari", "Shibari"],
    ["tag:shower", "Shower"],
    ["tag:showgirl", "Showgirl"],
    ["tag:sister", "Sister"],
    ["tag:slave", "Slave"],
    ["tag:slender", "Slender"],
    ["tag:slut", "Slut"],
    ["tag:slutty", "Slutty"],
    ["tag:sm", "SM"],
    ["tag:small-boobs", "Small boobs"],
    ["tag:tits", "Small tits"],
    ["tag:soapland", "Soapland"],
    ["tag:sold-out", "Sold out"],
    ["tag:solowork", "Solowork"],
    ["tag:spanking", "Spanking"],
    ["tag:special-effects", "Special Effects"],
    ["tag:speculum", "Speculum"],
    ["tag:sport", "Sport"],
    ["tag:squirting", "Squirting"],
    ["tag:stepmother", "Stepmother"],
    ["tag:stewardess", "Stewardess"],
    ["tag:submissive-men", "Submissive Men"],
    ["tag:submissive-woman", "Submissive Woman"],
    ["tag:subordinates-colleagues", "Subordinates / Colleagues"],
    ["tag:suit", "Suit"],
    ["tag:sun-tan", "Sun tan"],
    ["tag:super-short-skirt", "Super Short Skirt"],
    ["tag:swallowing", "Swallowing"],
    ["tag:sweat", "Sweat"],
    ["tag:swimsuit", "Swimsuit"],
    ["tag:swingers", "Swingers"],
    ["tag:taiwan", "Taiwan"],
    ["tag:taiwan-model", "Taiwan Model"],
    ["tag:tall", "Tall"],
    ["tag:tanned-beauty", "Tanned Beauty"],
    ["tag:teacher", "Teacher"],
    ["tag:tentacle", "Tentacle"],
    ["tag:testicle-licking", "Testicle Licking"],
    ["tag:therapist", "Therapist"],
    ["tag:threesome-foursome", "Threesome / Foursome"],
    ["tag:tickling", "Tickling"],
    ["tag:tit-fuck", "Tit fuck"],
    ["tag:titfuck-ejaculation", "Titfuck ejaculation"],
    ["tag:titty-fuck", "Titty fuck"],
    ["tag:toy", "Toy"],
    ["tag:toys", "Toys"],
    ["tag:training", "Training"],
    ["tag:transformed-heroine", "Transformed Heroine"],
    ["tag:transsexual", "Transsexual"],
    ["tag:travel", "Travel"],
    ["tag:tsundere", "Tsundere"],
    ["tag:tutor", "Tutor"],
    ["tag:uncensored", "uncensored"],
    ["tag:underwear", "Underwear"],
    ["tag:uniform", "Uniform"],
    ["tag:unshaved", "Unshaved"],
    ["tag:urination", "Urination"],
    ["tag:us-eu-porn", "US/EU Porn"],
    ["tag:user-submission", "User Submission"],
    ["tag:vacuum", "Vacuum"],
    ["tag:vacuum-blowjob", "Vacuum blowjob"],
    ["tag:variety", "Variety"],
    ["tag:various-professions", "Various Professions"],
    ["tag:vibe", "Vibe"],
    ["tag:vibrator", "Vibrator"],
    ["tag:virgin", "virgin"],
    ["tag:virgin-man", "virgin man"],
    ["tag:virginity", "Virginity"],
    ["tag:voluptuous", "Voluptuous"],
    ["tag:voyeur", "Voyeur"],
    ["tag:voyeurism", "Voyeurism"],
    ["tag:vr", "VR"],
    ["tag:vtuber", "Vtuber"],
    ["tag:waist", "Waist"],
    ["tag:waitress", "Waitress"],
    ["tag:while-stocks-last", "While stocks last"],
    ["tag:white-actress", "White Actress"],
    ["tag:widow", "Widow"],
    ["tag:wife", "Wife"],
    ["tag:works-over-four-hours", "Works Over Four Hours"],
    ["tag:yoga", "Yoga"],
    ["tag:young-lady", "Young Lady"],
    ["tag:young-wife", "Young wife"],
    ["tag:younger-man", "Younger Man"],
    ["tag:yukata", "Yukata"],
];

const BLOCKED_SLUGS = {
    "infant": 1,
    "jailbait": 1,
    "minor": 1,
    "pre-teen": 1,
    "preteen": 1,
    "underage": 1,
};

const PERIODS = [
    ["views", "Più visti"],
    ["likes", "Più piaciuti"],
    ["comments", "Più commentati"],
    ["today", "Oggi"],
    ["week", "Settimana"],
    ["month", "Mese"],
    ["alltime", "Di sempre"],
];

function blockedSlug(slug) {
    var s = String(slug || "").toLowerCase().replace(/%20|\s+/g, "+");
    try { s = decodeURIComponent(s); } catch (e) {}
    s = s.toLowerCase().replace(/\s+/g, "+");
    return !!BLOCKED_SLUGS[s];
}

function blockedLabel(name) {
    var n = String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (n === "young wife" || n === "young lady" || n === "beautiful girl") return false;
    if (/^(underage|pre-?teens?|jailbait|infant|minor)$/i.test(n)) return true;
    return false;
}

function blockedTitle(title) {
    return /\bunderage\b|\bpre-?teens?\b|\bjailbait\b|\bminors?\b|\bchild\s*porn/i.test(String(title || ""));
}

function hostOf(url) {
    var m = String(url).match(/^https?:\/\/([^\/?#:]+)/i);
    return m ? m[1].toLowerCase() : "";
}

function originOf(url) {
    var m = String(url).match(/^(https?:\/\/[^\/?#]+)/i);
    return m ? m[1] : "";
}

function decodeEntities(s) {
    return String(s || "")
        .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">").replace(/&#8211;/g, "–").replace(/&#8217;|&#8216;/g, "’")
        .replace(/&#8220;|&#8221;/g, '"').replace(/&#8230;/g, "…").replace(/&#038;/g, "&")
        .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(parseInt(n, 10)); })
        .replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCharCode(parseInt(h, 16)); })
        .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}

function unescapeJs(s) {
    return String(s || "")
        .replace(/\\u002[fF]/g, "/").replace(/\\u0026/g, "&").replace(/\\u003[dD]/g, "=")
        .replace(/\\\//g, "/");
}

function resolveUrl(href, base) {
    href = String(href || "").trim()
        .replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCharCode(parseInt(h, 16)); })
        .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(parseInt(n, 10)); })
        .replace(/&amp;/g, "&");
    if (!href || /^(javascript|mailto|tel|data|blob|about):/i.test(href) || href.charAt(0) === "#") return "";
    href = href.replace(/[^\x21-\x7e]/g, function (ch) { return encodeURIComponent(ch); });
    if (/^https?:\/\//i.test(href)) return href;
    if (href.indexOf("//") === 0) return "https:" + href;
    var origin = originOf(base) || BASE;
    if (href.charAt(0) === "/") return origin + href;
    var dir = String(base).split("#")[0].split("?")[0];
    dir = dir.slice(0, dir.lastIndexOf("/") + 1);
    if (dir.length <= origin.length) dir = origin + "/";
    return dir + href;
}

// Il CDN delle miniature risponde con una pagina, non con il JPEG. Lo stesso
// file su jav.guru, con lo User-Agent, è l'immagine. Non si aggira il CDN.
function coverUrl(src, pageUrl) {
    var abs = resolveUrl(src, pageUrl || (BASE + "/"));
    if (!abs) return "";
    var path = abs.replace(/^https?:\/\/[^\/?#]+/i, "");
    if (/^\/wp-content\/uploads\//i.test(path.split("?")[0]) && hostOf(abs) !== "jav.guru") {
        return BASE + path;
    }
    return abs;
}

function pageTitle(html) {
    var m = String(html || "").match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    return m ? decodeEntities(m[1]) : "";
}

function isGate(html, status) {
    var text = String(html || "");
    var title = pageTitle(text);
    if (title.length < 90 && /just a moment|attention required|access denied|checking your browser|ddos protection|verifica del browser/i.test(title)) return true;
    // La pagina del player porta lo script di Cloudflare insieme al video.
    // Se il video c'è, non è una pagina di controllo.
    if (/class="inside-article"|class="rank-item"|class="infoleft"|iframe_url|cid:\s*['"]|eval\(function\(p,a,c,k/i.test(text.slice(0, 200000))) return false;
    var head = text.slice(0, 30000);
    if ((status === 403 || status === 503 || status === 429) && /cf-chl-|challenge-platform|just a moment|captcha/i.test(head)) return true;
    if (/cf-chl-|challenge-platform|__cf_chl|cdn-cgi\/challenge/i.test(head)) return true;
    return false;
}

function isAgeWall(html) {
    var text = String(html || "");
    var title = pageTitle(text);
    var wall = /verify your age|age verification|verifica dell.et|age restricted|yoti|verify-my-age|agekey/i.test(title);
    if (!wall) {
        var n = (text.slice(0, 50000).match(/verify your age|age verification|yoti/gi) || []).length;
        wall = n >= 2;
    }
    if (!wall) return false;
    return !/class="inside-article"|class="rank-item"|class="infoleft"/.test(text);
}

function cleanLink(url) {
    var raw = String(url || "").trim();
    var last = raw.lastIndexOf("http");
    if (last > 0) raw = raw.slice(last);
    if (raw.charAt(0) === "/") raw = BASE + raw;
    return raw.split("#")[0];
}

function pathOf(url) {
    var abs = resolveUrl(url, BASE + "/");
    if (!abs) return "";
    return abs.replace(/^https?:\/\/[^\/?#]+/i, "").split("#")[0] || "/";
}

function hasNext(html) {
    return /class="next page-numbers"|rel=["']next["']/i.test(String(html || ""));
}

function tagSlugs(html) {
    var out = [];
    var seen = {};
    var re = /\/tag\/([^"'?#\/\s]+)/gi;
    var m;
    while ((m = re.exec(String(html || ""))) !== null) {
        var s = m[1].toLowerCase();
        try { s = decodeURIComponent(s).toLowerCase(); } catch (e) {}
        if (seen[s]) continue;
        seen[s] = true;
        out.push(s);
    }
    return out;
}

function tagLabels(html) {
    var out = [];
    var re = /<a\b[^>]*\/tag\/[^"']+["'][^>]*>([\s\S]*?)<\/a>/gi;
    var m;
    while ((m = re.exec(String(html || ""))) !== null) {
        out.push(decodeEntities(m[1].replace(/<[^>]+>/g, " ")));
    }
    return out;
}

function cardTitle(chunk) {
    var tag = chunk.match(/<a\b[^>]*class=["'][^"']*rank-thumb-link[^"']*["'][^>]*>/i)
        || chunk.match(/<h2[^>]*>\s*<a\b[^>]*>/i)
        || chunk.match(/<h3[^>]*>\s*<a\b[^>]*>/i);
    var title = "";
    if (tag) {
        var attr = tag[0].match(/\btitle=["']([^"']+)["']/i);
        if (attr) title = attr[1];
    }
    if (!title) {
        var text = chunk.match(/<h[23][^>]*>\s*<a\b[^>]*>([\s\S]*?)<\/a>/i);
        title = text ? text[1] : "";
    }
    return decodeEntities(String(title).replace(/<[^>]+>/g, " "));
}

function cardImage(chunk) {
    var tag = chunk.match(/<img\b[^>]*>/i);
    if (!tag) return "";
    var t = tag[0];
    var data = t.match(/\bdata-(?:src|original|lazy-src)=["']([^"']+)["']/i);
    var src = t.match(/\bsrc=["']([^"']+)["']/i);
    var u = src ? src[1] : "";
    if (!u || /data:|logo|placeholder|blank|1x1|sprite/i.test(u)) u = data ? data[1] : u;
    return u || "";
}

function listingCards(html) {
    var text = String(html || "");
    var idxs = [];
    var re = /class="inside-article"|<article class="rank-item"/g;
    var m;
    while ((m = re.exec(text)) !== null) idxs.push(m.index);
    var out = [];
    var seen = {};
    for (var i = 0; i < idxs.length; i++) {
        var chunk = text.slice(idxs[i], idxs[i + 1] || Math.min(text.length, idxs[i] + 7000));
        var linkM = chunk.match(/href="(https?:\/\/(?:www\.)?jav\.guru\/\d+\/[^"#]+|\/\d+\/[^"#]+)"/i);
        if (!linkM) continue;
        var path = pathOf(linkM[1]);
        if (!/^\/\d+\//.test(path) || seen[path]) continue;
        var title = cardTitle(chunk);
        var slugs = tagSlugs(chunk);
        var labels = tagLabels(chunk);
        if (!title || blockedTitle(title) || slugs.some(blockedSlug) || labels.some(blockedLabel)) continue;
        seen[path] = true;
        out.push({
            name: title,
            imageUrl: coverUrl(cardImage(chunk), BASE + path),
            link: path,
        });
    }
    return out;
}

function panelHtml(html, id) {
    var text = String(html || "");
    var start = text.indexOf('id="' + id + '"');
    if (start < 0) return "";
    var next = text.indexOf('id="content-', start + 12);
    return next < 0 ? text.slice(start) : text.slice(start, next);
}

function qualityOf(url, objectText) {
    var all = String(url).match(/(?:2160|1440|1080|720|540|480|360|240|144)[pP]/g) || [];
    if (all.length > 1 && /\.m3u8/i.test(url)) return 0;
    var m = String(url).match(/(?:^|[^0-9])(2160|1440|1080|720|540|480|360|240|144)[pP](?:[^0-9a-z]|_|$)/) ||
        String(url).match(/[\/_-](2160|1440|1080|720|540|480|360|240)(?:[^0-9]|$)/);
    if (m) return parseInt(m[1], 10);
    if (/[_\/-](hd|high)[_.\/-]|VideoUrlHigh/i.test(url + " " + objectText)) return 720;
    var near = String(objectText || "").match(/["']?(?:quality|label|res|resolution|height)["']?\s*[:=]\s*["']?(\d{3,4})/i);
    var q = near ? parseInt(near[1], 10) : 0;
    return [144, 240, 360, 480, 540, 576, 720, 1080, 1440, 2160].indexOf(q) !== -1 ? q : 0;
}

function keyBefore(text, index) {
    var before = text.slice(Math.max(0, index - 160), index);
    var k = before.match(/([\w:.-]+)["']?\s*[:=]\s*["']?$/);
    var key = k ? k[1] : "";
    if (/^src$/i.test(key)) {
        var tag = before.slice(before.lastIndexOf("<"));
        if (/^<img\b/i.test(tag)) return "img";
    }
    if (/^content$/i.test(key)) {
        var meta = before.slice(before.lastIndexOf("<"));
        var prop = meta.match(/(?:property|name|itemprop)=["']([^"']+)/i);
        if (prop) return prop[1];
    }
    return key;
}

function objectAround(text, start, end) {
    var open = text.lastIndexOf("{", start);
    var close = text.indexOf("}", end);
    if (open === -1 || start - open > 600) open = Math.max(0, start - 200);
    if (close === -1 || close - end > 600) close = Math.min(text.length, end + 200);
    return text.slice(open, close);
}

function metaContent(html, names) {
    for (var i = 0; i < names.length; i++) {
        var n = names[i].replace(/[:.]/g, "\\$&");
        var re1 = new RegExp('<meta[^>]+(?:property|name|itemprop)=["\']' + n + '["\'][^>]*content=["\']([^"\']*)', "i");
        var re2 = new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name|itemprop)=["\']' + n + '["\']', "i");
        var found = html.match(re1) || html.match(re2);
        if (found && found[1].trim()) return decodeEntities(found[1]);
    }
    return "";
}

// Scompatta il packer del player (eval(function(p,a,c,k,e,d)…)). È codice
// compresso, lo stesso che il browser esegue. Copiato da Link universale.
function unpackAll(html) {
    var out = "";
    var re = /eval\(function\(p,a,c,k,e,[rd]\)\{[\s\S]*?\}\('([\s\S]*?)',\s*(\d+),\s*(\d+),\s*'([\s\S]*?)'\.split\('\|'\)/g;
    var found;
    while ((found = re.exec(html)) !== null) {
        var p = found[1].replace(/\\'/g, "'"), a = parseInt(found[2], 10), c = parseInt(found[3], 10), k = found[4].split("|");
        var enc = function (n) {
            return (n < a ? "" : enc(Math.floor(n / a))) + ((n = n % a) > 35 ? String.fromCharCode(n + 29) : n.toString(36));
        };
        var dict = {};
        while (c--) dict[enc(c)] = k[c] || enc(c);
        out += "\n" + p.replace(/\b\w+\b/g, function (w) { return dict[w] !== undefined ? dict[w] : w; });
    }
    return out;
}

function base64Decode(input) {
    var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    var str = String(input).replace(/[^A-Za-z0-9+\/]/g, "");
    var out = "";
    for (var i = 0; i < str.length; i += 4) {
        var a = chars.indexOf(str.charAt(i)), b = chars.indexOf(str.charAt(i + 1));
        var c = i + 2 < str.length ? chars.indexOf(str.charAt(i + 2)) : -1;
        var d = i + 3 < str.length ? chars.indexOf(str.charAt(i + 3)) : -1;
        out += String.fromCharCode((a << 2) | (b >> 4));
        if (c >= 0) out += String.fromCharCode(((b & 15) << 4) | (c >> 2));
        if (d >= 0) out += String.fromCharCode(((c & 3) << 6) | d);
    }
    return out;
}

function rot13(text) {
    return String(text || "").replace(/[A-Za-z]/g, function (c) {
        var base = c <= "Z" ? 65 : 97;
        return String.fromCharCode((c.charCodeAt(0) - base + 13) % 26 + base);
    });
}

// VOE nasconde il flusso in uno script JSON. La TV non ha l'estrattore
// dell'app, quindi la pagina si legge qui. Non serve Referer.
function voePayload(html) {
    var m = String(html || "").match(/<script[^>]+type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/i);
    if (!m) return null;
    var arr = null;
    try { arr = JSON.parse(m[1]); } catch (e) { return null; }
    if (!arr || !arr[0]) return null;
    var s = rot13(String(arr[0]));
    var junk = ["@$", "^^", "~@", "%?", "*~", "!!", "#&"];
    for (var i = 0; i < junk.length; i++) s = s.split(junk[i]).join("");
    var first = base64Decode(s);
    var shifted = "";
    for (var j = 0; j < first.length; j++) shifted += String.fromCharCode((first.charCodeAt(j) - 3) & 255);
    var json = base64Decode(shifted.split("").reverse().join(""));
    try { return JSON.parse(json); } catch (e) { return null; }
}

// Indirizzo del player: iframe_url in base64, oppure i data-* concatenati e
// invertiti (cid / base / rtype / keys). È lo script della pagina, non un anti-bot.
function hiddenPlayerUrls(html) {
    var out = [];
    var add = function (u) {
        if (u && /^https?:\/\//i.test(u) && out.indexOf(u) === -1) out.push(u);
    };
    var re = /["']iframe_url["']\s*:\s*["']([A-Za-z0-9+/=]{16,})["']/g;
    var found;
    while ((found = re.exec(html)) !== null && out.length < 6) add(base64Decode(found[1]));
    var cfg = html.match(/cid:\s*['"]([^'"]+)['"][\s\S]{0,400}?base:\s*['"]([^'"]+)['"][\s\S]{0,240}?rtype:\s*['"]([^'"]+)['"][\s\S]{0,240}?keys:\s*\[([^\]]+)\]/);
    if (cfg) {
        var names = cfg[4].match(/['"]([^'"]+)['"]/g) || [];
        var parts = [];
        var ok = true;
        for (var i = 0; i < names.length; i++) {
            var name = names[i].replace(/['"]/g, "");
            var attr = html.match(new RegExp("\\b" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*=\\s*[\"']([^\"']+)[\"']", "i"));
            if (!attr) { ok = false; break; }
            parts.push(attr[1]);
        }
        if (ok && parts.length) {
            var rev = parts.join("").split("").reverse().join("");
            var base = cfg[2];
            add(base + (base.indexOf("?") === -1 ? "?" : "&") + cfg[3] + "r=" + rev);
        }
    }
    return out;
}

class DefaultExtension extends MProvider {
    hasApi(name, minBuild) {
        if (typeof mangayomi === "undefined" || !mangayomi ||
            typeof mangayomi.has !== "function" || !mangayomi.has(name)) return false;
        // Le build precedenti espongono gli stessi flag ma non tutte le correzioni.
        return !minBuild || (/^\d+$/.test(String(mangayomi.build)) && Number(mangayomi.build) >= minBuild);
    }

    filteredList(filters) {
        return this.hasApi("filtersOnLists", 135) && Array.isArray(filters) && filters.some(function (item) {
            return item && item.type_name === "SelectFilter" && Number(item.state) > 0;
        });
    }

    constructor() {
        super();
        this.client = new Client();
    }

    getHeaders(url) {
        return { "User-Agent": UA };
    }

    // L'app della TV (Tizen) espone Mly. Sul telefono questo nome non c'è.
    onTv() {
        try {
            var g = typeof Mly !== "undefined" ? Mly : (typeof globalThis !== "undefined" ? globalThis.Mly : null);
            return !!(g && g.runtime);
        } catch (e) { return false; }
    }

    headers(referer) {
        return {
            "User-Agent": UA,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": LANGUAGES,
            "Referer": referer || (BASE + "/"),
        };
    }

    playerHeaders(referer) {
        return {
            "User-Agent": UA,
            "Referer": referer || (BASE + "/"),
            "Accept-Language": LANGUAGES,
        };
    }

    pageUrlOf(res, fallback) {
        var got = res && (res.url || res.finalUrl || (res.request && res.request.url));
        got = String(got || "");
        return /^https?:\/\//i.test(got) ? got : fallback;
    }

    async fetchPage(url, referer) {
        var res;
        try {
            res = await this.client.get(url, this.headers(referer));
        } catch (e) {
            throw new Error("JAV Guru non risponde. Controlla la rete e tocca Riprova.");
        }
        var body = String(res.body || "");
        var status = res.statusCode || 0;
        if (isGate(body, status)) {
            throw new Error(this.onTv()
                ? "JAV Guru chiede un controllo del browser. Tocca Riprova."
                : this.hasApi("webview") ? "JAV Guru richiede una verifica interattiva sul sito."
                : "JAV Guru chiede un controllo del browser. Tocca Webview, aspetta che il sito si apra, poi tocca Riprova.");
        }
        if (isAgeWall(body)) {
            throw new Error(this.onTv()
                ? "JAV Guru chiede la verifica dell'età. Completala e tocca Riprova."
                : this.hasApi("webview") ? "JAV Guru richiede una verifica dell’età. Questa schermata non può completarla."
                : "JAV Guru chiede la verifica dell'età. Tocca Webview, completala, poi tocca Riprova.");
        }
        if (status === 429) throw new Error("JAV Guru: troppe richieste (HTTP 429). Riprova più tardi.");
        if (status >= 400) throw new Error("JAV Guru ha risposto con errore " + status + ".");
        return { body: body, url: this.pageUrlOf(res, url) };
    }

    async fetchHtml(url, referer) {
        var page = await this.fetchPage(url, referer);
        return page.body;
    }

    // Il server a volte reindirizza su VOE o su un altro host che Mangayomi
    // sa già aprire. L'indirizzo di partenza è ancora jav.guru, quindi si
    // guarda anche la pagina arrivata.
    extractorFor(url, html) {
        var host = hostOf(url);
        var text = String(html || "");
        for (var i = 0; i < KNOWN_HOSTS.length; i++) {
            if (KNOWN_HOSTS[i][0].test(host)) return KNOWN_HOSTS[i][1];
        }
        if (/VOE \| Content Delivery|og:sitename" content="Video Hosting"/i.test(text)) {
            return function (u) { return voeExtractor(u, "Voe "); };
        }
        return null;
    }

    async load(url) {
        var html = await this.fetchHtml(url, BASE + "/");
        return { html: html, list: listingCards(html), hasNextPage: hasNext(html) };
    }

    async pageList(path, page) {
        var url = BASE + path;
        if (page > 1) {
            if (path.indexOf("?") !== -1) url = BASE + "/page/" + page + "/" + path.slice(path.indexOf("?"));
            else url = BASE + path.replace(/\/+$/, "") + "/page/" + page + "/";
        }
        var got = await this.load(url);
        return { list: got.list, hasNextPage: got.hasNextPage && got.list.length > 0 };
    }

    // Ogni pagina del sito corrisponde a una pagina dell'app. La pagina
    // successiva si legge solo su richiesta, senza perdere quella già pronta.
    async sortedList(orderby, page) {
        var key = orderby === "comments" ? "comment_count" : (orderby === "likes" ? "likes" : "views");
        return this.pageList("/?orderby=" + key + "&order=DESC", page || 1);
    }

    async getPopular(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        return this.sortedList("views", page);
    }

    async getLatestUpdates(page, filters) {
        if (this.filteredList(filters)) return this.search("", page, filters);
        return this.pageList(page > 1 ? "/page/" + page + "/" : "/", 1);
    }

    pick(filters, name) {
        var f = (filters || []).filter(function (x) { return x && x.name === name; })[0];
        if (!f || !f.values) return "";
        var v = f.values[f.state || 0];
        return v && v.value ? v.value : "";
    }

    async search(query, page, filters) {
        var text = String(query || "").trim();
        var pasted = text.match(/https?:\/\/(?:www\.)?jav\.guru\/\S+/i);
        if (!pasted && /^\/\d+\//.test(text)) pasted = [BASE + text];
        if (pasted) return this.openUrl(pasted[0].replace(/[)\].,;]+$/, ""), page);

        var cat = this.pick(filters, "Categoria");
        var period = this.pick(filters, "Classifica") || "views";
        if (text) {
            var q = "/?s=" + encodeURIComponent(text);
            return this.pageList(q, page);
        }
        if (cat.indexOf("cat:") === 0 || cat.indexOf("tag:") === 0) {
            var slug = cat.slice(4);
            if (blockedSlug(slug)) return { list: [], hasNextPage: false };
            var prefix = cat.indexOf("cat:") === 0 ? "/category/" : "/tag/";
            return this.pageList(prefix + slug + "/", page);
        }
        if (period === "today" || period === "week" || period === "month" || period === "alltime") {
            if (page > 1) return { list: [], hasNextPage: false };
            var rank = await this.fetchHtml(BASE + "/most-watched-rank/", BASE + "/");
            return { list: listingCards(panelHtml(rank, "content-" + period)), hasNextPage: false };
        }
        return this.sortedList(period, page);
    }

    async openUrl(url, page) {
        var abs = cleanLink(url);
        page = Math.max(1, parseInt(page, 10) || 1);
        if (/^\/\d+\//.test(pathOf(abs))) {
            if (page > 1) return { list: [], hasNextPage: false };
            var one = await this.detailCard(abs);
            return { list: one ? [one] : [], hasNextPage: false };
        }
        if (page > 1) {
            // Un link copiato dalla pagina 2 prosegue dalla 3, senza ripetere la 2.
            var pos = abs.indexOf("?");
            var path = pos < 0 ? abs : abs.slice(0, pos);
            var query = pos < 0 ? "" : abs.slice(pos);
            var current = path.match(/\/page\/(\d+)\/?$/);
            var index = (current ? Number(current[1]) : 1) + page - 1;
            path = path.replace(/\/page\/\d+\/?$/, "").replace(/\/+$/, "");
            abs = path + "/page/" + index + "/" + query;
        }
        var got = await this.load(abs);
        return { list: got.list, hasNextPage: got.hasNextPage && got.list.length > 0 };
    }

    async detailCard(url) {
        var detail = await this.getDetail(url);
        return { name: detail.name, imageUrl: detail.imageUrl, link: detail.link };
    }

    field(html, label) {
        var re = new RegExp("<li[^>]*>\\s*<strong>[\\s\\S]{0,80}?" + label + "[\\s\\S]{0,40}?<\\/strong>([\\s\\S]*?)<\\/li>", "i");
        var m = String(html || "").match(re);
        if (!m) return "";
        return decodeEntities(m[1].replace(/<[^>]+>/g, " "));
    }

    async getDetail(url) {
        var abs = cleanLink(url);
        var path = pathOf(abs);
        if (!/^\/\d+\//.test(path)) throw new Error("Link di JAV Guru non riconosciuto.");
        var html = await this.fetchHtml(abs, BASE + "/");
        var h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
        var title = decodeEntities(h1 ? h1[1].replace(/<[^>]+>/g, " ") : "") || pageTitle(html).replace(/\s*[⋆•].*$/, "").trim();
        var info = html.match(/class="infoleft"[\s\S]*?<\/ul>/i);
        var infoHtml = info ? info[0] : "";
        var slugs = tagSlugs(infoHtml);
        var labels = tagLabels(infoHtml);
        if (blockedTitle(title) || slugs.some(blockedSlug) || labels.some(blockedLabel)) {
            throw new Error("Questo video è in una categoria esclusa (minori o contenuto non consensuale) e non viene aperto.");
        }
        var shot = html.match(/class="large-screenshot"[\s\S]{0,1200}?<img\b[^>]*>/i);
        var image = coverUrl(shot ? cardImage(shot[0]) : "", abs);
        if (!image) {
            var og = metaContent(html, ["og:image"]);
            image = coverUrl(og, abs);
        }
        var lines = [];
        ["Code", "Release Date", "Category", "Director", "Studio", "Label", "Series", "Actress", "Actor"].forEach(function (label) {
            var value = this.field(infoHtml, label);
            if (value) lines.push(label + ": " + value);
        }, this);
        var views = html.match(/class="javstats"[\s\S]{0,200}?([\d.,]+\s*views)/i);
        var posted = html.match(/class="thedate"[\s\S]{0,200}?Posted:\s*([^<]+)/i);
        if (posted) lines.push("Posted: " + decodeEntities(posted[1]));
        if (views) lines.push(decodeEntities(views[1]));
        if (labels.length && !this.hasApi("episodes")) lines.push("Tags: " + labels.join(", "));
        var genres = [];
        labels.forEach(function (name) {
            if (name && genres.indexOf(name) === -1) genres.push(name);
        });
        var cats = infoHtml.match(/rel="category tag">([^<]+)/gi) || [];
        cats.forEach(function (c) {
            var name = decodeEntities(c.replace(/^[^>]*>/, ""));
            if (name && genres.indexOf(name) === -1 && !blockedLabel(name)) genres.push(name);
        });
        var actress = this.field(infoHtml, "Actress");
        var chapter = { name: "Video", url: path, thumbnailUrl: image || undefined };
        if (this.hasApi("stableEpisodeIds")) chapter.id = "video:" + path.split("/")[1];
        return {
            name: title,
            imageUrl: image || undefined,
            link: path,
            description: lines.join("\n"),
            author: actress || undefined,
            genre: genres,
            status: 1,
            chapters: [chapter],
        };
    }

    video(url, label, quality, referer) {
        var isHls = /\.m3u8(\?|$)/i.test(url);
        var name = label + (quality ? " " + quality + "p" : isHls ? " Auto" : "");
        return {
            url: url,
            originalUrl: url,
            quality: name.trim(),
            headers: this.playerHeaders(referer),
            _score: (PREFERRED_HOST.test(hostOf(url)) ? 500000 : 0) + (isHls && !quality ? 100000 : quality * 10 + (isHls ? 1 : 2)),
        };
    }

    directCandidates(html, pageUrl) {
        var text = unescapeJs(html);
        var out = [];
        var seen = {};
        var re = new RegExp("(?:https?:)?\\/\\/[^\\s\"'<>\\\\()]+?\\.(?:" + VIDEO_EXT + ")(?:\\?[^\\s\"'<>\\\\()]*)?(?=[\\s\"'<>\\\\()]|$)", "gi");
        var m;
        while ((m = re.exec(text)) !== null) {
            var u = resolveUrl(m[0].replace(/&amp;/g, "&"), pageUrl);
            if (!u || seen[u] || NOT_THE_VIDEO.test(u)) continue;
            if (NOT_VIDEO_KEY.test(keyBefore(text, m.index))) continue;
            seen[u] = true;
            out.push({ url: u, quality: qualityOf(u, objectAround(text, m.index, m.index + m[0].length)) });
        }
        var rel = /["'](\/[^"']+\.m3u8(?:\?[^"']*)?)["']/gi;
        while ((m = rel.exec(text)) !== null) {
            var ru = resolveUrl(m[1].replace(/&amp;/g, "&"), pageUrl);
            if (!ru || seen[ru] || NOT_THE_VIDEO.test(ru)) continue;
            seen[ru] = true;
            out.push({ url: ru, quality: qualityOf(ru, "") });
        }
        var kvs = /\b(video_url|video_alt_url\d*)\s*:\s*'(?:function\/0\/)?(https?:\/\/[^']+)'/g;
        while ((m = kvs.exec(text)) !== null) {
            if (seen[m[2]] || NOT_THE_VIDEO.test(m[2])) continue;
            seen[m[2]] = true;
            var lab = text.match(new RegExp(m[1] + "_text\\s*:\\s*'(\\d{3,4})"));
            out.push({ url: m[2], quality: lab ? parseInt(lab[1], 10) : qualityOf(m[2], "") });
        }
        var tagRe = /<(?:video|source)\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
        while ((m = tagRe.exec(html)) !== null) {
            var s = resolveUrl(m[1], pageUrl);
            if (!s || seen[s] || /^blob:/i.test(m[1]) || NOT_THE_VIDEO.test(s)) continue;
            seen[s] = true;
            out.push({ url: s, quality: qualityOf(s, m[0]) });
        }
        return out;
    }

    declaredCandidates(html, pageUrl) {
        var text = unescapeJs(html);
        var out = [];
        var add = function (u, q) {
            u = resolveUrl(u, pageUrl);
            if (!u || NOT_THE_VIDEO.test(u) || /\.(jpe?g|png|gif|webp|svg|vtt|srt|css|js|html?|php)(\?|$)/i.test(u.split("#")[0]) && !/\.php\?.*(video|file|id)=/i.test(u)) return;
            if (u === pageUrl || out.some(function (o) { return o.url === u; })) return;
            out.push({ url: u, quality: q || qualityOf(u, "") });
        };
        var cu = text.match(/"contentUrl"\s*:\s*"([^"]+)"/i);
        if (cu) add(cu[1]);
        var ogv = metaContent(html, ["og:video:secure_url", "og:video:url", "og:video"]);
        if (ogv && /\/(get|stream|video|media|play|file|dl|download)[\/_?-]/i.test(ogv)) add(ogv);
        var src = /(?:sources\s*:\s*\[|setup\s*\(|new\s+Plyr|videojs\s*\()[\s\S]{0,3000}/gi, block;
        while ((block = src.exec(text)) !== null) {
            var fr = /["']?(?:file|src)["']?\s*:\s*["']((?:https?:)?\/\/[^"']+|\/[^"']+)["']([^}]{0,200})/gi, f;
            while ((f = fr.exec(block[0])) !== null) {
                if (/\.(jpe?g|png|gif|webp|vtt|srt)(\?|$)/i.test(f[1])) continue;
                var lab = f[2].match(/["']?(?:label|res|quality|size)["']?\s*:\s*["']?(\d{3,4})/i);
                add(f[1], lab ? parseInt(lab[1], 10) : 0);
            }
        }
        var loose = /["'](?:file|src|videoUrl|video_url|contentUrl|hls2|hls3|hls4)["']\s*:\s*["']([^"']+)["']/gi, one;
        while ((one = loose.exec(text)) !== null) {
            if (NOT_VIDEO_KEY.test(keyBefore(text, one.index))) continue;
            if (AD_HOSTS.test(one[1])) continue;
            if (!new RegExp("\\.(" + VIDEO_EXT + ")(\\?|$)", "i").test(one[1]) && !/\/(get_file|stream|media|playlist|videoplayback|hls\d)\b/i.test(one[1]) && !/master\.txt(\?|$)/i.test(one[1])) continue;
            add(one[1]);
        }
        return out;
    }

    async videosFromHtml(html, pageUrl, depth) {
        var videos = [];
        html = String(html || "") + unpackAll(html);
        var direct = this.directCandidates(html, pageUrl).concat(this.declaredCandidates(html, pageUrl));
        for (var i = 0; i < direct.length; i++) {
            videos.push(this.video(direct[i].url, hostOf(pageUrl).replace(/^www\./, ""), direct[i].quality, pageUrl));
        }
        if (depth >= 3) return videos;

        var frames = [];
        hiddenPlayerUrls(html).forEach(function (u) {
            u = resolveUrl(u, pageUrl);
            if (u && !AD_HOSTS.test(u) && frames.indexOf(u) === -1) frames.push(u);
        });
        var re = /<iframe\b[^>]*?\b(?:data-lazy-src|data-src|src)\s*=\s*["']([^"']+)["']/gi;
        var m;
        while ((m = re.exec(html)) !== null) {
            var f = resolveUrl(m[1], pageUrl);
            if (f && !AD_HOSTS.test(f) && !/youtube\.com|youtu\.be|about:blank/i.test(f) && frames.indexOf(f) === -1) frames.push(f);
        }
        var b64re = /\bdata-(?:embed|src|link|url|video|server|href|player|iframe)\s*=\s*["']([A-Za-z0-9+\/=_-]{16,})["']/gi, b;
        while ((b = b64re.exec(html)) !== null) {
            var dec = "";
            try { dec = base64Decode(b[1].replace(/-/g, "+").replace(/_/g, "/")); } catch (e) { dec = ""; }
            if (/^https?:\/\/[^\s"'<>]+$/.test(dec) && !AD_HOSTS.test(dec) && frames.indexOf(dec) === -1) frames.unshift(dec);
        }
        var text = unescapeJs(html);
        var hostRe = /https?:\/\/[^\s"'<>\\]*(?:dood|streamtape|filemoon|streamwish|mp4upload|ok\.ru\/videoembed|sendvid|voe\.sx|sibnet|streamlare)[^\s"'<>\\]*/gi;
        while ((m = hostRe.exec(text)) !== null) {
            if (frames.indexOf(m[0]) === -1 && !AD_HOSTS.test(m[0])) frames.push(m[0]);
        }

        var self = this;
        var list = frames.slice(0, 8);
        if (!depth) videos = await this.opened(videos);
        if (!list.length) return videos;
        // Si aspettano i server partiti insieme. Il primo indirizzo non basta:
        // alcuni rispondono 403, e il player buono arriva un attimo dopo.
        var collected = await new Promise(function (resolve) {
            var results = [], pending = list.length, done = false, timer = null, grace = null;
            var finish = function () {
                if (done) return;
                done = true;
                if (timer && typeof clearTimeout === "function") clearTimeout(timer);
                if (grace && typeof clearTimeout === "function") clearTimeout(grace);
                resolve(results);
            };
            if (typeof setTimeout === "function") timer = setTimeout(finish, 20000);
            list.forEach(function (f) {
                // Un server è pronto solo quando il suo video risponde: contare anche gli
                // indirizzi morti faceva scartare quello buono, arrivato un po' dopo.
                self.videosFromFrame(f, pageUrl, depth).then(function (got) {
                    return depth ? got : self.opened(got);
                }).catch(function () { return []; }).then(function (got) {
                    if (done) return;
                    if (got && got.length) {
                        results = results.concat(got);
                        // Il primo server basta per aprire. Gli altri hanno
                        // ancora un attimo, poi Riprendi non aspetta il più lento.
                        if (!grace && typeof setTimeout === "function") grace = setTimeout(finish, 1200);
                    }
                    pending -= 1;
                    if (pending === 0) finish();
                });
            });
        });
        return videos.concat(collected);
    }

    // Tiene solo i flussi che rispondono. Ogni indirizzo si prova una volta sola,
    // anche se lo danno due server.
    async opened(videos) {
        var self = this, tried = this._tried || (this._tried = {});
        var parts = await this.firstReady((videos || []).filter(function (v) {
            var key = String(v && v.url || "").split("#")[0];
            if (!key || tried[key]) return false;
            tried[key] = true;
            return true;
        }).map(function (v) { return self.expandHls(v); }), 1200);
        return [].concat.apply([], parts);
    }

    // Dood dà l'indirizzo del file in una seconda risposta, come la chiede il suo lettore.
    // L'estrattore dell'app riapre la pagina senza Referer, viene rimandato alla home e non
    // trovava mai nulla: qui si usa la pagina già letta.
    async doodVideo(html, pageUrl) {
        var path = String(html).match(/["'](\/pass_md5\/[^"'\s]+)["']/);
        if (!path) return null;
        var token = (html.match(/[?&]token=([^&"'\s]+)&expiry=/) || [])[1] || path[1].split("/").pop();
        var res = await this.getTimed(originOf(pageUrl) + path[1], { "User-Agent": UA, "Referer": pageUrl }, 8000);
        var base = String(res && res.body || "").trim();
        if (!res || res.statusCode >= 400 || !/^https?:\/\/\S+$/.test(base)) return null;
        var letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", tail = "";
        for (var i = 0; i < 10; i++) tail += letters.charAt(Math.floor(Math.random() * letters.length));
        return this.video(base + tail + "?token=" + token + "&expiry=" + Date.now(), "Dood", 0, originOf(pageUrl) + "/");
    }

    async videosFromFrame(frameUrl, referer, depth) {
        var page = await this.fetchPage(frameUrl, referer);
        var html = page.body;
        var finalUrl = page.url || frameUrl;
        if (/embed restricted for this domain/i.test(html)) return [];
        if (!this.onTv()) {
            var dood = await this.doodVideo(html, finalUrl);
            if (dood) return [dood];
        }
        var voe = voePayload(html);
        if (voe && (voe.source || voe.direct_access_url)) {
            var found = [];
            if (voe.source) found.push(this.video(voe.source, "VOE", 0, finalUrl));
            if (voe.direct_access_url && voe.direct_access_url !== voe.source) found.push(this.video(voe.direct_access_url, "VOE", 0, finalUrl));
            return found;
        }
        var extract = this.extractorFor(finalUrl, html) || this.extractorFor(frameUrl, html);
        if (extract) {
            var tries = [finalUrl];
            if (frameUrl !== finalUrl) tries.push(frameUrl);
            for (var t = 0; t < tries.length; t++) {
                try {
                    var list = await extract(tries[t]);
                    if (list && list.length) return list.map(function (v) {
                        v._score = (v._score || 0) + 5;
                        if (!v.headers) v.headers = { "User-Agent": UA, "Referer": finalUrl };
                        return v;
                    });
                } catch (e) {}
            }
        }
        return this.videosFromHtml(html, finalUrl, depth + 1);
    }

    playlistBody(res) {
        var status = Number(res && (res.statusCode || res.status)) || 0;
        var body = String(res && res.body || "").trim();
        if (status >= 300 || !/^#EXTM3U(?:\s|$)/.test(body)) return "";
        if (!/^#EXT-X-STREAM-INF:/m.test(body) && !/^#EXTINF:/m.test(body)) return "";
        if (!/^[^#\s]/m.test(body)) return "";
        return body;
    }

    async getTimed(url, headers, ms) {
        var pending = this.client.get(url, headers);
        if (typeof setTimeout !== "function") return pending;
        var timer;
        var timeout = new Promise(function (resolve) {
            try { timer = setTimeout(function () { resolve(null); }, ms); } catch (e) {}
        });
        try {
            return await Promise.race([pending, timeout]);
        } finally {
            if (timer && typeof clearTimeout === "function") clearTimeout(timer);
        }
    }

    async readPlaylist(url, headers) {
        // La TV non imposta Referer e User-Agent nel lettore: verifichiamo
        // direttamente in queste condizioni, una sola volta per indirizzo.
        var options = this.onTv() ? { "Accept": "*/*" } : (headers || {});
        var asked = Date.now();
        var res = await this.getTimed(url, options, 8000);
        var body = this.playlistBody(res);
        if (!body) return null;
        var base = this.pageUrlOf(res, url);
        return { body: body, headers: options, base: base, slow: Date.now() - asked > 3000 };
    }

    async expandHls(entry) {
        var looksHls = /\.m3u8(\?|$)/i.test(entry.url) || /master\.txt(\?|$)/i.test(entry.url) || /\/hls\d\//i.test(entry.url);
        if (!looksHls) return [entry];
        var read = await this.readPlaylist(entry.url, entry.headers);
        // Una risposta di errore non è una qualità da passare al lettore.
        if (!read) return [];
        var body = read.body;
        var playHeaders = read.headers || entry.headers;
        entry.headers = playHeaders;
        if (!/#EXT-X-STREAM-INF/i.test(body)) {
            return [{
                url: entry.url,
                originalUrl: entry.url,
                quality: "Auto · " + hostOf(entry.url).replace(/^www\./, ""),
                headers: playHeaders,
                _score: (entry._score || 0) + 1000,
                _slow: read.slow,
            }];
        }
        var lines = body.split(/\r?\n/);
        // A ogni qualità appartiene un gruppo audio. Non allegare le tracce
        // di un gruppo diverso, né quelle esterne alle varianti con audio integrato.
        var groups = {}, audioSeen = {};
        for (var a = 0; a < lines.length; a++) {
            if (lines[a].indexOf("#EXT-X-MEDIA:") !== 0 || !/TYPE=AUDIO/i.test(lines[a])) continue;
            var group = (lines[a].match(/GROUP-ID="([^"]+)"/i) || [])[1];
            var audioUri = lines[a].match(/URI="([^"]+)"/i);
            if (!group || !audioUri) continue;
            var audioUrl = resolveUrl(audioUri[1], read.base);
            var key = "$" + group;
            if (!audioUrl || audioSeen[key + "|" + audioUrl]) continue;
            audioSeen[key + "|" + audioUrl] = true;
            var audioName = lines[a].match(/NAME="([^"]+)"/i);
            var track = { file: audioUrl, label: audioName ? audioName[1] : "Audio" };
            if (!groups[key]) groups[key] = [];
            if (/DEFAULT=YES/i.test(lines[a])) groups[key].unshift(track);
            else groups[key].push(track);
        }
        var variants = [];
        for (var i = 0; i < lines.length; i++) {
            if (lines[i].indexOf("#EXT-X-STREAM-INF:") !== 0) continue;
            var next = (lines[i + 1] || "").trim();
            if (!next || next.charAt(0) === "#") continue;
            var resm = lines[i].match(/RESOLUTION=(\d+)x(\d+)/i);
            var h = resm ? parseInt(resm[2], 10) : 0;
            var url = resolveUrl(next, read.base);
            if (!url || variants.some(function (v) { return v.url === url; })) continue;
            var audioGroup = (lines[i].match(/\bAUDIO="([^"]+)"/i) || [])[1];
            variants.push({ h: h, url: url, audio: groups["$" + audioGroup] });
        }
        if (!variants.length) return [];
        variants.sort(function (a, b) { return b.h - a.h; });
        var host = hostOf(entry.url).replace(/^www\./, "");
        var baseScore = (entry._score || 0) + 1000;
        var out = variants.map(function (v) {
            var item = {
                url: v.url,
                originalUrl: v.url,
                quality: (v.h ? v.h + "p" : "HLS") + " · " + host,
                headers: playHeaders,
                _score: baseScore + (v.h || 0),
                _slow: read.slow,
            };
            if (v.audio && v.audio.length) item.audios = v.audio;
            return item;
        });
        // Il master .txt è una playlist vera, ma il lettore della TV cerca .m3u8.
        // Le varianti bastano; il master resta solo se è già un .m3u8.
        if (/\.m3u8(\?|$)/i.test(entry.url)) {
            var master = {
                url: entry.url,
                originalUrl: entry.url,
                quality: "Auto · " + host,
                headers: playHeaders,
                _score: baseScore,
                _slow: read.slow,
            };
            out.push(master);
        }
        return out;
    }

    // Un server fermo non deve far fallire gli altri, né uno lento farli aspettare:
    // avuto il primo risultato, agli altri resta il tempo indicato in grace.
    firstReady(jobs, grace) {
        return new Promise(function (resolve) {
            var results = jobs.map(function () { return []; }), pending = jobs.length, timer = null, done = false;
            var finish = function () {
                if (done) return;
                done = true;
                if (timer && typeof clearTimeout === "function") clearTimeout(timer);
                resolve(results.slice());
            };
            if (!pending) finish();
            jobs.forEach(function (job, i) {
                job.catch(function () { return []; }).then(function (part) {
                    results[i] = part || [];
                    pending--;
                    if (!pending) finish();
                    else if (results[i].length && !timer && typeof setTimeout === "function") timer = setTimeout(finish, grace);
                });
            });
        });
    }

    async getVideoList(url) {
        var link = cleanLink(url);
        var detailHtml = await this.fetchHtml(link, BASE + "/");
        var info = detailHtml.match(/class="infoleft"[\s\S]*?<\/ul>/i);
        var infoHtml = info ? info[0] : "";
        var h1 = detailHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
        var title = decodeEntities(h1 ? h1[1].replace(/<[^>]+>/g, " ") : "");
        if (blockedTitle(title) || tagSlugs(infoHtml).some(blockedSlug) || tagLabels(infoHtml).some(blockedLabel)) {
            throw new Error("Questo video è in una categoria esclusa (minori o contenuto non consensuale) e non viene aperto.");
        }
        this._tried = {};
        var expanded = await this.videosFromHtml(detailHtml, link, 0);
        if (!Object.keys(this._tried).length) {
            throw new Error(this.onTv()
                ? "Nessun video in questa pagina. Tocca Riprova."
                : this.hasApi("webview") ? "Nessun video disponibile in questa pagina."
                : "Nessun video in questa pagina. Se il sito ha chiesto un controllo, aprilo dalla Webview e tocca Riprova.");
        }
        var seenUrl = {};
        expanded = expanded.filter(function (v) {
            if (!v || !v.url || NOT_THE_VIDEO.test(v.url) || seenUrl[v.url]) return false;
            seenUrl[v.url] = true;
            return true;
        });
        if (!expanded.length) {
            throw new Error(this.onTv()
                ? "Il player non si apre da questa rete. Tocca Riprova."
                : this.hasApi("webview") ? "Il lettore non è disponibile. Riprova più tardi."
                : "Il player non si apre da questa rete. Se il sito ha chiesto un controllo, aprilo dalla Webview e tocca Riprova.");
        }
        var tv = this.onTv();
        if (tv) {
            // La variante video di VOE è muta. Il master contiene già l'audio.
            // Se si allega l'audio a parte, il lettore costruisce un master
            // locale e hls.js non lo apre (manifestLoadError). Sulla TV si
            // consegna solo il master, senza playlist audio separata.
            var masters = expanded.filter(function (v) {
                return /\bAuto\b/.test(v.quality || "") || !/\.m3u8(\?|$)/i.test(v.url || "");
            });
            if (masters.length) expanded = masters;
            expanded.forEach(function (v) {
                v.headers = {};
                delete v.audios;
            });
        }
        expanded.sort(function (a, b) {
            if (tv) {
                var am = /\bAuto\b/.test(a.quality || "") ? 1 : 0;
                var bm = /\bAuto\b/.test(b.quality || "") ? 1 : 0;
                if (am !== bm) return bm - am;
            } else {
                // Un server che impiega oltre 3 secondi per un testo di poche righe fa
                // aspettare anche il video: un 720p pronto vale più del suo 1080p. I file
                // interi (VOE, Dood) non dicono la qualità ma partono subito: stanno fra
                // 480p e 720p.
                var worth = function (v) {
                    var height = Number((String(v.quality || "").match(/\b(\d{3,4})p/i) || [])[1]) || 0;
                    if (!height && !/\bAuto\b|\bHLS\b/.test(v.quality || "") && !/\.m3u8(\?|$)/i.test(v.url)) height = 500;
                    return height - (v._slow ? 400 : 0);
                };
                var ah = worth(a), bh = worth(b);
                if (ah !== bh) return bh - ah;
            }
            return (b._score || 0) - (a._score || 0);
        });
        expanded.forEach(function (v) { delete v._score; delete v._slow; });
        return expanded;
    }

    getFilterList() {
        var options = function (pairs) {
            return pairs.map(function (p) { return { type_name: "SelectOption", name: p[1], value: p[0] }; });
        };
        return [
            {
                type_name: "HeaderFilter",
                name: "Popolari è la classifica di tutti i più visti, con le pagine dopo. In ricerca, con il testo vuoto: scegli una Categoria, oppure Classifica con Categoria su Tutte. Oggi, settimana, mese e di sempre sono i 30 video del sito e non hanno un'altra pagina. Non ci sono le categorie di minori, quelle non consensuali, la violenza, la zoofilia e lo shock.",
            },
            { type_name: "SelectFilter", name: "Categoria", state: 0, values: options(CATEGORIES) },
            { type_name: "SelectFilter", name: "Classifica", state: 0, values: options(PERIODS) },
        ];
    }

    getSourcePreferences() {
        return [];
    }
}
