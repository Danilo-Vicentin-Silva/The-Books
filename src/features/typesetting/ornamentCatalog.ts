export type OrnamentCategory = 'divisores' | 'fleuroes' | 'cantos' | 'marcas'

export interface EditorialOrnament {
  id: string
  name: string
  category: OrnamentCategory
  tags: string[]
  viewBox: string
  svgInner: string
}

export const ORNAMENT_CATEGORIES: ReadonlyArray<{
  id: OrnamentCategory | 'todos'
  label: string
}> = [
  { id: 'todos', label: 'Tudo' },
  { id: 'divisores', label: 'Divisores & quebras' },
  { id: 'fleuroes', label: 'Fleurões & vinhetas' },
  { id: 'cantos', label: 'Cantos & molduras' },
  { id: 'marcas', label: 'Marcas & sinais' },
]

export const ORNAMENT_CATALOG: ReadonlyArray<EditorialOrnament> = [
  /* Divisores & quebras (8) */
  {
    id: 'div-filigree',
    name: 'Filigrana Clássica',
    category: 'divisores',
    tags: ['filete', 'divisor', 'classico', 'losango'],
    viewBox: '0 0 220 28',
    svgInner:
      '<path d="M8 14 H86 M134 14 H212" stroke="currentColor" stroke-width="1.2" opacity=".75"/>' +
      '<path d="M24 18 H84 M136 18 H196" stroke="currentColor" stroke-width=".6" opacity=".4"/>' +
      '<path d="M98 14 Q104 4 110 14 Q116 4 122 14 Q116 24 110 14 Q104 24 98 14 Z" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
      '<circle cx="110" cy="14" r="2.6" fill="currentColor"/>' +
      '<circle cx="88" cy="14" r="1.5" fill="currentColor"/><circle cx="132" cy="14" r="1.5" fill="currentColor"/>',
  },
  {
    id: 'div-sword',
    name: 'Espada do Reino',
    category: 'divisores',
    tags: ['espada', 'fantasia', 'arma', 'divisor'],
    viewBox: '0 0 220 30',
    svgInner:
      '<path d="M12 15 H166 L198 15 L166 19 L12 15 Z" fill="currentColor" opacity=".82"/>' +
      '<path d="M12 15 L44 11 L170 15" fill="none" stroke="currentColor" stroke-width="1"/>' +
      '<rect x="64" y="6" width="4" height="18" rx="1" fill="currentColor"/>' +
      '<path d="M58 10 Q66 15 58 20 M74 10 Q66 15 74 20" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
      '<circle cx="28" cy="15" r="4" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
      '<circle cx="28" cy="15" r="1.6" fill="currentColor"/>',
  },
  {
    id: 'div-floral-bar',
    name: 'Barra Floral',
    category: 'divisores',
    tags: ['floral', 'folha', 'romance', 'divisor', 'arabesco'],
    viewBox: '0 0 220 30',
    svgInner:
      '<path d="M10 15 Q38 4 66 15 Q92 24 110 15 Q128 24 154 15 Q182 4 210 15" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
      '<path d="M10 15 Q38 26 66 15 M154 15 Q182 26 210 15" fill="none" stroke="currentColor" stroke-width=".9" opacity=".6"/>' +
      '<path d="M110 15 Q103 6 110 2 Q117 6 110 15 Z" fill="currentColor"/>' +
      '<path d="M110 15 Q104 22 110 28 Q116 22 110 15 Z" fill="currentColor" opacity=".7"/>' +
      '<circle cx="66" cy="15" r="2.2" fill="currentColor"/><circle cx="154" cy="15" r="2.2" fill="currentColor"/>',
  },
  {
    id: 'div-moon-phases',
    name: 'Fases da Lua',
    category: 'divisores',
    tags: ['lua', 'noite', 'mistico', 'estrelas', 'divisor'],
    viewBox: '0 0 220 30',
    svgInner:
      '<line x1="12" y1="15" x2="54" y2="15" stroke="currentColor" stroke-width=".9" opacity=".5"/>' +
      '<line x1="166" y1="15" x2="208" y2="15" stroke="currentColor" stroke-width=".9" opacity=".5"/>' +
      '<circle cx="70" cy="15" r="6" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
      '<path d="M70 9 A6 6 0 0 1 70 21 A3.5 6 0 0 0 70 9 Z" fill="currentColor"/>' +
      '<circle cx="90" cy="15" r="6.5" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
      '<path d="M90 8.5 A6.5 6.5 0 0 0 90 21.5 Z" fill="currentColor"/>' +
      '<circle cx="110" cy="15" r="7.5" fill="currentColor"/>' +
      '<circle cx="130" cy="15" r="6.5" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
      '<path d="M130 8.5 A6.5 6.5 0 0 1 130 21.5 Z" fill="currentColor"/>' +
      '<circle cx="150" cy="15" r="6" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
      '<path d="M150 9 A6 6 0 0 0 150 21 A3.5 6 0 0 1 150 9 Z" fill="currentColor"/>',
  },
  {
    id: 'div-diamond-chain',
    name: 'Corrente de Losangos',
    category: 'divisores',
    tags: ['losango', 'geometrico', 'filete', 'minimal'],
    viewBox: '0 0 220 26',
    svgInner:
      '<line x1="16" y1="13" x2="72" y2="13" stroke="currentColor" stroke-width="1"/>' +
      '<line x1="148" y1="13" x2="204" y2="13" stroke="currentColor" stroke-width="1"/>' +
      '<polygon points="86,13 92,8 98,13 92,18" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
      '<polygon points="101,13 110,5 119,13 110,21" fill="currentColor"/>' +
      '<polygon points="122,13 128,8 134,13 128,18" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  },
  {
    id: 'div-minimal-dot',
    name: 'Filete Minimal',
    category: 'divisores',
    tags: ['minimal', 'linha', 'moderno', 'filete'],
    viewBox: '0 0 220 20',
    svgInner:
      '<line x1="48" y1="10" x2="98" y2="10" stroke="currentColor" stroke-width="1.4"/>' +
      '<circle cx="110" cy="10" r="2.5" fill="currentColor"/>' +
      '<line x1="122" y1="10" x2="172" y2="10" stroke="currentColor" stroke-width="1.4"/>',
  },
  {
    id: 'div-wave',
    name: 'Ondas do Mar',
    category: 'divisores',
    tags: ['mar', 'onda', 'agua', 'divisor'],
    viewBox: '0 0 220 26',
    svgInner:
      '<path d="M16 14 Q34 4 52 14 T88 14 T124 14 T160 14 T204 14" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
      '<path d="M36 18 Q54 9 72 18 T108 18 T144 18 T184 18" fill="none" stroke="currentColor" stroke-width=".9" opacity=".55"/>',
  },
  {
    id: 'div-knot',
    name: 'Nó Celta',
    category: 'divisores',
    tags: ['celta', 'no', 'fantasia', 'antigo'],
    viewBox: '0 0 220 28',
    svgInner:
      '<line x1="16" y1="14" x2="78" y2="14" stroke="currentColor" stroke-width="1.1"/>' +
      '<line x1="142" y1="14" x2="204" y2="14" stroke="currentColor" stroke-width="1.1"/>' +
      '<ellipse cx="98" cy="14" rx="14" ry="7" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
      '<ellipse cx="122" cy="14" rx="14" ry="7" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
      '<circle cx="110" cy="14" r="3" fill="currentColor"/>',
  },

  /* Fleurões & vinhetas (6) */
  {
    id: 'fl-hourglass',
    name: 'Ampulheta do Tempo',
    category: 'fleuroes',
    tags: ['ampulheta', 'tempo', 'vinheta', 'fleurao'],
    viewBox: '0 0 120 44',
    svgInner:
      '<line x1="8" y1="22" x2="40" y2="22" stroke="currentColor" stroke-width="1" opacity=".6"/>' +
      '<line x1="80" y1="22" x2="112" y2="22" stroke="currentColor" stroke-width="1" opacity=".6"/>' +
      '<path d="M48 6 H72 M48 38 H72" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M51 6 Q51 18 60 22 Q69 18 69 6 M51 38 Q51 26 60 22 Q69 26 69 38" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
      '<path d="M55 12 H65 L60 20 Z" fill="currentColor" opacity=".65"/>' +
      '<path d="M54 36 Q60 30 66 36 Z" fill="currentColor"/>',
  },
  {
    id: 'fl-crest',
    name: 'Brasão Imperial',
    category: 'fleuroes',
    tags: ['brasao', 'escudo', 'coroa', 'fantasia', 'reino'],
    viewBox: '0 0 120 44',
    svgInner:
      '<line x1="6" y1="22" x2="36" y2="22" stroke="currentColor" stroke-width="1" opacity=".6"/>' +
      '<line x1="84" y1="22" x2="114" y2="22" stroke="currentColor" stroke-width="1" opacity=".6"/>' +
      '<path d="M46 8 H74 L71 25 L60 38 L49 25 Z" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
      '<path d="M60 11 V33 M50 20 H70" stroke="currentColor" stroke-width="1.1"/>' +
      '<circle cx="60" cy="20" r="3" fill="currentColor"/>' +
      '<path d="M50 8 L54 3 L60 7 L66 3 L70 8" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  },
  {
    id: 'fl-compass',
    name: 'Rosa dos Ventos',
    category: 'fleuroes',
    tags: ['rosa', 'bussola', 'estrela', 'mapa', 'viagem'],
    viewBox: '0 0 120 44',
    svgInner:
      '<line x1="6" y1="22" x2="36" y2="22" stroke="currentColor" stroke-width=".9" opacity=".55"/>' +
      '<line x1="84" y1="22" x2="114" y2="22" stroke="currentColor" stroke-width=".9" opacity=".55"/>' +
      '<circle cx="60" cy="22" r="14" fill="none" stroke="currentColor" stroke-width="1.1"/>' +
      '<path d="M60 4 L64 18 L78 22 L64 26 L60 40 L56 26 L42 22 L56 18 Z" fill="currentColor"/>' +
      '<path d="M50 12 L60 19 L70 12 L63 22 L70 32 L60 25 L50 32 L57 22 Z" fill="none" stroke="currentColor" stroke-width="1" opacity=".7"/>',
  },
  {
    id: 'fl-aldus',
    name: 'Folha Aldina',
    category: 'fleuroes',
    tags: ['folha', 'aldina', 'coracao', 'classico', 'vinheta'],
    viewBox: '0 0 120 40',
    svgInner:
      '<path d="M60 32 C44 26 42 10 60 8 C78 10 76 26 60 32 Z" fill="currentColor"/>' +
      '<path d="M60 32 Q66 38 74 35" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M18 22 Q32 16 42 22 M78 22 Q88 16 102 22" fill="none" stroke="currentColor" stroke-width="1.1" opacity=".65"/>',
  },
  {
    id: 'fl-fleur',
    name: 'Flor-de-Lis',
    category: 'fleuroes',
    tags: ['flor', 'lis', 'nobre', 'frances', 'vinheta'],
    viewBox: '0 0 120 44',
    svgInner:
      '<path d="M60 4 C54 14 54 22 60 28 C66 22 66 14 60 4 Z" fill="currentColor"/>' +
      '<path d="M60 28 C48 24 44 12 52 14 C56 16 56 22 60 28 Z" fill="currentColor" opacity=".88"/>' +
      '<path d="M60 28 C72 24 76 12 68 14 C64 16 64 22 60 28 Z" fill="currentColor" opacity=".88"/>' +
      '<rect x="46" y="27" width="28" height="3.5" rx="1.5" fill="currentColor"/>' +
      '<path d="M60 30.5 V40 M54 34 L60 39 L66 34" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  },
  {
    id: 'fl-quill',
    name: 'Pena do Escriba',
    category: 'fleuroes',
    tags: ['pena', 'escrita', 'livro', 'autor'],
    viewBox: '0 0 120 44',
    svgInner:
      '<path d="M22 36 Q48 16 96 8 Q78 26 48 30 Z" fill="currentColor" opacity=".86"/>' +
      '<path d="M22 36 L86 11" stroke="currentColor" stroke-width="1.4"/>' +
      '<circle cx="22" cy="36" r="2" fill="currentColor"/>',
  },

  /* Cantos & molduras (5) */
  {
    id: 'cn-baroque',
    name: 'Canto Barroco',
    category: 'cantos',
    tags: ['canto', 'moldura', 'barroco', 'borda'],
    viewBox: '0 0 120 40',
    svgInner:
      '<path d="M10 34 V8 H48 M16 30 V14 H42" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
      '<circle cx="10" cy="8" r="2.5" fill="currentColor"/>' +
      '<path d="M110 34 V8 H72 M104 30 V14 H78" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
      '<circle cx="110" cy="8" r="2.5" fill="currentColor"/>' +
      '<circle cx="60" cy="11" r="2" fill="currentColor" opacity=".7"/>',
  },
  {
    id: 'cn-brackets',
    name: 'Chaves de Arquivo',
    category: 'cantos',
    tags: ['moldura', 'chaves', 'duplo', 'canto'],
    viewBox: '0 0 160 36',
    svgInner:
      '<path d="M14 6 H48 M14 6 V30 M20 12 H42" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
      '<path d="M146 6 H112 M146 6 V30 M140 12 H118" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
      '<polygon points="80,10 86,18 80,26 74,18" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  },
  {
    id: 'cn-laurel',
    name: 'Arco de Louros',
    category: 'cantos',
    tags: ['louros', 'moldura', 'romance', 'coroa'],
    viewBox: '0 0 140 42',
    svgInner:
      '<path d="M24 34 Q18 14 48 10 M116 34 Q122 14 92 10" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
      '<path d="M22 24 L29 22 M25 17 L32 16 M33 12 L39 13 M118 24 L111 22 M115 17 L108 16 M107 12 L101 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="70" cy="12" r="3.5" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
      '<circle cx="70" cy="12" r="1.3" fill="currentColor"/>',
  },
  {
    id: 'cn-ribbon',
    name: 'Fita Editorial',
    category: 'cantos',
    tags: ['fita', 'banner', 'moldura', 'titulo'],
    viewBox: '0 0 180 34',
    svgInner:
      '<path d="M20 8 H160 V26 H20 Z" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
      '<path d="M20 12 L8 12 L14 19 L8 26 L20 26 M160 12 L172 12 L166 19 L172 26 L160 26" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
      '<line x1="32" y1="17" x2="148" y2="17" stroke="currentColor" stroke-width=".8" opacity=".45"/>',
  },
  {
    id: 'cn-double-rule',
    name: 'Cantoneira Dupla',
    category: 'cantos',
    tags: ['cantoneira', 'borda', 'canto', 'simples'],
    viewBox: '0 0 160 30',
    svgInner:
      '<path d="M12 24 V6 H148 V24" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
      '<path d="M18 22 V10 H142 V22" fill="none" stroke="currentColor" stroke-width=".8" opacity=".6"/>',
  },

  /* Marcas & sinais (5) */
  {
    id: 'mk-asterism',
    name: 'Asterismo Clássico',
    category: 'marcas',
    tags: ['asterismo', 'quebra', 'cena', 'tres'],
    viewBox: '0 0 100 34',
    svgInner:
      '<text x="50" y="16" text-anchor="middle" font-size="14" fill="currentColor" font-family="serif">*</text>' +
      '<text x="38" y="29" text-anchor="middle" font-size="14" fill="currentColor" font-family="serif">*</text>' +
      '<text x="62" y="29" text-anchor="middle" font-size="14" fill="currentColor" font-family="serif">*</text>',
  },
  {
    id: 'mk-stars',
    name: 'Três Estrelas',
    category: 'marcas',
    tags: ['estrelas', 'cena', 'quebra', 'noite'],
    viewBox: '0 0 140 28',
    svgInner:
      '<path d="M36 14 L38 19 L43 20 L38 21 L36 26 L34 21 L29 20 L34 19 Z" fill="currentColor" opacity=".75"/>' +
      '<path d="M70 4 L73 12 L81 14 L73 16 L70 24 L67 16 L59 14 L67 12 Z" fill="currentColor"/>' +
      '<path d="M104 14 L106 19 L111 20 L106 21 L104 26 L102 21 L97 20 L102 19 Z" fill="currentColor" opacity=".75"/>',
  },
  {
    id: 'mk-wax-seal',
    name: 'Selo de Cera',
    category: 'marcas',
    tags: ['selo', 'cera', 'carta', 'marca'],
    viewBox: '0 0 100 40',
    svgInner:
      '<circle cx="50" cy="20" r="15" fill="currentColor" opacity=".88"/>' +
      '<circle cx="50" cy="20" r="10.5" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1"/>' +
      '<polygon points="50,12 53,20 50,28 47,20" fill="rgba(255,255,255,.7)"/>',
  },
  {
    id: 'mk-infinity',
    name: 'Laço Infinito',
    category: 'marcas',
    tags: ['infinito', 'eterno', 'sinal', 'marca'],
    viewBox: '0 0 120 30',
    svgInner:
      '<path d="M60 15 C48 3 30 3 30 15 C30 27 48 27 60 15 C72 3 90 3 90 15 C90 27 72 27 60 15 Z" fill="none" stroke="currentColor" stroke-width="2"/>',
  },
  {
    id: 'mk-pilcrow',
    name: 'Sinal Tipográfico (¶)',
    category: 'marcas',
    tags: ['paragrafo', 'marca', 'editorial', 'livro'],
    viewBox: '0 0 100 34',
    svgInner:
      '<line x1="12" y1="17" x2="36" y2="17" stroke="currentColor" stroke-width=".9" opacity=".5"/>' +
      '<line x1="64" y1="17" x2="88" y2="17" stroke="currentColor" stroke-width=".9" opacity=".5"/>' +
      '<text x="50" y="25" text-anchor="middle" font-size="22" fill="currentColor" font-family="Georgia, serif">¶</text>',
  },
]

export function getOrnamentById(id?: string): EditorialOrnament {
  if (id) {
    const found = ORNAMENT_CATALOG.find((item) => item.id === id)
    if (found) return found
  }
  return ORNAMENT_CATALOG[0]
}
