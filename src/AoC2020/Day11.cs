using Common;

namespace AoC2020;

/// <summary>Seating System. Only part 1 was solved. Also the example visualization: <c>visualize 2020 11</c>.</summary>
public class Day11 : Base2020Day, IVisualizedDay
{
    public Day11() { }

    public Day11(string input) : base(input) { }

    /// <summary>
    /// Every round, all seats change at once: an empty seat (L) with no occupied neighbour becomes occupied (#),
    /// an occupied seat with four or more occupied neighbours becomes empty. The last layout is the settled one.
    /// </summary>
    private IEnumerable<char[][]> Rounds()
    {
        var layout = Lines.Select(row => row.ToCharArray()).ToArray();
        yield return layout;

        while (true)
        {
            var next = layout.Select(row => (char[])row.Clone()).ToArray();
            var changed = false;

            for (var row = 0; row < layout.Length; row++)
            {
                for (var column = 0; column < layout[row].Length; column++)
                {
                    next[row][column] = (layout[row][column], OccupiedNeighbours(layout, row, column)) switch
                    {
                        ('L', 0) => '#',
                        ('#', >= 4) => 'L',
                        var (seat, _) => seat,
                    };
                    changed |= next[row][column] != layout[row][column];
                }
            }

            if (!changed)
            {
                yield break;
            }

            layout = next;
            yield return layout;
        }
    }

    private static int Occupied(char[][] layout) => layout.Sum(row => row.Count(seat => seat == '#'));

    public override ValueTask<string> Solve_1() => new(Occupied(Rounds().Last()).ToString());

    public override ValueTask<string> Solve_2() => throw new NotImplementedException();

    /// <summary>One frame per round: floor dim, empty seats blue, occupied seats gold.</summary>
    public async Task VisualizeAsync(TerminalAnimation animation, CancellationToken cancellationToken)
    {
        var round = 0;

        foreach (var layout in Rounds())
        {
            var frame = Ansi.RenderGrid(layout, seat => seat switch
            {
                '#' => new Rgb(255, 255, 102),
                'L' => new Rgb(90, 140, 255),
                _ => new Rgb(60, 60, 80),
            });

            await animation.FrameAsync($"Runda {round++}, upptagna: {Occupied(layout)}\n\n{frame}\n", cancellationToken);
        }

        await animation.HoldAsync(TimeSpan.FromSeconds(2), cancellationToken);
    }

    private static int OccupiedNeighbours(char[][] layout, int row, int column)
    {
        var count = 0;

        for (var dr = -1; dr <= 1; dr++)
        {
            for (var dc = -1; dc <= 1; dc++)
            {
                var (r, c) = (row + dr, column + dc);
                if ((dr, dc) != (0, 0) && r >= 0 && r < layout.Length && c >= 0 && c < layout[r].Length && layout[r][c] == '#')
                {
                    count++;
                }
            }
        }

        return count;
    }
}
