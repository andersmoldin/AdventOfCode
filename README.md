# Advent of Code

[![CI](https://github.com/andersmoldin/AdventOfCode/actions/workflows/ci.yml/badge.svg)](https://github.com/andersmoldin/AdventOfCode/actions/workflows/ci.yml)

Alla år av [Advent of Code](https://adventofcode.com/) i ett repo, i C#. Bygger på
[AdventOfCode.MultiYearTemplate](https://github.com/eduherminio/AdventOfCode.MultiYearTemplate) och
[AoCHelper](https://github.com/eduherminio/AoCHelper): ett projekt per år (`src/AoC<år>`), en klass per dag (`Day<dd>`).
Varje löst dag får en visualisering och en kort reflektion på [GitHub Pages](https://andersmoldin.github.io/AdventOfCode/).

Pusslen löses som en läroprocess: du resonerar dig fram, Claude hjälper ett trappsteg i taget och skriver koden efter
ditt angreppssätt. Se [Starta en dag](#starta-en-dag-i-claudeaicode).

## Indata och pusseltext stannar lokalt

Advent of Code ber att pusselindata och pusseltexter inte publiceras, och repot är publikt. Därför:

- Indata hämtas av verktyget och sparas i `inputs/<år>/<dd>.txt`, som är git-ignorerad. `AOC_INPUT_DIR` pekar ut en annan mapp.
- Pusseltexten hämtas av `puzzle` och sparas som markdown i `inputs/<år>/<dd>.puzzle.md`, med de delar sidan visar.
  Den hämtas igen först när del 2 saknas och del 1 är löst (enligt svarsloggen, eller `--part1-solved` när svaret
  skickats i webbläsaren). Visar sidan då inte del 2, till exempel för att sessionskakan gått ut, avbryts kommandot med
  ett fel och den sparade texten behålls.
- Sessionskakan skrivs aldrig någonstans. Den når adventofcode.com på ett av två sätt:
  - **Lokalt:** verktyget läser den från miljövariabeln `AOC_SESSION`, annars från filen `inputs/.session`, och skickar
    den som `Cookie: session=…`. Saknas den stoppas hämtningen med ett tydligt fel.
  - **I claude.ai/code:** den ligger som en *nätverkshemlighet* på molnmiljön. Anthropics agent-proxy lägger på
    `Cookie: session=…` för adventofcode.com, så kakan finns aldrig i VM:en. Verktyget märker att det kör i molnet
    (`CLAUDE_CODE_REMOTE=true`) och skickar då ingen egen Cookie-header när `AOC_SESSION` saknas.
- Varje indata hämtas en gång och cachas. Förfrågningar till adventofcode.com ligger minst 5 sekunder isär, även mellan
  körningar, och varken indata eller pusseltext begärs innan pusslet låses upp (06:00 svensk tid).
- User-Agent är generisk. Vill du ange kontaktuppgifter till Advent of Code, som sajten uppmuntrar, sätt `AOC_USER_AGENT`.
- Svar skickas bara med kommandot `submit`. En logg per dag (`inputs/<år>/<dd>.answers.json`) stoppar dubbletter, svar
  utanför kända gränser (för högt/lågt) och svar under sajtens väntetid.
- CI kör `scripts/check-no-inputs.sh`, som fäller bygget om något som liknar indata, en sparad pusseltext eller en sessionskaka är spårat.

Sessionskakan hittar du i webbläsaren när du är inloggad på adventofcode.com: utvecklarverktyg, Application/Lagring,
Cookies, värdet av `session`.

## Kommandon

Från repo-roten, med [.NET 11 SDK](https://dotnet.microsoft.com/download):

```sh
dotnet run --project src/Runner -- --help                   # alla kommandon
dotnet run --project src/Runner -- 2026 1                   # lös en dag (hämtar indata som saknas)
dotnet run --project src/Runner -- 2026 1 --input fil.txt   # kör en dag på en annan fil, t.ex. pusslets exempel
dotnet run --project src/Runner -- fetch 2026 1             # hämta bara indatan
dotnet run --project src/Runner -- puzzle 2026 1            # hämta pusseltexten (del 2 när del 1 är löst)
dotnet run --project src/Runner -- submit 2026 1 1 12345    # skicka in ett svar (del 1)
dotnet run --project src/Runner -- visualize 2026 1 --input fil.txt  # spela upp visualiseringen i terminalen
dotnet test                                                  # tester; de som kräver din indata hoppas över utan den
```

## Starta en dag i claude.ai/code

Engångsinställning av miljön i [claude.ai/code](https://claude.ai/code) (miljöväljaren under meddelanderutan, kugghjulet
vid miljön):

1. **Nätverkshemlighet (Network secrets):** lägg sessionskakan som en hemlighet för värden `adventofcode.com`, med
   headern `Cookie` och värdet `session=<din sessionskaka>`. Proxyn lägger på den, så kakan syns aldrig i sessionen.
   Lägg den *inte* som miljövariabel: då kan alla som använder miljön läsa den. En ändring gäller först i en ny
   session, och kakan byts när du loggar ut från adventofcode.com.
2. **Nätverk:** nivån *Limited* räcker. adventofcode.com täcks av nätverkshemligheten i steg 1. Lägg till de domäner
   under *Allowed domains* som saknas (setup-skriptet behöver nå dem):
   - `dot.net`: adressen som `dotnet-install.sh` hämtas från; den omdirigerar till `builds.dotnet.microsoft.com`.
   - `aka.ms`, `builds.dotnet.microsoft.com` och `ci.dot.net`: `dotnet-install.sh` slår upp senaste SDK:n via
     `aka.ms` och laddar ner den från `builds.dotnet.microsoft.com`. Går uppslaget inte frågar det i stället
     `builds.dotnet.microsoft.com` och `ci.dot.net` efter versionen.
   - `github.com` och `release-assets.githubusercontent.com`: asciinema och agg.
3. **Setup-skript:** klistra in innehållet i [`scripts/cloud-setup.sh`](scripts/cloud-setup.sh). Det installerar
   .NET 11 SDK samt asciinema och agg (med kontrollerade checksummor) för inspelningar; .NET finns inte förinstallerat
   i molnmiljön.

Varje dag:

1. Öppna dagens pussel på adventofcode.com i ett webbläsarfönster.
2. Starta en session i claude.ai/code mot repot och skriv `/aoc-dag 2026 1` (år och dag).
3. Claude hämtar indatan och pusseltexten (del 2 när del 1 är löst); klistra in texten bara om hämtningen misslyckas.
   Resonera, och be om hjälp när du kör fast; den kommer ett trappsteg i taget:
   1 förstå uppgiften, 2 pekare, 3 angreppssätt, 4 genomgång.
4. När du har ett angreppssätt skriver Claude koden, kör exemplet och din indata, och frågar innan ett svar skickas in.
5. När dagen är löst gör ni visualiseringen och reflektionen, och Claude öppnar en PR.

Inget startar av sig självt och inget svar skickas utan ditt ja. Dagar som inte hinns förblir ogjorda.
Hela arbetsgången står i skillen [`.claude/skills/aoc-dag/SKILL.md`](.claude/skills/aoc-dag/SKILL.md).

## Visualiseringar

En dag som implementerar `IVisualizedDay` kan animeras i terminalen (`visualize <år> <dag> --input <fil>`).
Varje visualisering börjar med en grillning och en prototyp tillsammans med kaptenen innan något spelas in eller publiceras.
Som standard körs den på pusslets eget exempel eller på egen påhittad indata (i git-ignorerade `inputs/`), aldrig på
kaptenens indata, om inte kaptenen bestämt annat i grillningen.
`scripts/record.sh <år> <dag> --input <fil>` spelar in animationen med [asciinema](https://docs.asciinema.org/) till
`docs/<år>/<dd>.cast` och gör en GIF med [agg](https://github.com/asciinema/agg). Lokalt på macOS:
`brew install asciinema agg`. `RECORD_SIZE=120x60` låser terminalstorleken i inspelningen. Utan `--input` hämtas och används den riktiga indatan.

En visualisering visar hur lösningen arbetar, som de som delas i Advent of Code-communityt. Den skriver inte ut
indatans text rakt av, och pusslets exempel och indatafiler läggs aldrig i `docs/`.

Pages-sajten byggs från `docs/` med Jekyll när `main` ändras (inställningen Settings → Pages → Source ska vara
*GitHub Actions*); pull requests bygger sajten utan att publicera den. Sajten har en sida per år
(`docs/<år>/index.md`) som listar dagarna, och en sida per dag (`docs/<år>/<dd>.md`) med visualisering och reflektion.
Mallen för en dagsida är [`docs/_mallar/dag.md`](docs/_mallar/dag.md).

## Gamla år

2018–2022 är porterade från de gamla repona (som inte rörs), utan deras indatafiler och utan git-historik. Bara dagar där
minst en del var löst följde med. Lösningarna är omskrivna till dagens struktur och ger samma svar som originalen på
originalens indata, med några rättelser:

- 2022 dag 4 del 1 räknade också intervall som bara delvis överlappar. Rättad lösning ger 450 (originalet gav 643).
- 2018 dag 1 del 2 räknar nu startfrekvensen 0 som sedd, 2020 dag 1 använder aldrig samma post två gånger, 2020 dag 10
  multiplicerar bara 1- och 3-steg, och 2020 dag 4 kräver nio siffror i `pid`. Svaren på originalens indata är oförändrade.
- 2018 dag 5 löses med en stack i stället för upprepade strängbyten (från cirka 6 s till några millisekunder).

Svaren finns i `tests/AdventOfCode.Test/Years/RealInputTests.cs` och kontrolleras när indatan finns lokalt.
