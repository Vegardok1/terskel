// Reisen: tolv korte turer som er laget for hånd. Hver viser én ny ting, og alle ender ved ei hytte der lyset blir tent.
// Et hinder er { gap, dy, l } i ganger av høyden hans (l er hvor lang bakken er etterpå), eller stein, soyler, port med n istapper, dor.
// dr er lysdråpene: [hvor langt til siden for hinderet, hvor høyt over bakken]. blekk er hele beholdningen, og spar er det som må være igjen for den tredje stjerna
export const BRETT = [
  { navn: 'Den første broen', blekk: .55, spar: .2, h: [{ gap: 1.2, l: 4 }, { gap: 1.7, l: 1, dr: [[2, .6]] }] },
  { navn: 'Opp og ned', blekk: .75, spar: .28, h: [{ gap: 1, dy: .9, l: 4.4 }, { gap: 1.1, dy: -1.7, l: 1, dr: [[2.6, .6]] }] },
  { navn: 'Steinen', blekk: .75, spar: .28, h: [{ stein: .8, l: 3.4, dr: [[0, 1.5]] }, { gap: 1.5, l: 1 }] },
  { navn: 'Langt over', blekk: .8, spar: .24, h: [{ gap: 1.3, l: 4 }, { gap: 3.4, l: 1, dr: [[0, .6]] }] },
  { navn: 'Høyt oppe', blekk: .85, spar: .18, h: [{ gap: 1.6, l: 4.6, dr: [[0, 1.55]] }, { gap: 1.9, l: 1 }] },
  { navn: 'Stolpene', blekk: .95, spar: .26, h: [{ gap: 6.6, soyler: [[2.2, -.1], [2.2, -.45]], l: 1, dr: [[-1.1, .5]] }] },
  { navn: 'Istappen', blekk: .75, spar: .33, h: [{ port: 2.2, n: 1, l: 3.2 }, { gap: 1.5, l: 1, dr: [[0, .6]] }] },
  { navn: 'Døra', blekk: .8, spar: .38, h: [{ dor: 1, l: 6 }, { gap: 2.2, l: 1, dr: [[0, .6]] }] },
  { navn: 'Stupet', blekk: 1, spar: .32, h: [{ gap: 1.2, dy: -2.2, l: 5, dr: [[0, 2.35]] }, { gap: 1.1, dy: 1.5, l: 1 }] },
  { navn: 'To på rad', blekk: 1.15, spar: .4, h: [{ port: 2.8, n: 2, l: 3.4 }, { stein: 1.1, l: 3.4, dr: [[0, 2.4]] }] },
  { navn: 'Tung last', blekk: 1.2, spar: .24, h: [{ gap: 2.6, dy: .7, l: 3.6 }, { dor: 1, l: 5.8 }, { gap: 1.6, dy: -2, l: 1, dr: [[1.2, 1.5]] }] },
  { navn: 'Helt hjem', blekk: 2.6, spar: .32, h: [{ gap: 1.8, l: 4.2, dr: [[0, 1.4]] }, { port: 2.2, n: 1, l: 3.2 }, { gap: 5, soyler: [[2.5, -.2]], l: 4.4 }, { dor: 1, l: 5.8 }, { gap: 1.3, dy: -1.8, l: 4.4, dr: [[2.4, .6]] }, { stein: .9, l: 2 }] },
];
