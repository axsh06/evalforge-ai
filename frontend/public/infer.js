import {
  pipeline,
  env,
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js";
env.allowLocalModels = false;
self.onmessage = async ({ data }) => {
  try {
    const generate = await pipeline(
      "text-generation",
      "onnx-community/Qwen2.5-0.5B-Instruct",
      {
        dtype: "q4",
        device: "wasm",
        progress_callback: (p) => {
          if (p.file?.endsWith(".onnx") && p.progress)
            postMessage({ progress: Math.round(p.progress) + "%" });
        },
      },
    );
    let rows = [];
    for (let item of data.cases) {
      postMessage({ progress: rows.length + 1 + " / " + data.cases.length });
      const t = performance.now();
      const out = await generate(
        [
          { role: "system", content: data.prompt },
          { role: "user", content: item.input },
        ],
        { max_new_tokens: 64, do_sample: false },
      );
      rows.push({
        ...item,
        output: out[0].generated_text.at(-1).content,
        model: "Qwen 0.5B · WASM",
        system: data.prompt,
        ms: Math.round(performance.now() - t),
        cost: 0,
      });
    }
    postMessage({ rows });
  } catch (e) {
    postMessage({ error: String(e) });
  }
};
