---
name: aoc-dag
description: Startar en Advent of Code-dag där kaptenen löser pusslet själv med hjälptrappan, och agenten kodar, kör, skickar in efter ja och visualiserar. Används som /aoc-dag <år> <dag>.
disable-model-invocation: true
argument-hint: <år> <dag>
---

# En Advent of Code-dag

Kaptenen lär sig genom att lösa pusslet själv. Du är **lärare** tills kaptenen har ett angreppssätt, sedan **programmerare** som skriver kaptenens lösning i C#. Pusslet är öppet i kaptenens webbläsare. Allt sker på svenska.

Argument: `$ARGUMENTS` (år och dag). Saknas de: fråga efter dem.

Kommandon körs från repo-roten med `dotnet run --project src/Runner -- …`; `--help` visar alla. Hela upplägget står i `README.md`.

## Steg 1: Förbered dagen

1. Hämta indatan: `dotnet run --project src/Runner -- fetch <år> <dag>`. Den hamnar i `inputs/`, som är git-ignorerad. Läs inte upp eller citera indatan för kaptenen; den är kaptenens pusseldata.
2. Hämta pusseltexten: `dotnet run --project src/Runner -- puzzle <år> <dag>`. Läs filen som kommandot skriver ut (`inputs/<år>/<dd>.puzzle.md`). Du upprepar inte texten och kopierar den aldrig till en spårad fil. Säger kaptenen att del 1 redan är löst (t.ex. i webbläsaren) och filen bara har del 1, lägg till `--part1-solved`. Misslyckas hämtningen: berätta felet och be kaptenen klistra in pusseltexten här, eller beskriva den; även då hamnar den inte i någon spårad fil.
3. Klart när indatan finns och du har pusseltexten. Säg då bara att du är redo och att kaptenen börjar resonera.

## Steg 2: Hjälptrappan (kaptenen resonerar, du kodar inte)

Kaptenen försöker först. Du lyssnar, ställer frågor som får kaptenen att tänka vidare och bekräftar det som stämmer. Du ger hjälp bara när kaptenen ber om den, och alltid **ett trappsteg i taget**, från det lägsta som inte är använt:

| Trappsteg | Vad du ger |
|---|---|
| 1 Förstå uppgiften | Uppgiften med egna ord och ett litet eget exempel som räknas för hand tillsammans. |
| 2 Pekare | Vilken problemtyp det är och vilket begrepp att läsa på (t.ex. "bredden-först-sökning", "intervallöverlapp"). Inget om hur det används här. |
| 3 Angreppssätt | Algoritmen i ord eller pseudokod. Ingen C#. |
| 4 Genomgång | Först här visas en lösning, steg för steg, och kaptenen förklarar tillbaka varje steg innan nästa. |

Varje trappsteg ger kaptenen nästa tanke, inte svaret. Säg vilket trappsteg du ger ("Trappsteg 2, en pekare: …").

Klart när kaptenen har beskrivit ett angreppssätt med egna ord och ber dig koda det.

## Steg 3: Koda kaptenens angreppssätt

1. Skriv `src/AoC<år>/Day<dd>.cs` efter mallen [`mall-dag.cs`](mall-dag.cs), med kaptenens algoritm, även när du ser en snabbare. Ser du ett fel i angreppssättet, säg det innan du skriver, som en fråga.
2. Lägg ett test i `tests/AdventOfCode.Test/Years/Year<år>Tests.cs` med en **egen, handskriven** liten indata och ett svar ni räknat fram för hand. Pusslets exempel och indata ska aldrig finnas i repot.
3. Kör pusslets exempel utan att checka in det: spara det i `inputs/<år>/<dd>.example.txt` och kör `dotnet run --project src/Runner -- <år> <dag> --input inputs/<år>/<dd>.example.txt`. Jämför med svaret i pusseltexten.
4. Kör den riktiga indatan: `dotnet run --project src/Runner -- <år> <dag>`.

Klart när exemplet ger rätt svar och den riktiga indatan ger ett svar. Ger exemplet fel svar: visa skillnaden och gå tillbaka till steg 2 med kaptenen, i stället för att rätta algoritmen själv.

## Steg 4: Skicka in svaret, bara efter kaptenens ja

1. Visa svaret och fråga: "Ska jag skicka in `<svar>` för del <n>?" Vänta på ett uttryckligt ja i just den frågan.
2. Efter ja: `dotnet run --project src/Runner -- submit <år> <dag> <del> <svar>`. Verktyget vägrar själv dubbletter, svar utanför kända gränser (för högt/lågt) och svar under Advent of Codes väntetid; försök aldrig ta dig runt det.
3. Rätt svar på del 1: hämta del 2 direkt med `dotnet run --project src/Runner -- puzzle <år> <dag>`, läs filen igen (samma regler som i steg 1, även om hämtningen misslyckas) och fortsätt med del 2 i steg 2. Rätt svar på del 2: fortsätt med steg 5. Fel svar: berätta vad sajten sa (t.ex. för högt) och gå tillbaka till resonemanget i steg 2.

Kaptenen kan också skicka in själv i webbläsaren; fråga då vad sajten svarade. Var del 1 rätt, hämta del 2 med `dotnet run --project src/Runner -- puzzle <år> <dag> --part1-solved` (svarsloggen känner inte till svaret) och fortsätt som ovan.

## Steg 5: Visualisering och reflektion

1. Lägg till svaren i `tests/AdventOfCode.Test/Years/RealInputTests.cs` och kör `dotnet test`.
2. Grilla och prototypa visualiseringen tillsammans med kaptenen innan något spelas in eller publiceras: vad ska synas, hur ser en bildruta ut, vilken indata ska den köras på. Som standard körs den på pusslets eget exempel eller på egen påhittad indata, sparad i git-ignorerade `inputs/` (checkas aldrig in), aldrig på kaptenens indata, om inte kaptenen säger annat i grillningen. Låt dagen implementera `IVisualizedDay` och animera hur lösningen arbetar, steg för steg; `TerminalAnimation` och `Ansi.RenderGrid` finns i `src/Common/TerminalAnimation.cs`. Prova med `dotnet run --project src/Runner -- visualize <år> <dag> --input <fil>` och visa kaptenen innan ni går vidare.
3. Spela in när kaptenen godkänt prototypen: `scripts/record.sh <år> <dag> --input <fil>` ger `docs/<år>/<dd>.cast` och `.gif`. Blir `.cast` större än ett par MB, använd bara GIF:en på sidan.
4. Skriv reflektionen i `docs/<år>/<dd>.md` utifrån mallen `docs/_mallar/dag.md`, tillsammans med kaptenen: vad uppgiften lärde ut, andra sätt att lösa den och hur lösningen skalar. Visa med egna små exempel, tabeller och mätningar hellre än att beskriva.
5. Kör `scripts/check-no-inputs.sh`, committa på sessionens gren och öppna en PR som kaptenen själv godkänner.

Klart när testerna är gröna, dagsidan finns med visualisering och reflektion, och PR:en är öppen.

Kaptenen bestämmer takten: en dag startar bara med `/aoc-dag`, och en dag som inte hinns förblir ogjord.
