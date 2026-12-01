namespace AoC2021;

/// <summary>Giant Squid.</summary>
public class Day04 : Base2021Day
{
    private const int Size = 5;

    public Day04() { }

    public Day04(string input) : base(input) { }

    private sealed class Board(int[] numbers)
    {
        private readonly bool[] _marked = new bool[numbers.Length];

        public bool HasWon { get; private set; }

        /// <returns>True when this number made the board win.</returns>
        public bool Mark(int number)
        {
            var index = Array.IndexOf(numbers, number);
            if (HasWon || index < 0)
            {
                return false;
            }

            _marked[index] = true;
            var (row, column) = (index / Size, index % Size);
            HasWon = Enumerable.Range(0, Size).All(c => _marked[row * Size + c])
                     || Enumerable.Range(0, Size).All(r => _marked[r * Size + column]);
            return HasWon;
        }

        public int UnmarkedSum => numbers.Where((_, i) => !_marked[i]).Sum();
    }

    /// <summary>Scores (unmarked sum times the winning number) in the order the boards win.</summary>
    private IEnumerable<int> WinningScores()
    {
        var draws = Lines[0].Split(',').Select(int.Parse);
        var boards = Input.Split("\n\n").Skip(1)
            .Select(block => new Board([.. block.Split([' ', '\n'], StringSplitOptions.RemoveEmptyEntries).Select(int.Parse)]))
            .ToList();

        foreach (var number in draws)
        {
            foreach (var board in boards)
            {
                if (board.Mark(number))
                {
                    yield return board.UnmarkedSum * number;
                }
            }
        }
    }

    public override ValueTask<string> Solve_1() => new(WinningScores().First().ToString());

    public override ValueTask<string> Solve_2() => new(WinningScores().Last().ToString());
}
