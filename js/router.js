export const ROUTES = ['ueben', 'uebungen', 'kalender', 'einstellungen'];

// "#uebungen/abc" → { name: 'uebungen', param: 'abc' }. Unbekanntes führt zu "ueben".
export function parseRoute(hash) {
  const [name, param] = String(hash ?? '').replace(/^#/, '').split('/');
  if (!ROUTES.includes(name)) return { name: 'ueben', param: null };
  return { name, param: param || null };
}
