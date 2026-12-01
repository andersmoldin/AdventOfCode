namespace AoC2022;

/// <summary>Rock Paper Scissors.</summary>
public class Day02 : Base2022Day
{
    public Day02() { }

    public Day02(string input) : base(input) { }

    /// <summary>Rock = 0, paper = 1, scissors = 2; the shape after another beats it.</summary>
    private static int Score(int opponent, int me) => me + 1 + (me - opponent + 4) % 3 * 3;

    private IEnumerable<(int Opponent, int Column)> Rounds => Lines.Select(line => (line[0] - 'A', line[2] - 'X'));

    /// <summary>The second column is my shape.</summary>
    public override ValueTask<string> Solve_1() => new(Rounds.Sum(r => Score(r.Opponent, r.Column)).ToString());

    /// <summary>The second column is the outcome: X lose, Y draw, Z win.</summary>
    public override ValueTask<string> Solve_2() =>
        new(Rounds.Sum(r => Score(r.Opponent, (r.Opponent + r.Column + 2) % 3)).ToString());
}
