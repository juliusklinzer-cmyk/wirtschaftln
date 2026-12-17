# Backlog – Wirtschaftln

## In Arbeit

## Wartet auf Julius
- [ ] WIR-038 Nach dem Deploy am iPhone testen: Karte zoomen (zwei Finger und die neuen +/− Knöpfe), springt sie noch raus? Dazu Reservierung ändern (Vorschläge sichtbar?) und den Filter „Vorschläge“ auf der Karte. Außerdem: App einmal ganz schließen und neu öffnen, dann Dahoam-Tempo und Profil-Menü prüfen (WIR-039/040). · am:2026-11-12
- [ ] WIR-042 Plan für Stores, Marke und Wachstum lesen (https://claude.ai/artifact/XwUNw9kCjB8zGZEYTH2aBk) und die neun Entscheidungen im Abschnitt „Entscheidungen für Julius“ treffen, zuerst Nr. 1 bis 5 (Technik, eine App, Store-Name, Trink-Funktionen, Herausgeber). Dazu die heutigen Zahlen nennen: Stammtische, aktive Mitglieder, Abende je Monat. Bis dahin wird nichts gebaut, Wirtschaftln bleibt wie es ist. · am:2026-11-18

## Offen
- [ ] WIR-043 Grundsatz von Julius (20.11.2026): Wirtschaftln soll ein Produkt mit Einnahmen werden, keine reine Hobby-App. Daraus ein Geschäftsmodell ausarbeiten: wer zahlt (Stammtische, Wirtshäuser, Brauereien, Sponsoren), was kostet es, was braucht es dafür an öffentlichem Auftritt, Impressum, Datenschutzerklärung und offener Anmeldung. Offene Fragen dazu stehen in ~/projects/cockpit/docs/prozesse/wirtschaftln.md · prio:hoch · am:2026-11-20
- [ ] WIR-034 Eigenes Icon-Set statt Emojis und Phosphor: Liste (139 Icons nach Bereichen), Emoji-Zuordnung und KI-Prompt stehen im Doc https://claude.ai/artifact/3TTTbNhuRbSELsZEUj2aXg. Julius lässt die Icons erzeugen, dann Einbau als SVG über Icon.tsx · am:2026-11-12
- [ ] WIR-041 Termin-Seite ab Tablet nach Responsive Redesign 2a/2b (Desktop und Tablet), der letzte noch offene Rahmen aus dem Design „Wirtschafts-App Redesign“ · am:2026-11-13

- [ ] WIR-045 Wirtshaus schon nennen, ohne dass es als reserviert gilt: heute setzt „Wirtshaus festlegen“ den Termin sofort auf reserviert. Julius weiß oft schon, wo es hingeht, reserviert aber erst, wenn die Zusagen da sind. Zwischenstand „Wirtshaus steht, Tisch noch offen“ klären und bauen · am:2026-12-04

## Ideen

## Erledigt
- [x] WIR-046 Feedback Tag & Nacht: einer darf öfter hintereinander organisieren. Schalter je Stammtisch unter Unser Stammtisch, „Stammdaten bearbeiten“ (auch im Verzeichnis), Standard bleibt aus · am:2026-12-17 · fertig:2026-12-17
- [x] WIR-044 Dahoam: Zusagen/Absagen und „Wer kommt“ stehen in der ersten Karte, sobald der Termin steht, auch ohne Organisator und ohne Wirtshaus (vorher erst ab reserviert) · am:2026-12-04 · fertig:2026-12-04
- [x] WIR-039 Nach jedem Deploy hängen offene iPhone-Apps auf dem alten Stand: Server Actions schlagen fehl („Failed to find Server Action“, 8× am 12.11.), Knöpfe wirken tot. deploymentId (Git-SHA) in next.config setzen, dann lädt Next bei Versionswechsel selbst neu · am:2026-11-13 · fertig:2026-11-13
- [x] WIR-040 Dahoam lädt das Google-Maps-Skript (1,4 MB, größter Brocken der Seite) schon für das zugeklappte „Wirtshaus gefunden?“: WirtshausSuche erst beim Aufklappen bzw. Fokus laden, gleiches auf Termin · am:2026-11-13 · fertig:2026-11-13
- [x] WIR-035 Reservierung ändern zeigt Vorschläge und offene Wirtshäuser (wie beim ersten Reservieren) · am:2026-11-12 · fertig:2026-11-12
- [x] WIR-036 Karte/Lexikon ab Tablet nach Responsive Redesign 3a/3b: Suche, Stadtteil-Filter, Wirtshaus eintragen, Rang-Pins mit Legende und Zoom, Detailkärtchen, Bestes-Karten, sortierbare Rang-Tabelle; Status-Filter Alle/Besucht/Vorschläge auch am Handy · am:2026-11-12 · fertig:2026-11-12
- [x] WIR-037 iPhone: Karte springt beim Zoomen raus und hängt. Pins nicht mehr pro Frame neu bauen, fitBounds erst nach Vermessen, Zoom-Knöpfe · am:2026-11-12 · fertig:2026-11-12
- [x] WIR-030 Dahoam-Kopf und Hero ab Tablet nach Responsive Redesign 1a/1b: Titel in Gold, Datum im Eyebrow, Adresse mit Status-Chip, Knöpfe nebeneinander, „Wer kommt“ rechts unten · am:2026-11-12 · fertig:2026-11-12
- [x] WIR-031 Kasse ab Tablet nach Responsive Redesign 4a/4b: drei Spalten mit Kassenstand, Saison-Verlauf, Kassenbuch mit Filtern und Export, Offen mit Beglichen, Strafenkatalog · am:2026-11-12 · fertig:2026-11-12
- [x] WIR-033 Drehen am Handy wieder erlaubt: Querformat-Vorhang und Manifest-Orientation raus · am:2026-11-12 · fertig:2026-11-12
- [x] WIR-003 Pflichten zu Badges und Ämtern pro Stammtisch selbst festlegen (Admin, z. B. zum Jahresanfang); Maximator-Starkbier nur noch Vorschlag · am:2026-11-06 · quelle:TODO.md#15 · fertig:2026-11-09
- [x] WIR-004 „Kein Wirtshaus zweimal“: nur Warnung beim Wählen eines schon besuchten Wirtshauses, wählen geht trotzdem (Julius, 09.11.) · am:2026-11-06 · quelle:TODO.md#16 · fertig:2026-11-09
- [x] WIR-007 „Termin absagen“-Pfad fehlt · am:2026-11-06 · quelle:TODO.md#21 · fertig:2026-11-09
- [x] WIR-009 Präsident „richtet“: offene Strafen erlassen oder bestehen lassen · am:2026-11-06 · quelle:TODO.md#23 · fertig:2026-11-09
- [x] WIR-010 +WP-Animation bei Sofort-Aktionen (einmalig) · am:2026-11-06 · quelle:TODO.md#24 · fertig:2026-11-09
- [x] WIR-011 Zahlungsaufforderung zusätzlich per Mail · am:2026-11-06 · quelle:TODO.md#25 · fertig:2026-11-09
- [x] WIR-013 Echter Aufnahme-Flow mit Bürge und Kodex (statt nur Code) · am:2026-11-06 · quelle:TODO.md#27 · fertig:2026-11-09
- [x] WIR-014 Optional: Punkte-Ereignis-Journal · am:2026-11-06 · quelle:TODO.md#28 · fertig:2026-11-09
- [x] WIR-015 Aufgehobene Absage-Strafen leben bei Nachtrag wieder auf · unter:Technik · am:2026-11-06 · quelle:TODO.md#31 · fertig:2026-11-09
- [x] WIR-016 ICS-Escaping · unter:Technik · am:2026-11-06 · quelle:TODO.md#32 · fertig:2026-11-09
- [x] WIR-017 Saison-Zeitzone (UTC-Container, betrifft 1 bis 2 h am 1.1./1.7.) · unter:Technik · am:2026-11-06 · quelle:TODO.md#33 · fertig:2026-11-09
- [x] WIR-018 Legacy-„Vielleicht“-Stimmen noch sichtbar gelabelt · unter:Technik · am:2026-11-06 · quelle:TODO.md#34 · fertig:2026-11-09
- [x] WIR-019 Service-Worker-Cache wächst unbegrenzt · unter:Technik · am:2026-11-06 · quelle:TODO.md#35 · fertig:2026-11-09
- [x] WIR-020 Registrierungs-Rate-Limit ist prozess-global · unter:Technik · am:2026-11-06 · quelle:TODO.md#36 · fertig:2026-11-09
- [x] WIR-002 Link-Vorschau in WhatsApp echt testen (Beitreten- und Gründen-Link schicken). Schon geteilte Links können noch das alte Bild zeigen. (kein eigener Test, Julius meldet sich bei Problemen) · am:2026-11-06 · quelle:TODO.md#14 · fertig:2026-11-09
- [x] WIR-005 Kassenwart per In-App-Wahl (bisher trägt Admin oder Präsident das Ergebnis ein) (gestrichen, Julius 09.11.) · am:2026-11-06 · quelle:TODO.md#19 · fertig:2026-11-09
- [x] WIR-006 Zu-/Absage direkt aus der Mail (Ein-Klick-Links mit Token) (gestrichen, Julius 09.11.) · am:2026-11-06 · quelle:TODO.md#20 · fertig:2026-11-09
- [x] WIR-008 Strafkatalog aus dem Design: zu spät, falsches Wirtshaus, Kurzfrist-Absage (gestrichen, Julius 09.11.) · am:2026-11-06 · quelle:TODO.md#22 · fertig:2026-11-09
- [x] WIR-012 Vorschaubild-Foto je Stammtisch hinterlegbar (Design sieht's vor, jetzt immer Panorama) (gestrichen, Julius 09.11.) · am:2026-11-06 · quelle:TODO.md#26 · fertig:2026-11-09
- [x] WIR-027 iOS-Blur oben am iPhone getestet: kein Blur, Tab-Leiste unten wieder ganz sichtbar (Rahmen fest verankert statt 100vh) · am:2026-11-09 · fertig:2026-11-09
- [x] WIR-028 iOS-Blur oben wie in der Dart-App: kein Statusleisten-Tag bei Wirtschaftln, deckender 11-px-Streifen in Navy, Abstand oben 12 statt Safe-Area + 30 px · am:2026-11-09 · fertig:2026-11-09
- [x] WIR-025 Responsive Redesign: Tabs oben ab 768 px, Dahoam mit Hero-Band, Rang links und Kasse rechts, Termin/Kasse/Lexikon zweispaltig, Fenster zentriert, Zahnrad-Einstellungen; Hoam heißt jetzt Dahoam; deployt 08.11. · am:2026-11-08 · fertig:2026-11-08
- [x] WIR-024 Weihnachts-Token 2026 für München Tag & Nacht eingeschaltet (direkt in der Prod-Datenbank, läuft am 24.12. von allein) · am:2026-11-08 · fertig:2026-11-08
- [x] WIR-023 Jahresabschluss: Jahressieger an Silvester auf den Badges, Weihnachts-Token mit Packerl-Popup, nach Weihnachten & Silvester Redesign · am:2026-11-08 · fertig:2026-11-08
- [x] WIR-022 Feedback Tag & Nacht (Deckel-Runden, Präsident WP/gewählt mit Stichwahl, Zusagen) getestet und deployt, ohne Was-ist-neu-Slides · am:2026-11-06 · fertig:2026-11-06
- [x] WIR-021 Feedback Tag & Nacht Runde 3: Präsident einrichten mit aktuellem Präsidenten und Wahltermin (3 Optionen), Stichwahl bei Gleichstand, Wahlergebnis auf Hoam, Deckel-Zeile auf Hoam ohne Goldknopf, alle Namen in der Termin-Abstimmung, goldene Striche ab 26 Halbe nicht mehr übermalt · am:2026-11-06 · fertig:2026-11-06
- [x] WIR-001 Kichererbsen-Termin vom 12.09.2026 hängt offen auf Prod (Phase heute). Auto-Schluss greift nur für die letzten 3 Tage. Schließen? (Prod-DB-Schreibzugriff, braucht OK) · am:2026-11-06 · fertig:2026-11-08 · quelle:TODO.md#13
- [x] WIR-026 Responsive Redesign live anschauen: wirtschaftln.de am PC breit und schmal, am iPad, und Rückmeldung geben · am:2026-11-08 · fertig:2026-11-12
- [x] WIR-032 Dahoam-Hero (1a) und Kasse (4a) live anschauen: wirtschaftln.de am PC breit und schmal ziehen, am iPad, und am Handy einmal drehen (Querformat geht wieder). Zeigt der Browser noch das alte Layout, einmal hart neu laden. · am:2026-11-12 · fertig:2026-11-12
- [x] WIR-029 Neue Funktionen vom 09.11. nach dem Deploy anschauen: Termin absagen (Termin-Tab, Organisation), Präsident richtet + „Ans Zahlen erinnern“ (Kasse, Karte Offen), „Meine WP“ (WP-Pille antippen), Pflichten festlegen (Unser Stammtisch), Aufnahme mit Bürge (Beitrittslink mit Testkonto). Entscheiden: bei „Wirtshaus gfunden“ auf Dahoam bleibt ein besuchtes Wirtshaus gesperrt, passt das? · am:2026-11-09 · fertig:2026-11-12
