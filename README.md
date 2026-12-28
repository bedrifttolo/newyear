# Nyttårsleker

Poengtavle og spill for nyttårsaften 2026: 6 minutes, Send frem en person, Jeopardy, Nyttårsbørsen, Cage og Hemmelige oppdrag.

## Start

    docker compose up -d --build

- Storskjerm: http://localhost:2027
- Programleder (fasit og redigering): http://localhost:2027/vert, eller `http://<maskinens IP>:2027/vert` på mobilen

Alle på samme wifi kan åpne begge sidene og endre poeng. Det er ingen innlogging.

## Styring

| Tast | Gjør |
| --- | --- |
| Rulling, piltaster, Page Up/Down | Neste eller forrige scene |
| `1`–`6` | Rett til et spill |
| `0` / `7` | Forsiden / kår vinneren |
| Mellomrom | Start eller stopp klokka i Jeopardy |
| Enter | Vis fasit i Jeopardy |
| Esc | Tilbake til brettet |

Trykk på en poengsum nederst for å se hvor poengene kommer fra, skrive inn en ny sum, angre eller nullstille.

«Nullstill spillet» står også på forsiden så lenge noe er spilt. Den fjerner poeng, kort og brukte ruter og trekker nye dobler. Lag, påstander og oppgaver beholdes.

Øv på midnatt: http://localhost:2027/?klokke=2026-12-31T23:59:45

## Poengene

Hver endring skrives til `data/spill.json` før serveren svarer. Er serveren nede, beholder nettleseren endringene og sender dem når den er tilbake. Ta kopi av `data/` for sikkerhetskopi.

## Innhold

Lag, påstander og oppgaver redigeres på `/vert`. Jeopardy-spørsmålene ligger i `shared/content.js` og krever ny bygging. Lydfiler: se `lyder/LES-MEG.md`.

## Tester

    node --test
