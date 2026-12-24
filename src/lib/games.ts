export type GameSlug =
  | 'turbo-kart'
  | 'island-quest'
  | 'memory-flip'
  | 'tic-tac-toe'
  | 'match-puzzle'
  | 'sky-jumper'
  | 'rooftop-runner'
  | 'connect-4';

export interface MiniGame {
  slug: GameSlug;
  title: string;
  hindiTitle: string;
  category: 'Racing' | 'Adventure' | 'Puzzle' | 'Classic' | 'Arcade' | 'Board';
  hindiCategory: string;
  description: string;
  controls: string;
}

export const POPULAR_GAMES: MiniGame[] = [
  {
    slug: 'turbo-kart',
    title: 'Turbo Kart',
    hindiTitle: 'टर्बो कार्ट रेस',
    category: 'Racing',
    hindiCategory: 'रेसिंग',
    description: 'तेज़ रफ़्तार हाईवे पर बाधाओं से बचें, गोल्ड कॉइन इकट्ठा करें और हाई स्कोर बनाएँ।',
    controls: '← / → या टैप बटन से लेन बदलें',
  },
  {
    slug: 'island-quest',
    title: 'Island Quest',
    hindiTitle: 'आइलैंड क्वेस्ट',
    category: 'Adventure',
    hindiCategory: 'एडवेंचर',
    description: 'ट्रॉपिकल द्वीप के प्लेटफॉर्म पर उछलें, सितारे व फल पकड़ें और लेवल पूरा करें।',
    controls: '← / → से चलें, Space / ▲ से कूदें',
  },
  {
    slug: 'memory-flip',
    title: 'Memory Flip',
    hindiTitle: 'मेमोरी फ्लिप',
    category: 'Puzzle',
    hindiCategory: 'पज़ल',
    description: 'एक जैसी जोड़ियाँ ढूँढकर सबसे कम चालों और समय में पूरा बोर्ड साफ करें।',
    controls: 'कार्ड पर टैप/क्लिक करें',
  },
  {
    slug: 'tic-tac-toe',
    title: 'Tic-Tac-Toe XO',
    hindiTitle: 'टिक-टैक-टो XO',
    category: 'Classic',
    hindiCategory: 'क्लासिक',
    description: 'स्मार्ट AI या अपने दोस्त के साथ 2-प्लेयर मुकाबले में X-O की जंग जीतें।',
    controls: 'किसी भी खाली खाने पर टैप करें',
  },
  {
    slug: 'match-puzzle',
    title: 'Match Puzzle',
    hindiTitle: 'मैथ जीनियस पज़ल',
    category: 'Puzzle',
    hindiCategory: 'गणित पज़ल',
    description: 'गलत समीकरण को एक सही अंक/चिह्न बदलकर हल करें और स्ट्रीक बनाएँ।',
    controls: 'सही विकल्प चुनें और Check दबाएँ',
  },
  {
    slug: 'sky-jumper',
    title: 'Sky Jumper',
    hindiTitle: 'स्काई जम्पर',
    category: 'Arcade',
    hindiCategory: 'आर्केड',
    description: 'आसमान के प्लेटफॉर्म्स पर ऊपर चढ़ें, गोल्ड कॉइन बटोरें और नीचे गिरने से बचें।',
    controls: '← / → या ऑन-स्क्रीन बटन से मूव करें',
  },
  {
    slug: 'rooftop-runner',
    title: 'Rooftop Runner',
    hindiTitle: 'रूफटॉप रनर',
    category: 'Arcade',
    hindiCategory: 'रनर',
    description: 'शहर की छतों पर दौड़ें, बाधाओं व खाली गैप को डबल-जंप से पार करें।',
    controls: 'Space / ↑ या स्क्रीन टैप से कूदें (डबल जंप उपलब्ध)',
  },
  {
    slug: 'connect-4',
    title: 'Connect 4 Dots',
    hindiTitle: 'कनेक्ट 4 डॉट्स',
    category: 'Board',
    hindiCategory: 'बोर्ड',
    description: 'लगातार 4 रंगीन डॉट्स सीधी, आड़ी या तिरछी लाइन में लगाकर AI या दोस्त को हराएँ।',
    controls: 'किसी भी कॉलम पर टैप करके डॉट गिराएँ',
  },
];

export function getGameBySlug(slug: string): MiniGame | undefined {
  return POPULAR_GAMES.find((g) => g.slug === slug);
}
