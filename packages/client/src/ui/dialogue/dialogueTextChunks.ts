/** Pure sentence-boundary text chunker for multi-step "> Continue" RPG dialogue flow. */

const SENTENCE_SPLIT_RE = /(?<=[.!?…—])\s+/;

function appendSentence(opts: { readonly chunks: string[]; readonly current: string; readonly sentence: string; readonly maxChars: number }): string {
  if (!opts.current) return opts.sentence;
  const combined = `${opts.current} ${opts.sentence}`;
  if (combined.length <= opts.maxChars) return combined;
  opts.chunks.push(opts.current);
  return opts.sentence;
}

export function splitDialogueIntoChunks(text: string, maxChars = 155): readonly string[] {
  const clean = text.trim();
  if (!clean) return [""];
  if (clean.length <= maxChars) return [clean];
  const sentences = clean.split(SENTENCE_SPLIT_RE).filter((s) => s.length > 0);
  if (sentences.length <= 1) return [clean];

  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) current = appendSentence({ chunks, current, sentence, maxChars });
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [clean];
}
