const { streamText } = require('ai');
const { createGoogleGenerativeAI } = require('@ai-sdk/google');
const { getAgentPrompt } = require('./agents.cjs');
const { tools } = require('./tools.cjs');

/**
 * Main function to handle a user prompt via the Unified NexusDEV System.
 * Uses a single streamText call with all tools to prevent API Rate Limiting.
 */
const handleAskAi = async (userPrompt, config, history = [], onStream) => {
  const { apiKey, model } = config;
  
  if (!apiKey || apiKey === 'no-key') {
    return '⚠️ No API Key configured. Please go to Settings and add your Google Gemini API Key.';
  }

  const google = createGoogleGenerativeAI({
    apiKey: apiKey
  });
  
  const selectedModel = model || 'gemini-1.5-pro-latest';

  let messages = [];

  if (history && history.length > 0) {
    history.forEach(msg => {
      messages.push({
        role: msg.role === 'ai' ? 'assistant' : 'user',
        content: msg.text
      });
    });
  }

  messages.push({ role: 'user', content: userPrompt });

  try {
    console.log(`[NexusDEV Core] Processing prompt (Model: ${selectedModel}, maxSteps: 10)`);
    
    const result = await streamText({
      model: google(selectedModel),
      system: getAgentPrompt(),
      messages: messages,
      tools: tools,
      maxSteps: 10,
      onStepFinish: (event) => {
        if (event.toolCalls && event.toolCalls.length > 0) {
           const usedTools = event.toolCalls.map(t => t.toolName).join(', ');
           console.log(`[NexusDEV Core] Used tools: ${usedTools}`);
           onStream(`\n\n*[NexusDEV utilizó las siguientes herramientas: ${usedTools}]*\n\n`);
        }
      }
    });

    for await (const chunk of result.textStream) {
      if (chunk) onStream(chunk);
    }
    
    const finalText = await result.text;
    return finalText;

  } catch (error) {
    console.error(`[NexusDEV Core] Execution error:`, error);
    throw error;
  }
};

module.exports = { handleAskAi };
