import { Router } from "express";
import { generateAIResponse, streamAIResponse } from "../services/ai.service.js";

const router = Router();

const handleStreamingAIRequest = async (req: any, res: any) => {
  try {
    const { prompt, financialContext } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        success: false,
        message: "A valid prompt is required",
      });
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    await streamAIResponse(prompt, financialContext, (chunk: string) => {
      res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
    });

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (error: any) {
    console.error("AI Streaming route error:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: error?.message || "Failed to stream AI response",
      });
    } else {
      res.write(`data: ${JSON.stringify({ error: error?.message || "Stream error" })}\n\n`);
      res.end();
    }
  }
};

const handleAIRequest = async (req: any, res: any) => {
  // If request asks for streaming or Accept is text/event-stream, delegate to streaming handler
  if (req.body?.stream === true || req.headers.accept === "text/event-stream") {
    return handleStreamingAIRequest(req, res);
  }

  try {
    const { prompt, financialContext } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        success: false,
        message: "A valid prompt is required",
      });
    }

    const response = await generateAIResponse(prompt, financialContext);

    return res.json({
      success: true,
      response,
    });
  } catch (error: any) {
    console.error("AI route error:", error);

    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to generate AI response",
    });
  }
};

router.post("/stream", handleStreamingAIRequest);
router.post("/advisor", handleAIRequest);
router.post("/", handleAIRequest);

export default router;