/**
 * LLM-LD Validator
 * Validates LLM-LD documents against the specification
 *
 * @version 0.1.0
 */

class LLMLDValidator {
  constructor(options = {}) {
    this.options = {
      strict: options.strict || false,
      checkRecommended: options.checkRecommended !== false,
      validateTypes: options.validateTypes !== false
    };
    this.errors = [];
    this.warnings = [];
  }

  /**
   * Validate a parsed LLM-LD object
   * @param {Object} llmldObject - Parsed LLM-LD object from LLMLDParser
   * @returns {boolean} True if valid
   */
  validate(llmldObject) {
    this.reset();

    if (!llmldObject) {
      this.addError('INVALID_INPUT', 'Input object is null or undefined');
      return false;
    }

    // Validate basic structure
    this.validateBasicStructure(llmldObject);

    // Validate LLM-LD specific fields
    if (llmldObject.prompt) {
      this.validatePrompts(llmldObject.prompt);
    }

    if (llmldObject.llmType) {
      this.validateLLMType(llmldObject.llmType);
    }

    if (llmldObject.functions) {
      this.validateFunctions(llmldObject.functions);
    }

    if (llmldObject.examples) {
      this.validateExamples(llmldObject.examples);
    }

    if (llmldObject.validation) {
      this.validateValidationRules(llmldObject.validation);
    }

    if (llmldObject.memory) {
      this.validateMemory(llmldObject.memory);
    }

    if (llmldObject.reasoning) {
      this.validateReasoning(llmldObject.reasoning);
    }

    if (llmldObject.security) {
      this.validateSecurity(llmldObject.security);
    }

    return this.errors.length === 0;
  }

  /**
   * Validate basic structure
   */
  validateBasicStructure(obj) {
    // Check for recommended fields
    if (this.options.checkRecommended) {
      if (!obj.context) {
        this.addWarning('MISSING_CONTEXT', '@context field is recommended');
      }

      if (!obj.type) {
        this.addWarning('MISSING_TYPE', '@type field is recommended');
      }
    }

    // Validate llmVersion format
    if (obj.llmVersion) {
      if (!/^\d+\.\d+(\.\d+)?$/.test(obj.llmVersion)) {
        this.addWarning('INVALID_VERSION_FORMAT', `@llmVersion should be in format 'X.Y' or 'X.Y.Z'`);
      }
    }
  }

  /**
   * Validate prompts
   */
  validatePrompts(prompts) {
    const promptArray = Array.isArray(prompts) ? prompts : [prompts];

    promptArray.forEach((prompt, index) => {
      if (!prompt.content) {
        this.addError('INVALID_PROMPT', `Prompt at index ${index}: content is required`);
      }

      if (prompt.role && !['system', 'user', 'assistant'].includes(prompt.role)) {
        this.addError('INVALID_ROLE', `Prompt at index ${index}: role must be 'system', 'user', or 'assistant'`);
      }

      if (prompt.variables && typeof prompt.variables !== 'object') {
        this.addError('INVALID_VARIABLES', `Prompt at index ${index}: variables must be an object`);
      }

      // Check for unused variables
      if (prompt.content && prompt.variables) {
        this.checkUnusedVariables(prompt.content, prompt.variables, index);
      }
    });
  }

  /**
   * Check for unused variables in prompt
   */
  checkUnusedVariables(content, variables, promptIndex) {
    const usedVariables = new Set();
    const variablePattern = /\{\{\\s*(\w+)\s*\}\}/g;
    let match;

    while ((match = variablePattern.exec(content)) !== null) {
      usedVariables.add(match[1]);
    }

    Object.keys(variables).forEach(varName => {
      if (!usedVariables.has(varName)) {
        this.addWarning('UNUSED_VARIABLE', `Prompt at index ${promptIndex}: variable '${varName}' is defined but not used`);
      }
    });
  }

  /**
   * Validate LLM Type definition
   */
  validateLLMType(llmType) {
    if (!llmType.name) {
      this.addError('INVALID_LLMTYPE', 'LLM Type must have a name');
    }

    if (this.options.checkRecommended && !llmType.description) {
      this.addWarning('MISSING_DESCRIPTION', 'LLM Type should have a description');
    }

    if (llmType.properties) {
      this.validateTypeProperties(llmType.properties);
    }
  }

  /**
   * Validate type properties
   */
  validateTypeProperties(properties) {
    const validTypes = ['string', 'number', 'boolean', 'array', 'object', 'enum'];

    for (const [propName, propDef] of Object.entries(properties)) {
      if (!propDef.type) {
        this.addError('INVALID_PROPERTY', `Property '${propName}': type is required`);
        continue;
      }

      if (!validTypes.includes(propDef.type)) {
        this.addError('INVALID_TYPE', `Property '${propName}': invalid type '${propDef.type}'`);
      }

      // Validate enum type
      if (propDef.type === 'enum') {
        if (!propDef.enum || !Array.isArray(propDef.enum)) {
          this.addError('INVALID_ENUM', `Property '${propName}': enum type requires 'enum' array`);
        } else if (propDef.enum.length === 0) {
          this.addError('EMPTY_ENUM', `Property '${propName}': enum array cannot be empty`);
        }
      }

      // Validate array type
      if (propDef.type === 'array') {
        if (this.options.checkRecommended && !propDef.items) {
          this.addWarning('MISSING_ITEMS', `Property '${propName}': array type should define 'items'`);
        }
      }

      // Check for description
      if (this.options.checkRecommended && !propDef.description) {
        this.addWarning('MISSING_PROPERTY_DESCRIPTION', `Property '${propName}': should have a description`);
      }
    }
  }

  /**
   * Validate functions
   */
  validateFunctions(functions) {
    if (!Array.isArray(functions)) {
      this.addError('INVALID_FUNCTIONS', '@functions must be an array');
      return;
    }

    functions.forEach((func, index) => {
      if (!func.name) {
        this.addError('INVALID_FUNCTION', `Function at index ${index}: name is required`);
      }

      if (!func.description) {
        this.addError('INVALID_FUNCTION', `Function at index ${index}: description is required`);
      }

      if (!func.parameters) {
        this.addError('INVALID_FUNCTION', `Function '${func.name || index}': parameters is required`);
      } else {
        this.validateJSONSchema(func.parameters, `Function '${func.name}'`);
      }

      // Check for duplicate function names
      const duplicates = functions.filter(f => f.name === func.name);
      if (duplicates.length > 1) {
        this.addError('DUPLICATE_FUNCTION', `Function name '${func.name}' is duplicated`);
      }
    });
  }

  /**
   * Basic JSON Schema validation
   */
  validateJSONSchema(schema, context) {
    if (schema.type && !['object', 'array', 'string', 'number', 'boolean', 'null'].includes(schema.type)) {
      this.addError('INVALID_SCHEMA', `${context}: invalid JSON Schema type '${schema.type}'`);
    }

    if (schema.type === 'object' && this.options.checkRecommended) {
      if (!schema.properties) {
        this.addWarning('MISSING_PROPERTIES', `${context}: object type should define properties`);
      }
    }
  }

  /**
   * Validate examples
   */
  validateExamples(examples) {
    if (!Array.isArray(examples)) {
      this.addError('INVALID_EXAMPLES', '@examples must be an array');
      return;
    }

    examples.forEach((example, index) => {
      if (example.input === undefined) {
        this.addError('INVALID_EXAMPLE', `Example at index ${index}: input is required`);
      }

      if (example.output === undefined) {
        this.addError('INVALID_EXAMPLE', `Example at index ${index}: output is required`);
      }

      if (this.options.checkRecommended && !example.explanation) {
        this.addWarning('MISSING_EXPLANATION', `Example at index ${index}: explanation is recommended`);
      }
    });
  }

  /**
   * Validate validation rules
   */
  validateValidationRules(validation) {
    if (validation.schema) {
      this.validateJSONSchema(validation.schema, 'Validation schema');
    }

    if (validation.llmRules) {
      if (!Array.isArray(validation.llmRules)) {
        this.addError('INVALID_LLM_RULES', 'llmRules must be an array');
      } else {
        validation.llmRules.forEach((rule, index) => {
          if (typeof rule !== 'string') {
            this.addError('INVALID_RULE', `Rule at index ${index} must be a string`);
          }
        });
      }
    }

    if (validation.strict !== undefined && typeof validation.strict !== 'boolean') {
      this.addError('INVALID_STRICT', 'strict must be a boolean');
    }
  }

  /**
   * Validate memory
   */
  validateMemory(memory) {
    if (memory.history && !Array.isArray(memory.history)) {
      this.addError('INVALID_HISTORY', 'memory.history must be an array');
    }

    if (memory.maxHistory !== undefined && (typeof memory.maxHistory !== 'number' || memory.maxHistory < 0)) {
      this.addError('INVALID_MAX_HISTORY', 'memory.maxHistory must be a non-negative number');
    }
  }

  /**
   * Validate reasoning
   */
  validateReasoning(reasoning) {
    if (reasoning.chain && !Array.isArray(reasoning.chain)) {
      this.addError('INVALID_REASONING_CHAIN', 'reasoning.chain must be an array');
    }

    if (reasoning.confidence !== undefined) {
      if (typeof reasoning.confidence !== 'number' || reasoning.confidence < 0 || reasoning.confidence > 1) {
        this.addError('INVALID_CONFIDENCE', 'reasoning.confidence must be a number between 0 and 1');
      }
    }
  }

  /**
   * Validate security settings
   */
  validateSecurity(security) {
    if (security.allowedFunctions && !Array.isArray(security.allowedFunctions)) {
      this.addError('INVALID_ALLOWED_FUNCTIONS', 'security.allowedFunctions must be an array');
    }

    if (security.maxTokens !== undefined) {
      if (typeof security.maxTokens !== 'number' || security.maxTokens <= 0) {
        this.addError('INVALID_MAX_TOKENS', 'security.maxTokens must be a positive number');
      }
    }

    if (security.timeout !== undefined) {
      if (typeof security.timeout !== 'number' || security.timeout <= 0) {
        this.addError('INVALID_TIMEOUT', 'security.timeout must be a positive number');
      }
    }

    if (security.sandbox !== undefined && typeof security.sandbox !== 'boolean') {
      this.addError('INVALID_SANDBOX', 'security.sandbox must be a boolean');
    }
  }

  /**
   * Validate data against LLM Type definition
   */
  validateDataAgainstType(data, llmType) {
    if (!llmType || !llmType.properties) {
      return true;
    }

    for (const [propName, propDef] of Object.entries(llmType.properties)) {
      const value = data[propName];

      // Check required fields
      if (propDef.required && value === undefined) {
        this.addError('MISSING_REQUIRED_FIELD', `Required field '${propName}' is missing`);
        continue;
      }

      if (value === undefined) continue;

      // Type checking
      if (!this.checkValueType(value, propDef.type, propName)) {
        continue;
      }

      // Enum validation
      if (propDef.type === 'enum' && propDef.enum) {
        if (!propDef.enum.includes(value)) {
          this.addError('INVALID_ENUM_VALUE', `Field '${propName}': value '${value}' not in enum [${propDef.enum.join(', ')}]`);
        }
      }
    }

    return this.errors.length === 0;
  }

  /**
   * Check if value matches expected type
   */
  checkValueType(value, expectedType, fieldName) {
    const actualType = Array.isArray(value) ? 'array' : typeof value;

    const typeMap = {
      'string': 'string',
      'number': 'number',
      'boolean': 'boolean',
      'array': 'array',
      'object': 'object'
    };

    if (expectedType === 'enum') {
      // Enum can be any primitive type
      return true;
    }

    if (typeMap[expectedType] !== actualType) {
      this.addError('TYPE_MISMATCH', `Field '${fieldName}': expected ${expectedType}, got ${actualType}`);
      return false;
    }

    return true;
  }

  /**
   * Get validation report
   */
  getReport() {
    return {
      valid: this.errors.length === 0,
      errorCount: this.errors.length,
      warningCount: this.warnings.length,
      errors: this.errors,
      warnings: this.warnings
    };
  }

  /**
   * Error handling
   */
  addError(code, message) {
    this.errors.push({ code, message, severity: 'error', timestamp: new Date() });
  }

  addWarning(code, message) {
    this.warnings.push({ code, message, severity: 'warning', timestamp: new Date() });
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
  }
}

// Export for both Node.js and browser
if (typeof module !== 'undefined' && module.exports) {
  module.exports = LLMLDValidator;
}

if (typeof window !== 'undefined') {
  window.LLMLDValidator = LLMLDValidator;
}
