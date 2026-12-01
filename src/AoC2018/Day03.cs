namespace AoC2018;

/// <summary>No Matter How You Slice It.</summary>
public class Day03 : Base2018Day
{
    public Day03() { }

    public Day03(string input) : base(input) { }

    private sealed record Claim(int Id, int Left, int Top, int Width, int Height)
    {
        public IEnumerable<(int X, int Y)> Squares() =>
            from x in Enumerable.Range(Left, Width)
            from y in Enumerable.Range(Top, Height)
            select (x, y);
    }

    /// <summary>Parses "#1 @ 3,2: 5x4".</summary>
    private List<Claim> Claims() =>
    [
        .. Lines.Select(line => line.Split(' ')).Select(parts =>
        {
            var position = parts[2].TrimEnd(':').Split(',');
            var size = parts[3].Split('x');
            return new Claim(
                int.Parse(parts[0][1..]), int.Parse(position[0]), int.Parse(position[1]), int.Parse(size[0]), int.Parse(size[1]));
        }),
    ];

    private static Dictionary<(int X, int Y), int> ClaimsPerSquare(IEnumerable<Claim> claims) =>
        claims.SelectMany(c => c.Squares()).CountBy(square => square).ToDictionary();

    public override ValueTask<string> Solve_1() =>
        new(ClaimsPerSquare(Claims()).Values.Count(count => count >= 2).ToString());

    public override ValueTask<string> Solve_2()
    {
        var claims = Claims();
        var perSquare = ClaimsPerSquare(claims);

        return new(claims.Single(c => c.Squares().All(square => perSquare[square] == 1)).Id.ToString());
    }
}
