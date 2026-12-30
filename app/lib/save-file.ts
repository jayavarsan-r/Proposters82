/** Saves something that this page made, as a download. */
export function saveFile(content: Blob, name: string) {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers start reading it only a moment later
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
