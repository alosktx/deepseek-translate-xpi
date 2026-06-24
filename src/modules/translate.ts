import { getPref } from "../utils/prefs";

/**
 * Call DeepSeek API to translate text.
 * Uses OpenAI-compatible chat completions format.
 */
export async function translateText(text: string): Promise<string> {
  const apiEndpoint = getPref("apiEndpoint");
  const apiKey = getPref("apiKey");
  const model = getPref("model");
  const prompt = getPref("prompt");

  if (!apiKey) {
    return "错误：请先在偏好设置中配置 API Key。";
  }

  const fullPrompt = `${prompt}\n${text}`;

  try {
    const response = await fetch(apiEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "user",
            content: fullPrompt,
          },
        ],
        temperature: 0.3,
        max_tokens: 4096,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      ztoolkit.log("DeepSeek API error:", response.status, errorBody);
      return `API 错误 (${response.status}): 请检查 API Key 和 Endpoint 是否正确。`;
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const result = data.choices?.[0]?.message?.content;
    if (!result) {
      return "翻译失败：API 返回了空结果。";
    }

    return result;
  } catch (e) {
    ztoolkit.log("Translation error:", e);
    return `网络错误：无法连接到 DeepSeek API。请检查网络连接和 API Endpoint。`;
  }
}
