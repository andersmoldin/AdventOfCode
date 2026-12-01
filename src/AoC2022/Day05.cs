namespace AoC2022;

/// <summary>Supply Stacks.</summary>
public class Day05 : Base2022Day
{
    public Day05() { }

    public Day05(string input) : base(input) { }

    /// <summary>
    /// The drawing is read column by column: the stack numbers line tells where each stack's letters are.
    /// Each stack is a string with the top crate first.
    /// </summary>
    private (List<string> Stacks, IEnumerable<(int Amount, int From, int To)> Moves) Parse()
    {
        var sections = Input.Split("\n\n");
        var drawing = sections[0].Split('\n');
        var numbers = drawing[^1];

        var stacks = Enumerable.Range(0, numbers.Length)
            .Where(column => char.IsDigit(numbers[column]))
            .Select(column => string.Concat(drawing[..^1].Select(row => column < row.Length ? row[column] : ' ').Where(char.IsLetter)))
            .ToList();

        var moves = sections[1].Split('\n')
            .Select(line => line.Split(' '))
            .Select(words => (int.Parse(words[1]), int.Parse(words[3]) - 1, int.Parse(words[5]) - 1));

        return (stacks, moves);
    }

    private string TopsAfterMoving(bool keepOrder)
    {
        var (stacks, moves) = Parse();

        foreach (var (amount, from, to) in moves)
        {
            var lifted = stacks[from][..amount];
            stacks[from] = stacks[from][amount..];
            stacks[to] = (keepOrder ? lifted : new string([.. lifted.Reverse()])) + stacks[to];
        }

        return string.Concat(stacks.Where(stack => stack.Length > 0).Select(stack => stack[0]));
    }

    /// <summary>The crane moves one crate at a time, which reverses the lifted crates.</summary>
    public override ValueTask<string> Solve_1() => new(TopsAfterMoving(keepOrder: false));

    /// <summary>The crane moves several crates at once, keeping their order.</summary>
    public override ValueTask<string> Solve_2() => new(TopsAfterMoving(keepOrder: true));
}
