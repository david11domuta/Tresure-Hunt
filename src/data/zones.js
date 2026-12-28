// Definitions of the 3 zones and 10 tasks of "Break the Snooze".
// (The "Video reclamă" task was removed; old submissions for it stay in Firestore and are ignored.)
// Each task has a brief: icon + headline (question) + intro + rules ("Regulile jocului").
// Task types:
//   upload  – one or more photo/video slots (optionally a story choice or reference photos)
//   memory  – "Memorie fotografică": videos shown on an external screen, teams enter symbol counts
//   cipher  – "Cod numeric": 5 numeric codes per team, each hiding a name
//   alarm   – "Dezarmează alarma": emergency-style alarm, disarmed with a 4-digit code
//   qr      – "Coduri QR": 5 hidden QR codes, progress bar + hints

// Câte un cod QR la fiecare țintă din map.js (codul #n = ținta n).
export const QR_COUNT = 8; // 1–4: codul cu poza, 5–8: codul cu alarma (ținta = n - 4)
export const TARGET_POINTS = 5;
/** Numărul afișat: ținta.1 = alarma, ținta.2 = poza (ex. 2.1, 2.2). */
export const qrLabel = (index) => `${((index - 1) % 4) + 1}.${index > 4 ? 1 : 2}`; // puncte pentru fiecare țintă scanată
export const SYMBOLS_PER_TEAM = 5;
export const CIPHER_WORDS_PER_TEAM = 5;
export const MEMORY_VIDEO_COUNT = 5;
// Videos 1–4 each show one category of objects; video 5 mixes objects from all of them.
export const MEMORY_CATEGORY_COUNT = 4;

// Rolurile din sat. `tasks` = probele pe care le vede rolul.
export const ROLES = {
  navigator: { label: '🧭 Navigator', map: true, tasks: ['obiective'] },
  descifrator: { label: '🔐 Descifrator', tasks: ['obiective'] },
  cautator: { label: '🔳 Scanare QR', tasks: ['obiective'] },
  fotograf: { label: '📷 Fotograf', tasks: ['grup', 'obiective'] },
};

/** Ce vede un membru în sat, după rolul lui. */
export function memberView(team, index) {
  const role = ROLES[team?.roles?.[index]];
  return { label: role?.label, map: !!role?.map, tasks: role?.tasks || [] };
}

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
    name: 'House of Joy',
    short: 'House of Joy',
    icon: '🏠',
    blurb: 'Toate probele se desfășoară în House of Joy.',
    tasks: [
      {
        id: 'memorie',
        type: 'quotes',
        icon: '👂',
        title: 'Ce vezi e real?',
        location: 'Parter',
        headline: 'Recunoști cuvintele adevărate?',
        intro: 'Unele citate sunt din Biblie, dar puțin schimbate. Scrieți varianta corectă.',
        rules: [
          'Citiți cu atenție fiecare citat.',
          'Scrieți sub el varianta corectă.',
          'Dacă citatul este deja corect, scrieți-l la fel.',
          'Dacă nu este din Biblie, scrieți „nu e din Biblie”.',
          'Dacă există și înregistrări audio, scrieți ce ați auzit.',
        ],
        output: 'Câte un răspuns pentru fiecare citat',
      },
      {
        id: 'comic',
        type: 'upload',
        icon: '📸',
        title: 'Comic Page',
        location: 'Sala Mesaj',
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
        location: 'Cabana',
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
        location: 'Etaj',
        headline: 'Poți descifra un mesaj secret folosindu-ți logica și atenția?',
        intro:
          'Fiecare echipă va primi un cod numeric misterios, în spatele căruia se ascunde un cuvânt secret. Misiunea voastră este să descoperiți ce cuvânt reprezintă acel cod.',
        rules: [
          'Veți primi 5 coduri, fiecare ascunzând un cuvânt.',
          'Va trebui să descifrați codul numeric.',
          'După ce descoperiți sistemul de codificare, încercați să identificați cuvântul ascuns.',
          'Introduceți răspunsul final în aplicație.',
        ],
        output: 'Cuvintele descifrate',
      },
    ],
  },
  {
    id: 'bulevard',
    name: 'Curtea',
    short: 'Curte',
    icon: '🌳',
    blurb: 'În curte. Luați lanternele!',
    tasks: [
      {
        id: 'snooze',
        type: 'upload',
        icon: '🔤',
        sequential: true,
        title: 'Găsește ASCULT',
        location: 'Curte',
        headline: 'Cât de atenți sunteți la ce vă înconjoară?',
        intro:
          'Literele cuvântului ASCULT sunt ascunse peste tot în jurul vostru: pe pereți, pe garduri, printre obiecte. Misiunea voastră este să le găsiți pe toate, una câte una.',
        rules: [
          'Trebuie să găsiți literele A, S, C, U, L, T, în această ordine.',
          'Fiecare literă trebuie fotografiată acolo unde ați găsit-o: pe un perete, un gard, un obiect etc.',
          'Următoarea literă se deblochează în aplicație abia după ce ați încărcat-o pe cea curentă.',
          'Fiecare literă trebuie să provină din alt loc.',
          'Litera trebuie să fie clar vizibilă în fotografie.',
        ],
        output: '6 fotografii, câte una pentru fiecare literă',
        slots: ['A', 'S', 'C', 'U', 'L', 'T'].map((l, i) =>
          photo(`l${i + 1}`, `Litera ${l}`, { letter: l, lockedHint: 'Încărcați întâi litera anterioară.' })
        ),
      },
      {
        id: 'glasul',
        type: 'upload',
        icon: '🐑',
        title: 'Glasul Păstorului',
        location: 'Curte',
        headline: 'Mai recunoști glasul bun când toți strigă în jur?',
        intro: '„Oile Mele ascultă glasul Meu” (Ioan 10:27). Un coleg legat la ochi trebuie să ajungă la țintă ascultând un singur glas.',
        rules: [
          'Un membru este legat la ochi.',
          'Un singur coechipier îl ghidează prin voce.',
          'Ceilalți strigă indicații greșite.',
          'Fără atingeri. Alegeți un loc fără trepte și obstacole periculoase.',
          'Filmați traseul și încărcați videoclipul.',
        ],
        output: '1 videoclip',
        slots: [video('video', 'Videoclipul probei')],
      },
      {
        id: 'ceasuri',
        type: 'upload',
        icon: '🔦',
        title: '4 surse de lumină',
        location: 'Curte',
        headline: 'Câte lumini găsiți în întuneric?',
        intro: 'Găsiți și fotografiați 4 surse diferite de lumină.',
        rules: [
          'Cele 4 surse de lumină trebuie să fie diferite între ele.',
          'Fotografiați fiecare sursă astfel încât să fie clar vizibilă.',
          'Cele 4 fotografii trebuie încărcate în aplicație pentru validare.',
        ],
        output: '4 fotografii cu 4 surse diferite de lumină',
        slots: [1, 2, 3, 4].map((n) => photo(`c${n}`, `Lumina ${n}`)),
      },
    ],
  },
  {
    id: 'cetate',
    name: 'Satul',
    short: 'Sat',
    icon: '🏛️',
    blurb: 'Prin sat. Fiecare are rolul lui.',
    tasks: [
      {
        id: 'grup',
        type: 'upload',
        icon: '📷',
        title: 'Ceasul echipei',
        location: 'În sat',
        headline: 'Poate o echipă întreagă să devină un ceas?',
        intro:
          'Fiecare echipă va trebui să formeze, cu propriii membri, forma unui ceas și să se fotografieze în sat.',
        rules: [
          'Folosiți-vă corpurile pentru a forma un ceas: cadranul, limbile, cifrele.',
          'Fotografia trebuie făcută în sat, într-un loc luminat.',
          'În ceas trebuie să apară toți membrii echipei, în afară de fotograf.',
          'Fotografia trebuie încărcată în aplicație pentru validare.',
        ],
        output: '1 fotografie cu echipa, făcută de fotograf',
        slots: [photo('photo', 'Fotografia de grup')],
      },
      {
        id: 'obiective',
        type: 'targets',
        icon: '🎯',
        title: 'Fă ceva cât încă mai e timp',
        location: 'Sat',
        headline: 'Puteți opri alarma și prinde momentul?',
        intro: 'La fiecare țintă sunt două coduri QR: primul pornește o alarmă, al doilea vă arată fotografia de recreat.',
        rules: [
          'Mergeți la ținta de pe harta Navigatorului.',
          'Cel cu rolul Scanare QR scanează codul alarmei (1.1, 2.1 etc.).',
          'Activați alarma și răspundeți la întrebări: fiecare răspuns este o cifră din codul de oprire.',
          'Scanați codul pozei (1.2, 2.2 etc.) ca să primiți fotografia.',
          'Fotograful face fotografia cu echipa, din același unghi. Creativitatea se punctează.',
          'După încărcare apare ținta următoare. Nu mutați codurile QR.',
        ],
        output: '4 alarme oprite și 4 fotografii',
        slots: [1, 2, 3, 4].map((n) => photo(`o${n}`, `Poza de la ținta ${n}`, { referenceIndex: n - 1 })),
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

/** Ordinea în care o echipă parcurge zonele (indici în ZONES). O setează adminul. */
export function teamZoneOrder(team) {
  const order = team?.zoneOrder;
  const valid = Array.isArray(order) && order.length === ZONES.length && ZONES.every((_, i) => order.includes(i));
  return valid ? order : ZONES.map((_, i) => i);
}

/**
 * Zones unlock in the team's order. Result is indexed like ZONES. Step k of the order is open when:
 *   - it is the first step, or organizers opened step k for everyone (config.openZone)
 *     or only for this team (team.openStage), or
 *   - (auto-unlock on) the previous step is open and the team submitted all of its tasks.
 */
export function zoneUnlockState(team, submissions, config = {}) {
  const globalOpen = Math.max(Number(config.openZone) || 0, Number(team?.openStage) || 0);
  const autoUnlock = config.autoUnlock !== false;
  const order = teamZoneOrder(team);
  const result = ZONES.map(() => false);
  order.forEach((zi, step) => {
    if (step === 0 || globalOpen >= step) {
      result[zi] = true;
      return;
    }
    const prev = order[step - 1];
    result[zi] = autoUnlock && result[prev] && ZONES[prev].tasks.every((t) => isDone(submissions[t.id]));
  });
  return result;
}

/** Team symbols are stored as [{ key, name, video }]; older docs may hold plain strings. */
export function teamSymbols(team) {
  return (team?.symbols || []).map((s) => (typeof s === 'string' ? { key: s, name: s, video: null } : s));
}
