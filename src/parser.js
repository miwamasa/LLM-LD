/**
 * LLM-LD Parser
 * Parses LLM-LD (Language Model Linked Data) format and extracts metadata
 *
 * @version 0.1.0
 */

class LLMLDParser {
  constructor(options = {}) {
    this.options = {
      strict: options.strict || false,
      validateOnParse: options.validateOnParse || false,
      preserveComments: options.preserveComments || false
    };
    this.errors = [];
    this.warnings = [];
    this.parsedData = null;
  }

  /**
   * Parse LLM-LD from JSON string
   * @param {string} jsonString - JSON string to parse
   * @returns {Object} Parsed LLM-LD object
   */
  parse(jsonString) {
    this.reset();

    try {
      const jsonObject = JSON.parse(jsonString);
      return this.parseObject(jsonObject);
    } catch (error) {
      this.addError('LLMLD_PARSE_ERROR', `Invalid JSON: ${error.message}`);
      if (this.options.strict) {
        throw new Error(`Failed to parse LLM-LD: ${error.message}`);
      }
      return null;
    }
  }

  /**
   * Parse LLM-LD from JavaScript object
   * @param {Object} jsonObject - JavaScript object to parse
   * @returns {Object} Parsed LLM-LD object with extracted metadata
   */
  parseObject(jsonObject) {
    this.reset();

    if (!jsonObject || typeof jsonObject !== 'object') {
      this.addError('LLMLD_PARSE_ERROR', 'Input must be an object');
      return null;
    }

    this.parsedData = {
      raw: jsonObject,
      context: this.extractContext(jsonObject),
      type: this.extractType(jsonObject),
      id: jsonObject['@id'] || null,
      llmVersion: jsonObject['@llmVersion'] || null,
      prompt: this.extractPrompts(jsonObject),
      llmType: this.extractLLMType(jsonObject),
      functions: this.extractFunctions(jsonObject),
      examples: this.extractExamples(jsonObject),
      validation: this.extractValidation(jsonObject),
      memory: this.extractMemory(jsonObject),
      reasoning: this.extractReasoning(jsonObject),
      security: this.extractSecurity(jsonObject),
      data: this.extractDataFields(jsonObject)
    };

    // Validate if option is set
    if (this.options.validateOnParse) {
      this.validateStructure();
    }

    return this.parsedData;
  }

  /**
   * Extract @context
   */
  extractContext(obj) {
    return obj['@context'] || null;
  }

  /**
   * Extract @type
   */
  extractType(obj) {
    return obj['@type'] || null;
  }

  /**
   * Extract and process @prompt
   */
  extractPrompts(obj) {
    const prompt = obj['@prompt'];
    if (!prompt) return null;

    // Handle array of prompts
    if (Array.isArray(prompt)) {
      return prompt.map(p => this.normalizePrompt(p));
    }

    // Handle single prompt
    return this.normalizePrompt(prompt);
  }

  /**
   * Normalize a single prompt object
   */
  normalizePrompt(prompt) {
    if (typeof prompt === 'string') {
      return {
        role: 'user',
        content: prompt,
        variables: {}
      };
    }

    return {
      name: prompt.name || null,
      role: prompt.role || 'user',
      content: prompt.content || '',
      variables: prompt.variables || {}
    };
  }

  /**
   * Extract @llmType
   */
  extractLLMType(obj) {
    const llmType = obj['@llmType'];
    if (!llmType) return null;

    return {
      name: llmType.name || 'Unknown',
      description: llmType.description || '',
      properties: llmType.properties || {}
    };
  }

  /**
   * Extract @functions
   */
  extractFunctions(obj) {
    const functions = obj['@functions'];
    if (!functions || !Array.isArray(functions)) return [];

    return functions.map(func => ({
      name: func.name,
      description: func.description || '',
      parameters: func.parameters || {},
      returns: func.returns || null
    }));
  }

  /**
   * Extract @examples
   */
  extractExamples(obj) {
    const examples = obj['@examples'];
    if (!examples || !Array.isArray(examples)) return [];

    return examples.map(ex => ({
      input: ex.input,
      output: ex.output,
      explanation: ex.explanation || null
    }));
  }

  /**
   * Extract @validation
   */
  extractValidation(obj) {
    const validation = obj['@validation'];
    if (!validation) return null;

    return {
      schema: validation.schema || null,
      llmRules: validation.llmRules || [],
      strict: validation.strict !== undefined ? validation.strict : false
    };
  }

  /**
   * Extract @memory
   */
  extractMemory(obj) {
    const memory = obj['@memory'];
    if (!memory) return null;

    return {
      conversationId: memory.conversationId || null,
      history: memory.history || [],
      relevantContext: memory.relevantContext || null,
      maxHistory: memory.maxHistory || null
    };
  }

  /**
   * Extract @reasoning
   */
  extractReasoning(obj) {
    const reasoning = obj['@reasoning'];
    if (!reasoning) return null;

    return {
      chain: reasoning.chain || [],
      explanation: reasoning.explanation || null,
      confidence: reasoning.confidence || null
    };
  }

  /**
   * Extract @security
   */
  extractSecurity(obj) {
    const security = obj['@security'];
    if (!security) return null;

    return {
      allowedFunctions: security.allowedFunctions || [],
      maxTokens: security.maxTokens || null,
      timeout: security.timeout || null,
      sandbox: security.sandbox !== undefined ? security.sandbox : false
    };
  }

  /**
   * Extract non-@ data fields
   */
  extractDataFields(obj) {
    const data = {};
    for (const key in obj) {
      if (!key.startsWith('@') && obj.hasOwnProperty(key)) {
        data[key] = obj[key];
      }
    }
    return data;
  }

  /**
   * Convert to standard JSON-LD (removes LLM-LD specific fields)
   */
  toJSONLD() {
    if (!this.parsedData) {
      this.addError('LLMLD_CONVERSION_ERROR', 'No parsed data available');
      return null;
    }

    const jsonld = {
      '@context': this.parsedData.context,
      '@type': this.parsedData.type
    };

    if (this.parsedData.id) {
      jsonld['@id'] = this.parsedData.id;
    }

    // Add non-@ data fields
    Object.assign(jsonld, this.parsedData.data);

    return jsonld;
  }

  /**
   * Get expanded prompt with variables substituted
   */
  getExpandedPrompts() {
    if (!this.parsedData || !this.parsedData.prompt) {
      return null;
    }

    const expandPrompt = (prompt) => {
      let content = prompt.content;
      const variables = prompt.variables || {};

      // Replace {{variable}} with actual values
      for (const [key, value] of Object.entries(variables)) {
        const pattern = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g');
        content = content.replace(pattern, String(value));
      }

      // Check for unresolved variables
      const unresolvedMatches = content.match(/\{\{[^}]+\}\}/g);
      if (unresolvedMatches && this.options.strict) {
        this.addWarning('UNRESOLVED_VARIABLES', `Unresolved variables: ${unresolvedMatches.join(', ')}`);
      }

      return {
        ...prompt,
        expandedContent: content
      };
    };

    if (Array.isArray(this.parsedData.prompt)) {
      return this.parsedData.prompt.map(expandPrompt);
    }

    return expandPrompt(this.parsedData.prompt);
  }

  /**
   * Basic structure validation
   */
  validateStructure() {
    if (!this.parsedData) return false;

    // Check for recommended fields
    if (!this.parsedData.context) {
      this.addWarning('MISSING_CONTEXT', '@context is recommended for proper JSON-LD compatibility');
    }

    if (!this.parsedData.type) {
      this.addWarning('MISSING_TYPE', '@type is recommended for semantic clarity');
    }

    // Validate prompts
    if (this.parsedData.prompt) {
      this.validatePrompts();
    }

    // Validate functions
    if (this.parsedData.functions && this.parsedData.functions.length > 0) {
      this.validateFunctions();
    }

    return this.errors.length === 0;
  }

  /**
   * Validate prompts structure
   */
  validatePrompts() {
    const prompts = Array.isArray(this.parsedData.prompt)
      ? this.parsedData.prompt
      : [this.parsedData.prompt];

    prompts.forEach((prompt, index) => {
      if (!prompt.content) {
        this.addError('INVALID_PROMPT', `Prompt at index ${index} missing content`);
      }

      if (prompt.role && !['system', 'user', 'assistant'].includes(prompt.role)) {
        this.addWarning('INVALID_ROLE', `Prompt at index ${index} has invalid role: ${prompt.role}`);
      }
    });
  }

  /**
   * Validate functions structure
   */
  validateFunctions() {
    this.parsedData.functions.forEach((func, index) => {
      if (!func.name) {
        this.addError('INVALID_FUNCTION', `Function at index ${index} missing name`);
      }

      if (!func.description) {
        this.addWarning('MISSING_DESCRIPTION', `Function '${func.name}' missing description`);
      }

      if (!func.parameters) {
        this.addWarning('MISSING_PARAMETERS', `Function '${func.name}' missing parameters definition`);
      }
    });
  }

  /**
   * Get function by name
   */
  getFunctionByName(name) {
    if (!this.parsedData || !this.parsedData.functions) {
      return null;
    }

    return this.parsedData.functions.find(f => f.name === name);
  }

  /**
   * Check if function is allowed by security settings
   */
  isFunctionAllowed(functionName) {
    if (!this.parsedData || !this.parsedData.security) {
      return true; // No restrictions
    }

    const allowedFunctions = this.parsedData.security.allowedFunctions;
    if (!allowedFunctions || allowedFunctions.length === 0) {
      return true; // No whitelist means all allowed
    }

    return allowedFunctions.includes(functionName);
  }

  /**
   * Get summary of parsed data
   */
  getSummary() {
    if (!this.parsedData) {
      return { error: 'No parsed data available' };
    }

    return {
      type: this.parsedData.type,
      id: this.parsedData.id,
      hasPrompt: !!this.parsedData.prompt,
      promptCount: Array.isArray(this.parsedData.prompt) ? this.parsedData.prompt.length : (this.parsedData.prompt ? 1 : 0),
      hasLLMType: !!this.parsedData.llmType,
      functionCount: this.parsedData.functions ? this.parsedData.functions.length : 0,
      exampleCount: this.parsedData.examples ? this.parsedData.examples.length : 0,
      hasValidation: !!this.parsedData.validation,
      hasMemory: !!this.parsedData.memory,
      hasSecurity: !!this.parsedData.security,
      errors: this.errors.length,
      warnings: this.warnings.length
    };
  }

  /**
   * Error handling
   */
  addError(code, message) {
    this.errors.push({ code, message, timestamp: new Date() });
  }

  addWarning(code, message) {
    this.warnings.push({ code, message, timestamp: new Date() });
  }

  getErrors() {
    return this.errors;
  }

  getWarnings() {
    return this.warnings;
  }

  hasErrors() {
    return this.errors.length > 0;
  }

  reset() {
    this.errors = [];
    this.warnings = [];
    this.parsedData = null;
  }
}

// Export for both Node.js and browser
if (typeof module !== 'undefined' && module.exports) {
  module.exports = LLMLDParser;
}

if (typeof window !== 'undefined') {
  window.LLMLDParser = LLMLDParser;
}
