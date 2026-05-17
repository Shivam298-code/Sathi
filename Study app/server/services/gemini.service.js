const { GoogleGenerativeAI } = require('@google/generative-ai');
const { GoogleAIFileManager } = require('@google/generative-ai/server');
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const fileManager = new GoogleAIFileManager(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-flash-latest' });

/**
 * Helper to construct the content part array for Gemini
 */
const buildContentParts = (text, fileUri, mimeType) => {
  const parts = [];
  if (fileUri && mimeType) {
    parts.push({
      fileData: {
        mimeType: mimeType,
        fileUri: fileUri
      }
    });
  }
  if (text) {
    parts.push({ text: text });
  }
  return parts;
};

const uploadFileToGemini = async (filePath, mimeType) => {
  try {
    const uploadResponse = await fileManager.uploadFile(filePath, {
      mimeType: mimeType,
      displayName: "Uploaded Document",
    });
    return uploadResponse.file.uri;
  } catch (error) {
    console.error('Error in uploadFileToGemini:', error);
    throw error;
  }
};

const generateSummary = async (fileUri, mimeType, contextText) => {
  try {
    const prompt = `Please summarize the provided document into concise, bulleted notes suitable for a student studying for an exam. Ensure key concepts and definitions are highlighted.
    
    ${contextText ? `Additional Instructions: ${contextText}` : ''}`;
    
    const parts = buildContentParts(prompt, fileUri, mimeType);
    const result = await model.generateContent(parts);
    return result.response.text();
  } catch (error) {
    console.error('Error in generateSummary:', error);
    throw error;
  }
};

const generateQuiz = async (text, fileUri, mimeType, contextText) => {
  try {
    let prompt = `Generate a 5-question multiple choice quiz based on the provided material. 
    Format the response as a JSON array where each object has:
    - "question": string
    - "options": array of 4 strings
    - "correctAnswer": string (must exactly match one of the options)
    
    Return ONLY the JSON array.`;

    if (contextText) {
      prompt += `\n\nAdditional Instructions: ${contextText}`;
    }

    // Include the pasted text if there is no file
    if (text && !fileUri) {
      prompt += `\n\nMaterial: ${text}`;
    }

    const parts = buildContentParts(prompt, fileUri, mimeType);
    const result = await model.generateContent(parts);
    const responseText = result.response.text().replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(responseText);
  } catch (error) {
    console.error('Error in generateQuiz:', error);
    throw error;
  }
};

const generateFlashcards = async (text) => {
  try {
    const prompt = `Generate 5 flashcards based on the following text.
    Format the response as a JSON array where each object has:
    - "front": string (the question or term)
    - "back": string (the answer or definition)
    
    Return ONLY the JSON array.
    
    Text: ${text}`;
    const result = await model.generateContent(prompt);
    const responseText = result.response.text().replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(responseText);
  } catch (error) {
    console.error('Error in generateFlashcards:', error);
    throw error;
  }
};

const chatWithBot = async (history, message, contextText) => {
  try {
    const chat = model.startChat({
      history: history || [],
    });
    
    const contextPrompt = contextText 
      ? `Context (use this to answer the question if relevant): ${contextText}\n\nQuestion: ${message}`
      : message;
      
    const result = await chat.sendMessage(contextPrompt);
    return result.response.text();
  } catch (error) {
    console.error('Error in chatWithBot:', error);
    throw error;
  }
};

const analyzeQuizPerformance = async (quiz, selectedAnswers) => {
  try {
    const prompt = `You are an AI study tutor. The student just took a quiz.
    Here is the quiz data and their answers:
    Quiz Questions: ${JSON.stringify(quiz)}
    Student's Selected Answers (key is index, value is answer): ${JSON.stringify(selectedAnswers)}
    
    Provide a very brief (2-3 sentences) encouraging and insightful analysis of their performance. Point out what they did well and what specific concept they need to review based on their incorrect answers. Do not list out the right/wrong answers (the UI will do that), just give a high-level conceptual analysis.`;
    
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error) {
    console.error('Error in analyzeQuizPerformance:', error);
    throw error;
  }
};

module.exports = {
  uploadFileToGemini,
  generateSummary,
  generateQuiz,
  generateFlashcards,
  chatWithBot,
  analyzeQuizPerformance
};
