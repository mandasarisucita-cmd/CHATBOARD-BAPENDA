import type { AccessMode } from '@/types/kb';
import type { ChatCitation, ChatHistoryTurn } from '@/types/chat';
import { createGeminiClient, getGeminiConfig, normalizeGeminiError } from './client';
import { buildGroundedUserPrompt, buildSystemPrompt } from './system-prompt';

export interface GenerateAnswerInput {
  question: string;
  mode: AccessMode;
  history: ChatHistoryTurn[];
  contexts: Array<ChatCitation & { content: string }>;
}

export async function generateGroundedAnswer(input: GenerateAnswerInput): Promise<{
  answer: string;
  model: string;
}> {
  const config = getGeminiConfig();
  const ai = createGeminiClient();

  const limitedHistory = input.history.slice(-6).map((turn) => ({
    role: turn.role === 'assistant' ? ('model' as const) : ('user' as const),
    parts: [{ text: turn.content }],
  }));

  const userPrompt = buildGroundedUserPrompt(input.question, input.contexts);

  try {
    const response = await ai.models.generateContent({
      model: config.chatModel,
      contents: [
        ...limitedHistory,
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      config: {
        systemInstruction: buildSystemPrompt(input.mode),
        temperature: 0.15,
        topP: 0.9,
        maxOutputTokens: 1400,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error('Gemini mengembalikan respons kosong.');
    }

    return {
      answer: text,
      model: config.chatModel,
    };
  } catch (error) {
    throw normalizeGeminiError(error);
  }
}
