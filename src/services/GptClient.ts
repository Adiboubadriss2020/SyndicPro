export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
    role: ChatRole;
    content: string;
}

export interface ChatRequest {
    model?: string;
    messages: ChatMessage[];
    max_tokens?: number;
    max_completion_tokens?: number;
    temperature?: number;
    top_p?: number;
    stream?: boolean;
}

export interface ChatChoice {
    index: number;
    message: { role: string; content: string };
    finish_reason?: string | null;
}

export interface ChatResponse {
    id?: string;
    object?: string;
    created?: number;
    model?: string;
    choices: ChatChoice[];
    usage?: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
}

export class GptClient {
    private defaultModel?: string;

    constructor(private baseUrl: string, private apiKey: string, defaultModel?: string) {
        this.defaultModel = defaultModel;
    }

    async chat(req: ChatRequest): Promise<ChatResponse> {
        const url = `${this.baseUrl.replace(/\/+$/, '')}/v1/chat/completions`;

        const payload = {
            model: req.model ?? this.defaultModel ?? 'gpt-5-nano-2025-08-07',
            messages: req.messages,
            max_tokens: req.max_tokens,
            max_completion_tokens: req.max_completion_tokens,
            temperature: req.temperature,
            top_p: req.top_p,
            stream: req.stream ?? false
        };

        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!res.ok) {
            const text = await res.text();
            throw new Error(`GPT API error: ${res.status} ${res.statusText}: ${text}`);
        }

        // For simplicity, we return the parsed JSON body.
        // If your API returns a streaming response, you’ll need to handle ReadableStream separately.
        const data = (await res.json()) as ChatResponse;
        return data;
    }
}
