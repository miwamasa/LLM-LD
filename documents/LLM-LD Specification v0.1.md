# LLM-LD Specification v0.1
## Language Model Linked Data - Technical Specification

**Version:** 0.1.0
**Status:** Draft
**Date:** 2025-10-27
**Authors:** LLM-LD Working Group

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Conformance](#2-conformance)
3. [Terminology](#3-terminology)
4. [Data Model](#4-data-model)
5. [Keywords](#5-keywords)
6. [Syntax](#6-syntax)
7. [Processing Model](#7-processing-model)
8. [Security Considerations](#8-security-considerations)
9. [Examples](#9-examples)
10. [References](#10-references)

---

## 1. Introduction

### 1.1 Purpose

LLM-LD (Language Model Linked Data) is a JSON-based data format designed to facilitate seamless integration between structured data and Large Language Models (LLMs). It extends JSON-LD while adding LLM-specific metadata, prompt templates, and execution semantics.

### 1.2 Goals

- **LLM-Native**: First-class support for LLM prompts, functions, and reasoning
- **Backward Compatible**: Valid JSON-LD documents can be processed as LLM-LD
- **Interoperable**: Works with multiple LLM providers (OpenAI, Anthropic, etc.)
- **Semantic**: Maintains the semantic web principles of JSON-LD
- **Practical**: Designed for real-world AI application development

### 1.3 Design Principles

1. Progressive enhancement over JSON-LD
2. Human-readable and LLM-readable
3. Explicit over implicit
4. Fail-safe defaults

---

## 2. Conformance

### 2.1 Conformance Classes

This specification defines two conformance classes:

- **LLM-LD Document**: A JSON document that conforms to this specification
- **LLM-LD Processor**: Software that can parse and process LLM-LD documents

### 2.2 Requirements Notation

The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD", "SHOULD NOT", "RECOMMENDED", "MAY", and "OPTIONAL" in this document are to be interpreted as described in RFC 2119.

---

## 3. Terminology

### 3.1 Definitions

- **LLM-LD Document**: A JSON document that includes LLM-LD keywords
- **Prompt**: An instruction or query sent to an LLM
- **Function**: A callable operation that an LLM can invoke
- **Context**: Background information that informs LLM processing
- **Resource**: Any entity described by an LLM-LD document

---

## 4. Data Model

### 4.1 Abstract Data Model

An LLM-LD document represents a graph of resources with:
- **Nodes**: Resources with properties
- **Edges**: Relationships between resources
- **Annotations**: LLM-specific metadata

### 4.2 Relationship to JSON-LD

LLM-LD extends JSON-LD 1.1. All JSON-LD keywords are valid in LLM-LD. LLM-LD adds new keywords prefixed with `@` that are ignored by standard JSON-LD processors.

---

## 5. Keywords

### 5.1 Core Keywords (from JSON-LD)

LLM-LD inherits these keywords from JSON-LD:
- `@context`: Defines term mappings
- `@id`: Resource identifier
- `@type`: Resource type
- `@graph`: Contains multiple nodes
- `@value`, `@language`, `@direction`: Value annotations

### 5.2 LLM-LD Extension Keywords

#### 5.2.1 `@llmVersion`

**Type:** String
**Required:** OPTIONAL
**Description:** Specifies the LLM-LD specification version

```json
{
  "@llmVersion": "0.1"
}
```

#### 5.2.2 `@prompt`

**Type:** Object or Array of Objects
**Required:** OPTIONAL
**Description:** Contains prompt instructions for LLM processing

**Properties:**
- `role` (string): "system" | "user" | "assistant"
- `content` (string): The prompt text
- `variables` (object): Template variables as key-value pairs
- `name` (string, optional): Named prompt for reference

**Example:**
```json
{
  "@prompt": {
    "role": "user",
    "content": "Analyze the sentiment of: {{text}}",
    "variables": {
      "text": "I love this product!"
    }
  }
}
```

**Variable Substitution:**
Variables in `content` use `{{variableName}}` syntax and are replaced with values from the `variables` object.

#### 5.2.3 `@llmType`

**Type:** Object
**Required:** OPTIONAL
**Description:** Defines LLM-friendly type information

**Properties:**
- `name` (string): Type name
- `description` (string): Human/LLM-readable description
- `properties` (object): Property definitions

**Property Definition:**
- `type` (string): Basic type (string, number, boolean, array, object, enum)
- `description` (string): Field description
- `enum` (array, for enum type): Allowed values
- `items` (object, for array type): Item type definition
- `required` (boolean): Whether field is required

**Example:**
```json
{
  "@llmType": {
    "name": "ProductReview",
    "description": "Customer review of a product",
    "properties": {
      "rating": {
        "type": "number",
        "description": "Rating from 1 to 5"
      },
      "sentiment": {
        "type": "enum",
        "enum": ["positive", "neutral", "negative"],
        "description": "Overall sentiment"
      }
    }
  }
}
```

#### 5.2.4 `@functions`

**Type:** Array of Objects
**Required:** OPTIONAL
**Description:** Defines functions that LLMs can invoke

**Function Object Properties:**
- `name` (string, required): Function name
- `description` (string, required): Function description
- `parameters` (object, required): JSON Schema for parameters
- `returns` (object, optional): JSON Schema for return value

**Example:**
```json
{
  "@functions": [
    {
      "name": "getWeather",
      "description": "Get current weather for a city",
      "parameters": {
        "type": "object",
        "properties": {
          "city": {
            "type": "string",
            "description": "City name"
          }
        },
        "required": ["city"]
      },
      "returns": {
        "type": "object",
        "properties": {
          "temperature": { "type": "number" },
          "condition": { "type": "string" }
        }
      }
    }
  ]
}
```

#### 5.2.5 `@examples`

**Type:** Array of Objects
**Required:** OPTIONAL
**Description:** Provides few-shot learning examples

**Example Object Properties:**
- `input` (any): Example input
- `output` (any): Expected output
- `explanation` (string, optional): Why this output is correct

**Example:**
```json
{
  "@examples": [
    {
      "input": { "text": "This is amazing!" },
      "output": { "sentiment": "positive" },
      "explanation": "Enthusiastic language indicates positive sentiment"
    }
  ]
}
```

#### 5.2.6 `@validation`

**Type:** Object
**Required:** OPTIONAL
**Description:** Validation rules for data

**Properties:**
- `schema` (object): JSON Schema for structural validation
- `llmRules` (array of strings): Natural language validation rules
- `strict` (boolean): If true, fail on any validation error; if false, treat as warnings

**Example:**
```json
{
  "@validation": {
    "schema": {
      "type": "object",
      "required": ["rating"]
    },
    "llmRules": [
      "Rating must be between 1 and 5",
      "If rating is below 3, comment field should not be empty"
    ],
    "strict": false
  }
}
```

#### 5.2.7 `@memory`

**Type:** Object
**Required:** OPTIONAL
**Description:** Context and conversation management

**Properties:**
- `conversationId` (string): Unique conversation identifier
- `history` (array): Previous messages/interactions
- `relevantContext` (string or array): Contextual information
- `maxHistory` (number): Maximum history items to retain

**Example:**
```json
{
  "@memory": {
    "conversationId": "conv-abc123",
    "history": [
      { "role": "user", "content": "What's the weather?" },
      { "role": "assistant", "content": "It's sunny, 72°F" }
    ],
    "relevantContext": "User is planning outdoor activities"
  }
}
```

#### 5.2.8 `@reasoning`

**Type:** Object
**Required:** OPTIONAL
**Description:** Captures reasoning process

**Properties:**
- `chain` (array of strings): Step-by-step reasoning
- `explanation` (string): Overall explanation
- `confidence` (number): 0-1 confidence score

**Example:**
```json
{
  "@reasoning": {
    "chain": [
      "User asked about product quality",
      "Multiple reviews mention durability",
      "Average rating is 4.5/5",
      "Conclusion: High quality product"
    ],
    "confidence": 0.85
  }
}
```

#### 5.2.9 `@security`

**Type:** Object
**Required:** OPTIONAL
**Description:** Security constraints

**Properties:**
- `allowedFunctions` (array of strings): Whitelist of function names
- `maxTokens` (number): Token limit for LLM responses
- `timeout` (number): Maximum execution time in seconds
- `sandbox` (boolean): If true, execute in sandboxed environment

**Example:**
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

---

## 6. Syntax

### 6.1 Media Type

LLM-LD documents SHOULD use the media type:
```
application/llm-ld+json
```

For backward compatibility, `application/ld+json` MAY be used.

### 6.2 File Extension

The RECOMMENDED file extension is `.llmld` or `.jsonld`.

### 6.3 Character Encoding

LLM-LD documents MUST be encoded in UTF-8.

### 6.4 Document Structure

A minimal LLM-LD document:

```json
{
  "@context": "https://llm-ld.org/v1/context",
  "@type": "LLMResource"
}
```

A complete example:

```json
{
  "@context": "https://llm-ld.org/v1/context",
  "@type": "Task",
  "@id": "https://example.com/tasks/1",
  "@llmVersion": "0.1",
  "@prompt": {
    "role": "user",
    "content": "{{instruction}}",
    "variables": {
      "instruction": "Summarize this text"
    }
  },
  "@llmType": {
    "name": "Summary",
    "description": "Text summary",
    "properties": {
      "summary": { "type": "string" }
    }
  },
  "data": {
    "text": "Long text to summarize..."
  }
}
```

---

## 7. Processing Model

### 7.1 Processing Algorithm

An LLM-LD processor MUST follow these steps:

1. **Parse**: Parse JSON document
2. **Validate**: Check for required fields and valid structure
3. **Expand Context**: Resolve `@context` (JSON-LD processing)
4. **Extract LLM Metadata**: Identify LLM-specific keywords
5. **Process Prompts**: Expand variable templates
6. **Execute**: Send to LLM with appropriate formatting
7. **Validate Response**: Check against `@validation` rules
8. **Return**: Produce output in requested format

### 7.2 Prompt Processing

When processing `@prompt`:

1. Extract `content` string
2. Identify variables using `{{variableName}}` pattern
3. Replace each variable with corresponding value from `variables` object
4. If variable not found, raise an error or use empty string (based on strictness)

### 7.3 Function Invocation

When LLM requests function call:

1. Verify function name is in `@functions` list
2. Check if allowed by `@security.allowedFunctions`
3. Validate parameters against function's `parameters` schema
4. Execute function (implementation-specific)
5. Return result to LLM
6. Continue conversation with function result

### 7.4 Error Handling

Processors SHOULD define clear error codes:

- `LLMLD_PARSE_ERROR`: Invalid JSON
- `LLMLD_VALIDATION_ERROR`: Validation failed
- `LLMLD_SECURITY_ERROR`: Security constraint violated
- `LLMLD_EXECUTION_ERROR`: LLM execution failed
- `LLMLD_TIMEOUT_ERROR`: Timeout exceeded

---

## 8. Security Considerations

### 8.1 Prompt Injection

**Risk:** Malicious input in variables could manipulate LLM behavior

**Mitigation:**
- Sanitize user inputs
- Use clear delimiters between instructions and data
- Implement `@security` constraints

### 8.2 Function Execution

**Risk:** LLM could invoke dangerous functions

**Mitigation:**
- Whitelist functions with `@security.allowedFunctions`
- Sandbox function execution
- Require explicit user approval for sensitive operations

### 8.3 Resource Exhaustion

**Risk:** Excessive token usage or infinite loops

**Mitigation:**
- Enforce `@security.maxTokens`
- Implement `@security.timeout`
- Rate limiting

### 8.4 Data Privacy

**Risk:** Sensitive data sent to external LLM APIs

**Mitigation:**
- Document data handling policies
- Support local/on-premise LLM execution
- Allow data redaction

---

## 9. Examples

### 9.1 Simple Text Generation

```json
{
  "@context": "https://llm-ld.org/v1/context",
  "@type": "TextGeneration",
  "@prompt": {
    "role": "user",
    "content": "Write a haiku about {{subject}}",
    "variables": {
      "subject": "programming"
    }
  }
}
```

### 9.2 Sentiment Analysis with Type

```json
{
  "@context": "https://llm-ld.org/v1/context",
  "@type": "SentimentAnalysis",
  "@prompt": {
    "role": "system",
    "content": "You are a sentiment analysis expert. Analyze the sentiment and return structured data."
  },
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
  "text": "I absolutely love this product!"
}
```

### 9.3 Function Calling

```json
{
  "@context": "https://llm-ld.org/v1/context",
  "@type": "WeatherQuery",
  "@prompt": {
    "role": "user",
    "content": "What's the weather in Tokyo?"
  },
  "@functions": [
    {
      "name": "getWeather",
      "description": "Get current weather for a city",
      "parameters": {
        "type": "object",
        "properties": {
          "city": { "type": "string" },
          "units": { "type": "string", "enum": ["metric", "imperial"] }
        },
        "required": ["city"]
      }
    }
  ],
  "@security": {
    "allowedFunctions": ["getWeather"],
    "maxTokens": 200
  }
}
```

### 9.4 Few-Shot Learning

```json
{
  "@context": "https://llm-ld.org/v1/context",
  "@type": "EmailClassification",
  "@prompt": {
    "role": "system",
    "content": "Classify emails as spam or not spam"
  },
  "@examples": [
    {
      "input": { "subject": "Congratulations! You won $1000000" },
      "output": { "class": "spam" }
    },
    {
      "input": { "subject": "Meeting tomorrow at 2pm" },
      "output": { "class": "not_spam" }
    }
  ],
  "input": {
    "subject": "URGENT: Update your password now!!!"
  }
}
```

---

## 10. References

### 10.1 Normative References

- **JSON-LD 1.1**: W3C Recommendation, https://www.w3.org/TR/json-ld11/
- **RFC 2119**: Key words for use in RFCs to Indicate Requirement Levels
- **JSON Schema**: https://json-schema.org/

### 10.2 Informative References

- OpenAI Function Calling: https://platform.openai.com/docs/guides/function-calling
- Anthropic Tool Use: https://docs.anthropic.com/claude/docs/tool-use
- Schema.org: https://schema.org/

---

## Appendix A: Context Definition

The default LLM-LD context at `https://llm-ld.org/v1/context`:

```json
{
  "@context": {
    "@version": 1.1,
    "@vocab": "https://llm-ld.org/vocab#",
    "llmVersion": "@llmVersion",
    "prompt": "@prompt",
    "llmType": "@llmType",
    "functions": "@functions",
    "examples": "@examples",
    "validation": "@validation",
    "memory": "@memory",
    "reasoning": "@reasoning",
    "security": "@security"
  }
}
```

---

## Appendix B: JSON Schema

Complete JSON Schema for LLM-LD validation available at:
`https://llm-ld.org/schema/v0.1/llmld.json`

---

## Changelog

### Version 0.1.0 (2025-10-27)
- Initial draft specification
- Core keywords defined
- Processing model established
- Security considerations documented

---

**End of Specification**
