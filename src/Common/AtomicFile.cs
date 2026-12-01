namespace Common;

internal static class AtomicFile
{
    /// <summary>
    /// Writes to a temporary file next to <paramref name="path"/> and then moves it into place,
    /// so a crash never leaves a half-written input or log behind.
    /// </summary>
    public static void WriteAllText(string path, string content, bool overwrite)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(path))!);
        var partial = path + ".partial";
        File.WriteAllText(partial, content);
        File.Move(partial, path, overwrite);
    }
}
