// Alt innholdet i spillene. Lag, oppgaver og påstander kan også endres på /vert
// mens spillet går. Det som står her er utgangspunktet for et nytt spill.

export const HOST = 'Thomas';

export const TEAMS = [
  { id: 'a', name: 'Lag 1', people: ['Chris', 'Ruben', 'Erlend', 'Elijah', 'Stian'] },
  { id: 'b', name: 'Lag 2', people: ['Henrik', 'Adrian', 'Markus', 'Fisken', 'Radushan', 'Nehemia'] },
  { id: 'c', name: 'Lag 3', people: ['Daria', 'Ahmed', 'Kristian', 'Håvard', 'Preben', '(Thomas)'] },
];

// «title» leses etter «Send frem den som …»
export const TASKS = [
  {
    title: 'har best pokerfjes',
    text: 'Alle tre får hvert sitt glass. To inneholder vann, ett inneholder vodka. Alle drikker samtidig, og lagene skal gjette hvem som fikk vodka.',
  },
  {
    title: 'har best reaksjonsevne',
    text: 'Sett en plastkopp mellom deltakerne. Programlederen roper «hode, skuldre, knær, ører» i tilfeldig rekkefølge. Når han roper «KOPP», gjelder det å gripe koppen først. Best av fem.',
  },
  {
    title: 'er mest selvsikker',
    text: 'Deltakerne overbyr hverandre på hvor mange de klarer på 30 sekunder. «Jeg klarer å nevne 10 land.» «Jeg klarer 15.» «Jeg klarer 20.» Den som byr høyest, må bevise det.',
  },
];
export const BID_TASK = 2; // oppgaven med bud: 3 poeng hvis det går, ellers 2 til hver av de andre

export const STATEMENTS = [
  { text: 'Hvem i rommet har sovnet på badet her med fotmatte oppå hodet?', answer: 'Preben' },
  { text: 'Hvem i rommet er bedre kjent som «Chuggekongen»?', answer: 'Håvard' },
  { text: 'Hvem i rommet møter alltid opp med kun 3 pils, og ender med å drikke 6?', answer: 'Henrik' },
  { text: 'Hvem har skåret mål som keeper for Fyllingsdalen?', answer: 'Markus' },
  { text: 'Hvem i rommet snakker mest og høyest?', answer: 'Stian' },
  { text: 'Hvem måtte slutte med å stå i mål på grunn av for mange hjernerystelser?', answer: 'Erlend' },
];

// kind: sound = verten spiller en lyd, sample = halve poeng for artist og tittel,
// question = vanlig spørsmål, majority = rommet stemmer over A eller B.
export const CATEGORIES = [
  {
    id: 'lyd', name: 'Gjett lyden', kind: 'sound',
    clues: [
      { value: 1, play: 'Introduksjonslyden før en film eller serie', answer: 'Netflix' },
      { value: 2, play: 'Lyden av mottatt betaling', answer: 'Vipps' },
      { value: 3, play: 'Ringelyden når noen ringer deg', answer: 'Skype' },
      { value: 4, play: 'Lyden på slutten av PC-reklamer', answer: 'Intel' },
      { value: 5, play: 'Lyden når du kobler noe til PC-en', answer: 'Windows' },
    ],
  },
  {
    id: 'sample', name: 'Hvem samplet denne?', kind: 'sample',
    clues: [
      { value: 1, play: 'ABBA – Gimme! Gimme! Gimme!', answer: 'Madonna – Hung Up' },
      { value: 2, play: 'Dire Straits – Money for Nothing', answer: 'Justice, Tame Impala, SZA & King Gizzard & The Lizard Wizard – Flower in a Hurricane' },
      { value: 3, play: 'Etta James – Something’s Got a Hold on Me', answer: 'Avicii – Levels' },
      { value: 4, play: 'Fergie feat. Ludacris – Glamorous', answer: 'Jack Harlow – First Class' },
      { value: 5, play: 'a-ha – Take On Me', answer: 'Pitbull feat. Christina Aguilera – Feel This Moment' },
    ],
  },
  {
    id: 'aar', name: 'Hvilket år?', kind: 'question',
    clues: [
      { value: 1, text: 'Hvilket år stengte Norge ned på grunn av koronapandemien?', answer: '2020' },
      { value: 2, text: 'Hvilket år ble Pokémon GO lansert og alle plutselig begynte å gå tur?', answer: '2016' },
      { value: 3, text: 'Hvilket år vant Norge Eurovision med Alexander Rybak og Fairytale?', answer: '2009' },
      { value: 4, text: 'Hvilket år ble Fortnite Battle Royale lansert, Despacito tok over verden og Norge hadde stortingsvalg?', answer: '2017' },
      { value: 5, text: 'Hvilket år kranglet hele internett om en kjole var hvit og gull eller blå og svart, og Justin Bieber stormet av scenen i Oslo etter én sang?', answer: '2015' },
    ],
  },
  {
    id: 'flertall', name: 'Hva velger flertallet?', kind: 'majority',
    clues: [
      { value: 1, a: 'Aldri mer alkohol', b: 'Aldri mer takeaway' },
      { value: 2, a: 'Alltid være 30 minutter for tidlig', b: 'Alltid være 10 minutter for sen' },
      { value: 3, a: 'La foreldrene se hele søkehistorikken din', b: 'La alle i rommet lese de siste 50 meldingene dine' },
      { value: 4, a: 'Vite når du skal dø', b: 'Vite hvordan du skal dø' },
      { value: 5, a: 'Få 5 millioner kroner, men personen du misliker mest får 20 millioner', b: 'Ingen av dere får noe' },
    ],
  },
  {
    id: 'film', name: 'Dårlig forklart', kind: 'question',
    clues: [
      { value: 1, text: 'En rik jente lar en fattig gutt fryse i hjel etter en kort ferie sammen.', answer: 'Titanic' },
      { value: 2, text: 'En lærer med økonomiske problemer starter en bedrift sammen med en tidligere elev.', answer: 'Breaking Bad' },
      { value: 3, text: 'Tre menn våkner etter en fuktig kveld og må finne igjen en kompis før bryllupet hans.', answer: 'The Hangover' },
      { value: 4, text: 'En tidligere kriminell bryter seg inn i et hus, stjeler et klesplagg og får jobb hos huseieren.', answer: 'Ant-Man' },
      { value: 5, text: 'En bonde forlater barna sine for å dra på jobbreise. Når han endelig kommer tilbake, har datteren blitt pensjonist.', answer: 'Interstellar' },
    ],
  },
];

export const FINAL = {
  category: 'Godt nyttår!',
  text: 'Når klokken slår 00.00 og vi går inn i 2027, hvor mange minutter har det gått siden 1. januar 2000 klokken 00.00?',
  answer: 14201280,
  seconds: 90,
};
export const CLUE_SECONDS = 20;
export const BID_SECONDS = 30;
