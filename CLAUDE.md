# CLAUDE.md

Code und App-spezifische Regeln: `app/AGENTS.md` (`app/CLAUDE.md` verweist darauf).
Vor dem Programmieren mit Next.js die Doku in `app/node_modules/next/dist/docs/` lesen,
die Version ist neuer als der Trainingsstand.

## Agents (Prüfer)

Per Symlink in `.claude/agents/`: aus `~/skill-pakete/allgemein/agents/` besucher-tester,
barrierefreiheit-pruefer, performance-pruefer, text-lektor, responsive-pruefer; aus
`~/skill-pakete/webapp/agents/` test-runner, db-migration-pruefer, design-abgleich,
sicherheit-datenschutz; aus `~/skill-pakete/native/agents/` store-release-pruefer.
`kritik-reviewer` ist global. Alle lesen den Steckbrief unten, ermitteln Fehlendes selbst
im Projekt, prüfen nur und ändern nie Code.

## Steckbrief für die Prüfer

| Feld | Wert |
|---|---|
| Marke | „Wirtschaftln“, Wortmarke in Fraktur; Motto „Oiwei anders. Oiwei dahoam.“ |
| Domain | https://wirtschaftln.de (www leitet um); Staging https://staging.wirtschaftln.de |
| Stack | Next.js 16 (App Router), React 19, TypeScript, PWA; App in `app/` (`src/app` Routen, `src/components` mit `ds/`, `shell/`, `domain/`, `src/lib`) |
| Lokal | `cd app && npm install && npm run db:seed && npm run dev` → http://localhost:3010; Demo-Daten `npm run db:demo` |
| Produktion | LIVE seit 19.07.2026, Hetzner Cloud CPX12, `/opt/wirtschaftln`, Docker Compose (App + Caddy); Deploy per rsync und `docker compose --env-file deploy/.env up -d --build`; Staging `./deploy/staging-deploy.sh` (siehe `deploy/README.md`) |
| Datenbank | SQLite (better-sqlite3) mit Drizzle, eine DB je Stammtisch (`directory.db` + `tenants/<slug>.db`); Migrationen in `app/drizzle/` und `app/drizzle-directory/`, laufen beim Öffnen; `npm run db:generate`, `npm run db:migrate:all` |
| Native | keine native Hülle, nur PWA |
| Dienste | Mail über Brevo-SMTP (Absender servus@wirtschaftln.de), Web Push (VAPID), Google Maps JS API + Places, optional PayPal-Pool-Link |
| Design | `design-system/` (Quelle der Wahrheit: Tokens `design-system/tokens/*.css`, Regeln `design-system/guidelines/`, `design-system/readme.md`), Projekt-Skill `wirtschaftln-design`; in der App `app/src/components/ds/`, `app/src/app/globals.css` |
| Texte | UI-Texte in den Komponenten, Mails in `app/src/lib/mail-vorlagen.ts`; Ton laut `design-system/readme.md` („Content Fundamentals“): Deutsch mit wenig Bairisch, immer „du“, Eyebrows in Versalien |
| Werkzeuge | `npm run build`; keine Test- und keine Lint-Skripte |
| Offene Punkte | `BACKLOG.md` (WIR-…) |
| Vorsicht | `deploy/.env` beim rsync ausnehmen, VAPID-Keys nie neu erzeugen, lokale DB nie auf den Server kopieren, Staging-Service darf nicht `app` heißen |
