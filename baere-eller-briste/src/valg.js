// Skoledelen (regning, øvinger, eksamen, diagrammer og tverrsnitt) er tatt ut av produktet inntil videre. Eieren 30.12.2026: siden skal være
// gøy, intuitiv, spennende og utfordrende for folk flest. Koden og prøvene ligger her fortsatt, og alt kommer fram igjen med ?skole i adressen.
export const SKOLE = (() => { try { return /[?&]skole\b/.test(location.search); } catch { return false; } })();
