// Gleicht das Gerät mit dem Server ab. "sende(aenderungen, seit)" ist der einzige Kontakt nach außen.
export function erstelleSync(store, sende, { beiStatus = () => {}, beiNeuem = () => {}, paket = 200 } = {}) {
  let laeuft = null;
  let nochmal = false;

  async function runde() {
    let neues = false;
    do {
      nochmal = false;
      let rest;
      do {
        const offen = store.offene();
        const teil = offen.slice(0, paket);
        rest = offen.length - teil.length;
        const antwort = await sende(teil, store.stand());
        neues = await store.uebernimm(teil, antwort) || neues;
      } while (rest > 0);
    } while (nochmal);
    return neues;
  }

  // Läuft schon ein Abgleich, folgt danach genau ein weiterer.
  return function abgleich() {
    if (laeuft) { nochmal = true; return laeuft; }
    beiStatus('laeuft');
    laeuft = runde().then(
      neues => { laeuft = null; beiStatus('ok'); if (neues) beiNeuem(); return true; },
      fehler => { laeuft = null; beiStatus('fehler', fehler); return false; });
    return laeuft;
  };
}
