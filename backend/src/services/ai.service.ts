import { GoogleGenAI } from "@google/genai";
import { config } from "../config/env.config.js";

// Flash models prioritized for ultra-low latency & real-time responsiveness
const CANDIDATE_MODELS = [
  "gemini-3.5-flash-lite", // Fastest Flash Lite model (~1s TTFT)
  "gemini-3.5-flash",      // High-performance Flash
  "gemini-3.8-flash",      // Latest Flash model
  "gemini-flash-latest"    // Fallback Flash alias
];

export interface FinancialContextData {
  monthlyIncome?: number;
  monthlyExpenses?: number;
  available?: number;
  savingsRate?: number;
  hasData?: boolean;
  categorySpending?: Record<string, number>;
  budgets?: Array<{ name: string; budget: number; planned?: number; spent?: number }>;
  goals?: Array<{ name: string; category: string; targetAmount: number; currentAmount: number; targetDate?: string }>;
  recentTransactions?: Array<{ date: string; type: string; category: string; amount: number; description?: string }>;
}

const SYSTEM_INSTRUCTION = `You are the MR Kanaku AI Financial Advisor, an ultra-fast, sharp personal finance assistant.
Your goal is to give immediate, high-impact, actionable financial guidance using Indian Rupees (₹).

Core Guidelines:
1. Speed & Conciseness:
   - Be direct and get straight to the point without long intros, chit-chat, or filler text.
   - Use clean, compact markdown with bold headings and bullet points.
   - Keep answers focused and concise (under 160 words) for instant reading.

2. Using User's Actual Financial Data:
   - When actual financial context is provided:
     - Reference their exact figures (e.g., "On your ₹40,000 income and ₹25,000 expenses...").
     - Give tailored budget breakdowns (e.g. 50/30/20) and quick category tips based on their real numbers.
     - Direct available surplus toward their active savings goals.

3. Handling Missing Data:
   - If the user has 0 recorded income/expenses in the app, do NOT guess or invent fake numbers.
   - Politely tell them no transactions are recorded yet, and ask for their monthly income and expenses to give a customized plan.`;

// In-memory cache for instant 0ms responses on frequent queries
interface CacheEntry {
  response: string;
  expiresAt: number;
}
const responseCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

function getCacheKey(prompt: string, context?: FinancialContextData): string {
  const contextKey = context ? `${context.monthlyIncome || 0}_${context.monthlyExpenses || 0}_${context.hasData ? 1 : 0}` : 'no_ctx';
  return `${prompt.trim().toLowerCase()}_${contextKey}`;
}

function getCachedResponse(key: string): string | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.response;
}

function setCachedResponse(key: string, response: string): void {
  if (responseCache.size > 200) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, {
    response,
    expiresAt: Date.now() + CACHE_TTL_MS
  });
}

function getAIClient(): GoogleGenAI {
  const apiKey = config.geminiApiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server. Please check backend .env file.");
  }
  return new GoogleGenAI({ apiKey });
}

function formatFinancialContextForPrompt(context?: FinancialContextData): string {
  if (!context) {
    return "User Financial Profile: No financial data currently available.";
  }

  const lines: string[] = ["=== User's Actual MR Kanaku Financial Profile ==="];
  const hasRecordedData = context.hasData || (context.monthlyIncome && context.monthlyIncome > 0) || (context.monthlyExpenses && context.monthlyExpenses > 0);
  lines.push(`Has Recorded Financial Data: ${hasRecordedData ? "Yes" : "No"}`);

  if (hasRecordedData) {
    if (context.monthlyIncome !== undefined) {
      lines.push(`Monthly Income: ₹${context.monthlyIncome.toLocaleString("en-IN")}`);
    }
    if (context.monthlyExpenses !== undefined) {
      lines.push(`Monthly Expenses: ₹${context.monthlyExpenses.toLocaleString("en-IN")}`);
    }
    if (context.available !== undefined) {
      lines.push(`Available Balance: ₹${context.available.toLocaleString("en-IN")}`);
    }
    if (context.savingsRate !== undefined) {
      lines.push(`Savings Rate: ${context.savingsRate}%`);
    }

    if (context.categorySpending && Object.keys(context.categorySpending).length > 0) {
      lines.push("Category Spending:");
      for (const [cat, amt] of Object.entries(context.categorySpending)) {
        lines.push(`  - ${cat}: ₹${amt.toLocaleString("en-IN")}`);
      }
    }

    if (context.budgets && context.budgets.length > 0) {
      lines.push("Budget Limits:");
      for (const b of context.budgets.slice(0, 4)) {
        lines.push(`  - ${b.name}: Limit ₹${b.budget.toLocaleString("en-IN")}`);
      }
    }

    if (context.goals && context.goals.length > 0) {
      lines.push("Active Goals:");
      for (const g of context.goals.slice(0, 3)) {
        lines.push(`  - ${g.name}: Target ₹${g.targetAmount.toLocaleString("en-IN")}, Saved ₹${g.currentAmount.toLocaleString("en-IN")}`);
      }
    }
  } else {
    lines.push("Note: 0 recorded transactions or income in app yet.");
  }

  lines.push("================================================");
  return lines.join("\n");
}

/**
 * Stream AI Response in real-time as tokens are generated
 */
export async function streamAIResponse(
  prompt: string,
  financialContext: FinancialContextData | undefined,
  onChunk: (text: string) => void
): Promise<string> {
  const trimmedPrompt = prompt.trim();
  if (!trimmedPrompt) {
    throw new Error("Prompt cannot be empty");
  }

  const cacheKey = getCacheKey(trimmedPrompt, financialContext);
  const cached = getCachedResponse(cacheKey);
  if (cached) {
    onChunk(cached);
    return cached;
  }

  const ai = getAIClient();
  const contextString = formatFinancialContextForPrompt(financialContext);
  const fullPrompt = `${contextString}\n\nUser Question: ${trimmedPrompt}\n\nProvide fast, high-impact advice:`;

  let lastError: any = null;

  for (const model of CANDIDATE_MODELS) {
    try {
      const stream = await ai.models.generateContentStream({
        model,
        contents: fullPrompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          maxOutputTokens: 450,
          temperature: 0.2
        }
      });

      let fullResponse = "";
      for await (const chunk of stream) {
        if (chunk.text) {
          fullResponse += chunk.text;
          onChunk(chunk.text);
        }
      }

      if (fullResponse.trim().length > 0) {
        const result = fullResponse.trim();
        setCachedResponse(cacheKey, result);
        return result;
      }
    } catch (error: any) {
      lastError = error;
      console.warn(`[AI Stream] Model ${model} failed:`, error?.message || error);
    }
  }

  console.error("========== ALL GEMINI STREAMING MODELS FAILED ==========");
  console.error(lastError);
  console.error("========================================================");

  throw new Error(
    lastError?.message
      ? `Gemini API error: ${lastError.message}`
      : "Unable to reach Gemini Flash model. Please try again."
  );
}

/**
 * Non-streaming fast fallback
 */
export async function generateAIResponse(prompt: string, financialContext?: FinancialContextData): Promise<string> {
  const trimmedPrompt = prompt.trim();
  if (!trimmedPrompt) {
    throw new Error("Prompt cannot be empty");
  }

  const cacheKey = getCacheKey(trimmedPrompt, financialContext);
  const cached = getCachedResponse(cacheKey);
  if (cached) {
    return cached;
  }

  const ai = getAIClient();
  const contextString = formatFinancialContextForPrompt(financialContext);
  const fullPrompt = `${contextString}\n\nUser Question: ${trimmedPrompt}\n\nProvide fast, high-impact advice:`;

  let lastError: any = null;

  for (const model of CANDIDATE_MODELS) {
    try {
      const generatePromise = ai.models.generateContent({
        model,
        contents: fullPrompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          maxOutputTokens: 450,
          temperature: 0.2
        }
      });

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Timeout after 15s on model ${model}`)), 15000)
      );

      const response = await Promise.race([generatePromise, timeoutPromise]);

      if (response.text && response.text.trim().length > 0) {
        const result = response.text.trim();
        setCachedResponse(cacheKey, result);
        return result;
      }
    } catch (error: any) {
      lastError = error;
      console.warn(`[AI Service] Model ${model} failed:`, error?.message || error);
    }
  }

  console.error("========== ALL GEMINI MODELS FAILED ==========");
  console.error(lastError);
  console.error("==============================================");

  throw new Error(
    lastError?.message
      ? `Gemini API error: ${lastError.message}`
      : "Unable to reach Gemini Flash model. Please try again."
  );
}