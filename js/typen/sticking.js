import { h } from '../dom.js';
import { liesSticking } from '../sticking.js';

const tafel = text => h('div', { class: 'sticking' }, liesSticking(text).map(zeile => h('p', {},
  zeile.map(({ gruppe, mal }) => h('span', { class: 'gruppe-s' },
    h('span', {}, [...gruppe].map(z => h('b', { class: z.toUpperCase() === 'R' ? 'r' : '' }, z))),
    mal > 1 && h('small', {}, `×${mal}`))))));

export const sticking = {
  felder(inhalt) {
    const vorschau = h('div', { class: 'vorschau' });
    const zeige = () => vorschau.replaceChildren(tafel(eingabe.value));
    const eingabe = h('textarea', {
      name: 'sticking', rows: 5, maxlength: 2000, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false',
      placeholder: 'RLRL ×4 · RRLL ×4', oninput: zeige,
    }, inhalt.text ?? '');
    zeige();
    return [h('label', { class: 'feld' }, 'Sticking, eine Zeile pro Abschnitt', eingabe), vorschau];
  },
  lies(form) {
    const text = form.elements.sticking.value.trim();
    if (!liesSticking(text).length) throw new Error('Gib ein Sticking ein, z. B. RLRL ×4.');
    return { text };
  },
  zeige: uebung => ({ el: tafel(uebung.inhalt.text) }),
};
