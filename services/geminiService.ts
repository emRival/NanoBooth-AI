import { GoogleGenAI, Part } from "@google/genai";

// Ensure API key is present
const apiKey = process.env.API_KEY;
if (!apiKey) {
  console.error("API_KEY is missing from the environment.");
}

const ai = new GoogleGenAI({ apiKey: apiKey || '' });

export type EditMode = 'frame' | 'mix';

export const generateImageEdit = async (
  base64Image: string,
  prompt: string,
  mode: EditMode = 'frame'
): Promise<{ imageUrl?: string; text?: string }> => {
  try {
    // Strip header if present to get raw base64
    const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, '');

    let systemInstruction = "";
    
    if (mode === 'frame') {
      systemInstruction = `You are a Photo Booth Frame Designer. 
      Task: Decorate the WHITE BORDER/FRAME of this photo strip based on the user's request.
      
      CRITICAL RULES:
      1. DO NOT CHANGE THE PHOTOS OF THE PEOPLE. The faces and bodies must remain 100% original and identical.
      2. Only draw on the white background/border areas.
      3. You can add stickers, illustrations, text, patterns, or colors to the frame.
      4. Do not resize or distort the photo grid.`;
    } else {
      systemInstruction = `You are a Digital Prop Artist & Photo Editor.
      Task: Add digital props or accessories to the people in the photo based on the user's request.
      
      CRITICAL RULES:
      1. You are ALLOWED to modify the subjects to add items (e.g., hats, glasses, costumes).
      2. KEEP FACES RECOGNIZABLE. Do not completely replace the person's identity.
      3. Blend the props naturally with the lighting and style of the photo.
      4. Maintain the photo strip layout.`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image', // "Nano Banana"
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png', // Assuming PNG for canvas exports
              data: cleanBase64,
            },
          },
          {
            text: `${systemInstruction}
            
            User Request: ${prompt}`,
          },
        ],
      },
    });

    let imageUrl: string | undefined;
    let text: string | undefined;

    if (response.candidates && response.candidates[0].content.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          imageUrl = `data:image/png;base64,${part.inlineData.data}`;
        } else if (part.text) {
          text = part.text;
        }
      }
    }

    return { imageUrl, text };
  } catch (error) {
    console.error("Error editing image:", error);
    throw error;
  }
};

export const generatePoseReference = async (prompt: string): Promise<string | null> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            text: `Generate a high-quality, clear illustration or sketch of the following pose: "${prompt}". 
            It should be suitable as a visual reference for people trying to pose in a photo booth. 
            Use a simple, clean style with a white background. Focus on body language and hand placement.`
          }
        ]
      }
    });

    if (response.candidates && response.candidates[0].content.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    }
    return null;
  } catch (error) {
    console.error("Error generating pose reference:", error);
    throw error;
  }
};

export const getSearchInspiration = async (query: string): Promise<{ text: string; sources: { title: string; url: string }[] }> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: query,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const text = response.text || "No response generated.";
    
    // Extract sources if available
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = groundingChunks
      .map((chunk: any) => {
        if (chunk.web) {
          return { title: chunk.web.title, url: chunk.web.uri };
        }
        return null;
      })
      .filter((source: any) => source !== null) as { title: string; url: string }[];

    return { text, sources };
  } catch (error) {
    console.error("Error searching inspiration:", error);
    throw error;
  }
};