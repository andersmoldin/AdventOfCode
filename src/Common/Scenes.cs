namespace Common;

// Shared pieces for the advent scenes: a character canvas, a stick-figure elf, the Christmas tree in the corner
// that collects one ornament per star, and the spinning star that flies up into it.

/// <summary>A grid of coloured characters that is drawn to and then rendered as one frame.</summary>
public sealed class Canvas
{
    private readonly char[,] _chars;
    private readonly Rgb[,] _colours;

    public Canvas(int width, int height)
    {
        Width = width;
        Height = height;
        _chars = new char[height, width];
        _colours = new Rgb[height, width];
        Clear();
    }

    public int Width { get; }

    public int Height { get; }

    public void Clear()
    {
        for (var y = 0; y < Height; y++)
        {
            for (var x = 0; x < Width; x++)
            {
                _chars[y, x] = ' ';
                _colours[y, x] = Palette.Text;
            }
        }
    }

    public void Put(int x, int y, char c, Rgb colour)
    {
        if (x >= 0 && x < Width && y >= 0 && y < Height)
        {
            _chars[y, x] = c;
            _colours[y, x] = colour;
        }
    }

    /// <summary>Writes text; spaces are transparent and leave what is underneath.</summary>
    public void Text(int x, int y, string text, Rgb colour)
    {
        for (var i = 0; i < text.Length; i++)
        {
            if (text[i] != ' ')
            {
                Put(x + i, y, text[i], colour);
            }
        }
    }

    public void Sprite(int x, int y, IReadOnlyList<string> lines, Rgb colour)
    {
        for (var i = 0; i < lines.Count; i++)
        {
            Text(x, y + i, lines[i], colour);
        }
    }

    public string Render()
    {
        var builder = new System.Text.StringBuilder();
        for (var y = 0; y < Height; y++)
        {
            if (y > 0)
            {
                builder.Append('\n');
            }

            Rgb? current = null;
            for (var x = 0; x < Width; x++)
            {
                if (_chars[y, x] != ' ' && current != _colours[y, x])
                {
                    current = _colours[y, x];
                    builder.Append(Ansi.Foreground(current.Value.R, current.Value.G, current.Value.B));
                }

                builder.Append(_chars[y, x]);
            }

            builder.Append(Ansi.Reset);
        }

        return builder.ToString();
    }
}

/// <summary>Colours in the spirit of a dark advent calendar.</summary>
public static class Palette
{
    public static readonly Rgb Text = new(204, 204, 204);
    public static readonly Rgb Dim = new(70, 70, 90);
    public static readonly Rgb Wood = new(150, 100, 60);
    public static readonly Rgb Green = new(0, 153, 0);
    public static readonly Rgb Gold = new(255, 255, 102);
    public static readonly Rgb PaleGold = new(170, 150, 60);
    public static readonly Rgb Red = new(255, 0, 0);
    public static readonly Rgb Steel = new(150, 160, 190);
    public static readonly Rgb Smoke = new(110, 110, 120);
    public static readonly Rgb Web = new(55, 55, 70);

    public static readonly Rgb[] Ornaments = [new(255, 0, 0), new(102, 153, 255), new(255, 153, 0), new(204, 102, 255)];
}

/// <summary>A stick-figure elf: a red hat, a head, arms and legs that take turns when walking.</summary>
public static class Elf
{
    public const int Height = 4;

    /// <summary>Draws the elf with its feet on <paramref name="feetY"/>. Carrying, the arms go up.</summary>
    public static void Draw(Canvas canvas, int x, int feetY, int step, bool carrying)
    {
        canvas.Put(x + 1, feetY - 3, '^', Palette.Red);
        canvas.Put(x + 1, feetY - 2, 'o', Palette.Text);
        canvas.Text(x, feetY - 1, carrying ? "\\|/" : "/|\\", Palette.Text);
        canvas.Text(x, feetY, step % 2 == 0 ? "/ \\" : " | ", Palette.Text);
    }
}

/// <summary>
/// The tree in the top right corner. It has 24 places, one per star of the year: 23 ornaments filled from the
/// bottom up and the star on top. Places that are still waiting are faint dots.
/// </summary>
public sealed class ChristmasTree
{
    public const int Stars = 24;

    // Ornaments per row from the top: three tiers that widen downwards, 23 ornaments in all.
    private static readonly int[] RowSlots = [1, 2, 3, 2, 3, 4, 3, 5];

    private readonly int _centreX;
    private readonly int _topY;
    private readonly List<(int X, int Y)> _slots = [];

    public ChristmasTree(int centreX, int topY, int earned)
    {
        _centreX = centreX;
        _topY = topY;
        Earned = earned;

        // Slots are numbered bottom-up, left to right; the last one is the top star.
        for (var row = RowSlots.Length - 1; row >= 0; row--)
        {
            var count = RowSlots[row];
            for (var i = 0; i < count; i++)
            {
                _slots.Add((centreX - (count - 1) + 2 * i, topY + 1 + row));
            }
        }

        _slots.Add((centreX, topY));
    }

    /// <summary>How many stars have landed in the tree.</summary>
    public int Earned { get; set; }

    public (int X, int Y) Slot(int star) => _slots[star];

    public void Draw(Canvas canvas, int frame)
    {
        for (var row = 0; row < RowSlots.Length; row++)
        {
            var half = RowSlots[row];
            canvas.Put(_centreX - half, _topY + 1 + row, '/', Palette.Green);
            canvas.Put(_centreX + half, _topY + 1 + row, '\\', Palette.Green);
            for (var x = _centreX - half + 1; x < _centreX + half; x++)
            {
                canvas.Put(x, _topY + 1 + row, '~', new Rgb(0, 90, 0));
            }
        }

        canvas.Text(_centreX - 1, _topY + 1 + RowSlots.Length, "|_|", Palette.Wood);

        for (var star = 0; star < Stars; star++)
        {
            var (x, y) = _slots[star];
            if (star == Stars - 1)
            {
                canvas.Put(x, y, star < Earned ? '*' : '+', star < Earned ? Palette.Gold : Palette.Dim);
            }
            else if (star < Earned)
            {
                // The newest ornaments twinkle now and then.
                var twinkle = (frame + star * 7) % 23 == 0;
                canvas.Put(x, y, twinkle ? '*' : 'o', twinkle ? Palette.Gold : Palette.Ornaments[star % Palette.Ornaments.Length]);
            }
            else
            {
                canvas.Put(x, y, '.', Palette.Dim);
            }
        }
    }
}

/// <summary>
/// The star that appears when a part is solved: it rises while spinning around its own upright axis, with rays
/// flashing around it, then flies in an arc and lands in its place in the tree.
/// </summary>
public static class StarFlight
{
    // One turn: face on, turning, edge on, turning back.
    private static readonly string[][] Spin =
    [
        [" \\|/ ", "--*--", " /|\\ "],
        ["  |  ", " -*- ", "  |  "],
        ["  |  ", "  |  ", "  |  "],
        ["  |  ", " -*- ", "  |  "],
    ];

    /// <summary>
    /// Plays the star from <paramref name="start"/> into the tree. <paramref name="drawScene"/> draws everything
    /// else in the frame (tree included) onto a cleared canvas; it gets the frame number.
    /// </summary>
    public static async Task FlyAsync(
        TerminalAnimation animation,
        Canvas canvas,
        Action<int> drawScene,
        (int X, int Y) start,
        ChristmasTree tree,
        int star,
        CancellationToken cancellationToken)
    {
        const int riseFrames = 14;
        const int arcFrames = 18;
        const int riseHeight = 6;
        var (tx, ty) = tree.Slot(star);
        var trail = new Queue<(int X, int Y)>();

        for (var f = 0; f < riseFrames + arcFrames; f++)
        {
            double x, y;
            if (f < riseFrames)
            {
                // Ease out: fast at first, slowing at the top.
                var t = (double)f / riseFrames;
                x = start.X;
                y = start.Y - riseHeight * (1 - (1 - t) * (1 - t));
            }
            else
            {
                // A quadratic Bézier from the top of the rise, through a point high above, down into the tree.
                var t = (double)(f - riseFrames + 1) / arcFrames;
                var (x0, y0) = (start.X, start.Y - riseHeight);
                var (cx, cy) = ((x0 + tx) / 2.0, Math.Min(y0, ty) - 7);
                x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * tx;
                y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * ty;
            }

            var (sx, sy) = ((int)Math.Round(x), (int)Math.Round(y));
            canvas.Clear();
            drawScene(f);

            foreach (var (px, py) in trail)
            {
                canvas.Put(px, py, '.', Palette.PaleGold);
            }

            if (f < riseFrames + arcFrames - 5)
            {
                var sprite = Spin[f % Spin.Length];
                var rays = f % 2 == 0 ? Palette.Gold : Palette.PaleGold;
                canvas.Sprite(sx - 2, sy - 1, sprite, rays);
                canvas.Put(sx, sy, sprite[1][2] == '*' ? '*' : '|', Palette.Gold);
                if (f % 3 == 0)
                {
                    // Sparkles flicking off the star.
                    canvas.Put(sx - 3, sy - 2, '\'', Palette.PaleGold);
                    canvas.Put(sx + 3, sy + 2, '.', Palette.PaleGold);
                }
            }
            else
            {
                canvas.Put(sx, sy, '*', Palette.Gold);
            }

            trail.Enqueue((sx, sy));
            if (trail.Count > 4)
            {
                trail.Dequeue();
            }

            await animation.FrameAsync(canvas.Render(), cancellationToken);
        }

        // Landing: the star takes its place and flashes.
        tree.Earned = Math.Max(tree.Earned, star + 1);
        for (var f = 0; f < 6; f++)
        {
            canvas.Clear();
            drawScene(f);
            if (f % 2 == 0)
            {
                canvas.Text(tx - 1, ty, "-*-", Palette.Gold);
                canvas.Put(tx, ty - 1, '|', Palette.PaleGold);
                canvas.Put(tx, ty + 1, '|', Palette.PaleGold);
            }

            await animation.FrameAsync(canvas.Render(), cancellationToken);
        }
    }
}
