import { readFile } from 'node:fs/promises';

export const SCHOOL = 'https://testschool.magister.net';
export const TOKEN = `Bearer x.${Buffer.from(JSON.stringify({ exp: 4102444800 })).toString('base64url')}.y`;

const page = (name) => readFile(new URL(name, import.meta.url), 'utf8');

// Moves the mock's "today", together with ?shift= in the tests.
export const clock = { shift: 0 };
const now = () => new Date(Date.now() + clock.shift);

const day = (offset = 0) => {
  const date = now();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

// On Sundays Study Tools opens on the coming week, so the school days start a day later then.
const schoolDay = (offset) => day(offset + (now().getDay() === 0 ? 1 : 0));

const lesson = (id, offset, hour, vak, extra = {}) => ({
  Id: id, Start: new Date(`${schoolDay(offset)}T${String(hour).padStart(2, '0')}:00`).toISOString(),
  Einde: new Date(`${schoolDay(offset)}T${String(hour).padStart(2, '0')}:50`).toISOString(), LesuurVan: hour - 7, LesuurTotMet: hour - 7,
  Lokatie: `B${hour}`, Lokalen: [{ Naam: `B${hour}` }], Omschrijving: `${vak} - abc`, Vakken: [{ Naam: vak }], Docenten: [{ Naam: 'A. Docent', Docentcode: 'ADO' }],
  Status: 1, Type: 13, InfoType: 0, Inhoud: null, Opmerking: null, Afgerond: false, ...extra
});

const EVENTS = () => [
  lesson(1, 0, 9, 'wiskunde B', { InfoType: 1, Inhoud: '<p>Maak opgave 12</p>' }),
  lesson(2, 0, 10, 'Nederlandse taal', { Status: 5 }),
  lesson(3, 0, 23, 'natuurkunde'),
  lesson(4, 1, 9, 'scheikunde', { InfoType: 2, Inhoud: '<p>SO hoofdstuk 3</p>' })
];

const schoolYear = () => now().getFullYear() - (now().getMonth() < 7 ? 1 : 0);
const YEAR = () => ({ id: 77, begin: `${schoolYear()}-08-01`, einde: `${schoolYear() + 1}-07-31`, studie: { code: 'V5', omschrijving: 'vwo 5' }, lesperiode: { code: '2627' }, groep: { code: 'V5A', omschrijving: 'V5A' }, isHoofdAanmelding: true });

const grade = (id, column, subject, value, weight) => ({
  CijferId: id, CijferStr: value, IsVoldoende: Number(value.replace(',', '.')) >= 5.5, DatumIngevoerd: `${day(-id)}T10:00:00.0000000Z`,
  Vak: { Id: subject.length, Afkorting: subject.slice(0, 4), Omschrijving: subject, Volgnr: subject.length },
  CijferKolom: { Id: column, KolomNaam: `SO${column}`, KolomNummer: String(column), KolomVolgNummer: String(column), KolomKop: 'SO', KolomOmschrijving: `Toets ${column}`, KolomSoort: 1, IsHerkansingKolom: false, IsDocentKolom: false, IsTeltMee: true },
  CijferPeriode: { Id: 1, Naam: 'P1', VolgNummer: 1 }, TeltMee: true, Inhalen: false, Vrijstelling: false, weight
});

const GRADES = () => [grade(1, 1, 'wiskunde B', '7,4'), grade(2, 2, 'wiskunde B', '4,9'), grade(3, 3, 'Nederlandse taal', '6,1'), grade(4, 4, 'natuurkunde', '8,8')];

const API = [
  [/^\/api\/account/, () => ({ UuId: 'uuid-1', Persoon: { Id: 12345, Roepnaam: 'Sam', Geboortedatum: '2009-02-02T00:00:00Z' }, Groep: [{ Privileges: ['Cijfers', 'Agenda', 'Berichten', 'Activiteiten', 'Leerling', 'Studiewijzers', 'EloOpdracht', 'Absenties', 'Logboeken', 'Afspraken'].map((Naam) => ({ Naam, AccessType: ['Read'] })) }] })],
  [/\/afspraken\?/, () => ({ Items: EVENTS() })],
  [/\/cijfers\/laatste/, () => ({ items: [{ omschrijving: 'Hoofdstuk 3', ingevoerdOp: `${day(-1)}T09:00:00Z`, vak: { code: 'wisb', omschrijving: 'wiskunde B' }, waarde: '7,4', weegfactor: 2, isVoldoende: true }] })],
  [/\/opdrachten/, () => ({ Items: [{ Titel: 'Boekverslag', Vak: 'ne', InleverenVoor: `${day(3)}T12:00:00Z`, Omschrijving: 'Lever in' }] })],
  [/\/berichten/, () => ({ items: [{ onderwerp: 'Ouderavond', afzender: { naam: 'Mentor' }, verzondenOp: `${day(-1)}T09:00:00Z` }] })],
  [/\/activiteiten/, () => ({ Items: [] })],
  [/\/logboeken\/count/, () => ({ count: 0 })],
  [/\/absenties/, () => ({ Items: [{ AfspraakId: 3, Omschrijving: 'Te laat', Geoorloofd: false, Afspraak: { LesuurVan: 2, LesuurTotMet: 2 } }] })],
  [/\/aanmeldingen\?begin/, () => ({ items: [YEAR()] })],
  [/\/cijfers\/cijferoverzichtvooraanmelding/, () => ({ Items: GRADES() })],
  [/\/extracijferkolominfo\/(\d+)/, ([, id]) => ({ KolomNaam: `SO${id}`, KolomNummer: id, KolomOmschrijving: `Toets ${id}`, Weging: Number(id), WerkInformatieOmschrijving: `Toets ${id}`, KolomSoort: 1, TeltMee: true })],
  [/\/gerelateerdekolommen\//, () => ({ Items: [] })],
  [/\/examens?$/, () => ({ items: [] })],
  [/\/api\/aanmeldingen\/\d+$/, () => YEAR()],
  [/\/keuzewerktijd\//, () => ({ Items: [] })],
  [/\/studiewijzers\?/, () => ({ Items: [{ Id: 5, Titel: 'Wiskunde B periode 1', VakCodes: ['wisb'], InLeerlingArchief: false, Van: `${day(-30)}T00:00:00Z`, TotEnMet: `${day(60)}T00:00:00Z`, IsZichtbaar: true }] })],
  [/\/studiewijzers\/5$/, () => ({ Id: 5, Titel: 'Wiskunde B periode 1', Onderdelen: { Items: [{ Id: 9, Titel: `Week ${1}`, Omschrijving: '<p>Lees hoofdstuk 1</p>', Volgnummer: 1, Kleur: 1, IsZichtbaar: true, Links: [] }] } })],
  [/\/studiewijzers\/5\/onderdelen\/9/, () => ({ Id: 9, Titel: 'Week 1', Omschrijving: '<p>Lees <b>hoofdstuk 1</b> en maak opgave 3</p>', Bronnen: [{ Id: 31, Naam: 'Uitwerkingen.pdf', Volgnr: 1, ParentId: 0, Grootte: 20480, Links: [{ Href: '/x' }] }] })]
];

export function apiReply(url, headers, log) {
  const path = url.pathname + url.search;
  const cors = { 'access-control-allow-origin': SCHOOL, 'access-control-allow-headers': '*', 'access-control-allow-credentials': 'true' };
  if (url.hostname === 'calendar.magister.net') return { status: 200, headers: cors, contentType: 'application/json', body: '{}' };
  if (!url.pathname.startsWith('/api/')) return null;
  log?.push({ path, authorization: headers.authorization, source: headers['x-request-source'] });
  if (headers.authorization !== TOKEN) return { status: 401, contentType: 'application/json', body: '{}' };
  for (const [pattern, reply] of API) {
    const match = path.match(pattern);
    if (match) return { status: 200, contentType: 'application/json', body: JSON.stringify(reply(match)) };
  }
  return { status: 404, contentType: 'application/json', body: '{}' };
}

export async function pageReply(url) {
  if (url.hostname === 'testschool.magister.net' && url.pathname.startsWith('/magister/')) {
    return { contentType: 'text/html; charset=utf-8', body: (await page('app.html')).replaceAll('__TOKEN__', TOKEN) };
  }
  if (url.hostname === 'accounts.magister.net') return { contentType: 'text/html; charset=utf-8', body: await page('login.html') };
  if (url.hostname === 'login.microsoftonline.com') return { contentType: 'text/html; charset=utf-8', body: await page('microsoft.html') };
  return null;
}
