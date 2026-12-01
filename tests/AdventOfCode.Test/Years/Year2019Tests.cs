using AoC2019;
using static AdventOfCode.Test.Years.Solve;

namespace AdventOfCode.Test.Years;

/// <summary>Handwritten inputs with answers worked out by hand; no puzzle text or real input.</summary>
public class Year2019Tests
{
    [Test]
    public async Task Day01_fuel_including_fuel_for_the_fuel()
    {
        Assert.That(await Part1(new Day01("12\n100\n")), Is.EqualTo("33"));
        Assert.That(await Part2(new Day01("12\n100\n")), Is.EqualTo("41"));
    }

    /// <summary>
    /// 100 cells, because part 2 tries every noun and verb from 0 to 99 as an address.
    /// Cell 12 = 7, cell 13 = 19690000, cell 14 = 720; the program adds two cells into cell 0 and halts.
    /// </summary>
    [Test]
    public async Task Day02_runs_the_intcode_program_and_searches_noun_and_verb()
    {
        var memory = new int[100];
        (memory[0], memory[4], memory[12], memory[13], memory[14]) = (1, 99, 7, 19690000, 720);
        var input = string.Join(',', memory) + "\n";

        Assert.That(await Part1(new Day02(input)), Is.EqualTo("9"));
        Assert.That(await Part2(new Day02(input)), Is.EqualTo("1314"));
    }
}
