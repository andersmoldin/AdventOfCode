namespace AoC2019;

/// <summary>1202 Program Alarm.</summary>
public class Day02 : Base2019Day
{
    private const int Target = 19690720;

    public Day02() { }

    public Day02(string input) : base(input) { }

    private int[] Program => [.. Input.Split(',').Select(int.Parse)];

    public override ValueTask<string> Solve_1() => new(Intcode.Run(Program, noun: 12, verb: 2).ToString());

    public override ValueTask<string> Solve_2()
    {
        var program = Program;

        for (var noun = 0; noun < 100; noun++)
        {
            for (var verb = 0; verb < 100; verb++)
            {
                if (Intcode.Run(program, noun, verb) == Target)
                {
                    return new((100 * noun + verb).ToString());
                }
            }
        }

        throw new InvalidOperationException($"Ingen kombination av noun och verb ger {Target}.");
    }

    private static class Intcode
    {
        private enum Opcode
        {
            Add = 1,
            Multiply = 2,
            Halt = 99,
        }

        /// <summary>Runs a fresh copy of <paramref name="program"/> and returns what is left in address 0.</summary>
        public static int Run(int[] program, int noun, int verb)
        {
            var memory = (int[])program.Clone();
            (memory[1], memory[2]) = (noun, verb);

            for (var pointer = 0; ; pointer += 4)
            {
                switch ((Opcode)memory[pointer])
                {
                    case Opcode.Add:
                        memory[memory[pointer + 3]] = memory[memory[pointer + 1]] + memory[memory[pointer + 2]];
                        break;
                    case Opcode.Multiply:
                        memory[memory[pointer + 3]] = memory[memory[pointer + 1]] * memory[memory[pointer + 2]];
                        break;
                    case Opcode.Halt:
                        return memory[0];
                    default:
                        throw new InvalidOperationException($"Okänd opcode {memory[pointer]} på adress {pointer}.");
                }
            }
        }
    }
}
