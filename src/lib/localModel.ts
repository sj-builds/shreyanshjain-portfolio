// Optional browser model. Only pass published portfolio facts, with no
// visitor questions, job descriptions, model downloads or external API.
type Session = {
  prompt: (text: string, opts: { signal: AbortSignal }) => Promise<string>;
  destroy: () => void;
};
type Model = {
  availability: () => Promise<string>;
  create: (opts: { signal: AbortSignal }) => Promise<Session>;
};
const model = (globalThis as typeof globalThis & { LanguageModel?: Model }).LanguageModel;
export async function available() {
  try {
    return (await model?.availability()) === "available";
  } catch {
    return false;
  }
}
export async function summarize(facts: string, signal: AbortSignal) {
  if (!model || signal.aborted) return null;
  let session: Session | undefined;
  try {
    session = await model.create({ signal });
    const result = await session.prompt(
      "Summarize the following portfolio facts about Shreyansh Jain in one or two concise, plain-text sentences in English. Use third person. Do not infer or add any details. Preserve the distinction between completed work and proposals.\n\n" +
        facts,
      { signal },
    );
    return result.trim() || null;
  } catch {
    return null;
  } finally {
    session?.destroy();
  }
}
