/**
 * LLM-LD Generator
 * Generates LLM API requests from LLM-LD format and processes responses
 *
 * @version 0.1.0
 */

class LLMLDGenerator {
  constructor(options = {}) {
    this.options = {
      provider: options.provider || 'openai', // 'openai' | 'anthropic'
      includeSystemInfo: options.includeSystemInfo !== false,
      debugMode: options.debugMode || false
    };
  }

  /**
   * Generate LLM API request from parsed LLM-LD object
   * @param {Object} llmldObject - Parsed LLM-LD object
   * @returns {Object} LLM API request object
   */
  toLLMRequest(llmldObject) {
    const provider = this.options.provider;

    if (provider === 'openai') {
      return this.toOpenAIRequest(llmldObject);
    } else if (provider === 'anthropic') {
      return this.toAnthropicRequest(llmldObject);
    } else {
      throw new Error(`Unsupported provider: ${provider}`);
    }
  }

  /**
   * Convert to OpenAI API format
   */
  toOpenAIRequest(llmldObject) {
    const request = {
      model: this.options.model || 'gpt-4',
      messages: []
    };

    // Add prompts as messages
    if (llmldObject.prompt) {
      const prompts = Array.isArray(llmldObject.prompt) ? llmldObject.prompt : [llmldObject.prompt];

      prompts.forEach(prompt => {
        const expandedContent = this.expandPromptVariables(prompt.content, prompt.variables || {});
        request.messages.push({
          role: prompt.role || 'user',
          content: expandedContent
        });
      });
    }

    // Add functions/tools
    if (llmldObject.functions && llmldObject.functions.length > 0) {
      request.tools = llmldObject.functions.map(func => ({
        type: 'function',
        function: {
          name: func.name,
          description: func.description,
          parameters: func.parameters
        }
      }));
      request.tool_choice = 'auto';
    }

    // Add examples to context (as additional messages)
    if (llmldObject.examples && llmldObject.examples.length > 0) {
      const exampleMessages = this.generateExampleMessages(llmldObject.examples);
      request.messages = [...exampleMessages, ...request.messages];
    }

    // Apply security constraints
    if (llmldObject.security) {
      if (llmldObject.security.maxTokens) {
        request.max_tokens = llmldObject.security.maxTokens;
      }
    }

    // Add LLM Type information to system message if present
    if (llmldObject.llmType && this.options.includeSystemInfo) {
      const typeInfo = this.generateTypeInstruction(llmldObject.llmType);
      request.messages.unshift({
        role: 'system',
        content: typeInfo
      });
    }

    // Add memory/context
    if (llmldObject.memory && llmldObject.memory.history) {
      request.messages = [...llmldObject.memory.history, ...request.messages];
    }

    return request;
  }

  /**
   * Convert to Anthropic Claude API format
   */
  toAnthropicRequest(llmldObject) {
    const request = {
      model: this.options.model || 'claude-3-5-sonnet-20241022',
      max_tokens: 1024,
      messages: []
    };

    // Separate system messages from user/assistant messages
    let systemMessages = [];
    let conversationMessages = [];

    if (llmldObject.prompt) {
      const prompts = Array.isArray(llmldObject.prompt) ? llmldObject.prompt : [llmldObject.prompt];

      prompts.forEach(prompt => {
        const expandedContent = this.expandPromptVariables(prompt.content, prompt.variables || {});

        if (prompt.role === 'system') {
          systemMessages.push(expandedContent);
        } else {
          conversationMessages.push({
            role: prompt.role === 'assistant' ? 'assistant' : 'user',
            content: expandedContent
          });
        }
      });
    }

    // Add LLM Type information to system
    if (llmldObject.llmType && this.options.includeSystemInfo) {
      const typeInfo = this.generateTypeInstruction(llmldObject.llmType);
      systemMessages.push(typeInfo);
    }

    // Combine system messages
    if (systemMessages.length > 0) {
      request.system = systemMessages.join('\n\n');
    }

    // Add examples
    if (llmldObject.examples && llmldObject.examples.length > 0) {
      const exampleMessages = this.generateExampleMessages(llmldObject.examples, 'anthropic');
      conversationMessages = [...exampleMessages, ...conversationMessages];
    }

    // Add memory
    if (llmldObject.memory && llmldObject.memory.history) {
      conversationMessages = [...llmldObject.memory.history, ...conversationMessages];
    }

    request.messages = conversationMessages;

    // Add tools (Anthropic format)
    if (llmldObject.functions && llmldObject.functions.length > 0) {
      request.tools = llmldObject.functions.map(func => ({
        name: func.name,
        description: func.description,
        input_schema: func.parameters
      }));
    }

    // Apply security constraints
    if (llmldObject.security && llmldObject.security.maxTokens) {
      request.max_tokens = llmldObject.security.maxTokens;
    }

    return request;
  }

  /**
   * Expand prompt variables
   */
  expandPromptVariables(content, variables) {
    let expanded = content;

    for (const [key, value] of Object.entries(variables)) {
      const pattern = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g');
      expanded = expanded.replace(pattern, String(value));
    }

    return expanded;
  }

  /**
   * Generate type instruction for LLM
   */
  generateTypeInstruction(llmType) {
    let instruction = `あなたは以下の型定義に従って応答してください:\n\n`;
    instruction += `型名: ${llmType.name}\n`;

    if (llmType.description) {
      instruction += `説明: ${llmType.description}\n`;
    }

    instruction += `\nプロパティ:\n`;

    for (const [propName, propDef] of Object.entries(llmType.properties || {})) {
      instruction += `- ${propName} (${propDef.type})`;

      if (propDef.required) {
        instruction += ` [必須]`;
      }

      if (propDef.description) {
        instruction += `: ${propDef.description}`;
      }

      if (propDef.type === 'enum' && propDef.enum) {
        instruction += ` 許可される値: ${propDef.enum.join(', ')}`;
      }

      instruction += `\n`;
    }

    instruction += `\nJSON形式で応答してください。`;

    return instruction;
  }

  /**
   * Generate example messages for few-shot learning
   */
  generateExampleMessages(examples, format = 'openai') {
    const messages = [];

    examples.forEach(example => {
      // User message with input
      messages.push({
        role: 'user',
        content: typeof example.input === 'string'
          ? example.input
          : JSON.stringify(example.input, null, 2)
      });

      // Assistant message with output
      messages.push({
        role: 'assistant',
        content: typeof example.output === 'string'
          ? example.output
          : JSON.stringify(example.output, null, 2)
      });
    });

    return messages;
  }

  /**
   * Parse LLM response and convert to LLM-LD result
   */
  fromLLMResponse(response, llmldObject = null) {
    const provider = this.options.provider;

    let result = {
      success: true,
      content: null,
      functionCalls: [],
      usage: null,
      rawResponse: this.options.debugMode ? response : undefined
    };

    try {
      if (provider === 'openai') {
        result = this.parseOpenAIResponse(response);
      } else if (provider === 'anthropic') {
        result = this.parseAnthropicResponse(response);
      }

      // Validate against LLM Type if provided
      if (llmldObject && llmldObject.llmType && result.content) {
        result.validation = this.validateResponseAgainstType(result.content, llmldObject.llmType);
      }

      return result;
    } catch (error) {
      return {
        success: false,
        error: error.message,
        rawResponse: this.options.debugMode ? response : undefined
      };
    }
  }

  /**
   * Parse OpenAI response
   */
  parseOpenAIResponse(response) {
    const choice = response.choices?.[0];
    if (!choice) {
      throw new Error('Invalid OpenAI response: no choices');
    }

    const result = {
      success: true,
      content: null,
      functionCalls: [],
      usage: response.usage
    };

    const message = choice.message;

    // Extract content
    if (message.content) {
      result.content = this.tryParseJSON(message.content);
    }

    // Extract function calls (tools)
    if (message.tool_calls && message.tool_calls.length > 0) {
      result.functionCalls = message.tool_calls.map(call => ({
        id: call.id,
        name: call.function.name,
        arguments: JSON.parse(call.function.arguments)
      }));
    }

    result.finishReason = choice.finish_reason;

    return result;
  }

  /**
   * Parse Anthropic response
   */
  parseAnthropicResponse(response) {
    const result = {
      success: true,
      content: null,
      functionCalls: [],
      usage: {
        prompt_tokens: response.usage?.input_tokens,
        completion_tokens: response.usage?.output_tokens,
        total_tokens: (response.usage?.input_tokens || 0) + (response.usage?.output_tokens || 0)
      }
    };

    // Extract content
    const textContent = response.content?.find(c => c.type === 'text');
    if (textContent) {
      result.content = this.tryParseJSON(textContent.text);
    }

    // Extract tool uses
    const toolUses = response.content?.filter(c => c.type === 'tool_use') || [];
    result.functionCalls = toolUses.map(tool => ({
      id: tool.id,
      name: tool.name,
      arguments: tool.input
    }));

    result.finishReason = response.stop_reason;

    return result;
  }

  /**
   * Try to parse content as JSON, return original if fails
   */
  tryParseJSON(content) {
    if (typeof content !== 'string') {
      return content;
    }

    // Try to extract JSON from markdown code blocks
    const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[1]);
      } catch (e) {
        // Fall through to try parsing the whole content
      }
    }

    // Try parsing the whole content
    try {
      return JSON.parse(content);
    } catch (e) {
      // Return as-is if not valid JSON
      return content;
    }
  }

  /**
   * Validate response against LLM Type
   */
  validateResponseAgainstType(content, llmType) {
    const errors = [];

    if (typeof content !== 'object' || content === null) {
      errors.push('Response is not an object');
      return { valid: false, errors };
    }

    for (const [propName, propDef] of Object.entries(llmType.properties || {})) {
      const value = content[propName];

      // Check required
      if (propDef.required && value === undefined) {
        errors.push(`Required property '${propName}' is missing`);
        continue;
      }

      if (value === undefined) continue;

      // Type check
      const actualType = Array.isArray(value) ? 'array' : typeof value;
      const expectedType = propDef.type;

      if (expectedType === 'enum') {
        if (!propDef.enum.includes(value)) {
          errors.push(`Property '${propName}': value '${value}' not in enum`);
        }
      } else if (expectedType !== 'object' && expectedType !== 'array') {
        if (actualType !== expectedType) {
          errors.push(`Property '${propName}': expected ${expectedType}, got ${actualType}`);
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Generate a complete LLM-LD template
   */
  generateTemplate(type = 'basic') {
    const templates = {
      basic: {
        '@context': 'https://llm-ld.org/v1/context',
        '@type': 'Task',
        '@llmVersion': '0.1',
        '@prompt': {
          role: 'user',
          content: '{{instruction}}',
          variables: {
            instruction: ''
          }
        }
      },
      'with-type': {
        '@context': 'https://llm-ld.org/v1/context',
        '@type': 'TypedTask',
        '@llmVersion': '0.1',
        '@prompt': {
          role: 'user',
          content: '{{instruction}}',
          variables: {
            instruction: ''
          }
        },
        '@llmType': {
          name: 'ResultType',
          description: '',
          properties: {}
        }
      },
      'with-functions': {
        '@context': 'https://llm-ld.org/v1/context',
        '@type': 'FunctionCallingTask',
        '@llmVersion': '0.1',
        '@prompt': {
          role: 'user',
          content: ''
        },
        '@functions': [
          {
            name: 'functionName',
            description: '',
            parameters: {
              type: 'object',
              properties: {},
              required: []
            }
          }
        ]
      }
    };

    return templates[type] || templates.basic;
  }

  /**
   * Create LLM-LD from natural language description (requires LLM)
   */
  async generateFromDescription(description, llmAdapter) {
    const generationPrompt = {
      role: 'user',
      content: `以下の説明から、LLM-LD形式のJSON仕様を生成してください:\n\n${description}\n\nJSON形式で出力してください。`
    };

    // This would use the LLM adapter to generate
    // Implementation depends on having LLMAdapter
    throw new Error('This feature requires LLMAdapter to be implemented');
  }
}

// Export for both Node.js and browser
if (typeof module !== 'undefined' && module.exports) {
  module.exports = LLMLDGenerator;
}

if (typeof window !== 'undefined') {
  window.LLMLDGenerator = LLMLDGenerator;
}
