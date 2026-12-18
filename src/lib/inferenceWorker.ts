import { Wllama } from "@wllama/wllama";
import binary from "@wllama/wllama/esm/wasm/wllama.wasm?url";

import { modelKey as key, modelCache as cacheName } from "./modelStorage";
const url =
  "https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/09816acd5d99df7be770d85ea30822623dab342c/SmolLM2-135M-Instruct-Q4_K_M.gguf";
const size = 105454432;
const sha = "2e8040ceae7815abe0dcb3540b9995eaa1fa0d2ca9e797d0a635ae4433c68c2d";
const update = (text: string) => self.postMessage({ text });
async function download() {
  update("Preparing the local engine…");
  const engine = await fetch(binary);
  if (!engine.ok) throw Error();
  await engine.arrayBuffer();
  const r = await fetch(url, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
  });
  if (!r.ok || !r.body) throw Error();
  const reader = r.body.getReader();
  let received = 0,
    last = -1;
  const raw = new Uint8Array(size);
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    raw.set(value, received);
    received += value.length;
    const n = Math.floor((100 * received) / size);
    if (n !== last) update("SmolLM2 download · " + n + "%");
    last = n;
  }
  if (received !== size) throw Error();
  const checksum = new Uint8Array(await crypto.subtle.digest("SHA-256", raw));
  if (Array.from(checksum, (b) => b.toString(16).padStart(2, "0")).join("") !== sha) throw Error();
  await (await caches.open(cacheName)).put(key, new Response(raw));
}

async function explain(topic: string, choices: string[]) {
  const stored = await caches.match(key, { cacheName });
  if (!stored || !choices.length) throw Error();
  const llm = new Wllama({ default: new URL(binary, self.location.href).href });
  try {
    await llm.loadModel([await stored.blob()], { n_ctx: 1024, n_gpu_layers: 0, n_threads: 1 });
    // Constrain this small model to stitching together approved sentences. It
    // has no tools, conversation history, visitor question or personal data.
    const grammar = "root ::= " + choices.map((c) => JSON.stringify(c)).join(" | ");
    const prompt =
      "<|im_start|>system\nPick the most useful supporting detail for the answer. Quote one choice exactly.<|im_end|>\n<|im_start|>user\n" +
      topic.slice(0, 520) +
      "\nChoices\n" +
      choices.join("\n") +
      "<|im_end|>\n<|im_start|>assistant\n";
    let line = "";
    const tokens = await llm.createCompletion({
      prompt,
      grammar,
      stream: true,
      temperature: 0,
      max_tokens: 120,
    });
    for await (const chunk of tokens) {
      line += chunk.choices[0]?.text ?? "";
      if (!choices.some((c) => c.startsWith(line))) throw Error();
      update(line);
    }
    if (!choices.includes(line)) throw Error();
  } finally {
    await llm.exit();
  }
}
self.onmessage = async ({ data }) => {
  try {
    if (data.task === "download") await download();
    else await explain(data.topic, data.choices);
    self.postMessage({ done: true });
  } catch {
    self.postMessage({ error: true });
  }
};
