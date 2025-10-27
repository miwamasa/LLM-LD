# LLM-LD: Language Model Linked Data

**Version 0.1** - Next Generation Data Format for Large Language Models

---

## 🎯 Overview

LLM-LD (Language Model Linked Data) is a JSON-based data format that extends JSON-LD to seamlessly integrate with Large Language Models (LLMs). It provides first-class support for prompts, function calling, type definitions, and LLM-specific metadata while maintaining backward compatibility with JSON-LD.

### Key Features

- 📝 **Prompt Embedding**: Include LLM prompts directly in your data structure
- 🔧 **Function Calling**: Native support for OpenAI/Anthropic function calling
- 📊 **Type System**: LLM-friendly type definitions for structured outputs
- 🎓 **Few-Shot Learning**: Built-in examples for in-context learning
- 🔒 **Security**: Sandboxing, token limits, and function whitelisting
- 🧠 **Memory Management**: Conversation history and context tracking
- 🔗 **JSON-LD Compatible**: Works with existing JSON-LD processors

---

## 📁 Project Structure

```
jsonld_future/
├── README.md                              # This file
├── instructions.md                        # Project instructions
│
├── documents/                             # Documentation
│   ├── original_research_plan.md          # Initial LLM-LD concept
│   ├── revised_research_plan.md           # Implementation roadmap
│   └── LLM-LD Specification v0.1.md       # Formal specification
│
├── samples/                               # Example LLM-LD files
│   ├── 01-basic-text-generation.json
│   ├── 02-sentiment-analysis.json
│   ├── 03-function-calling-weather.json
│   ├── 04-few-shot-email-classification.json
│   ├── 05-battery-analysis.json
│   └── 06-multi-step-research.json
│
├── src/                                   # Core library
│   ├── parser.js                          # LLM-LD parser
│   ├── validator.js                       # Specification validator
│   ├── generator.js                       # LLM API request generator
│   └── llm-adapter.js                     # Multi-provider LLM adapter
│
└── app/                                   # Demo application
    └── index.html                         # Interactive web demo
```

---

## 🚀 Quick Start

### 1. View Documentation

Read the specifications:
- [Original Research Plan](documents/original_research_plan.md) - Initial concept
- [Revised Research Plan](documents/revised_research_plan.md) - Implementation details
- [LLM-LD Specification v0.1](documents/LLM-LD%20Specification%20v0.1.md) - Formal spec

### 2. Try the Demo App

Open `app/index.html` in your browser:

```bash
cd app
open index.html  # macOS
# or
xdg-open index.html  # Linux
# or just double-click index.html in Windows
```

The demo provides:
- 📝 Interactive LLM-LD editor
- ✅ Real-time validation
- 🔍 Data parsing and inspection
- ▶️ Execute with OpenAI/Anthropic APIs
- 📊 Usage statistics

### 3. Use in Your Project

#### Browser

```html
<script src="src/parser.js"></script>
<script src="src/validator.js"></script>
<script src="src/generator.js"></script>
<script src="src/llm-adapter.js"></script>

<script>
  // Parse LLM-LD
  const parser = new LLMLDParser();
  const parsed = parser.parse(jsonString);

  // Validate
  const validator = new LLMLDValidator();
  const isValid = validator.validate(parsed);

  // Generate LLM request
  const generator = new LLMLDGenerator({ provider: 'openai' });
  const request = generator.toLLMRequest(parsed);

  // Execute with LLM
  const adapter = new LLMAdapter('openai', YOUR_API_KEY);
  const result = await adapter.execute(parsed, generator);
</script>
```

#### Node.js

```javascript
const LLMLDParser = require('./src/parser.js');
const LLMLDValidator = require('./src/validator.js');
const LLMLDGenerator = require('./src/generator.js');
const LLMAdapter = require('./src/llm-adapter.js');

// Same usage as browser
```

---

## 📖 Examples

### Basic Text Generation

```json
{
  "@context": "https://llm-ld.org/v1/context",
  "@type": "TextGeneration",
  "@prompt": {
    "role": "user",
    "content": "{{topic}}について説明してください",
    "variables": {
      "topic": "量子コンピュータ"
    }
  }
}
```

### Sentiment Analysis with Type System

```json
{
  "@context": "https://llm-ld.org/v1/context",
  "@type": "SentimentAnalysis",
  "@llmType": {
    "name": "SentimentResult",
    "properties": {
      "sentiment": {
        "type": "enum",
        "enum": ["positive", "neutral", "negative"]
      },
      "score": {
        "type": "number",
        "description": "Confidence score 0-1"
      }
    }
  },
  "text": "この製品は素晴らしい！"
}
```

### Function Calling

```json
{
  "@context": "https://llm-ld.org/v1/context",
  "@type": "WeatherQuery",
  "@prompt": {
    "role": "user",
    "content": "東京の天気を教えて"
  },
  "@functions": [
    {
      "name": "getWeather",
      "description": "Get current weather",
      "parameters": {
        "type": "object",
        "properties": {
          "city": { "type": "string" }
        },
        "required": ["city"]
      }
    }
  ]
}
```

More examples in the `samples/` directory!

---

## 🛠️ API Reference

### LLMLDParser

Parse and extract LLM-LD metadata.

```javascript
const parser = new LLMLDParser(options);

// Parse from string
const parsed = parser.parse(jsonString);

// Parse from object
const parsed = parser.parseObject(jsonObject);

// Get expanded prompts (variables substituted)
const prompts = parser.getExpandedPrompts();

// Convert to standard JSON-LD
const jsonld = parser.toJSONLD();

// Get summary
const summary = parser.getSummary();
```

**Options:**
- `strict` (boolean): Strict mode, throw on errors
- `validateOnParse` (boolean): Validate during parsing
- `preserveComments` (boolean): Keep comments

### LLMLDValidator

Validate LLM-LD documents against specification.

```javascript
const validator = new LLMLDValidator(options);

// Validate parsed object
const isValid = validator.validate(llmldObject);

// Get detailed report
const report = validator.getReport();
// {
//   valid: true/false,
//   errorCount: 0,
//   warningCount: 0,
//   errors: [...],
//   warnings: [...]
// }

// Validate data against LLM Type
validator.validateDataAgainstType(data, llmType);
```

**Options:**
- `strict` (boolean): Fail on warnings
- `checkRecommended` (boolean): Check recommended fields
- `validateTypes` (boolean): Validate type definitions

### LLMLDGenerator

Generate LLM API requests and process responses.

```javascript
const generator = new LLMLDGenerator(options);

// Convert to LLM API format
const request = generator.toLLMRequest(llmldObject);

// Parse LLM response
const result = generator.fromLLMResponse(response, llmldObject);

// Generate templates
const template = generator.generateTemplate('basic' | 'with-type' | 'with-functions');
```

**Options:**
- `provider` (string): 'openai' | 'anthropic'
- `includeSystemInfo` (boolean): Include type info in system prompt
- `debugMode` (boolean): Include raw responses

### LLMAdapter

Unified interface for multiple LLM providers.

```javascript
const adapter = new LLMAdapter(provider, apiKey, options);

// Execute LLM-LD
const result = await adapter.execute(llmldObject, generator);

// Simple chat
const response = await adapter.chat(messages, options);

// Function calling
const response = await adapter.functionCall(functions, messages, options);

// Test connection
const status = await adapter.testConnection();

// Get usage statistics
const usage = adapter.getUsage();
// {
//   totalRequests: 10,
//   totalTokens: 5000,
//   totalCost: 0.25,
//   requestHistory: [...]
// }
```

**Options:**
- `baseURL` (string): Custom API endpoint
- `timeout` (number): Request timeout in ms
- `maxRetries` (number): Retry attempts
- `defaultModel` (string): Default model to use
- `debug` (boolean): Debug logging

---

## 🔒 Security Considerations

LLM-LD includes security features:

```json
{
  "@security": {
    "allowedFunctions": ["getWeather", "getTime"],
    "maxTokens": 500,
    "timeout": 30,
    "sandbox": true
  }
}
```

### Best Practices

1. **Always validate** user-provided LLM-LD before execution
2. **Whitelist functions** to prevent unauthorized actions
3. **Set token limits** to control costs
4. **Use timeouts** to prevent long-running requests
5. **Sanitize inputs** to prevent prompt injection
6. **Don't commit API keys** - use environment variables

---

## 📊 Supported LLM Providers

### OpenAI
- ✅ GPT-4
- ✅ GPT-4 Turbo
- ✅ GPT-3.5 Turbo
- ✅ Function Calling

### Anthropic
- ✅ Claude 3.5 Sonnet
- ✅ Claude 3 Opus
- ✅ Claude 3 Sonnet
- ✅ Tool Use

---

## 🧪 Testing

### Manual Testing with Demo App

1. Open `app/index.html`
2. Load a sample from the gallery
3. Enter your API key (stored locally)
4. Click "Validate" to check syntax
5. Click "Execute with LLM" to run

### Programmatic Testing

```javascript
// Test parsing
const parser = new LLMLDParser();
const parsed = parser.parse(sampleJSON);
console.assert(parsed !== null, 'Parse failed');

// Test validation
const validator = new LLMLDValidator();
const isValid = validator.validate(parsed);
console.assert(isValid === true, 'Validation failed');

// Test with mock LLM (without API key)
const generator = new LLMLDGenerator({ provider: 'openai' });
const request = generator.toLLMRequest(parsed);
console.assert(request.messages.length > 0, 'No messages generated');
```

---

## 🗺️ Roadmap

### v0.1 (Current)
- ✅ Core specification
- ✅ Parser, Validator, Generator
- ✅ OpenAI/Anthropic support
- ✅ Interactive demo app
- ✅ Sample files

### v0.2 (Planned)
- 🔲 Streaming responses
- 🔲 Batch processing
- 🔲 Advanced caching
- 🔲 Plugin system
- 🔲 CLI tool

### v0.3 (Future)
- 🔲 More LLM providers
- 🔲 Schema registry
- 🔲 Visual editor
- 🔲 Testing framework
- 🔲 npm package

---

## 🤝 Contributing

This is a research project. Contributions, ideas, and feedback are welcome!

### Areas for Contribution
- Additional sample files
- Support for more LLM providers
- Improved validation rules
- Better error messages
- Documentation improvements
- Test cases

---

## 📄 License

This project is released for research and educational purposes.

---

## 🙏 Acknowledgments

- Inspired by JSON-LD (W3C)
- OpenAI Function Calling
- Anthropic Tool Use
- The semantic web community

---

## 📞 Contact & Support

For questions, issues, or suggestions:
- Create an issue on GitHub
- Check the [specification](documents/LLM-LD%20Specification%20v0.1.md)
- Review [examples](samples/)

---

**LLM-LD v0.1** - Bridging structured data and language models

Made with ❤️ for the LLM community
