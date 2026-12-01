namespace AoC2021;

/// <summary>Dive!</summary>
public class Day02 : Base2021Day
{
    public Day02() { }

    public Day02(string input) : base(input) { }

    private IEnumerable<(string Direction, int Units)> Commands =>
        Lines.Select(line => line.Split(' ')).Select(parts => (parts[0], int.Parse(parts[1])));

    public override ValueTask<string> Solve_1()
    {
        var (horizontal, depth) = Commands.Aggregate((Horizontal: 0, Depth: 0), (state, command) => command switch
        {
            ("forward", var x) => state with { Horizontal = state.Horizontal + x },
            ("down", var x) => state with { Depth = state.Depth + x },
            ("up", var x) => state with { Depth = state.Depth - x },
            _ => throw new InvalidOperationException($"Okänt kommando {command.Direction}."),
        });

        return new((horizontal * depth).ToString());
    }

    /// <summary>Down and up change the aim; forward moves and dives by aim times units.</summary>
    public override ValueTask<string> Solve_2()
    {
        var (_, horizontal, depth) = Commands.Aggregate((Aim: 0, Horizontal: 0, Depth: 0L), (state, command) => command switch
        {
            ("forward", var x) => state with { Horizontal = state.Horizontal + x, Depth = state.Depth + (long)state.Aim * x },
            ("down", var x) => state with { Aim = state.Aim + x },
            ("up", var x) => state with { Aim = state.Aim - x },
            _ => throw new InvalidOperationException($"Okänt kommando {command.Direction}."),
        });

        return new((horizontal * depth).ToString());
    }
}
