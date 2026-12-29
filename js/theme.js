export const THEMES = [
  { id: 'messing', name: 'Messing', bar: '#2B2D31' },
  { id: 'mint', name: 'Mint', bar: '#2B2D31' },
  { id: 'signalrot', name: 'Signalrot', bar: '#2B2D31' },
  { id: 'hell', name: 'Hell', bar: '#F6F5F2' },
];
export const DEFAULT_THEME = 'messing';

export const validTheme = id => (THEMES.some(t => t.id === id) ? id : DEFAULT_THEME);

export function applyTheme(id, { save = true } = {}) {
  const theme = THEMES.find(t => t.id === validTheme(id));
  document.documentElement.dataset.theme = theme.id;
  document.querySelector('meta[name="theme-color"]').content = theme.bar;
  if (save) try { localStorage.setItem('pocket.theme', theme.id); } catch { /* gilt dann nur bis zum Schließen */ }
}
