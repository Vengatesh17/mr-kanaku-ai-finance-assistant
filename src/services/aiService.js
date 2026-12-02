const API_URL = import.meta.env?.VITE_API_URL || "http://localhost:5000/api";
const REQUEST_TIMEOUT_MS = 25000;

/**
 * Real-time streaming response from Gemini Flash model via SSE
 */
export const generateAIStreamResponse = async (prompt, financialContext = null, onChunk = null) => {
  const payload = {
    prompt,
    financialContext,
    stream: true
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}/ai/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "text/event-stream"
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      let errorMsg = `Server error ${response.status}`;
      try {
        const errorJson = await response.json();
        errorMsg = errorJson.message || errorMsg;
      } catch {}
      throw new Error(errorMsg);
    }

    if (!response.body) {
      throw new Error("No response body available for streaming");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let accumulatedText = "";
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

        const dataStr = trimmed.slice(5).trim();
        if (dataStr === "[DONE]") {
          break;
        }

        try {
          const parsed = JSON.parse(dataStr);
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.text) {
            accumulatedText += parsed.text;
            if (onChunk) {
              onChunk(accumulatedText);
            }
          }
        } catch (e) {
          if (dataStr.includes("error")) throw e;
        }
      }
    }

    if (!accumulatedText.trim()) {
      return await generateAIResponse(prompt, financialContext);
    }

    return accumulatedText.trim();
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn("Stream error or fallback needed:", err.message);
    if (err.name === "AbortError") {
      throw new Error("Request timed out after 25 seconds. Please try again.");
    }
    // Graceful fallback to non-streaming endpoint
    return await generateAIResponse(prompt, financialContext);
  }
};

/**
 * Standard non-streaming fallback
 */
export const generateAIResponse = async (prompt, financialContext = null) => {
  const payload = {
    prompt,
    financialContext,
  };

  const executeFetch = async (endpoint) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error(`Server returned status ${response.status} (${response.statusText})`);
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || `AI request failed with status ${response.status}`);
      }

      return data.response;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        throw new Error("Request timed out after 25 seconds. Please try again.");
      }
      throw err;
    }
  };

  try {
    return await executeFetch("/ai/advisor");
  } catch (primaryError) {
    try {
      return await executeFetch("/ai");
    } catch (fallbackError) {
      console.error("AI Service Error:", fallbackError);
      if (fallbackError.message?.includes("Failed to fetch") || fallbackError.message?.includes("NetworkError")) {
        throw new Error("Cannot connect to backend at " + API_URL + ". Please ensure the backend server is running on port 5000.");
      }
      throw fallbackError;
    }
  }
};