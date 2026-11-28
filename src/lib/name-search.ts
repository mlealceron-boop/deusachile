export function matchesName(label: string, search: string): boolean {
  const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim();
  const name = normalize(label);
  return normalize(search).split(/\s+/).every((word) => name.includes(word));
}

export function customNameOption(search: string, labels: string[], allowCustom: boolean): string | null {
  const value = search.trim();
  if (!allowCustom || !value || labels.some((label) => matchesName(label, value) && matchesName(value, label))) return null;
  return value;
}