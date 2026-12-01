namespace Common;

/// <summary>
/// Draws a visualization frame by frame in the terminal. Run it under <c>asciinema rec</c>
/// (see <c>scripts/record.sh</c>) to get a recording for the Pages site and a GIF.
/// </summary>
public sealed class TerminalAnimation(TextWriter output, TimeSpan frameDelay, TimeProvider time) : IAsyncDisposable
{
    private const string HideCursor = "\e[?25l";
    private const string ShowCursor = "\e[?25h";
    private const string HomeAndClear = "\e[H\e[2J";
    private const string ClearToEndOfLine = "\e[K";
    private const string ClearToEndOfScreen = "\e[J";

    private string[]? _previous;

    /// <summary>
    /// Replaces the screen with <paramref name="frame"/> and keeps it there for the frame delay.
    /// After the first frame only the lines that changed are rewritten, which keeps recordings small.
    /// </summary>
    public async Task FrameAsync(string frame, CancellationToken cancellationToken = default)
    {
        var lines = frame.Split('\n');

        if (_previous is null)
        {
            output.Write(HideCursor);
            output.Write(HomeAndClear);
            output.Write(frame);
        }
        else
        {
            for (var i = 0; i < lines.Length; i++)
            {
                if (i >= _previous.Length || lines[i] != _previous[i])
                {
                    output.Write($"\e[{i + 1};1H{lines[i]}{ClearToEndOfLine}");
                }
            }

            if (lines.Length < _previous.Length)
            {
                output.Write($"\e[{lines.Length + 1};1H{ClearToEndOfScreen}");
            }

            // Leave the cursor below the frame, where it would be after a full redraw.
            output.Write($"\e[{lines.Length + 1};1H");
        }

        _previous = lines;
        await output.FlushAsync(cancellationToken);

        if (frameDelay > TimeSpan.Zero)
        {
            await Task.Delay(frameDelay, time, cancellationToken);
        }
    }

    /// <summary>Keeps the current frame on screen a little longer, e.g. at the end.</summary>
    public Task HoldAsync(TimeSpan duration, CancellationToken cancellationToken = default) =>
        duration > TimeSpan.Zero ? Task.Delay(duration, time, cancellationToken) : Task.CompletedTask;

    public async ValueTask DisposeAsync()
    {
        output.Write(ShowCursor);
        output.Write('\n');
        await output.FlushAsync();
    }
}

/// <summary>A day that can show its solution as a terminal animation.</summary>
public interface IVisualizedDay
{
    /// <summary>The delay between frames when <c>--delay-ms</c> is not given.</summary>
    TimeSpan DefaultFrameDelay => TimeSpan.FromMilliseconds(80);

    Task VisualizeAsync(TerminalAnimation animation, CancellationToken cancellationToken);
}

/// <summary>24-bit colour helpers for frames.</summary>
public static class Ansi
{
    public const string Reset = "\e[0m";

    public static string Foreground(byte r, byte g, byte b) => $"\e[38;2;{r};{g};{b}m";

    public static string Background(byte r, byte g, byte b) => $"\e[48;2;{r};{g};{b}m";

    public static string Paint(string text, byte r, byte g, byte b) => Foreground(r, g, b) + text + Reset;

    /// <summary>
    /// Colours every cell of a grid. A colour code is only written when the colour changes, which keeps
    /// recordings of big grids small.
    /// </summary>
    public static string RenderGrid(IEnumerable<IEnumerable<char>> rows, Func<char, Rgb> colour)
    {
        var builder = new System.Text.StringBuilder();

        foreach (var row in rows)
        {
            if (builder.Length > 0)
            {
                builder.Append('\n');
            }

            Rgb? current = null;
            foreach (var cell in row)
            {
                var next = colour(cell);
                if (current != next)
                {
                    builder.Append(Foreground(next.R, next.G, next.B));
                    current = next;
                }

                builder.Append(cell);
            }

            builder.Append(Reset);
        }

        return builder.ToString();
    }
}

public readonly record struct Rgb(byte R, byte G, byte B);
