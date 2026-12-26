import { API_URL } from './apiConfig';

const REQUEST_TIMEOUT_MS = 25000;

function getAuthHeaders(extra = {}) {
  let token = "";
  try {
    token = (localStorage.getItem("auth_token") || "").trim();
  } catch {
    // ignore storage errors
  }
  const headers = {
    "Content-Type": "application/json",
    ...extra,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

/**
 * Real-time streaming response from Gemini Flash model via SSE
 */
export const generateAIStreamResponse = async (prompt, financialContext = null, onChunk = null, options = {}) => {
  const payload = {
    prompt,
    financialContext,
    stream: true
  };

  const controller = new AbortController();
  const externalSignal = options?.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      const abortErr = new Error("Generation stopped.");
      abortErr.name = "AbortError";
      throw abortErr;
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}/ai/stream`, {
      method: "POST",
      headers: getAuthHeaders({ Accept: "text/event-stream" }),
      credentials: "include",
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      let errorMsg = `Server error ${response.status}`;
      let blocked = false;
      try {
        const errorJson = await response.json();
        errorMsg = errorJson.message || errorMsg;
        blocked = Boolean(errorJson.blocked);
        if (errorJson.sessionExpired) {
          window.dispatchEvent(new CustomEvent("mr-kanaku-session-expired", { detail: errorMsg }));
        }
      } catch {}
      const err = new Error(errorMsg);
      err.status = response.status;
      err.blocked = blocked;
      throw err;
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
      if (externalSignal?.aborted) {
        const abortErr = new Error("Generation stopped.");
        abortErr.name = "AbortError";
        throw abortErr;
      }
      return await generateAIResponse(prompt, financialContext);
    }

    return accumulatedText.trim();
  } catch (err) {
    clearTimeout(timeoutId);
    // Do NOT retry blocked/auth/rate-limit/user-cancelled errors through fallback endpoint
    if (err?.status === 401 || err?.status === 403 || err?.status === 429 || err?.blocked) {
      throw err;
    }
    if (err.name === "AbortError") {
      if (externalSignal?.aborted) {
        throw err;
      }
      throw new Error("Request timed out after 25 seconds. Please try again.");
    }
    console.warn("Stream error or fallback needed:", err.message);
    return await generateAIResponse(prompt, financialContext);
  } finally {
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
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
        headers: getAuthHeaders(),
        credentials: "include",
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
        if (data.sessionExpired) {
          window.dispatchEvent(new CustomEvent("mr-kanaku-session-expired", { detail: data.message }));
        }
        const err = new Error(data.message || `AI request failed with status ${response.status}`);
        err.status = response.status;
        err.blocked = Boolean(data.blocked);
        throw err;
      }

      return data.response;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === "AbortError") {
        throw new Error("Request timed out after 25 seconds. Please try again.");
      }
      throw err;
    }
  };

  try {
    return await executeFetch("/ai/advisor");
  } catch (primaryError) {
    if (primaryError?.status === 401 || primaryError?.status === 403 || primaryError?.status === 429 || primaryError?.blocked) {
      throw primaryError;
    }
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


/**
 * Structured, backend-validated Gemini AI Financial Health Analysis
 */
export const analyzeFinancialHealth = async ({
  analysisType = "health",
  month,
  year,
  alertId,
  signal
} = {}) => {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onExternalAbort, { once: true });
  }
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(`${API_URL}/ai/analyze`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({
        analysisType,
        month,
        year,
        alertId
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error(`AI analysis server returned status ${response.status}.`);
    }

    if (!response.ok || !data.success) {
      if (data?.sessionExpired) {
        window.dispatchEvent(new CustomEvent("mr-kanaku-session-expired", { detail: data.message }));
      }
      const err = new Error(data?.message || `AI analysis failed (${response.status}).`);
      err.status = response.status;
      throw err;
    }

    return data;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === "AbortError") throw err;
    if (err.message?.includes("Failed to fetch") || err.message?.includes("NetworkError")) {
      throw new Error("Cannot connect to backend AI analysis service.");
    }
    throw err;
  } finally {
    if (signal) signal.removeEventListener("abort", onExternalAbort);
  }
};
