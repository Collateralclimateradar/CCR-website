/** Hand the user a file. In a claude.ai preview the page has no downloads of its own, so ask the host. */
export async function saveFile(filename: string, text: string, type: string): Promise<boolean> {
  const host = (window as { claude?: { use(n: string): Promise<{ save(f: { filename: string; data: Blob }): Promise<unknown> } | null> } }).claude;
  const data = new Blob([text], { type });
  if (host) {
    try {
      const downloads = await host.use('downloads');
      if (!downloads) return false;
      await downloads.save({ filename, data });
      return true;
    } catch { return false; }
  }
  const url = URL.createObjectURL(data);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
