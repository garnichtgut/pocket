import { h } from '../dom.js';

let pdfjs = null;
async function ladePdfjs() {
  if (!pdfjs) {
    pdfjs = await import('../../vendor/pdfjs/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('../../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  }
  return pdfjs;
}

function betrachter(dateiId, ablage) {
  const el = h('div', { class: 'datei' }, h('p', { class: 'muted' }, 'Datei lädt …'));
  let beendet = false;
  const aufraeumen = [];

  async function zeigePdf(bytes) {
    const lib = await ladePdfjs();
    const aufgabe = lib.getDocument({ data: new Uint8Array(bytes.slice(0)), isEvalSupported: false });
    aufraeumen.push(() => aufgabe.destroy());
    const pdf = await aufgabe.promise;
    if (beendet) return;
    // Seiten erst zeichnen, wenn sie in die Nähe kommen: Auch lange Noten bleiben schnell.
    const sicht = new IntersectionObserver(eintraege => {
      for (const e of eintraege) if (e.isIntersecting) { sicht.unobserve(e.target); zeichne(e.target).catch(err => { if (!beendet) console.warn(err); }); }
    }, { root: el, rootMargin: '800px' });
    aufraeumen.push(() => sicht.disconnect());
    async function zeichne(canvas) {
      const seite = await pdf.getPage(Number(canvas.dataset.seite));
      const breite = canvas.clientWidth * Math.min(2, Math.max(1.5, devicePixelRatio || 1));
      const viewport = seite.getViewport({ scale: breite / seite.getViewport({ scale: 1 }).width });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.aspectRatio = 'auto';
      await seite.render({ canvas, viewport }).promise;
      canvas.dataset.fertig = '1';
    }
    const erste = (await pdf.getPage(1)).getViewport({ scale: 1 });
    if (beendet) return;
    const seiten = Array.from({ length: pdf.numPages }, (_, i) => h('canvas', {
      'data-seite': i + 1, role: 'img', 'aria-label': `Seite ${i + 1} von ${pdf.numPages}`, style: `aspect-ratio: ${erste.width} / ${erste.height}`,
    }));
    el.replaceChildren(...seiten);
    seiten.forEach(s => sicht.observe(s));
  }
  function zeigeBild(bytes, typ) {
    const url = URL.createObjectURL(new Blob([bytes], { type: typ }));
    aufraeumen.push(() => URL.revokeObjectURL(url));
    return new Promise((resolve, reject) => {
      const img = h('img', { alt: '', onload: resolve, onerror: () => reject(new Error('kaputt')) });
      img.src = url;
      el.replaceChildren(img);
    });
  }
  async function starte() {
    el.replaceChildren(h('p', { class: 'muted' }, 'Datei lädt …'));
    let datei;
    try { datei = await ablage.hole(dateiId); } catch {
      return melde('Die Datei ist noch nicht auf diesem Gerät. Prüfe dein Internet. Wenn du sie gerade erst hinzugefügt hast, öffne pocket kurz auf dem anderen Gerät.');
    }
    if (beendet) return;
    try { await (datei.typ === 'application/pdf' ? zeigePdf(datei.bytes) : zeigeBild(datei.bytes, datei.typ)); } catch (err) {
      console.warn(err);
      if (!beendet) melde(err.name === 'PasswordException' ? 'Dieses PDF ist mit einem Passwort geschützt.' : 'Diese Datei lässt sich nicht anzeigen.');
    }
  }
  function melde(text) {
    if (beendet) return;
    el.replaceChildren(h('p', { class: 'muted', role: 'status' }, text), h('button', { type: 'button', class: 'btn klein', onclick: starte }, 'Noch einmal versuchen'));
  }
  starte();
  return { el, ende() { beendet = true; for (const f of aufraeumen) Promise.resolve(f()).catch(() => {}); } };
}

export const datei = {
  felder: inhalt => {
    const name = h('small', {}, inhalt.name ? `Aktuell: ${inhalt.name}` : 'Höchstens 20 MB');
    return [h('label', { class: 'feld' }, 'Bild oder PDF',
      h('input', { name: 'datei', type: 'file', accept: 'application/pdf,image/jpeg,image/png,image/webp,image/gif' }), name)];
  },
  async lies(form, alt, ablage) {
    const gewaehlt = form.elements.datei.files[0];
    if (!gewaehlt) {
      if (alt.dateiId) return alt;
      throw new Error('Wähle ein Bild oder PDF aus.');
    }
    if (gewaehlt.size > 200 * 1024 * 1024) throw new Error('Die Datei ist zu groß. Höchstens 20 MB gehen.');
    return { dateiId: await ablage.nimmAuf(await gewaehlt.arrayBuffer()), name: gewaehlt.name.slice(0, 200) };
  },
  zeige: (uebung, ablage) => betrachter(uebung.inhalt.dateiId, ablage),
};
