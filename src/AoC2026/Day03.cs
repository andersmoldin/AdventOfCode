namespace AoC2026;

/// <summary>Foggy Forest</summary>
public class Day03 : Base2026Day
{
    public Day03() { }

    public Day03(string input) : base(input) { }

    public override ValueTask<string> Solve_1() => new(CountSquares().ToString());

    public override ValueTask<string> Solve_2() => new(CountRotatedSquares().ToString());

    // Varje träd är övre vänstra hörnet; sidan k växer så länge kvadraten ryms åt höger och nedåt.
    private int CountSquares()
    {
        var grid = Lines;
        int height = grid.Count, width = grid[0].Length, count = 0;

        for (var y = 0; y < height; y++)
            for (var x = 0; x < width; x++)
            {
                if (grid[y][x] != '#') continue;

                for (var k = 1; x + k < width && y + k < height; k++)
                    if (grid[y][x + k] == '#' && grid[y + k][x] == '#' && grid[y + k][x + k] == '#')
                        count++;
            }

        return count;
    }

    // Från hörnet A = (y, x) och första sidan (a, b) är hela kvadraten given, eftersom varje nästa sida
    // är den förra vriden ett kvarts varv: (a, b) → (b, −a). Varje kvadrat har exakt en sida med a > 0
    // och b ≥ 0 när man går runt den åt det hållet, så med de gränserna räknas den bara en gång.
    private int CountRotatedSquares()
    {
        var grid = Lines;
        int height = grid.Count, width = grid[0].Length, count = 0;

        bool Tree(int y, int x) => y >= 0 && y < height && x >= 0 && x < width && grid[y][x] == '#';

        for (var y = 0; y < height; y++)
            for (var x = 0; x < width; x++)
            {
                if (grid[y][x] != '#') continue;

                for (var a = 1; a < height; a++)
                    for (var b = 0; b < width; b++)
                        if (Tree(y + a, x + b) && Tree(y + a + b, x + b - a) && Tree(y + b, x - a))
                            count++;
            }

        return count;
    }
}
