import { getPref } from "../utils/prefs";

export interface StreamCallbacks {
  onToken: (token: string) => void;
  onDone: (fullText: string) => void;
  onError: (error: string) => void;
}

/**
 * Call DeepSeek API with streaming (SSE).
 * Yields tokens via onToken callback for real-time display.
 */
export async function translateTextStream(
  text: string,
  callbacks: StreamCallbacks,
): Promise<void> {
  const apiEndpoint = getPref("apiEndpoint");
  const apiKey = getPref("apiKey");
  const model = getPref("model");
  const prompt = getPref("prompt");

  if (!apiKey) {
    callbacks.onError("错误：请先在偏好设置中配置 API Key。");
    return;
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
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      ztoolkit.log("DeepSeek API error:", response.status, errorBody);
      callbacks.onError(
        `API 错误 (${response.status}): 请检查 API Key 和 Endpoint 是否正确。`,
      );
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      callbacks.onError("不支持流式读取");
      return;
    }

    const decoder = new TextDecoder();
    let fullText = "";
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith("data:")) continue;

        const jsonStr = trimmed.slice(5).trim();
        if (jsonStr === "[DONE]") continue;

        try {
          const data = JSON.parse(jsonStr);
          const content = data.choices?.[0]?.delta?.content;
          if (content) {
            fullText += content;
            callbacks.onToken(fullText);
          }
        } catch {
          // Skip unparseable chunks
        }
      }
    }

    if (fullText) {
      callbacks.onDone(fullText);
    } else {
      callbacks.onError("翻译失败：API 返回空结果。");
    }
  } catch (e) {
    ztoolkit.log("Translation stream error:", e);
    callbacks.onError("网络错误：无法连接到 DeepSeek API。");
  }
}

/**
 * Non-streaming fallback translation.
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
    return "网络错误：无法连接到 DeepSeek API。";
  }
}
