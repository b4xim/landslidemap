export interface HazardClassificationRule {
  id: string;
  code: string;
  label: string;
  description: string | null;
  matchValues: string[];
  fillColor: string;
  strokeColor: string;
  fillOpacity: number;
  strokeWidth: number;
  sortOrder: number;
  isDefault: boolean;
}

const CANDIDATE_ATTRIBUTE_KEYS = [
  "Susceptibi",
  "susceptibility",
  "hazard_level",
  "hazard",
  "hazard_zone",
  "zone",
  "category",
  "class",
  "risk",
  "severity",
  "name",
  "kml_folder",
];

export function resolveFeatureClassification(
  properties: Record<string, unknown>,
  rules: HazardClassificationRule[],
  configuredAttributeKey?: string
): HazardClassificationRule | null {
  if (rules.length === 0) return null;

  const sortedRules = [...rules].sort((a, b) => a.sortOrder - b.sortOrder);
  const defaultRule = sortedRules.find((r) => r.isDefault) ?? sortedRules[sortedRules.length - 1] ?? null;

  const keysToCheck = configuredAttributeKey
    ? [configuredAttributeKey, ...CANDIDATE_ATTRIBUTE_KEYS]
    : CANDIDATE_ATTRIBUTE_KEYS;

  // Build normalized candidate strings from feature properties
  const values: string[] = [];
  for (const key of keysToCheck) {
    for (const [propKey, propVal] of Object.entries(properties)) {
      if (propKey.toLowerCase() === key.toLowerCase() && propVal !== null && propVal !== undefined) {
        values.push(String(propVal).trim().toLowerCase());
      }
    }
  }

  // Exact match pass first
  for (const val of values) {
    for (const rule of sortedRules) {
      if (rule.matchValues.some((m) => m.toLowerCase() === val)) {
        return rule;
      }
    }
  }

  // Substring match pass (longest matchValue first to prevent "high" matching before "very high")
  const expanded: Array<{ rule: HazardClassificationRule; needle: string }> = [];
  for (const rule of sortedRules) {
    for (const needle of rule.matchValues) {
      const clean = needle.trim().toLowerCase();
      if (clean.length >= 3) {
        expanded.push({ rule, needle: clean });
      }
    }
  }
  expanded.sort((a, b) => b.needle.length - a.needle.length);

  for (const val of values) {
    for (const item of expanded) {
      if (val.includes(item.needle)) {
        return item.rule;
      }
    }
  }

  return defaultRule;
}

const GSI_COLOR_REMAP: Record<string, string> = {
  "#40b050": "#ffff00", // Low: Green -> Yellow
  "#ffcf00": "#ffaa00", // Moderate: Yellow -> Orange
  "#dc3030": "#dc3030", // High: Red -> Red
};

/**
 * Remaps legacy GSI susceptibility colors:
 * green (#40b050) -> yellow (#ffff00),
 * yellow (#ffcf00) -> orange (#ffaa00),
 * red (#dc3030) -> red (#dc3030).
 */
export function remapHazardColor(hex: string): string {
  const key = hex.trim().toLowerCase();
  return GSI_COLOR_REMAP[key] ?? hex;
}
