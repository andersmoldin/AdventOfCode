// Mall för en ny dag: kopiera till src/AoC<år>/Day<dd>.cs och byt år, dag och titel.
// Båda konstruktorerna behövs: den tomma läser den riktiga indatan, den med sträng används av tester
// och av "--input <fil>".
namespace AoC2026;

/// <summary>Pusslets titel.</summary>
public class Day01 : Base2026Day
{
    public Day01() { }

    public Day01(string input) : base(input) { }

    // Input: hela indatan, \r\n blir \n och avslutande radbrytningar är borta.
    // Lines: Input uppdelad per rad.

    public override ValueTask<string> Solve_1() => throw new NotImplementedException();

    public override ValueTask<string> Solve_2() => throw new NotImplementedException();
}
