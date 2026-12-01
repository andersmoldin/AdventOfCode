using Common;
using Microsoft.Extensions.Time.Testing;

namespace AdventOfCode.Test;

public class TerminalAnimationTests
{
    [Test]
    public async Task The_first_frame_clears_the_screen_and_the_cursor_comes_back_at_the_end()
    {
        var output = new StringWriter();

        await using (var animation = new TerminalAnimation(output, TimeSpan.Zero, TimeProvider.System))
        {
            await animation.FrameAsync("a\nb");
        }

        Assert.That(output.ToString(), Is.EqualTo("\e[?25l\e[H\e[2Ja\nb\e[?25h\n"));
    }

    [Test]
    public async Task Later_frames_rewrite_only_the_lines_that_changed()
    {
        var output = new StringWriter();
        await using var animation = new TerminalAnimation(output, TimeSpan.Zero, TimeProvider.System);
        await animation.FrameAsync("same\nold\ngone");
        output.GetStringBuilder().Clear();

        await animation.FrameAsync("same\nnew");

        Assert.That(output.ToString(), Is.EqualTo("\e[2;1Hnew\e[K\e[3;1H\e[J\e[3;1H"));
    }

    [Test]
    public async Task Each_frame_stays_on_screen_for_the_frame_delay()
    {
        var time = new FakeTimeProvider();
        var output = new StringWriter();
        await using var animation = new TerminalAnimation(output, TimeSpan.FromMilliseconds(100), time);

        var frame = animation.FrameAsync("a");
        time.Advance(TimeSpan.FromMilliseconds(99));
        Assert.That(frame.IsCompleted, Is.False);
        time.Advance(TimeSpan.FromMilliseconds(1));
        await frame;
    }
}

public class AnsiTests
{
    [Test]
    public void RenderGrid_only_switches_colour_when_the_colour_changes()
    {
        var rendered = Ansi.RenderGrid(["##.", "..#"], cell => cell == '#' ? new Rgb(255, 0, 0) : new Rgb(0, 0, 255));

        Assert.That(rendered, Is.EqualTo(
            "\e[38;2;255;0;0m##\e[38;2;0;0;255m.\e[0m\n" +
            "\e[38;2;0;0;255m..\e[38;2;255;0;0m#\e[0m"));
    }
}
