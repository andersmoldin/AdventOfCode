namespace AoC2022;

/// <summary>Calorie Counting.</summary>
public class Day01 : Base2022Day
{
    public Day01() { }

    public Day01(string input) : base(input) { }

    /// <summary>Each elf's items are separated from the next elf's by a blank line.</summary>
    private IEnumerable<int> CaloriesPerElf => Input.Split("\n\n").Select(elf => elf.Split('\n').Sum(int.Parse));

    public override ValueTask<string> Solve_1() => new(CaloriesPerElf.Max().ToString());

    public override ValueTask<string> Solve_2() => new(CaloriesPerElf.OrderDescending().Take(3).Sum().ToString());
}
