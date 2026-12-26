/**
 * Anzeigename überall in der App: Spitzname gewinnt, sonst der eingegebene
 * Name („Julius Klinzer"). Vor-/Nachname sind getrennt gespeichert, aber nur
 * zur Identifikation, nicht für die Anzeige (Julius' Entscheid vom 18.07.2026).
 */
export function anzeigeName(m: {
  name: string;
  spitzname?: string | null;
  vorname?: string | null;
  nachname?: string | null;
}): string {
  return m.spitzname?.trim() || m.name;
}

/**
 * Initialen für Avatar und Initialen-Logo: je Wort der erste Buchstabe oder
 * die erste Ziffer. Emojis und Sonderzeichen am Wortanfang werden übersprungen
 * („🍺Sepp“ ergibt „S“), weil ein halbes Emoji als „�“ erscheint (WIR-049).
 * Ohne jeden Buchstaben bleibt das erste ganze Zeichen.
 */
export function initialen(name: string, ersatz = ''): string {
  const worte = name.trim().split(/[\s-]+/).filter(Boolean);
  const zeichen = worte.map((w) => w.match(/[\p{L}\p{N}]/u)?.[0]).filter((z): z is string => !!z);
  if (zeichen.length >= 2) return (zeichen[0] + zeichen[1]).toUpperCase();
  if (zeichen.length === 1) return zeichen[0].toUpperCase();
  return Array.from(name.trim())[0] ?? ersatz;
}

/**
 * Zeremonielle volle Form für Urkunden-Köpfe (Profil, Spezl-Detail):
 * „Da <Nachname> <Vorname>", steht als Zeile unterm Anzeigenamen.
 */
export function urkundenName(m: { vorname?: string | null; nachname?: string | null }): string | null {
  if (!m.nachname?.trim()) return null;
  return `Da ${m.nachname.trim()} ${m.vorname?.trim() ?? ''}`.trim();
}
