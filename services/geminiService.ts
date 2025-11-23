import { GoogleGenAI, Type, Modality } from "@google/genai";
import { DictionaryEntry, Language } from "../types";

const apiKey = process.env.API_KEY || ''; // Ensure it handles undefined safely in types, though runtime requires it.
const ai = new GoogleGenAI({ apiKey });

// Helper to decode audio for playback
export async function playAudioFromBase64(base64String: string) {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const binaryString = atob(base64String);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const audioBuffer = await audioContext.decodeAudioData(bytes.buffer);
    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);
    source.start(0);
  } catch (e) {
    console.error("Audio playback error", e);
  }
}

export const generateDictionaryEntry = async (
  text: string,
  targetLang: Language,
  nativeLang: Language
): Promise<Partial<DictionaryEntry>> => {
  
  const prompt = `
    Analyze the text "${text}". The user is learning ${targetLang} and speaks ${nativeLang}.
    Provide:
    1. A natural definition in ${nativeLang}.
    2. Two example sentences in ${targetLang} with ${nativeLang} translations.
    3. A "usageNote" in ${nativeLang}. This usage note MUST be:
       - Written like a cool, funny friend explaining it.
       - Conversational, slang-aware if needed.
       - Explain cultural context, nuance, or false friends.
       - NOT textbook style. Short and punchy.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          definition: { type: Type.STRING },
          examples: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                target: { type: Type.STRING },
                native: { type: Type.STRING }
              }
            }
          },
          usageNote: { type: Type.STRING }
        }
      }
    }
  });

  if (!response.text) throw new Error("No response from Gemini");
  const data = JSON.parse(response.text);
  
  return {
    id: Date.now().toString(),
    word: text,
    definition: data.definition,
    examples: data.examples,
    usageNote: data.usageNote,
    timestamp: Date.now(),
  };
};

export const generateImageForWord = async (word: string, context: string): Promise<string | undefined> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: `A simple, colorful, flat-vector style illustration representing the concept: "${word}". Context: ${context}. Minimalist, bright colors.` }]
      },
      config: {
        imageConfig: {
            aspectRatio: "1:1"
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return undefined;
  } catch (e) {
    console.error("Image gen failed", e);
    return undefined;
  }
};

export const generateSpeech = async (text: string, isTarget: boolean = true): Promise<string | undefined> => {
  try {
    // Note: Gemini TTS auto-detects language mostly, but we'll trust the model input text.
    // Ideally we pass language hints but the prompt handles it well usually.
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: isTarget ? 'Kore' : 'Puck' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio || undefined;
  } catch (e) {
    console.error("TTS failed", e);
    return undefined;
  }
};

export const generateStory = async (words: string[], targetLang: Language, nativeLang: Language): Promise<string> => {
  const prompt = `
    Write a very short, funny story (max 100 words) in ${targetLang} using these words: ${words.join(', ')}.
    Include the ${nativeLang} translation in parentheses after each used word.
    Make it silly and memorable.
  `;
  
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
  });

  return response.text || "Could not generate story.";
};

export const chatWithAi = async (history: {role: string, parts: {text: string}[]}[], message: string, context: string) => {
    const chat = ai.chats.create({
        model: 'gemini-2.5-flash',
        history: [
            {
                role: 'user',
                parts: [{ text: `System: You are a helpful language tutor. Current context word: ${context}. Keep answers brief and helpful.` }]
            },
            ...history
        ]
    });

    const result = await chat.sendMessage({ message });
    return result.text;
}
