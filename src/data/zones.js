// Definitions of the 3 zones and 14 tasks of "Break the Snooze".
// (The "Video reclamă" task was removed; old submissions for it stay in Firestore and are ignored.)
// Each task has a brief: icon + headline (question) + intro + rules ("Regulile jocului").
// Task types:
//   upload  – one or more photo/video slots (optionally a story choice or reference photos)
//   memory  – "Memorie fotografică": videos shown on an external screen, teams enter symbol counts
//   cipher  – "Cod numeric": 5 numeric codes per team, each hiding a name
//   alarm   – "Dezarmează alarma": emergency-style alarm, disarmed with a 4-digit code
//   qr      – "Coduri QR": 5 hidden QR codes, progress bar + hints

export const QR_COUNT = 5;
export const SYMBOLS_PER_TEAM = 5;
export const CIPHER_WORDS_PER_TEAM = 5;
export const MEMORY_VIDEO_COUNT = 5;
// Videos 1–4 each show one category of objects; video 5 mixes objects from all of them.
export const MEMORY_CATEGORY_COUNT = 4;

export const COMIC_STORIES = [
  {
    id: 'samaritean',
    title: 'Bunul Samaritean',
    text: 'Un om este bătut și jefuit pe drum și rămâne rănit. Un preot și un levit trec pe lângă el și îl ignoră. Un samaritean se oprește, îi leagă rănile și îl duce la un han, unde plătește pentru îngrijirea lui.',
  },
  {
    id: 'risipitor',
    title: 'Fiul risipitor',
    text: 'Un fiu cere partea lui de avere și pleacă de acasă. O risipește repede și rămâne fără nimic, ajungând să hrănească porcii pentru bani. Se hotărăște să se întoarcă la tatăl lui, iar tatăl îl vede de departe, aleargă la el și îl primește cu bucurie.',
  },
  {
    id: 'david',
    title: 'David și Goliat',
    text: 'Armata lui Israel se teme de Goliat, un uriaș care îi provoacă zilnic. Tânărul David se oferă să lupte cu el, deși e doar un păstor. Nu folosește armură, ci doar praștia și o piatră. Cu o singură piatră îl doboară pe Goliat.',
  },
  {
    id: 'daniel',
    title: 'Daniel în groapa cu lei',
    text: 'Daniel este un om credincios, iar regele îl respectă. Alți oameni din palat sunt geloși pe el și îl păcălesc pe rege să dea o lege prin care nimeni nu are voie să se roage altcuiva decât regelui. Daniel continuă să se roage lui Dumnezeu, așa că este arestat și aruncat într-o groapă cu lei. Regele nu poate dormi toată noaptea de grijă. Dimineața aleargă la groapă și îl găsește pe Daniel în viață, nevătămat, pentru că Dumnezeu a închis gura leilor.',
  },
];

const photo = (id, label, extra = {}) => ({ id, label, accept: 'image', ...extra });
const video = (id, label, extra = {}) => ({ id, label, accept: 'video', ...extra });

export const ZONES = [
  {
    id: 'biserica',
    name: 'Biserica Cetatea',
    short: 'Biserica',
    icon: '⛪',
    blurb: 'Prima zonă. Toate probele se desfășoară în biserică.',
    tasks: [
      {
        id: 'memorie',
        type: 'memory',
        icon: '🧠',
        title: 'Memorie fotografică',
        location: 'Subsol',
        headline: 'Cât de bine poți observa și reține detaliile?',
        intro:
          'Vei urmări 5 videoclipuri, fiecare având o durată de 10 de secunde. În fiecare videoclip vor apărea diferite obiecte, pe care trebuie să le observi și să le memorezi cât mai bine.',
        rules: [
          'Privește cu atenție fiecare videoclip de 10 de secunde. Vei viziona setul de 5 videoclipuri de 2 ori.',
          'Încearcă să reții cât mai multe obiecte care apar pe ecran.',
          'După terminarea fiecărui videoclip, notează pe telefon numarul de simboluri cerute.',
          'Nu ai voie să oprești, să derulezi sau să revezi videoclipurile.',
        ],
        output: 'Numărul de apariții pentru fiecare simbol cerut',
      },
      {
        id: 'comic',
        type: 'upload',
        icon: '📸',
        title: 'Comic Page',
        location: 'Sala 1',
        headline: 'Poți transforma o istorisire biblică într-o bandă desenată folosind doar fotografii?',
        intro:
          'Fiecare echipă va trebui să aleagă și să interpreteze o istorisire din Biblie, transformând-o într-o poveste vizuală, realizată prin fotografii.',
        rules: [
          'Veți alege o istorisire din Biblie pe care va trebui să o reprezentați.',
          'Va trebui să recreați momentele importante ale istorisirii folosind fotografii realizate cu telefonul.',
          'Trebuie să realizați minimum 4 fotografii și maximum 6 fotografii.',
          'Fotografiile trebuie să respecte ordinea cronologică a evenimentelor din istorisire.',
          'După realizarea fotografiilor, acestea vor trebui încărcate în aplicație, în ordinea corectă.',
          'Folosiți-vă de poziții, expresii faciale, obiecte și decoruri pentru a transmite cât mai bine povestea.',
          'Nu este suficient să faceți fotografii la întâmplare: fiecare imagine trebuie să reprezinte un moment important din istorisire.',
        ],
        output: 'Istorisirea aleasă + 4–6 fotografii, în ordine cronologică',
        stories: COMIC_STORIES,
        sequential: true,
        slots: [1, 2, 3, 4, 5, 6].map((n) =>
          photo(`p${n}`, `Fotografia ${n}`, n > 4 ? { optional: true, lockedHint: 'Încărcați întâi fotografia anterioară.' } : { lockedHint: 'Încărcați întâi fotografia anterioară.' })
        ),
      },
      {
        id: 'waldo',
        type: 'upload',
        icon: '🔎',
        title: 'Find Waldo',
        location: 'Sala mare',
        headline: 'Ai ochi de detectiv? Poți găsi personajul ascuns printre zeci de alte personaje?',
        intro:
          'Misiunea voastră este să îl găsiți pe Waldo, care este ascuns într-un anumit loc, și să realizați o fotografie de echipă în care să apăreți cu toții alături de el.',
        rules: [
          'Veți primi o fotografie-model cu Waldo, pentru a-l putea recunoaște.',
          'Waldo este ascuns, iar misiunea voastră este să îl găsiți.',
          'După ce îl descoperiți, trebuie să realizați o fotografie în care să apară atât Waldo, cât și toți membrii echipei.',
          'Toți participanții trebuie să fie vizibili în fotografie.',
          'Fotografia realizată trebuie încărcată în aplicație pentru validare.',
        ],
        output: '1 fotografie cu toată echipa și Waldo',
        referencePhoto: { configKey: 'waldoPhoto', label: 'Fotografia-model cu Waldo' },
        slots: [photo('photo', 'Fotografia echipei cu Waldo')],
      },
      {
        id: 'cifru',
        type: 'cipher',
        icon: '🔐',
        title: 'Cod numeric',
        location: 'Sala 4',
        headline: 'Poți descifra un mesaj secret folosindu-ți logica și atenția?',
        intro:
          'Fiecare echipă va primi un cod numeric misterios, în spatele căruia se ascunde un cuvânt secret. Misiunea voastră este să descoperiți ce cuvânt reprezintă acel cod.',
        rules: [
          'Veți primi un cod format din mai multe cifre.',
          'Folosindu-vă de indiciile și logica voastră, va trebui să descifrați codul numeric.',
          'Fiecare cifră sau combinație de cifre poate reprezenta o literă.',
          'După ce descoperiți sistemul de codificare, încercați să identificați cuvântul ascuns.',
          'Introduceți răspunsul final în aplicație.',
        ],
        output: 'Cuvintele descifrate',
      },
    ],
  },
  {
    id: 'bulevard',
    name: 'Bulevard + Parc',
    short: 'Bulevard',
    icon: '🌳',
    blurb: 'A doua zonă: bulevardul și parcul. Vorbiți cu oamenii de pe stradă!',
    tasks: [
      {
        id: 'alarme',
        type: 'upload',
        icon: '⏰',
        title: 'Persoana cu alarme',
        location: 'Bulevard / Parc',
        headline: 'De câte alarme are nevoie un om ca să se trezească?',
        intro:
          'Fiecare echipă va trebui să găsească pe stradă o persoană dispusă să își arate alarmele de pe telefon și să explice la ce folosește fiecare.',
        rules: [
          'Găsiți pe bulevard sau în parc o persoană care acceptă să vă arate alarmele de pe telefon.',
          'Cereți-i acordul înainte de a începe filmarea.',
          'Filmați lista de alarme și rugați persoana să explice la ce folosește fiecare alarmă.',
          'Videoclipul trebuie să cuprindă minimum 6 alarme distincte.',
          'Videoclipul trebuie încărcat în aplicație pentru validare.',
        ],
        output: '1 video cu minimum 6 alarme explicate',
        slots: [video('video', 'Video cu alarmele')],
      },
      {
        id: 'snooze',
        type: 'upload',
        icon: '🔤',
        sequential: true,
        title: 'Find the S N O O Z E',
        location: 'Bulevard / Parc',
        headline: 'Cât de atenți sunteți la ce vă înconjoară?',
        intro:
          'Literele cuvântului SNOOZE sunt ascunse peste tot în jurul vostru: pe clădiri, firme, afișe sau postere. Misiunea voastră este să le găsiți pe toate, una câte una.',
        rules: [
          'Trebuie să găsiți literele S, N, O, O, Z, E, în această ordine.',
          'Fiecare literă trebuie fotografiată acolo unde ați găsit-o: pe o clădire, o firmă, un afiș, un poster etc.',
          'Următoarea literă se deblochează în aplicație abia după ce ați încărcat-o pe cea curentă.',
          'Fiecare literă trebuie să provină din alt loc.',
          'Litera trebuie să fie clar vizibilă în fotografie.',
        ],
        output: '6 fotografii, câte una pentru fiecare literă',
        slots: ['S', 'N', 'O', 'O', 'Z', 'E'].map((l, i) =>
          photo(`l${i + 1}`, `Litera ${l}`, { letter: l, lockedHint: 'Încărcați întâi litera anterioară.' })
        ),
      },
      {
        id: 'cafea',
        type: 'upload',
        icon: '☕',
        title: 'Mai tare decât cafeaua',
        location: 'Bulevard / Parc',
        headline: 'Ce îi trezește pe oameni dimineața, dacă nu cafeaua?',
        intro:
          'Fiecare echipă va trebui să găsească două persoane care tocmai și-au cumpărat cafea și să afle ce le trezește mai tare decât cafeaua.',
        rules: [
          'Găsiți 2 persoane care tocmai și-au cumpărat cafea.',
          'Puneți-le întrebarea: „Ce vă trezește mai tare decât cafeaua dimineața?”',
          'Cereți acordul persoanelor înainte de a filma.',
          'Filmați răspunsurile: două videoclipuri separate sau unul singur, cu ambele persoane.',
          'Videoclipurile trebuie încărcate în aplicație pentru validare.',
        ],
        output: '2 video-uri (sau unul combinat)',
        slots: [
          video('v1', 'Persoana 1 (sau video combinat)'),
          video('v2', 'Persoana 2', { optional: true, hint: 'Lăsați gol dacă ați încărcat un video combinat mai sus.' }),
        ],
      },
      {
        id: 'ceasuri',
        type: 'upload',
        icon: '🕰️',
        title: 'Vânătoarea de ceasuri',
        location: 'Bulevard / Parc',
        headline: 'Câte ceasuri trec neobservate pe lângă voi în fiecare zi?',
        intro:
          'Timpul este peste tot în jurul nostru. Misiunea voastră este să găsiți și să fotografiați 4 ceasuri diferite pe bulevard sau în parc.',
        rules: [
          'Găsiți 4 ceasuri diferite: stradale, pe clădiri, în vitrine, de mână etc.',
          'Fotografiați fiecare ceas astfel încât să fie clar vizibil.',
          'Fiecare fotografie trebuie să arate un alt ceas.',
          'Cele 4 fotografii trebuie încărcate în aplicație pentru validare.',
        ],
        output: '4 fotografii cu 4 ceasuri diferite',
        slots: [1, 2, 3, 4].map((n) => photo(`c${n}`, `Ceasul ${n}`)),
      },
      {
        id: 'sfat',
        type: 'upload',
        icon: '💡',
        title: 'Sfat despre lene',
        location: 'Bulevard / Parc',
        headline: 'Cine are cel mai bun sfat împotriva lenei?',
        intro:
          'Uneori cele mai bune sfaturi vin de la necunoscuți. Fiecare echipă va trebui să găsească o persoană pe bulevard sau în parc care să le dea un sfat despre lene.',
        rules: [
          'Găsiți o persoană dispusă să vă dea un sfat despre lene.',
          'Cereți-i acordul înainte de a filma.',
          'Filmați sfatul, de la început până la sfârșit.',
          'Videoclipul trebuie încărcat în aplicație pentru validare.',
        ],
        output: '1 video cu sfatul',
        slots: [video('video', 'Video cu sfatul despre lene')],
      },
    ],
  },
  {
    id: 'cetate',
    name: 'Cetate – până la Obelisc',
    short: 'Cetate',
    icon: '🏛️',
    blurb: 'Ultima zonă: centrul istoric, până la Obelisc.',
    tasks: [
      {
        id: 'grup',
        type: 'upload',
        icon: '📷',
        title: 'Ceasul echipei',
        location: 'În fața Universității',
        headline: 'Poate o echipă întreagă să devină un ceas?',
        intro:
          'Fiecare echipă va trebui să formeze, cu propriii membri, forma unui ceas și să se fotografieze în fața Universității.',
        rules: [
          'Folosiți-vă corpurile pentru a forma un ceas: cadranul, limbile, cifrele.',
          'Fotografia trebuie făcută în fața Universității.',
          'Toți membrii echipei trebuie să facă parte din ceas și să fie vizibili în fotografie.',
          'Rugați un trecător să vă fotografieze.',
          'Fotografia trebuie încărcată în aplicație pentru validare.',
        ],
        output: '1 fotografie cu toată echipa',
        slots: [photo('photo', 'Fotografia de grup')],
      },
      {
        id: 'alarma',
        type: 'alarm',
        icon: '🚨',
        title: 'Dezarmează alarma',
        location: 'Cetate',
        headline: 'Puteți opri alarma înainte să vă scoată din minți?',
        intro:
          'La activare, telefonul vostru va porni o alarmă de urgență. Singura cale de a o opri este un cod din 4 cifre, ascuns pe monumentele din Cetate.',
        rules: [
          'Apăsați butonul de activare doar când sunteți pregătiți.',
          'După activare pornește o alarmă puternică, iar cronometrul începe să curgă.',
          'Cifrele codului se găsesc pe monumentele din Cetate. Folosiți indiciul afișat pe ecran.',
          'Introduceți codul din 4 cifre pentru a dezarma alarma.',
          'Cu cât dezarmați alarma mai repede, cu atât mai bine.',
        ],
        output: 'Codul de 4 cifre introdus',
      },
      {
        id: 'scuze',
        type: 'upload',
        icon: '🎤',
        title: 'Cea mai amuzantă scuză',
        location: 'Cetate',
        headline: 'Care e cea mai creativă scuză pentru a amâna ceva important?',
        intro:
          'Toți am amânat ceva cel puțin o dată. Fiecare echipă va trebui să afle de la trecători cele mai amuzante scuze pe care le-au folosit.',
        rules: [
          'Găsiți 2 persoane dispuse să vă răspundă.',
          'Puneți-le întrebarea: „Care este cea mai amuzantă scuză pe care ai folosit-o ca să amâni ceva important?”',
          'Cereți acordul persoanelor înainte de a filma.',
          'Filmați câte un videoclip cu răspunsul fiecărei persoane.',
          'Cele 2 videoclipuri trebuie încărcate în aplicație pentru validare.',
        ],
        output: '2 video-uri',
        slots: [video('v1', 'Persoana 1'), video('v2', 'Persoana 2')],
      },
      {
        id: 'qr',
        type: 'qr',
        icon: '🔳',
        title: 'Coduri QR',
        location: 'Cetate',
        headline: 'Puteți găsi ce s-a ascuns prin Cetate?',
        intro: 'Prin Cetate sunt ascunse 5 coduri QR. Fiecare cod are un indiciu care vă ajută să îi descoperiți locul.',
        rules: [
          'Citiți indiciile din aplicație: fiecare descrie locul unui cod.',
          'Când găsiți un cod, scanați-l cu butonul „Scanează cod QR” din aplicație.',
          'Bara de progres arată câte coduri ați găsit.',
          'Nu mutați și nu luați codurile din locul lor, ca să le poată găsi și celelalte echipe.',
        ],
        output: '5 coduri scanate',
      },
      {
        id: 'obiective',
        type: 'upload',
        icon: '🏛️',
        title: 'Găsește obiectivul din poză',
        location: 'Cetate',
        headline: 'Recunoașteți locurile din Cetate doar dintr-o fotografie?',
        intro:
          'Veți primi 4 fotografii cu 4 obiective diferite din Cetate. Misiunea voastră este să le găsiți și să vă fotografiați acolo, într-o ipostază cât se poate de leneșă.',
        rules: [
          'Identificați obiectivul din fiecare fotografie și mergeți la el.',
          'Faceți câte o fotografie la fiecare obiectiv, din același unghi, dacă se poate.',
          'Persoana din fotografie trebuie să aibă o poză de lenevire: în pat, dormind în picioare, tolănită pe o bancă etc.',
          'Încărcați fiecare fotografie în dreptul obiectivului corespunzător.',
        ],
        output: '4 fotografii, câte una pentru fiecare obiectiv',
        slots: [1, 2, 3, 4].map((n) => photo(`o${n}`, `Obiectivul ${n}`, { referenceIndex: n - 1 })),
      },
    ],
  },
];

export const ALL_TASKS = ZONES.flatMap((z, zi) => z.tasks.map((t) => ({ ...t, zoneId: z.id, zoneIndex: zi })));

export const TASKS_BY_ID = Object.fromEntries(ALL_TASKS.map((t) => [t.id, t]));

export const zoneById = (id) => ZONES.find((z) => z.id === id);

export const STATUS = {
  none: { label: 'Neîncepută', tone: 'muted' },
  in_progress: { label: 'În lucru', tone: 'warn' },
  submitted: { label: 'Trimisă', tone: 'info' },
  approved: { label: 'Validată', tone: 'ok' },
  rejected: { label: 'De refăcut', tone: 'bad' },
};

export const isDone = (sub) => !!sub && (sub.status === 'submitted' || sub.status === 'approved');

/**
 * Zones unlock in fixed order. A zone is open when:
 *   - organizers opened it for everyone (config.openZone), or
 *   - (auto-unlock on) the team submitted all tasks of the previous open zone.
 */
export function zoneUnlockState(team, submissions, config = {}) {
  const globalOpen = Number(config.openZone) || 0;
  const autoUnlock = config.autoUnlock !== false;
  const result = [];
  ZONES.forEach((zone, i) => {
    if (i === 0 || globalOpen >= i) {
      result.push(true);
      return;
    }
    const prevDone = ZONES[i - 1].tasks.every((t) => isDone(submissions[t.id]));
    result.push(autoUnlock && result[i - 1] && prevDone);
  });
  return result;
}

/** Team symbols are stored as [{ key, name, video }]; older docs may hold plain strings. */
export function teamSymbols(team) {
  return (team?.symbols || []).map((s) => (typeof s === 'string' ? { key: s, name: s, video: null } : s));
}
