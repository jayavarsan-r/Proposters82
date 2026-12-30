/** The texts that the owner writes for the help pages. */
export const POLICY_NAMES = ['shipping', 'returns', 'privacy', 'seller', 'grievance'] as const;
export type PolicyName = (typeof POLICY_NAMES)[number];
export type Policies = Readonly<Partial<Record<PolicyName, string>>>;

/** Stands in a starting text where only the owner knows the answer. It is never published. */
export const BLANK = '___';

export type TextBlock = { kind: 'title'; text: string } | { kind: 'words'; text: string } | { kind: 'list'; items: string[] };

/** Plain text as people type it: an empty line starts a new part, "- " a point and "# " a title. */
export function readText(text: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  let open = false;
  for (const line of text.split(/\r?\n/).map((one) => one.trim())) {
    const last = open ? blocks.at(-1) : undefined;
    open = line !== '';
    if (line.startsWith('# ')) {
      blocks.push({ kind: 'title', text: line.slice(2).trim() });
      open = false;
    } else if (line.startsWith('- ')) {
      const item = line.slice(2).trim();
      if (last?.kind === 'list') last.items.push(item);
      else blocks.push({ kind: 'list', items: [item] });
    } else if (line !== '') {
      if (last?.kind === 'words') last.text += `\n${line}`;
      else blocks.push({ kind: 'words', text: line });
    }
  }
  return blocks;
}
