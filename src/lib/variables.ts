import type { KeyValueRow } from "../types";

const VARIABLE_PATTERN = /\{\{\s*([\w.-]+)\s*\}\}/g;

export function rowsToVariables(...groups: KeyValueRow[][]): Record<string, string> {
  return groups.flat().reduce<Record<string, string>>((map, row) => {
    if (row.enabled && row.key.trim()) map[row.key.trim()] = row.value;
    return map;
  }, {});
}

export function resolveVariables(value: string, variables: Record<string, string>) {
  const missing = new Set<string>();
  const resolved = value.replace(VARIABLE_PATTERN, (_, name: string) => {
    if (!(name in variables)) {
      missing.add(name);
      return `{{${name}}}`;
    }
    return variables[name];
  });
  return { resolved, missing: [...missing] };
}

export function findVariableNames(value: string) {
  return [...value.matchAll(VARIABLE_PATTERN)].map((match) => match[1]);
}
