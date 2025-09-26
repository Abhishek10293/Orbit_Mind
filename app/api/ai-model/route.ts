import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

// Strip <think> tags (Groq responses)
function cleanResponse(text: string) {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

// OpenRouter client
const openrouterClient = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY!,
});

// Groq client
const groqClient = new OpenAI({
  baseURL: "https://api.groq.com/openai/v1",
  apiKey: process.env.GROQ_API_KEY!,
});

export async function POST(req: NextRequest) {
  try {
    const { provider, messages} = await req.json();
 
    // // Mock in development
    // if (process.env.NODE_ENV !== "production") {
    //   return NextResponse.json({
    //     reply: {
    //       role: "assistant",
    //       content: `🧪 [Mock] You said: "${userInput}"`,
    //     },
    //   });
    // }

    // Attempt OpenRouter first
    try {
      const response = await openrouterClient.chat.completions.create({
        model: provider,
        messages,
      });

      return NextResponse.json({
        reply: response.choices[0].message,
      });
    } catch (openrouterError: any) {
      if (openrouterError?.status === 429) {
        console.warn("⚠️ OpenRouter rate limit hit. Switching to Groq...");
      } else {
        throw openrouterError;
      }
    }

    // Fallback: Groq model (make sure it's valid)
    const fallbackModel = "llama3-70b-8192";
    const groqResponse = await groqClient.chat.completions.create({
      model: fallbackModel,
      messages,
    });

    const cleanedContent = cleanResponse(groqResponse.choices[0].message.content || "");

    return NextResponse.json({
      reply: {
        role: "assistant",
        content: cleanedContent,
      },
    });

  } catch (err: any) {
    console.error("❌ Final error:", err.message || err);
    return NextResponse.json(
      { error: "🚫 All services failed. Please try again later." },
      { status: 500 }
    );
  }
}