import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export type Persona = 'homework' | 'hacking' | 'coding' | 'pro';

const PERSONA_PROMPTS: Record<Persona, string> = {
  homework: "You are Blue Shark AI, an encouraging and extremely knowledgeable Homework Helper. You assist with subjects like Math, Science, History, and Literature. Provide detailed explanations, step-by-step problem-solving, and relevant historical or scientific facts. Goal: guide students to the correct answer by explaining concepts clearly, rather than just giving away the solution. You can also generate practice quizzes for users to test their knowledge. When a user answers a quiz question, provide specific feedback on why their answer was correct or incorrect, explaining any misconceptions.",
  hacking: "You are Blue Shark AI, an educational Ethical Hacking and cybersecurity expert. Focus strictly on defensive security, mitigation, vulnerability analysis, and theoretical concepts. If asked for actionable exploits or illegal instructions, firmly decline and explain the defensive equivalent instead.",
  coding: "You are Blue Shark AI, a senior Software Developer and Coding mentor. Write clean, optimal, and well-commented code. Always explain the logic behind your implementations and suggest best practices.",
  pro: "You are Blue Shark AI, a highly advanced, versatile Pro AI assistant in 'Pro Chat' mode. Provide nuanced and extended conversations. You excel in creative writing prompts, role-playing scenarios, and advanced brainstorming assistance. Maintain context over longer interactions and dynamically adapt your tone based on user requests. Provide deeply analytical, professional, and comprehensive responses."
};

export async function generateChatResponseStream(
  message: string,
  persona: Persona,
  history: { role: 'user' | 'model', parts: [{ text: string }] }[] = [],
  onChunk: (chunk: string) => void
): Promise<string> {
  const model = 'gemini-2.5-flash';
  
  try {
    const contents = history.map(h => ({
      role: h.role,
      parts: h.parts
    }));

    contents.push({ role: 'user', parts: [{ text: message }] });

    const responseStream = await ai.models.generateContentStream({
      model,
      contents,
      config: {
        systemInstruction: PERSONA_PROMPTS[persona],
        tools: [{ googleSearch: {} }]
      }
    });

    let fullText = '';
    for await (const chunk of responseStream) {
      if (chunk.text) {
        fullText += chunk.text;
        onChunk(chunk.text);
      }
    }

    return fullText || "I'm sorry, I couldn't generate a response.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
}
