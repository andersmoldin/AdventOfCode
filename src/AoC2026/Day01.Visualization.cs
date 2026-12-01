using Common;

namespace AoC2026;

/// <summary>
/// The scene: crates pile up in stacks in the dusty shed, one stack per kind, and an elf sorts the stacks by
/// height. For each part the elf carries a crate from three stacks (the tallest, then the smallest) out to a
/// train wagon, and a star rises from the wagon into the tree. No ids or answers are shown.
/// </summary>
public partial class Day01 : IVisualizedDay
{
    private const int Width = 80;
    private const int Height = 21;
    private const int Floor = 18;
    private const int StackTop = 8;
    private const int Door = 39;
    private const int TrainX = 42;

    private static readonly string[] Crates = ["[#]", "[=]", "[o]", "[%]", "[+]", "[x]", "[~]", "[@]"];

    private static readonly Rgb[] CrateColours =
    [
        new(200, 140, 70), new(120, 170, 220), new(210, 90, 90), new(140, 200, 120),
        new(220, 190, 90), new(190, 120, 210), new(100, 200, 200), new(230, 230, 230),
    ];

    private sealed class Stack(int kind)
    {
        public int Kind { get; } = kind;
        public int Height { get; set; }
        public bool Lit { get; set; }
    }

    public async Task VisualizeAsync(TerminalAnimation animation, CancellationToken cancellationToken)
    {
        var counts = Lines.Select(long.Parse).GroupBy(id => id).ToDictionary(g => g.Key, g => g.Count());

        // At most eight stacks fit in the shed: keep the four most and four least common kinds.
        var shown = counts.Count <= 8
            ? counts.Keys.ToHashSet()
            : counts.OrderByDescending(c => c.Value).Take(4).Concat(counts.OrderBy(c => c.Value).Take(4))
                .Select(c => c.Key).ToHashSet();
        var max = counts.Where(c => shown.Contains(c.Key)).Max(c => c.Value);
        int Scaled(int count) => max <= Floor - StackTop ? count : (int)Math.Ceiling(count * (double)(Floor - StackTop) / max);

        var canvas = new Canvas(Width, Height);
        var tree = new ChristmasTree(centreX: 70, topY: 1, earned: 0);
        var stacks = new List<Stack>();
        var stackOf = new Dictionary<long, Stack>();
        var cargo = new List<(int X, string Crate, Rgb Colour)>();
        var frame = 0;
        var trainShift = 0;
        (int X, bool Carrying, Stack? Holding)? elf = null;
        (int X, int Y, Stack Stack)? flying = null;

        void DrawScene(int _)
        {
            tree.Draw(canvas, frame);
            DrawShed(canvas);

            for (var i = 0; i < stacks.Count; i++)
            {
                var stack = stacks[i];
                var colour = stack.Lit && frame % 4 < 2 ? Palette.Gold : CrateColours[stack.Kind];
                for (var h = 0; h < stack.Height; h++)
                {
                    canvas.Text(StackX(i), Floor - h, Crates[stack.Kind], colour);
                }
            }

            DrawTrain(canvas, TrainX + trainShift, frame, cargo);

            if (elf is { } e)
            {
                Elf.Draw(canvas, e.X, Floor, e.X, e.Carrying);
                if (e.Holding is { } held)
                {
                    canvas.Text(e.X, Floor - Elf.Height, Crates[held.Kind], CrateColours[held.Kind]);
                }
            }

            if (flying is { } f)
            {
                canvas.Text(f.X, f.Y, Crates[f.Stack.Kind], CrateColours[f.Stack.Kind]);
            }
        }

        async Task Show()
        {
            canvas.Clear();
            DrawScene(frame);
            await animation.FrameAsync(canvas.Render(), cancellationToken);
            frame++;
        }

        async Task Hold(int frames)
        {
            for (var i = 0; i < frames; i++)
            {
                await Show();
            }
        }

        await Hold(6);

        // Counting: every container in the list drops onto the stack of its kind.
        var running = new Dictionary<long, int>();
        var ids = Lines.Select(long.Parse).Where(shown.Contains).ToList();
        var batch = Math.Max(1, ids.Count / 60);
        for (var i = 0; i < ids.Count; i++)
        {
            var id = ids[i];
            if (!stackOf.TryGetValue(id, out var stack))
            {
                stack = new Stack(stacks.Count % Crates.Length);
                stacks.Add(stack);
                stackOf[id] = stack;
            }

            running[id] = running.GetValueOrDefault(id) + 1;
            var target = Scaled(running[id]);
            if (target > stack.Height && i % batch == 0)
            {
                var x = StackX(stacks.IndexOf(stack));
                for (var y = StackTop - 1; y < Floor - stack.Height; y += 3)
                {
                    flying = (x, y, stack);
                    await Show();
                }

                flying = null;
            }

            stack.Height = target;
            if (i % batch == 0)
            {
                await Show();
            }
        }

        await Hold(8);

        // Sorting: the elf swaps neighbouring stacks until the tallest stand first (a bubble sort).
        elf = (Door, false, null);
        for (var pass = 0; pass < stacks.Count; pass++)
        {
            for (var i = 0; i + 1 < stacks.Count - pass; i++)
            {
                if (counts[KeyOf(stacks[i])] < counts[KeyOf(stacks[i + 1])])
                {
                    stacks[i].Lit = stacks[i + 1].Lit = true;
                    elf = (StackX(i) + 2, false, null);
                    await Show();
                    (stacks[i], stacks[i + 1]) = (stacks[i + 1], stacks[i]);
                    await Show();
                    stacks[i].Lit = stacks[i + 1].Lit = false;
                }
            }
        }

        await Hold(6);

        // Part 1 takes the three tallest stacks to the first wagon, part 2 the three smallest to the second.
        foreach (var (part, chosen, wagonX) in new[]
        {
            (1, stacks.Take(3).ToList(), TrainX + 1),
            (2, stacks.Skip(Math.Max(0, stacks.Count - 3)).ToList(), TrainX + 14),
        })
        {
            chosen.ForEach(s => s.Lit = true);
            await Hold(6);

            for (var k = 0; k < chosen.Count; k++)
            {
                var stack = chosen[k];
                var stackX = StackX(stacks.IndexOf(stack));
                await Walk(elf!.Value.X, stackX, null);
                stack.Height = Math.Max(0, stack.Height - 1);
                stack.Lit = false;
                await Walk(stackX, Door, stack);

                // Toss the crate in a little arc onto the wagon.
                elf = (Door, false, null);
                var slotX = wagonX + 3 * k;
                for (var s = 1; s <= 6; s++)
                {
                    var t = s / 6.0;
                    var x = (int)Math.Round(Door + (slotX - Door) * t);
                    var y = (int)Math.Round((Floor - Elf.Height) * (1 - t) + 15 * t - 4 * Math.Sin(Math.PI * t));
                    flying = (x, y, stack);
                    await Show();
                }

                flying = null;
                cargo.Add((slotX - TrainX, Crates[stack.Kind], CrateColours[stack.Kind]));
                await Show();
            }

            await Hold(4);
            await StarFlight.FlyAsync(animation, canvas, f => { frame++; DrawScene(f); }, (wagonX + 4, 13), tree, tree.Earned, cancellationToken);
            await Hold(4);
        }

        // The train leaves with its cargo while the elf waves it off.
        elf = (Door - 3, true, null);
        for (var speed = 0; TrainX + trainShift < Width; speed++)
        {
            trainShift += 1 + speed / 6;
            await Show();
        }

        await Hold(15);

        async Task Walk(int from, int to, Stack? holding)
        {
            var step = from < to ? 3 : -3;
            for (var x = from; step > 0 ? x < to : x > to; x += step)
            {
                elf = (x, holding is not null, holding);
                await Show();
            }

            elf = (to, holding is not null, holding);
            await Show();
        }

        long KeyOf(Stack stack) => stackOf.First(p => p.Value == stack).Key;
    }

    private static int StackX(int index) => 4 + 4 * index;

    private static void DrawShed(Canvas canvas)
    {
        // A low roof: a ridge on top and eaves sloping out over the walls.
        for (var x = 3; x <= Door - 3; x++)
        {
            canvas.Put(x, 4, '_', Palette.Wood);
        }

        canvas.Put(2, 5, '/', Palette.Wood);
        canvas.Put(Door - 2, 5, '\\', Palette.Wood);
        canvas.Put(0, 6, '/', Palette.Wood);
        canvas.Put(Door, 6, '\\', Palette.Wood);
        for (var x = 1; x < Door; x++)
        {
            canvas.Put(x, 6, '_', Palette.Wood);
        }

        for (var y = 7; y <= Floor; y++)
        {
            canvas.Put(1, y, '|', Palette.Wood);
            if (y < 13)
            {
                canvas.Put(Door - 1, y, '|', Palette.Wood);
            }
        }

        canvas.Text(2, 7, "\\_", Palette.Web);
        canvas.Text(Door - 3, 7, "_/", Palette.Web);
        canvas.Put(2, 8, '\\', Palette.Web);
        foreach (var (x, y) in new[] { (7, 9), (15, 11), (23, 8), (30, 10), (12, 13), (34, 12) })
        {
            canvas.Put(x, y, '.', Palette.Dim);
        }

        for (var x = 0; x < Width; x++)
        {
            canvas.Put(x, Floor + 1, x < Door ? '_' : x % 3 == 0 ? '+' : '=', x < Door ? Palette.Wood : Palette.Steel);
        }
    }

    private static void DrawTrain(Canvas canvas, int x, int frame, List<(int X, string Crate, Rgb Colour)> cargo)
    {
        string[] train =
        [
            "._________.  ._________.   _||____",
            "|_________|--|_________|--|  []  |>",
            " O       O    O       O   'O-O--O'",
        ];
        canvas.Sprite(x, Floor - 2, train, Palette.Steel);

        foreach (var (dx, crate, colour) in cargo)
        {
            canvas.Text(x + dx, Floor - 3, crate, colour);
        }

        // Puffs of smoke drift up and back from the chimney.
        for (var p = 0; p < 3; p++)
        {
            var age = (frame + p * 3) % 9;
            canvas.Put(x + 28 - age / 2, Floor - 3 - age / 2, age < 4 ? 'o' : age < 7 ? 'O' : '.', Palette.Smoke);
        }
    }
}
