using Common;

namespace AdventOfCode.Test;

public class InputStoreTests
{
    [Test]
    public void PathFor_uses_one_folder_per_year_and_two_digit_days()
    {
        var store = new InputStore("/data/inputs");

        Assert.That(store.PathFor(2026, 3), Is.EqualTo(Path.Combine("/data/inputs", "2026", "03.txt")));
    }

    [TestCase(2014, 1)]
    [TestCase(2026, 0)]
    [TestCase(2026, 26)]
    public void PathFor_rejects_days_that_do_not_exist(int year, int day)
    {
        var store = new InputStore("/data/inputs");

        Assert.Throws<ArgumentOutOfRangeException>(() => store.PathFor(year, day));
    }

    [Test]
    public void Resolve_prefers_the_override_directory()
    {
        var store = InputStore.Resolve(overrideDirectory: "/elsewhere", startDirectory: "/does/not/matter");

        Assert.That(store.RootDirectory, Is.EqualTo("/elsewhere"));
    }

    [Test]
    public void Resolve_defaults_to_the_inputs_folder_in_the_repository_root()
    {
        using var temp = new TempDirectory();
        File.WriteAllText(Path.Combine(temp.Path, "AdventOfCode.slnx"), "<Solution />");
        var deep = Directory.CreateDirectory(Path.Combine(temp.Path, "artifacts", "bin", "Runner")).FullName;

        var store = InputStore.Resolve(overrideDirectory: null, startDirectory: deep);

        Assert.That(store.RootDirectory, Is.EqualTo(Path.Combine(temp.Path, "inputs")));
    }

    [Test]
    public void Resolve_fails_visibly_outside_the_repository()
    {
        using var temp = new TempDirectory();

        var error = Assert.Throws<InvalidOperationException>(() => InputStore.Resolve(null, temp.Path));

        Assert.That(error!.Message, Does.Contain("AOC_INPUT_DIR"));
    }

    [Test]
    public async Task GetOrDownload_returns_the_cached_file_without_downloading()
    {
        using var temp = new TempDirectory();
        var store = new InputStore(temp.Path);
        Directory.CreateDirectory(Path.Combine(temp.Path, "2026"));
        await File.WriteAllTextAsync(store.PathFor(2026, 1), "cached\n");

        var path = await store.GetOrDownloadAsync(2026, 1, (_, _, _) => throw new AssertionException("must not download"));

        Assert.That(await File.ReadAllTextAsync(path), Is.EqualTo("cached\n"));
    }

    [Test]
    public async Task GetOrDownload_saves_a_missing_input_once()
    {
        using var temp = new TempDirectory();
        var store = new InputStore(temp.Path);
        var downloads = 0;

        Task<string> Download(int year, int day, CancellationToken _)
        {
            downloads++;
            return Task.FromResult($"{year}-{day}\n");
        }

        await store.GetOrDownloadAsync(2026, 2, Download);
        var path = await store.GetOrDownloadAsync(2026, 2, Download);

        Assert.That(downloads, Is.EqualTo(1));
        Assert.That(await File.ReadAllTextAsync(path), Is.EqualTo("2026-2\n"));
    }

    [Test]
    public async Task GetOrDownload_leaves_no_file_behind_when_the_download_fails()
    {
        using var temp = new TempDirectory();
        var store = new InputStore(temp.Path);

        await Assert.ThrowsAsync<HttpRequestException>(() =>
            store.GetOrDownloadAsync(2026, 4, (_, _, _) => throw new HttpRequestException("offline")));

        Assert.That(Directory.EnumerateFiles(temp.Path, "*", SearchOption.AllDirectories), Is.Empty);
    }

    private const string OnePart = """<article class="day-desc"><p>First.</p></article>""";
    private const string TwoParts = OnePart + """<article class="day-desc"><p>Second.</p></article>""";

    /// <summary>Hands out the given pages in order and counts how often it was asked.</summary>
    private sealed class Site(params string[] pages)
    {
        public int Downloads { get; private set; }

        public Task<string> Download(int year, int day, CancellationToken _) => Task.FromResult(pages[Downloads++]);
    }

    [Test]
    public async Task Puzzle_text_is_saved_as_markdown_next_to_the_input_and_not_downloaded_again()
    {
        using var temp = new TempDirectory();
        var store = new InputStore(temp.Path);
        var site = new Site(OnePart);

        var first = await store.GetOrDownloadPuzzleAsync(2026, 3, part1Solved: false, site.Download);
        var second = await store.GetOrDownloadPuzzleAsync(2026, 3, part1Solved: false, site.Download);

        var path = Path.Combine(temp.Path, "2026", "03.puzzle.md");
        Assert.That(first, Is.EqualTo(new SavedPuzzle(path, Parts: 1, Downloaded: true)));
        Assert.That(second, Is.EqualTo(new SavedPuzzle(path, Parts: 1, Downloaded: false)));
        Assert.That(await File.ReadAllTextAsync(path), Does.Contain("First."));
        Assert.That(site.Downloads, Is.EqualTo(1));
    }

    [Test]
    public async Task Puzzle_text_is_downloaded_again_only_to_get_a_second_part_that_is_now_unlocked()
    {
        using var temp = new TempDirectory();
        var store = new InputStore(temp.Path);
        var site = new Site(OnePart, TwoParts);
        await store.GetOrDownloadPuzzleAsync(2026, 3, part1Solved: false, site.Download);

        var unlocked = await store.GetOrDownloadPuzzleAsync(2026, 3, part1Solved: true, site.Download);
        var again = await store.GetOrDownloadPuzzleAsync(2026, 3, part1Solved: true, site.Download);

        Assert.That((unlocked.Parts, unlocked.Downloaded), Is.EqualTo((2, true)));
        Assert.That((again.Parts, again.Downloaded), Is.EqualTo((2, false)));
        Assert.That(await File.ReadAllTextAsync(again.Path), Does.Contain("First.").And.Contain("Second."));
        Assert.That(site.Downloads, Is.EqualTo(2));
    }

    [Test]
    public async Task A_missing_second_part_fails_visibly_and_keeps_the_saved_text()
    {
        using var temp = new TempDirectory();
        var store = new InputStore(temp.Path);
        var site = new Site(OnePart, "<article class=\"day-desc\"><p>Changed.</p></article>");
        var saved = await store.GetOrDownloadPuzzleAsync(2026, 3, part1Solved: false, site.Download);
        var before = await File.ReadAllTextAsync(saved.Path);

        var error = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            store.GetOrDownloadPuzzleAsync(2026, 3, part1Solved: true, site.Download));

        Assert.That(error!.Message, Does.Contain("del 2").And.Contain("sessionskakan"));
        Assert.That(await File.ReadAllTextAsync(saved.Path), Is.EqualTo(before));
    }

    [Test]
    public async Task A_page_without_puzzle_text_leaves_no_file_behind()
    {
        using var temp = new TempDirectory();
        var store = new InputStore(temp.Path);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            store.GetOrDownloadPuzzleAsync(2026, 4, part1Solved: false, new Site("<main></main>").Download));

        Assert.That(Directory.EnumerateFiles(temp.Path, "*", SearchOption.AllDirectories), Is.Empty);
    }
}
