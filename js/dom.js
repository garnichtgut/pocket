// Kleiner Helfer zum Bauen von Elementen. Text wird nie als HTML gelesen.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else if (value === true) el.setAttribute(key, '');
    else el.setAttribute(key, value);
  }
  el.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
  return el;
}

// Symbol aus einem festen SVG-Pfad (nie aus Nutzereingaben).
export function symbol(pfad) {
  const huelle = h('span', { class: 'symbol' });
  huelle.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${pfad}"/></svg>`;
  return huelle;
}
