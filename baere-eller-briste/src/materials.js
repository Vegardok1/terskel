// Materialene. Tallene er vanlige håndbokverdier for korttidslast. De varierer i virkeligheten, særlig for tre, is og pepperkake.
export const MATERIALER = {
  akryl: { id: 'akryl', navn: 'Akryl', E: 3.1e9, nu: .37, rho: 1190, ft: 70e6, fc: 110e6, Kc: 1.2e6, mu: .4, sprett: .25, farge: '#e9f3f7', klar: 1, orden: 6, sprutt: .5, ujevn: .06, lyd: 'plast', kilde: 'Håndbokverdi for støpt PMMA' },
  glass: { id: 'glass', navn: 'Glass', E: 70e9, nu: .22, rho: 2500, ft: 45e6, fc: 700e6, Kc: .75e6, mu: .35, sprett: .2, farge: '#cfeee4', klar: 1, orden: 5, sprutt: 2.2, ujevn: .03, lyd: 'glass', kilde: 'EN 572, vanlig planglass 45 MPa' },
  pla: { id: 'pla', navn: '3D-print (PLA)', E: 3.3e9, nu: .36, rho: 1240, ft: 45e6, fc: 70e6, Kc: 2.5e6, mu: .4, sprett: .2, farge: '#f2c9a0', klar: .8, orden: 6, sprutt: .2, ujevn: .1, lyd: 'plast', kilde: 'Typisk for tett print som ligger flatt' },
  gran: { id: 'gran', navn: 'Gran', E: 11e9, nu: .35, rho: 450, ft: 40e6, fc: 35e6, Kc: 5e6, mu: .5, sprett: .2, farge: '#e3b777', klar: .55, orden: 5, sprutt: .1, ujevn: .35, lyd: 'tre', kilde: 'Omtrent C24 uten kvist, regnet likt i alle retninger' },
  betong: { id: 'betong', navn: 'Betong', E: 30e9, nu: .2, rho: 2400, ft: 2.9e6, fc: 38e6, Kc: 1.1e6, mu: .6, sprett: .05, farge: '#b9b6ae', klar: .4, orden: 4, sprutt: .3, ujevn: .3, lyd: 'stein', kilde: 'C30/37 uten armering, NS-EN 1992' },
  staal: { id: 'staal', navn: 'Stål', E: 210e9, nu: .3, rho: 7850, ft: 360e6, fc: 360e6, fy: 235e6, duktil: .22, mu: .4, sprett: .2, farge: '#b8c4cf', klar: .5, orden: 5, sprutt: 0, ujevn: .05, lyd: 'metall', kilde: 'S235, flytegrense 235 MPa' },
  is: { id: 'is', navn: 'Is', E: 9e9, nu: .33, rho: 917, ft: 1.4e6, fc: 6e6, Kc: .12e6, mu: .06, sprett: .1, farge: '#bfe4f5', klar: .95, orden: 5, sprutt: 1.2, ujevn: .16, lyd: 'glass', kilde: 'Ferskvannsis ved −10 °C' },
  pepperkake: { id: 'pepperkake', navn: 'Pepperkake', E: .6e9, nu: .3, rho: 650, ft: .9e6, fc: 3e6, Kc: .08e6, mu: .7, sprett: .05, farge: '#b8713a', klar: .35, orden: 4, sprutt: .5, ujevn: .4, lyd: 'kjeks', kilde: 'Anslag fra målinger på tørr kjeks' },
  isopor: { id: 'isopor', navn: 'Isopor', E: 6e6, nu: .1, rho: 20, ft: .25e6, fc: .14e6, Kc: 6e4, mu: .5, sprett: .25, farge: '#f2f5f8', klar: .22, orden: 3, sprutt: .35, ujevn: .06, lyd: 'gran', kilde: 'EPS 100, vanlig hvit isopor på 20 kg/m³' },
  gummi: { id: 'gummi', navn: 'Gummi', E: 4e6, nu: .47, rho: 1080, ft: 12e6, fc: 40e6, Kc: 4e5, mu: 1, sprett: .78, farge: '#e8b45c', klar: 1, orden: 90, sprutt: 0, ujevn: .05, lyd: 'gummi', kilde: 'Klar polyuretan, den som brukes til å vise spenninger i undervisning' },
  spagetti: { id: 'spagetti', navn: 'Spagetti', E: 5e9, nu: .3, rho: 1500, ft: 31e6, fc: 60e6, Kc: 1e6, mu: .4, sprett: .1, farge: '#efc65f', klar: .62, orden: 5, sprutt: .9, ujevn: .1, lyd: 'kjeks', kilde: 'Målinger på tørr pasta: 5 GPa, og 31 MPa i strekk. Trykk og seighet er anslag' },
  // Malt tre til sprellemannen. treg: hvor stive leddene er, målt mot tyngden
  leke: { id: 'leke', navn: 'Sprellemann', skjult: 1, treg: .11, E: 9e9, nu: .35, rho: 620, ft: 1e12, fc: 1e12, Kc: 1e12, mu: .55, sprett: .12, farge: '#c4311f', klar: .05, orden: 1, sprutt: 0, ujevn: .1, lyd: 'tre', kilde: 'Bjørk, og for sterk til å ryke' },
  // Marshmallowen på toppen av tårnet. Vekta bestemmes av tykkelsen
  marsh: { id: 'marsh', navn: 'Marshmallow', skjult: 1, E: 4e6, nu: .3, rho: 500, ft: 1e12, fc: 1e12, Kc: 1e12, mu: .8, sprett: .3, farge: '#ffe9ee', klar: .05, orden: 1, sprutt: 0, ujevn: .05, lyd: 'gummi', kilde: 'For seig til å ryke' },
  // Et rått egg, regnet som én myk skive. Tallene er valgt så det tåler et fall på noen centimeter, slik et ekte egg gjør
  egg: { id: 'egg', navn: 'Egg', skjult: 1, rykk: 34 /* N, målt på hele egg */, E: 9e6, nu: .4, rho: 2950, ft: .03e6, fc: .25e6, mu: .35, sprett: .05, farge: '#f6dcc0', klar: .06, orden: 2.5, sprutt: .3, ujevn: .1, lyd: 'kjeks', kilde: 'Tilpasset målt fallhøyde for rå egg' },
};
// Sterkere stål, til regneoppgaver som sier det. De står ikke blant stoffene du tegner med
for (const [k, ft] of [[275, 430], [355, 490], [420, 520], [460, 540]]) MATERIALER[`staal${k}`] = { ...MATERIALER.staal, id: `staal${k}`, navn: `Stål S${k}`, variant: 1, fy: k * 1e6, ft: ft * 1e6, fc: ft * 1e6, kilde: `S${k}, flytegrense ${k} MPa` };
// Trelast og limtre etter fasthetsklasse (EN 338 og EN 14080): bøyefastheten er den karakteristiske, og stivheten er middelverdien
for (const [id, n, f, E, rho] of [['c18', 'C18', 18, 9, 380], ['c24', 'C24', 24, 11, 420], ['c30', 'C30', 30, 12, 460], ['gl28c', 'Limtre GL28c', 28, 12.5, 420], ['gl30c', 'Limtre GL30c', 30, 13, 430], ['gl32c', 'Limtre GL32c', 32, 13.5, 440]]) MATERIALER[id] = { ...MATERIALER.gran, id, navn: n.startsWith('C') ? `Tre ${n}` : n, variant: 2, E: E * 1e9, rho, ft: f * 1e6, fc: f * 1e6, kilde: `${n}, bøyefasthet ${f} MPa uten sikkerhetsfaktorer` };
// Aluminium er også bare til å regne med
MATERIALER.alu = { ...MATERIALER.staal, id: 'alu', navn: 'Aluminium 6082-T6', variant: 3, E: 70e9, nu: .33, rho: 2700, fy: 250e6, ft: 290e6, fc: 290e6, farge: '#d5dbe0', kilde: '6082-T6, 0,2-grense 250 MPa' };
export const KVALITETER = Object.values(MATERIALER).filter(m => m.variant === 1).map(m => m.id), TREKLASSER = Object.values(MATERIALER).filter(m => m.variant === 2).map(m => m.id), METALLER = Object.values(MATERIALER).filter(m => m.variant === 3).map(m => m.id);
export const STOFFER = Object.values(MATERIALER).filter(m => !m.skjult && !m.variant).map(m => m.id); // det man kan bygge av
// Kc er bruddseighet (Pa·√m): hvor godt stoffet tåler et skarpt hakk. Hakk regnes som om verktøyet lager dem med 1 mm radius.
export const hakkfast = (m, rho = 0) => (m.Kc ? Math.sqrt(m.Kc * m.Kc + m.ft * m.ft * Math.PI * Math.max(.001, rho) / 4) : Infinity);
export const materiale = m => (typeof m === 'object' ? m : MATERIALER[m]) || MATERIALER.akryl;
// Hvor mye av styrken som er brukt opp i et punkt (1 = brudd), og hva som er i ferd med å skje.
export function utnyttelse(m, xx, yy, xy) {
  const c = (xx + yy) / 2, r = Math.hypot((xx - yy) / 2, xy), a = c + r, b = c - r;
  if (m.fy) return Math.sqrt(a * a - a * b + b * b) / m.fy;
  if (b >= 0) return a / m.ft; if (a <= 0) return -b / m.fc; return a / m.ft - b / m.fc; // Mohr–Coulomb
}
