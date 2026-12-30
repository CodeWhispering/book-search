/** Rótulos em português. Códigos de idioma do Open Library seguem o padrão MARC (3 letras). */
export const LANGUAGES = {
  por: 'Português',
  eng: 'Inglês',
  spa: 'Espanhol',
  fre: 'Francês',
  ger: 'Alemão',
  ita: 'Italiano',
  jpn: 'Japonês',
  rus: 'Russo',
  chi: 'Chinês',
  lat: 'Latim',
  dut: 'Holandês',
  swe: 'Sueco',
  pol: 'Polonês',
  ara: 'Árabe',
  kor: 'Coreano',
};

/** Idiomas oferecidos no filtro, na ordem exibida. */
export const LANGUAGE_FILTERS = ['por', 'eng', 'spa', 'fre', 'ger', 'ita', 'jpn'];

export function languageLabel(code) {
  return LANGUAGES[code] ?? code.toUpperCase();
}

/** Até `max` idiomas, com o português primeiro, e "+N" para o restante. */
export function languagesSummary(codes, max = 3) {
  const sorted = [...codes].sort((a, b) => (a === 'por' ? -1 : b === 'por' ? 1 : 0));
  const shown = sorted.slice(0, max).map(languageLabel);
  const rest = sorted.length - shown.length;
  return rest > 0 ? `${shown.join(', ')} +${rest}` : shown.join(', ');
}

export const EBOOK_LABELS = {
  public: 'Leitura gratuita',
  borrowable: 'Empréstimo digital',
  printdisabled: 'Acessibilidade',
  no_ebook: '',
};

export function plural(n, one, many) {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;
}

/** "Machado de Assis (1839–1908)" */
export function lifeSpan(author) {
  const b = /(\d{4})/.exec(author.birth ?? '')?.[1];
  const d = /(\d{4})/.exec(author.death ?? '')?.[1];
  if (!b && !d) return '';
  return `${b ?? '?'}–${d ?? ''}`;
}
