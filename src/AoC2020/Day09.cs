namespace AoC2020;

/// <summary>Encoding Error.</summary>
public class Day09 : Base2020Day
{
    private const int Preamble = 25;

    public Day09() { }

    public Day09(string input) : base(input) { }

    private long[] Numbers => [.. Lines.Select(long.Parse)];

    /// <summary>The first number that is not a sum of two different numbers among the previous 25.</summary>
    private static long FirstInvalid(long[] numbers)
    {
        for (var i = Preamble; i < numbers.Length; i++)
        {
            var window = numbers[(i - Preamble)..i];
            var isSum = window.Any(a => window.Any(b => a != b && a + b == numbers[i]));
            if (!isSum)
            {
                return numbers[i];
            }
        }

        throw new InvalidOperationException("Alla tal är summor av två bland de föregående.");
    }

    public override ValueTask<string> Solve_1() => new(FirstInvalid(Numbers).ToString());

    /// <summary>A contiguous run of at least two numbers summing to the invalid number; answer is min + max.</summary>
    public override ValueTask<string> Solve_2()
    {
        var numbers = Numbers;
        var invalid = FirstInvalid(numbers);

        for (var start = 0; start < numbers.Length; start++)
        {
            var sum = numbers[start];
            for (var end = start + 1; end < numbers.Length && sum < invalid; end++)
            {
                sum += numbers[end];
                if (sum == invalid)
                {
                    var run = numbers[start..(end + 1)];
                    return new((run.Min() + run.Max()).ToString());
                }
            }
        }

        throw new InvalidOperationException($"Ingen sammanhängande följd summerar till {invalid}.");
    }
}
