// Läuft vor dem ersten Zeichnen, damit beim Start nicht kurz das falsche Theme aufblitzt.
try {
  const t = localStorage.getItem('pocket.theme');
  if (['messing', 'mint', 'signalrot', 'hell'].includes(t)) document.documentElement.dataset.theme = t;
} catch { /* Speicher gesperrt: Standard-Theme bleibt */ }
