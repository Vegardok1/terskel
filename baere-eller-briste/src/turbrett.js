// Reisen: 24 korte turer som er laget for hånd. Hver viser én ny ting, og alle ender ved ei hytte der lyset blir tent.
// ake er en akebakke: [hvor langt ned, hvor lang, flatt før stupet], og gap og dy er stupet etterpå
// Et hinder er { gap, dy, l } i ganger av høyden hans (l er hvor lang bakken er etterpå), eller stein, soyler, port med n istapper, dor.
// dr er lysdråpene: [hvor langt til siden for hinderet, hvor høyt over bakken]. blekk er hele beholdningen, og spar er det som må være igjen for den tredje stjerna
export const BRETT = [
  { navn: 'Den første broen', blekk: .55, spar: .2, h: [{ gap: 1.2, l: 4 }, { gap: 1.7, l: 1, dr: [[2, .6]] }] },
  { navn: 'Kjelken', blekk: .5, spar: .38, h: [{ ake: [2.7, 4.5, 1.7], gap: 2.3, l: 9.5, dr: [[-.1, 1.35]] }] },
  { navn: 'Ballongen', blekk: .95, spar: .3, h: [{ gap: 4.2, l: 5 }, { gap: 6, l: 1, dr: [[0, 1.6]] }] },
  { navn: 'Snøballen', blekk: .5, spar: .17, h: [{ dor: 1, l: 6 }, { gap: 1.3, l: 1, dr: [[0, .6]] }] },
  { navn: 'Opp og ned', blekk: .75, spar: .28, h: [{ gap: 1, dy: .9, l: 4.4 }, { gap: 1.1, dy: -1.7, l: 1, dr: [[2.6, .6]] }] },
  { navn: 'Steinen', blekk: .75, spar: .28, h: [{ stein: .8, l: 3.4, dr: [[0, 1.5]] }, { gap: 1.5, l: 1 }] },
  { navn: 'Lengre hopp', blekk: .45, spar: .35, h: [{ ake: [3.1, 5, 1.8], gap: 3.3, l: 9.5, dr: [[.2, 1.5]] }] },
  { navn: 'Stolpene', blekk: .95, spar: .26, h: [{ gap: 6.6, soyler: [[2.2, -.1], [2.2, -.45]], l: 1, dr: [[-1.1, .5]] }] },
  { navn: 'Istappen', blekk: .75, spar: .33, h: [{ port: 2.2, n: 1, l: 3.2 }, { gap: 1.5, l: 1, dr: [[0, .6]] }] },
  { navn: 'Langt ned', blekk: .75, spar: .42, h: [{ ake: [2.4, 4.2, 1.7], gap: 2.8, dy: -2.3, l: 11, dr: [[3.4, .7]] }] },
  { navn: 'Det store juvet', blekk: 1, spar: .35, h: [{ gap: 9, dy: .4, l: 4.4, dr: [[-2.2, 2.2], [1.6, 2.2]] }, { gap: 1.4, l: 1 }] },
  { navn: 'Helt hjem', blekk: 2.6, spar: .32, h: [{ gap: 1.8, l: 4.2, dr: [[0, 1.4]] }, { port: 2.2, n: 1, l: 3.2 }, { gap: 5, soyler: [[2.5, -.2]], l: 4.4 }, { dor: 1, l: 5.8 }, { gap: 1.3, dy: -1.8, l: 4.4, dr: [[2.4, .6]] }, { stein: .9, l: 2 }] },
  // Over fjellet
  { navn: 'Stupet', blekk: 1, spar: .32, h: [{ gap: 1.2, dy: -2.2, l: 5, dr: [[0, 2.35]] }, { gap: 1.1, dy: 1.5, l: 1 }] },
  { navn: 'Høyt og kort', blekk: .5, spar: .38, h: [{ ake: [3.2, 5, 1.8], gap: 2.2, dy: .9, l: 9.5, dr: [[.1, 1.6]] }] },
  { navn: 'Slipp i tide', blekk: 1, spar: .4, h: [{ gap: 4.8, dy: -1.1, l: 2.6, dr: [[0, 2.65]] }, { gap: 5.6, dy: .8, l: 1 }] },
  { navn: 'Steinen i sporet', blekk: .9, spar: .5, h: [{ stein: .8, l: 3.4 }, { ake: [3, 5, 1.8], gap: 2.8, l: 10, dr: [[0, 1.6]] }] },
  { navn: 'Tung last', blekk: 1.2, spar: .24, h: [{ gap: 2.6, dy: .7, l: 3.6 }, { dor: 1, l: 5.8 }, { gap: 1.6, dy: -2, l: 1, dr: [[1.2, 1.5]] }] },
  { navn: 'To bakker', blekk: .6, spar: .41, h: [{ ake: [2.4, 4, 1.7], gap: 2.2, l: 9, dr: [[0, 1.3]] }, { ake: [3, 5, 1.8], gap: 3.2, l: 9.5, dr: [[0, 1.6]] }] },
  { navn: 'Under taket', blekk: .8, spar: .49, h: [{ port: 2.4, n: 2, l: 3 }, { ake: [2.8, 4.6, 1.7], gap: 2.6, l: 9, dr: [[0, 1.5]] }] },
  { navn: 'Det store hoppet', blekk: .45, spar: .35, h: [{ ake: [3.4, 5.4, 1.8], gap: 4, dy: -.8, l: 11, dr: [[.3, 1.9]] }] },
  { navn: 'Opp igjen', blekk: .95, spar: .57, h: [{ ake: [2.8, 4.6, 1.7], gap: 2.6, l: 9.5, dr: [[0, 1.5]] }, { gap: 1.2, dy: 1.6, l: 1 }] },
  { navn: 'Døra på toppen', blekk: .9, spar: .66, h: [{ dor: 1, l: 5.6 }, { ake: [3, 5, 1.8], gap: 3, l: 9.5, dr: [[0, 1.6]] }] },
  { navn: 'Stolper og hopp', blekk: 1.3, spar: .6, h: [{ gap: 5, soyler: [[2.5, -.2]], l: 3.6 }, { ake: [3, 5, 1.8], gap: 3.2, dy: .4, l: 10, dr: [[0, 1.9]] }] },
  { navn: 'Ned fra fjellet', blekk: 2, spar: 1.3, h: [{ ake: [2.6, 4.4, 1.7], gap: 2.6, l: 8.6, dr: [[0, 1.5]] }, { port: 2.2, n: 1, l: 3 }, { ake: [3, 5, 1.8], gap: 3.1, dy: -.5, l: 9, dr: [[0, 1.4]] }, { gap: 1.6, l: 3.6 }, { ake: [3.3, 5.2, 1.8], gap: 3.6, l: 10, dr: [[.2, 1.7]] }] },
];
export const DELER = [['Hjem til hytta', 0], ['Over fjellet', 12]]; // hvor hver del av reisen begynner
// Stjernene lagres med navnet på etappen. De to første utgavene lagret dem i rekkefølge, og dette var rekkefølgen da
export const GAMLE = [['Den første broen', 'Opp og ned', 'Steinen', 'Langt over', 'Høyt oppe', 'Stolpene', 'Istappen', 'Døra', 'Stupet', 'To på rad', 'Tung last', 'Helt hjem'], ['Den første broen', 'Kjelken', 'Opp og ned', 'Steinen', 'Langt over', 'Lengre hopp', 'Høyt oppe', 'Stolpene', 'Istappen', 'Langt ned', 'Døra', 'Helt hjem', 'Stupet', 'Høyt og kort', 'To på rad', 'Steinen i sporet', 'Tung last', 'To bakker', 'Under taket', 'Det store hoppet', 'Opp igjen', 'Døra på toppen', 'Stolper og hopp', 'Ned fra fjellet']];
