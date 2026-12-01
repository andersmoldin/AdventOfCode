using Common;

namespace AdventOfCode.Test;

/// <summary>The pages here are made up and handwritten; real puzzle text is never in the repository.</summary>
public class PuzzlePageTests
{
    private const string PartOne = """
        <article class="day-desc"><h2>--- Day 3: Lantern Inventory ---</h2><p>The lighthouse keeper counts
        <em>lanterns</em> &amp; wicks, see <a href="/2026/day/2">yesterday</a> or
        <a href="https://example.org/oil">the <span title="smoky">oil</span> guide</a>.</p>
        <p>For example:</p>
        <pre><code>##  &lt;3
          .#  <em>7</em>
        </code></pre>
        <ul>
        <li>Shelf <code>a  b</code> holds <code><em>12</em></code>.</li>
        <li>Shelf two:
        <ul><li>is empty.</li></ul></li>
        </ul>
        <p><em>How many <code>lanterns</code> are there?</em></p>
        </article>
        """;

    private const string PartTwo = """
        <article class="day-desc"><h2 id="part2">--- Part Two ---</h2><p>Now count the wicks.</p></article>
        """;

    private static string Page(params string[] articles) => $"""
        <!DOCTYPE html><html><head><title>Day 3</title></head><body>
        <header><h1>Header text</h1></header>
        <main>
        {string.Join("<p>Your puzzle answer was <code>999</code>.</p>", articles)}
        <p>To play, please identify yourself.</p>
        </main></body></html>
        """;

    [Test]
    public void The_puzzle_text_becomes_markdown_with_the_example_kept_exactly()
    {
        var puzzle = PuzzleText.FromPage(Page(PartOne));

        Assert.That(puzzle.Parts, Is.EqualTo(1));
        Assert.That(puzzle.Markdown, Is.EqualTo("""
            ## --- Day 3: Lantern Inventory ---

            The lighthouse keeper counts **lanterns** & wicks, see [yesterday](https://adventofcode.com/2026/day/2) or [the oil guide](https://example.org/oil).

            For example:

            ```
            ##  <3
              .#  7
            ```

            - Shelf `a  b` holds **`12`**.
            - Shelf two:

              - is empty.

            **How many `lanterns` are there?**

            """));
    }

    [Test]
    public void An_unlocked_second_part_follows_the_first_and_the_rest_of_the_page_is_left_out()
    {
        var puzzle = PuzzleText.FromPage(Page(PartOne, PartTwo));

        Assert.That(puzzle.Parts, Is.EqualTo(2));
        Assert.That(puzzle.Markdown, Does.EndWith("are there?**\n\n## --- Part Two ---\n\nNow count the wicks.\n"));
        Assert.That(puzzle.Markdown, Does.Not.Contain("999").And.Not.Contain("identify").And.Not.Contain("Header text"));
    }

    [Test]
    public void Code_is_emphasised_only_when_all_of_it_is_and_never_twice()
    {
        var puzzle = PuzzleText.FromPage(Page("""
            <article class="day-desc"><p><code>1 + <em>2</em></code> gives <em>exactly <code><em>3</em></code></em>.</p></article>
            """));

        Assert.That(puzzle.Markdown, Is.EqualTo("`1 + 2` gives **exactly `3`**.\n"));
    }

    [Test]
    public void A_page_with_more_than_two_parts_is_an_error()
    {
        var error = Assert.Throws<InvalidOperationException>(() => PuzzleText.FromPage(Page(PartOne, PartTwo, PartTwo)));

        Assert.That(error!.Message, Does.Contain("3 delar"));
    }

    [Test]
    public void A_page_without_puzzle_text_is_an_error()
    {
        var error = Assert.Throws<InvalidOperationException>(() => PuzzleText.FromPage("<main><p>Please wait.</p></main>"));

        Assert.That(error!.Message, Does.Contain("ingen pusseltext"));
    }
}
