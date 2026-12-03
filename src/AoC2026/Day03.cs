namespace AoC2026;

/// <summary>Foggy Forest</summary>
public class Day03 : Base2026Day
{
    public Day03() { }

    public Day03(string input) : base(input) { }

    public override ValueTask<string> Solve_1() => new(CountSquares().ToString());

    public override ValueTask<string> Solve_2() => throw new NotImplementedException();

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
}
