// Liest Stickings aus Text und fasst Wiederholungen zusammen. Ohne DOM.
const MAX_MAL = 64;

function teile(wort) {
  return wort.length <= 4 ? [wort] : wort.match(/.{1,4}/g);
}

// "RLRL RLRL RRLL" oder "RLRL ×2 · RRLL" → [{ gruppe: 'RLRL', mal: 2 }, { gruppe: 'RRLL', mal: 1 }]
export function liesZeile(zeile) {
  const woerter = zeile.replace(/[·|,;]/g, ' ').replace(/[×*]\s*(?=\d)/g, ' ×').replace(/\bx(?=\d)/gi, '×')
    .trim().split(/\s+/).filter(Boolean);
  const folge = [];
  let einzelne = '';
  const spuele = () => { for (const g of einzelne ? teile(einzelne) : []) folge.push({ gruppe: g, mal: 1 }); einzelne = ''; };
  for (const wort of woerter) {
    const mal = /^×(\d+)$/.exec(wort);
    if (mal) {
      spuele();
      if (folge.length) folge.at(-1).mal *= Math.min(MAX_MAL, Math.max(1, Number(mal[1])));
    } else if (wort.length === 1) {
      einzelne += wort; // "R L R L" einzeln geschrieben: je vier gehören zusammen
    } else {
      spuele();
      for (const g of teile(wort)) folge.push({ gruppe: g, mal: 1 });
    }
  }
  spuele();
  const kompakt = [];
  for (const g of folge) {
    if (kompakt.at(-1)?.gruppe === g.gruppe) kompakt.at(-1).mal += g.mal;
    else kompakt.push(g);
  }
  return kompakt;
}

export const liesSticking = text => String(text ?? '').split('\n').map(liesZeile).filter(z => z.length);
