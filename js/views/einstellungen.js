import { h } from '../dom.js';
import { THEMES, applyTheme } from '../theme.js';

export function einstellungen() {
  const current = document.documentElement.dataset.theme;
  return [
    h('h1', {}, 'Einstellungen'),
    h('fieldset', { class: 'themes' },
      h('legend', {}, 'Aussehen'),
      THEMES.map(t => h('label', { class: 'theme', 'data-theme': t.id },
        h('input', { type: 'radio', name: 'theme', value: t.id, checked: t.id === current, onchange: () => applyTheme(t.id) }),
        h('span', { class: 'swatch' }),
        t.name))),
  ];
}
