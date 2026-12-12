# Abgabe (Devpost, Frist Mo 11.01.2027, 17:00 MEZ)

| Vorgabe | Wo | Stand |
| --- | --- | --- |
| Öffentliche JSON-Datei mit dem Agenten-Netzwerk | `website-a/muster_personal.network.json`, `website-b/open_door.network.json`, jeweils mit `agent-manifest.json` | gebaut, auf dem Server |
| Laufzeit im Browser, Chat, eigener Schlüssel | `website-*/runtime/`, Abschnitt `#assistant` auf beiden Startseiten | eingebunden, live geprüft |
| Chat ohne Schlüssel, von der Seite bezahlt | `deploy/proxy/` (Claude Haiku 5.5), `llm_router` in beiden Manifesten | live, Limit 60 Anfragen pro Besucher und 1500 pro Tag |
| Zwei Agenten mit internem Aufruf | Open Door: `open_door_assistant` → `profile_builder` | fertig |
| Fundierte Fähigkeit (Site-Action) | Muster Personal: `check_fit` u. a.; Open Door: `get_office_info` | fertig, 15 Tests |
| Netzwerk einer zweiten Adresse nach Zustimmung | Open Door ruft `muster-personal…/muster_personal`, Zustimmungskarte | eingerichtet, lokal geprüft |
| HTTPS-Hosting, CORS, CSP | `deploy/nginx/`, `deploy/deploy.sh` | live: https://opendoor.talara-studios.de und https://muster-personal.talara-studios.de, Zertifikat bis 11.03.2027 (erneuert sich selbst) |

Noch offen:

- [x] DNS: A-Records `muster-personal` und `opendoor` → 78.47.104.209 (Hetzner Console)
- [x] HTTPS mit certbot
- [x] `npm run check:partner:production` (beide Richtungen OK)
- [x] Screenshots der Seiten in `screenshots/` (01–04)
- [x] Echtes Gespräch live auf Open Door (ukrainisches Beispiel) bis zur Antwort von Muster Personal, Screenshots `05-open-door-ukrainian-answer.jpg` und `06-consent-card.png`; Muster Personal allein ebenfalls geprüft
- [ ] Repo öffentlich stellen: `gh repo edit ziemooo1/open-door-agentic-jobs --visibility public --accept-visibility-change-consequences`
- [ ] Video unter 2 Minuten, eigene Stimme (Ablauf unten)
- [ ] Devpost-Text aus `devpost.md` einfügen
- [ ] Eintrag in die offizielle Liste (Pull Request auf `docs/agentic_websites.md` im Challenge-Repo)

## Video-Ablauf (ca. 1:50)

1. 0:00–0:15 Problem: Jobs da, Menschen da, dazwischen Sprache, unklare Anforderungen, Angst vor Datenweitergabe.
2. 0:15–0:35 Open Door: ukrainisches Beispiel anklicken, senden.
3. 0:35–0:55 Zustimmungskarte zeigen: kein Name, keine Nummer. Zustimmen.
4. 0:55–1:20 Antwort auf Ukrainisch mit passenden Stellen und Lücken; Link zur Stellenseite öffnen.
5. 1:20–1:35 Auf Muster Personal den Eignungs-Check als Formular zeigen: dieselbe Logik, getestet.
6. 1:35–1:50 Frage nach Aufenthaltserlaubnis: Assistent verweist ehrlich an die Beratung. Schluss.
