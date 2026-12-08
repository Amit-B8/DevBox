type SearchableTool = { id: string; name: string; description: string; discipline: string; subcategory?: string };

export function normalizeSearch(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

export function getToolMatchScore(tool: SearchableTool, query: string): number {
  const normalized = normalizeSearch(query);
  if (!normalized) return 0;
  const name = normalizeSearch(tool.name);
  const category = normalizeSearch(`${tool.discipline} ${tool.subcategory ?? ''}`);
  const description = normalizeSearch(tool.description);
  if (name === normalized || normalizeSearch(tool.id) === normalized) return 100;
  if (name.includes(normalized)) return 80;
  if (category.includes(normalized)) return 70;
  if (description.includes(normalized)) return 40;
  // All words must match, but their order and punctuation do not matter.
  const words = normalized.split(' ');
  const searchable = `${name} ${category} ${description}`;
  return words.every((word) => searchable.includes(word)) ? 20 + words.filter((word) => name.includes(word)).length : 0;
}

export function sortTools<T extends SearchableTool>(items: readonly T[], query: string, alphabetical: boolean): T[] {
  return [...items].sort((a, b) => alphabetical ? a.name.localeCompare(b.name) : query.trim() ? getToolMatchScore(b, query) - getToolMatchScore(a, query) : 0);
}
