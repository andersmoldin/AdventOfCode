namespace AoC2019;

/// <summary>The Tyranny of the Rocket Equation.</summary>
public class Day01 : Base2019Day
{
    public Day01() { }

    public Day01(string input) : base(input) { }

    private IEnumerable<int> Masses => Lines.Select(int.Parse);

    private static int FuelFor(int mass) => mass / 3 - 2;

    /// <summary>Fuel also needs fuel, until the extra fuel would be zero or negative.</summary>
    private static int FuelIncludingFuel(int mass)
    {
        var fuel = FuelFor(mass);
        return fuel <= 0 ? 0 : fuel + FuelIncludingFuel(fuel);
    }

    public override ValueTask<string> Solve_1() => new(Masses.Sum(FuelFor).ToString());

    public override ValueTask<string> Solve_2() => new(Masses.Sum(FuelIncludingFuel).ToString());
}
