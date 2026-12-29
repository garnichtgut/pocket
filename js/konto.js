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
    global: { fetch: (url, opt = {}) => fetch(url, { ...opt, signal: opt.signal ?? AbortSignal.timeout(20_000) }) },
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

export const erstelleSende = schluessel => async (aenderungen, seit) => {
  const sb = await verbinde();
  const { data: { session } } = await sb.auth.getSession();
  if (!session) await meldeAn(schluessel());
  const { data, error } = await sb.rpc('abgleich', { aenderungen, seit });
  if (error) throw new Error(error.message);
  return data;
};
