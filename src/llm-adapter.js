/**
 * LLM Adapter
 * Unified interface for multiple LLM providers (OpenAI, Anthropic)
 *
 * @version 0.1.0
 */

class LLMAdapter {
  constructor(provider, apiKey, options = {}) {
    this.provider = provider; // 'openai' | 'anthropic'
    this.apiKey = apiKey;
    this.options = {
      baseURL: options.baseURL || this.getDefaultBaseURL(provider),
      timeout: options.timeout || 60000,
      maxRetries: options.maxRetries || 3,
      retryDelay: options.retryDelay || 1000,
      defaultModel: options.defaultModel || this.getDefaultModel(provider),
      debug: options.debug || false
    };

    this.usage = {
      totalRequests: 0,
      totalTokens: 0,
      totalCost: 0,
      requestHistory: []
    };
  }

  /**
   * Get default base URL for provider
   */
  getDefaultBaseURL(provider) {
    const urls = {
      openai: 'https://api.openai.com/v1',
      anthropic: 'https://api.anthropic.com/v1'
    };
    return urls[provider] || urls.openai;
  }

  /**
   * Get default model for provider
   */
  getDefaultModel(provider) {
    const models = {
      openai: 'gpt-4',
      anthropic: 'claude-3-5-sonnet-20241022'
    };
    return models[provider] || models.openai;
  }

  /**
   * Execute LLM-LD object
   * @param {Object} llmldObject - Parsed LLM-LD object
   * @param {LLMLDGenerator} generator - Generator instance
   * @returns {Promise<Object>} Result with content and metadata
   */
  async execute(llmldObject, generator) {
    // Convert LLM-LD to API request
    const request = generator.toLLMRequest(llmldObject);

    // Check security constraints
    if (llmldObject.security) {
      this.applySecurityConstraints(request, llmldObject.security);
    }

    // Execute request
    const response = await this.sendRequest(request);

    // Track usage
    this.trackUsage(request, response);

    // Parse response
    const result = generator.fromLLMResponse(response, llmldObject);

    return result;
  }

  /**
   * Simple chat completion
   */
  async chat(messages, options = {}) {
    const request = {
      model: options.model || this.options.defaultModel,
      messages: messages,
      ...options
    };

    const response = await this.sendRequest(request);
    this.trackUsage(request, response);

    return response;
  }

  /**
   * Function calling
   */
  async functionCall(functions, messages, options = {}) {
    const request = {
      model: options.model || this.options.defaultModel,
      messages: messages
    };

    if (this.provider === 'openai') {
      request.tools = functions.map(f => ({
        type: 'function',
        function: f
      }));
      request.tool_choice = options.tool_choice || 'auto';
    } else if (this.provider === 'anthropic') {
      request.tools = functions.map(f => ({
        name: f.name,
        description: f.description,
        input_schema: f.parameters
      }));
    }

    const response = await this.sendRequest(request);
    this.trackUsage(request, response);

    return response;
  }

  /**
   * Send request to LLM API with retry logic
   */
  async sendRequest(request) {
    let lastError;

    for (let attempt = 0; attempt < this.options.maxRetries; attempt++) {
      try {
        if (this.options.debug) {
          console.log(`[LLMAdapter] Attempt ${attempt + 1}/${this.options.maxRetries}`);
          console.log('[LLMAdapter] Request:', JSON.stringify(request, null, 2));
        }

        const response = await this.makeAPICall(request);

        if (this.options.debug) {
          console.log('[LLMAdapter] Response:', JSON.stringify(response, null, 2));
        }

        return response;
      } catch (error) {
        lastError = error;

        if (this.options.debug) {
          console.error(`[LLMAdapter] Attempt ${attempt + 1} failed:`, error.message);
        }

        // Don't retry on certain errors
        if (error.status === 400 || error.status === 401 || error.status === 403) {
          throw error;
        }

        // Wait before retry
        if (attempt < this.options.maxRetries - 1) {
          await this.sleep(this.options.retryDelay * Math.pow(2, attempt));
        }
      }
    }

    throw lastError;
  }

  /**
   * Make actual API call (can be overridden for testing)
   */
  async makeAPICall(request) {
    if (this.provider === 'openai') {
      return await this.callOpenAI(request);
    } else if (this.provider === 'anthropic') {
      return await this.callAnthropic(request);
    } else {
      throw new Error(`Unsupported provider: ${this.provider}`);
    }
  }

  /**
   * Call OpenAI API
   */
  async callOpenAI(request) {
    const url = `${this.options.baseURL}/chat/completions`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`
      },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(this.options.timeout)
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: { message: response.statusText } }));
      const err = new Error(error.error?.message || 'OpenAI API error');
      err.status = response.status;
      err.response = error;
      throw err;
    }

    return await response.json();
  }

  /**
   * Call Anthropic API
   */
  async callAnthropic(request) {
    const url = `${this.options.baseURL}/messages`;

    // Ensure max_tokens is set (required by Anthropic)
    if (!request.max_tokens) {
      request.max_tokens = 1024;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(this.options.timeout)
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: { message: response.statusText } }));
      const err = new Error(error.error?.message || 'Anthropic API error');
      err.status = response.status;
      err.response = error;
      throw err;
    }

    return await response.json();
  }

  /**
   * Apply security constraints to request
   */
  applySecurityConstraints(request, security) {
    if (security.maxTokens) {
      request.max_tokens = Math.min(request.max_tokens || Infinity, security.maxTokens);
    }

    if (security.timeout) {
      this.options.timeout = Math.min(this.options.timeout, security.timeout * 1000);
    }

    if (security.allowedFunctions && security.allowedFunctions.length > 0) {
      // Filter tools/functions to only allowed ones
      if (request.tools) {
        if (this.provider === 'openai') {
          request.tools = request.tools.filter(tool =>
            security.allowedFunctions.includes(tool.function.name)
          );
        } else if (this.provider === 'anthropic') {
          request.tools = request.tools.filter(tool =>
            security.allowedFunctions.includes(tool.name)
          );
        }
      }
    }
  }

  /**
   * Track usage statistics
   */
  trackUsage(request, response) {
    this.usage.totalRequests++;

    let tokens = 0;
    let cost = 0;

    if (this.provider === 'openai') {
      tokens = response.usage?.total_tokens || 0;
      cost = this.estimateOpenAICost(request.model, response.usage);
    } else if (this.provider === 'anthropic') {
      tokens = (response.usage?.input_tokens || 0) + (response.usage?.output_tokens || 0);
      cost = this.estimateAnthropicCost(request.model, response.usage);
    }

    this.usage.totalTokens += tokens;
    this.usage.totalCost += cost;

    this.usage.requestHistory.push({
      timestamp: new Date(),
      model: request.model,
      tokens: tokens,
      cost: cost,
      provider: this.provider
    });

    // Keep only last 100 requests
    if (this.usage.requestHistory.length > 100) {
      this.usage.requestHistory.shift();
    }
  }

  /**
   * Estimate OpenAI cost
   */
  estimateOpenAICost(model, usage) {
    if (!usage) return 0;

    // Simplified pricing (as of 2024, actual prices vary)
    const pricing = {
      'gpt-4': { input: 0.03 / 1000, output: 0.06 / 1000 },
      'gpt-4-turbo': { input: 0.01 / 1000, output: 0.03 / 1000 },
      'gpt-3.5-turbo': { input: 0.0005 / 1000, output: 0.0015 / 1000 }
    };

    const modelPricing = pricing[model] || pricing['gpt-4'];

    return (usage.prompt_tokens * modelPricing.input) +
           (usage.completion_tokens * modelPricing.output);
  }

  /**
   * Estimate Anthropic cost
   */
  estimateAnthropicCost(model, usage) {
    if (!usage) return 0;

    // Simplified pricing (as of 2024)
    const pricing = {
      'claude-3-5-sonnet-20241022': { input: 0.003 / 1000, output: 0.015 / 1000 },
      'claude-3-opus': { input: 0.015 / 1000, output: 0.075 / 1000 },
      'claude-3-sonnet': { input: 0.003 / 1000, output: 0.015 / 1000 }
    };

    const modelPricing = pricing[model] || pricing['claude-3-5-sonnet-20241022'];

    return (usage.input_tokens * modelPricing.input) +
           (usage.output_tokens * modelPricing.output);
  }

  /**
   * Get usage statistics
   */
  getUsage() {
    return {
      ...this.usage,
      averageTokensPerRequest: this.usage.totalRequests > 0
        ? this.usage.totalTokens / this.usage.totalRequests
        : 0,
      averageCostPerRequest: this.usage.totalRequests > 0
        ? this.usage.totalCost / this.usage.totalRequests
        : 0
    };
  }

  /**
   * Reset usage statistics
   */
  resetUsage() {
    this.usage = {
      totalRequests: 0,
      totalTokens: 0,
      totalCost: 0,
      requestHistory: []
    };
  }

  /**
   * Stream response (for future implementation)
   */
  async stream(messages, onChunk, options = {}) {
    // Streaming implementation would go here
    throw new Error('Streaming not yet implemented');
  }

  /**
   * Utility: sleep
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Test connection
   */
  async testConnection() {
    try {
      const testRequest = {
        model: this.options.defaultModel,
        messages: [{ role: 'user', content: 'test' }],
        max_tokens: 5
      };

      await this.makeAPICall(testRequest);
      return { success: true, provider: this.provider };
    } catch (error) {
      return {
        success: false,
        provider: this.provider,
        error: error.message
      };
    }
  }
}

// Export for both Node.js and browser
if (typeof module !== 'undefined' && module.exports) {
  module.exports = LLMAdapter;
}

if (typeof window !== 'undefined') {
  window.LLMAdapter = LLMAdapter;
}
