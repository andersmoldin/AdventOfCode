---
# Mall för en löst dag. Kopiera till docs/<år>/<dd>.md (t.ex. docs/2026/01.md) och fyll i.
# scripts/record.sh skriver ut raderna för cast och gif när inspelningen är klar.
layout: day
year: 2026
day: 1
title: "Pusslets titel"
cast: /2026/01.cast     # terminalanimationen (asciinema), spelas upp på sidan
gif: /2026/01.gif       # samma inspelning som GIF
# image: /2026/01.png   # eller en stillbild, om dagen hellre visas så
---

<!--
Reflektionen är kort och visar hellre än beskriver: en liten tabell, ett rutnät i ett kodblock,
två tillstånd bredvid varandra eller en siffra som jämför angreppssätt. Inga pusseltexter och
ingen rå indata (Advent of Code ber om det); egna små exempel går bra.
-->

## Vad uppgiften lärde ut

En mening om begreppet, sedan ett litet exempel som visar det:

```
före        efter ett steg
L.L         #.#
LLL   -->   ###
L.L         #.#
```

## Andra sätt att lösa den

| Angreppssätt | Idé i en rad | Tid | Minne |
|---|---|---|---|
| Det vi gjorde | … | O(n²) | O(n) |
| Alternativ | … | O(n log n) | O(n) |

## Hur lösningen skalar

Vad händer när indatan blir 10 eller 1000 gånger större? Visa gärna med en mätning:

| Storlek | Tid |
|---|---|
| verklig indata | … ms |
| 10× | … ms |
