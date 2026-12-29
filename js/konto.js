// Einziger Kontakt zu Supabase. Die Bibliothek lädt erst bei Bedarf, die App startet ohne sie.
import { SUPABASE_KEY, SUPABASE_URL } from './config.js';
import { zugang } from './schluessel.js';

const BIBLIOTHEK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js';
const PRUEFSUMME = 'sha384-FwcSWLQVADltHPNUvAcFYVAWQOxfo21+ooyn1d4/w2k41CctUzs4Fn9o3nO11RE7';
export const SITZUNG = 'pocket.sitzung';
let client = null;

const ladeBibliothek = () => new Promise((resolve, reject) => {
  const script = document.createElement('script');
  Object.assign(script, { src: BIBLIOTHEK, integrity: PRUEFSUMME, crossOrigin: 'anonymous', onload: resolve });
  script.onerror = () => { script.remove(); reject(new Error('Keine Verbindung.')); };
  document.head.append(script);
});

async function verbinde() {
  if (client) return client;
  if (!window.supabase) await ladeBibliothek();
  client ??= window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { storageKey: SITZUNG, detectSessionInUrl: false },
    // Ohne Zeitlimit könnte ein schlechtes Netz den Abgleich für immer blockieren.
    global: { fetch: (url, opt = {}) => fetch(url, { ...opt, signal: opt.signal ?? AbortSignal.timeout(String(url).includes('/storage/') ? 180_000 : 20_000) }) },
  });
  return client;
}

function deute(error) {
  if (error.code === 'invalid_credentials') return new Error('Diesen Schlüssel gibt es nicht. Prüfe, ob er vollständig ist.');
  if (error.status === 429) return new Error('Zu viele Versuche. Warte ein paar Minuten.');
  if (!error.status) return new Error('Keine Verbindung. Prüfe dein Internet und versuch es noch einmal.');
  return new Error(`Das hat nicht geklappt (${error.code ?? error.status}). Versuch es später noch einmal.`);
}

export async function legeKontoAn(schluessel) {
  const { data, error } = await (await verbinde()).auth.signUp(await zugang(schluessel));
  if (error) throw deute(error);
  if (!data.session) throw new Error('Der Server verlangt eine E-Mail-Bestätigung. Sie muss in Supabase ausgeschaltet sein.');
}

export async function meldeAn(schluessel) {
  const { error } = await (await verbinde()).auth.signInWithPassword(await zugang(schluessel));
  if (error) throw deute(error);
}

async function angemeldet(schluessel) {
  const sb = await verbinde();
  if (!(await sb.auth.getSession()).data.session) await meldeAn(schluessel);
  return sb;
}

// Dateien liegen in einem privaten Ordner, der nach der Konto-ID heißt.
export function erstelleFern(schluessel) {
  const mitPfad = async (id, aktion) => {
    const sb = await angemeldet(schluessel());
    const { data: { session } } = await sb.auth.getSession();
    const { data, error } = await aktion(sb.storage.from('dateien'), `${session.user.id}/${id}`);
    if (error) throw error;
    return data;
  };
  return {
    // Schon vorhanden heißt: Ein früherer Versuch kam an, nur die Antwort ging verloren.
    hoch: (id, bytes, typ) => mitPfad(id, (s, pfad) => s.upload(pfad, new Blob([bytes], { type: typ }), { contentType: typ }))
      .catch(e => { if (String(e.statusCode ?? e.status) !== '409' && !/exists/i.test(e.message)) throw e; }),
    runter: id => mitPfad(id, (s, pfad) => s.download(pfad)).then(blob => blob.arrayBuffer()),
    weg: id => mitPfad(id, (s, pfad) => s.remove([pfad])),
  };
}

export const erstelleSende = schluessel => async (aenderungen, seit) => {
  const sb = await angemeldet(schluessel());
  const { data, error } = await sb.rpc('abgleich', { aenderungen, seit });
  if (error) throw new Error(error.message);
  return data;
};
