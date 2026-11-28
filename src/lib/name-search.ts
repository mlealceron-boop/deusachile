export function matchesName(label: string, search: string): boolean {
  const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim();
  const name = normalize(label);
  return normalize(search).split(/\s+/).every((word) => name.includes(word));
}