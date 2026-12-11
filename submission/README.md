# Abgabe (Devpost, Frist Mo 11.01.2027, 17:00 MEZ)

Stand der Pflichtteile laut Challenge-README und Spezifikation (Profil 0.3):

| Vorgabe | Wo | Stand |
| --- | --- | --- |
| Öffentliche JSON-Datei mit dem Agenten-Netzwerk | `website-a/muster_personal.network.json`, `agent-manifest.json`, `links.json` | lokal fertig, noch nicht gehostet |
| Laufzeit im Browser | `website-a/runtime/` | eingebunden |
| Oberfläche für den Chat | Abschnitt „Ask Muster Personal“ auf der Startseite | eingebunden, Gestaltung offen |
| Einstellung für eigenes Modell und eigenen Schlüssel | „AI model settings“ im selben Abschnitt | eingebunden |
| Netzwerk einer zweiten Adresse nach Zustimmung laden | `website-b/jobkompass.hocon` ruft `muster_personal` auf Website A | lokal eingerichtet, `npm run check:partner` läuft durch; echtes Gespräch mit Schlüssel noch nicht getestet |
| Zwei Agenten, ein interner Aufruf (Prüfliste Abschnitt 6) | A: `muster_personal_assistant` → `company_guide`; B: `jobkompass_assistant` → `search_profiler` | eingerichtet |
| HTTPS-Hosting mit CORS auf den öffentlichen Dateien | `website-a/_headers`, `website-b/_headers` (Netlify-Format) | Header vorbereitet, Hosting offen; vorher lokale Adressen ersetzen (siehe `website-b/README.md`) |
| Prüfungen | `npm run check:network`, `npm run check:partner`, `npm test` | laufen durch |

Für Devpost:

- [ ] Öffentliche Adresse von Website A und Website B
- [ ] Beschreibung (Englisch)
- [ ] Video unter 2 Minuten, eigene Stimme
- [ ] Screenshots in `screenshots/`
- [ ] Eintrag in die offizielle Liste (Pull Request auf `docs/agentic_websites.md`)
- [ ] Prüfskript des Veranstalters laufen lassen, sobald es im Challenge-Repo liegt
