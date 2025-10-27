# LLM-LD: 改訂研究計画
## オリジナル構想の改良と実装ロードマップ

> このドキュメントは `original_research_plan.md` の構想を実装可能な形に改良したものです。

## エグゼクティブサマリー

LLM-LDは、JSON-LDをベースに、大規模言語モデルとのシームレスな統合を実現する次世代データ形式です。このrevised planでは、実装の優先順位付け、技術的実現可能性の検証、段階的な開発アプローチを提示します。

## 優先度付けと段階的実装

### Phase 1: コア機能（MVP）
最小限の実用的なプロトタイプに必要な機能

#### 1.1 基本構造の確立
```json
{
  "@context": "https://llm-ld.org/v1/context",
  "@type": "LLMResource",
  "@id": "https://example.com/resource/123",
  "@llmVersion": "0.1"
}
```

#### 1.2 プロンプト埋め込み（`@prompt`）
**実装の簡素化:**
```json
{
  "@prompt": {
    "role": "system | user | assistant",
    "content": "プロンプトテキスト",
    "variables": {
      "placeholder名": "値"
    }
  }
}
```

**設計判断:**
- OpenAI/Anthropic形式と互換性のあるシンプルな構造
- テンプレート変数は `{{variable}}` 形式で埋め込み
- 複雑な条件分岐は後のフェーズで対応

#### 1.3 型システム（`@llmType`）の簡易版
```json
{
  "@llmType": {
    "name": "TypeName",
    "description": "型の説明（LLMが読む）",
    "properties": {
      "field1": "string",
      "field2": "number"
    }
  }
}
```

**Phase 1では:**
- 基本型（string, number, boolean, array, object）のみサポート
- バリデーションは次フェーズ
- LLMへのヒントとしての利用に限定

### Phase 2: 拡張機能
実用的なユースケースに対応

#### 2.1 関数定義（`@functions`）
OpenAI Function Calling / Anthropic Tool Use形式との相互変換
```json
{
  "@functions": [
    {
      "name": "functionName",
      "description": "関数の説明",
      "parameters": {
        "type": "object",
        "properties": { ... },
        "required": ["field1"]
      }
    }
  ]
}
```

#### 2.2 検証ルール（`@validation`）
```json
{
  "@validation": {
    "schema": { /* JSON Schema形式 */ },
    "llmRules": [
      "自然言語での検証ルール"
    ],
    "strict": false  // trueの場合は厳密、falseはLLMに判断を委ねる
  }
}
```

#### 2.3 Few-Shot Examples（`@examples`）
```json
{
  "@examples": [
    {
      "input": { ... },
      "output": { ... },
      "explanation": "任意の説明"
    }
  ],
  "@exampleStrategy": "include-in-prompt | reference-by-id"
}
```

### Phase 3: 高度な機能

#### 3.1 コンテキスト管理（`@memory`）
#### 3.2 推論チェーン（`@reasoning`）
#### 3.3 マルチモーダル対応

## 実装アーキテクチャ

### コンポーネント構成

```
┌─────────────────────────────────────┐
│         Application Layer           │
│  (User Apps, Demos, Integrations)   │
└──────────────┬──────────────────────┘
               │
┌──────────────┴──────────────────────┐
│       LLM-LD Processing Layer       │
│  ┌──────────┐  ┌────────────────┐  │
│  │  Parser  │  │   Validator    │  │
│  └──────────┘  └────────────────┘  │
│  ┌──────────┐  ┌────────────────┐  │
│  │Generator │  │  LLM Adapter   │  │
│  └──────────┘  └────────────────┘  │
└──────────────┬──────────────────────┘
               │
┌──────────────┴──────────────────────┐
│         LLM API Layer               │
│  (OpenAI, Anthropic, etc.)          │
└─────────────────────────────────────┘
```

### 各コンポーネントの責務

#### Parser (`src/parser.js`)
- LLM-LD形式のJSON解析
- `@`キーワードの認識と処理
- JSON-LD互換性の維持
- エラーハンドリング

**主要メソッド:**
```javascript
class LLMLDParser {
  parse(jsonString)           // 文字列から解析
  parseObject(jsonObject)     // オブジェクトから解析
  extractPrompts()            // @promptの抽出
  extractFunctions()          // @functionsの抽出
  toJSONLD()                  // 標準JSON-LDへ変換
}
```

#### Validator (`src/validator.js`)
- スキーマ検証
- 型チェック
- LLMベースの自然言語ルール検証

**主要メソッド:**
```javascript
class LLMLDValidator {
  validate(llmldObject)       // 完全な検証
  validateSchema()            // スキーマのみ検証
  validateWithLLM(rules)      // LLMを使った検証
  getErrors()                 // エラーリスト取得
}
```

#### Generator (`src/generator.js`)
- プロンプトテンプレートの展開
- LLM-LDからLLM APIリクエストへの変換
- レスポンスからLLM-LDへの変換

**主要メソッド:**
```javascript
class LLMLDGenerator {
  generatePrompt(template, data)     // プロンプト生成
  toLLMRequest(llmldObject)          // API形式へ変換
  fromLLMResponse(response)          // レスポンス解析
  applyExamples(examples)            // Few-shot適用
}
```

#### LLM Adapter (`src/llm-adapter.js`)
- 複数のLLM APIへの統一インターフェース
- レート制限、リトライ処理
- コスト追跡

**主要メソッド:**
```javascript
class LLMAdapter {
  constructor(provider, apiKey)      // 'openai' | 'anthropic'
  async execute(llmldObject)         // LLM-LDを実行
  async chat(messages)               // チャット実行
  async functionCall(functions, prompt) // 関数呼び出し
  getUsage()                         // 使用量統計
}
```

## データフローの例

### 例1: シンプルなテキスト生成

```javascript
// 1. LLM-LDデータの作成
const llmld = {
  "@context": "https://llm-ld.org/v1/context",
  "@type": "TextGeneration",
  "@prompt": {
    "role": "user",
    "content": "{{topic}}について説明してください",
    "variables": {
      "topic": "量子コンピュータ"
    }
  }
};

// 2. パース
const parser = new LLMLDParser();
const parsed = parser.parseObject(llmld);

// 3. プロンプト生成
const generator = new LLMLDGenerator();
const request = generator.toLLMRequest(parsed);

// 4. LLM実行
const adapter = new LLMAdapter('openai', apiKey);
const response = await adapter.execute(request);

// 5. 結果をLLM-LD形式で返却
const result = generator.fromLLMResponse(response);
```

### 例2: Function Calling

```javascript
const llmld = {
  "@context": "https://llm-ld.org/v1/context",
  "@type": "FunctionCallingTask",
  "@prompt": {
    "role": "user",
    "content": "東京の天気を教えて"
  },
  "@functions": [
    {
      "name": "getWeather",
      "description": "指定された都市の天気を取得",
      "parameters": {
        "type": "object",
        "properties": {
          "city": { "type": "string" }
        },
        "required": ["city"]
      }
    }
  ]
};

// 処理フロー同様...
```

## セキュリティ考慮事項

### プロンプトインジェクション対策

1. **入力サニタイゼーション**
   - ユーザー入力を明確に区別
   - デリミタの使用（XML tags, 特殊マーカー）

2. **権限管理**
   ```json
   {
     "@security": {
       "allowedFunctions": ["read-only-functions"],
       "maxTokens": 1000,
       "timeout": 30
     }
   }
   ```

3. **監査ログ**
   - 全てのLLM呼び出しをログ
   - 異常検知

## パフォーマンス最適化

### 1. キャッシング戦略
- プロンプトテンプレートのキャッシュ
- LLMレスポンスのキャッシュ（適切な場合）
- Context cachingの活用（Claude等）

### 2. バッチ処理
- 複数リクエストのまとめ処理
- 非同期処理のサポート

### 3. コスト最適化
- トークン数の最小化
- 適切なモデル選択の推奨
- ストリーミングレスポンス

## テスト戦略

### 単体テスト
- 各コンポーネントの個別テスト
- モックLLMでの動作確認

### 統合テスト
- エンドツーエンドのデータフロー
- 実際のLLM APIでの検証

### バリデーションテスト
- 不正なLLM-LDデータでのエラーハンドリング
- JSON-LD互換性の確認

## デモアプリケーション仕様

### 機能要件
1. **エディター**
   - LLM-LD JSONの入力・編集
   - シンタックスハイライト
   - リアルタイムバリデーション

2. **実行エンジン**
   - LLM APIキーの設定（ローカル保存）
   - プロバイダー選択（OpenAI/Anthropic）
   - 実行ボタンでLLM呼び出し

3. **結果表示**
   - レスポンスの整形表示
   - トークン使用量、コストの表示
   - エラー詳細

4. **サンプルギャラリー**
   - プリセットされたLLM-LD例
   - ユースケース別カテゴリ

### 技術スタック（アプリ）
- **フロントエンド**: Vue.js 3 (Composition API)
- **エディター**: CodeMirror 6
- **スタイル**: Tailwind CSS
- **状態管理**: Pinia
- **ビルド**: Vite

### ディレクトリ構造
```
app/
├── index.html
├── src/
│   ├── main.js
│   ├── App.vue
│   ├── components/
│   │   ├── Editor.vue
│   │   ├── Executor.vue
│   │   ├── Results.vue
│   │   └── SampleGallery.vue
│   └── stores/
│       └── llmld.js
└── public/
    └── samples/
        ├── basic.json
        ├── function-calling.json
        └── few-shot.json
```

## マイルストーン

### Milestone 1: 基本仕様とパーサー（Week 1-2）
- [ ] Specification v0.1完成
- [ ] Parser実装
- [ ] 基本的な検証機能

### Milestone 2: LLM統合（Week 3-4）
- [ ] Generator実装
- [ ] LLM Adapter実装
- [ ] サンプルデータ作成

### Milestone 3: デモアプリ（Week 5-6）
- [ ] Vue.jsアプリケーション
- [ ] LLM API統合
- [ ] ドキュメント完成

## 成功の評価基準

1. **機能性**: Phase 1の全機能が動作
2. **互換性**: JSON-LDパーサーで基本部分が読める
3. **実用性**: デモアプリで実際のユースケースが動く
4. **ドキュメント**: 第三者が理解・実装できるレベル

## オープンな課題

1. **標準化パス**: W3Cへの提案？ 独自仕様として継続？
2. **LLMプロバイダーの多様性**: 各社APIの差異への対応
3. **スケーラビリティ**: 大規模データでのパフォーマンス
4. **セキュリティ**: エンタープライズ用途での要件

## 次のアクション

1. ✅ Original research plan完成
2. ✅ Revised research plan完成（このドキュメント）
3. ⏭️ Specification v0.1の執筆開始
4. ⏭️ プロトタイプ実装開始
