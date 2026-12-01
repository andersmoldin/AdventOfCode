namespace AoC2020;

/// <summary>Seating System. Only part 1 was solved.</summary>
public class Day11 : Base2020Day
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

    public override ValueTask<string> Solve_1() => new(Rounds().Last().Sum(row => row.Count(seat => seat == '#')).ToString());

    public override ValueTask<string> Solve_2() => throw new NotImplementedException();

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
