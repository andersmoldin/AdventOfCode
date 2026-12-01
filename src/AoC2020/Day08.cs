namespace AoC2020;

/// <summary>Handheld Halting.</summary>
public class Day08 : Base2020Day
{
    public Day08() { }

    public Day08(string input) : base(input) { }

    private sealed record Instruction(string Operation, int Argument);

    private Instruction[] BootCode => [.. Lines.Select(line => line.Split(' ')).Select(p => new Instruction(p[0], int.Parse(p[1])))];

    /// <summary>Runs until an instruction is about to run a second time, or the program ends.</summary>
    private static (bool Terminated, int Accumulator) Run(Instruction[] code)
    {
        var executed = new bool[code.Length];
        var accumulator = 0;
        var pointer = 0;

        while (pointer < code.Length)
        {
            if (executed[pointer])
            {
                return (false, accumulator);
            }

            executed[pointer] = true;
            var (operation, argument) = code[pointer];
            switch (operation)
            {
                case "acc":
                    accumulator += argument;
                    pointer++;
                    break;
                case "jmp":
                    pointer += argument;
                    break;
                case "nop":
                    pointer++;
                    break;
                default:
                    throw new InvalidOperationException($"Okänd instruktion {operation}.");
            }
        }

        return (true, accumulator);
    }

    public override ValueTask<string> Solve_1() => new(Run(BootCode).Accumulator.ToString());

    /// <summary>Swaps one jmp/nop at a time until the program ends normally.</summary>
    public override ValueTask<string> Solve_2()
    {
        var code = BootCode;

        for (var i = 0; i < code.Length; i++)
        {
            var original = code[i];
            if (original.Operation == "acc")
            {
                continue;
            }

            code[i] = original with { Operation = original.Operation == "jmp" ? "nop" : "jmp" };
            var (terminated, accumulator) = Run(code);
            code[i] = original;

            if (terminated)
            {
                return new(accumulator.ToString());
            }
        }

        throw new InvalidOperationException("Inget enskilt byte får programmet att avslutas.");
    }
}
