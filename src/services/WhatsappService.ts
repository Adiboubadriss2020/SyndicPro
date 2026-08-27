// ─────────────────────────────────────────────────────────────────────────────
// OpenWA WhatsApp Service
// Covers: sessions, messages (send/receive/history), webhooks, contacts, groups
// ─────────────────────────────────────────────────────────────────────────────

const OPENWA_API_URL = "http://localhost:2785/api";
const OPENWA_API_KEY = "owa_k1_be499e32eb2e5a850c35b22d0a28e76ccb3f4ffee69d762b89aebf711ae06b63";

// ─── Shared helper ────────────────────────────────────────────────────────────

async function request<T = unknown>(
    path: string,
    options: RequestInit = {}
): Promise<T> {
    try {
        const res = await fetch(`${OPENWA_API_URL}${path}`, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                "X-API-Key": OPENWA_API_KEY,
                ...(options.headers ?? {}),
            },
        });
        if (!res.ok) {
            const body = await res.text().catch(() => res.statusText);
            throw new Error(`OpenWA [${res.status}] ${path}: ${body}`);
        }
        // 204 No Content → return null
        if (res.status === 204) return null as T;
        return res.json() as Promise<T>;
    } catch (e: any) {
        // Browser HMR / navigation / antivirus (frame_ant) often abort in-flight fetches
        if (
            e?.name === "AbortError" ||
            e?.code === 20 ||
            /aborted/i.test(String(e?.message || ""))
        ) {
            return null as T;
        }
        throw e;
    }
}

// ─── Types ────────────────────────────────────────────────────────────────────

export type SessionStatus =
    | "created"
    | "initializing"
    | "qr_ready"
    | "authenticating"
    | "ready"
    | "disconnected"
    | "failed";

export interface Session {
    id: string;
    name: string;
    status: SessionStatus;
    phone?: string;
    pushName?: string;
    connectedAt?: string;
    lastActive?: string;
    createdAt: string;
    updatedAt: string;
    lastError?: string;
}

export interface QRCode {
    qrCode: string; // data:image/png;base64,...
    status: SessionStatus;
}

export interface PairingCode {
    pairingCode: string;
    status: SessionStatus;
}

export interface MessageResponse {
    messageId: string;
    timestamp: number;
}

export interface Webhook {
    id: string;
    sessionId: string;
    url: string;
    events: string[];
    active: boolean;
    retryCount: number;
    lastTriggeredAt?: string;
    createdAt: string;
    updatedAt: string;
}

export type WebhookEvent =
    | "message.received"
    | "message.sent"
    | "message.ack"
    | "message.failed"
    | "message.revoked"
    | "message.reaction"
    | "session.status"
    | "session.qr"
    | "session.authenticated"
    | "session.disconnected"
    | "group.join"
    | "group.leave"
    | "group.update"
    | "*";

// ─────────────────────────────────────────────────────────────────────────────
// SERVICE
// ─────────────────────────────────────────────────────────────────────────────

export const WhatsappService = {

    // ─── SESSIONS ─────────────────────────────────────────────────────────────

    /** List all sessions */
    async getSessions(): Promise<Session[]> {
        const data = await request<Session[]>("/sessions");
        return Array.isArray(data) ? data : [];
    },

    /** Create a new session */
    createSession(name: string): Promise<Session> {
        return request("/sessions", {
            method: "POST",
            body: JSON.stringify({ name }),
        });
    },

    /** Get a session by ID */
    getSession(sessionId: string): Promise<Session> {
        return request(`/sessions/${sessionId}`);
    },

    /** Start a session (triggers QR generation) */
    startSession(sessionId: string): Promise<Session> {
        return request(`/sessions/${sessionId}/start`, { method: "POST" });
    },

    /** Stop a session */
    stopSession(sessionId: string): Promise<Session> {
        return request(`/sessions/${sessionId}/stop`, { method: "POST" });
    },

    /** Force-kill a stuck session */
    forceKillSession(sessionId: string): Promise<Session> {
        return request(`/sessions/${sessionId}/force-kill`, { method: "POST" });
    },

    /** Delete a session */
    deleteSession(sessionId: string): Promise<null> {
        return request(`/sessions/${sessionId}`, { method: "DELETE" });
    },

    /** Get QR code (data URL) for scanning */
    getQRCode(sessionId: string): Promise<QRCode> {
        return request(`/sessions/${sessionId}/qr`);
    },

    /**
     * Request a phone pairing code (alternative to QR).
     * @param phoneNumber International format, digits only. e.g. "212600123456"
     */
    requestPairingCode(sessionId: string, phoneNumber: string): Promise<PairingCode> {
        return request(`/sessions/${sessionId}/pairing-code`, {
            method: "POST",
            body: JSON.stringify({ phoneNumber }),
        });
    },

    // ─── MESSAGES - SEND ──────────────────────────────────────────────────────

    /**
     * Send a plain text message.
     * @param chatId e.g. "212600123456@c.us" for contacts, "groupId@g.us" for groups
     */
    sendText(sessionId: string, chatId: string, text: string): Promise<MessageResponse> {
        return request(`/sessions/${sessionId}/messages/send-text`, {
            method: "POST",
            body: JSON.stringify({ chatId, text }),
        });
    },

    /**
     * Send an image.
     * Provide either `url` (https link) or `base64` + `mimetype`.
     */
    sendImage(
        sessionId: string,
        chatId: string,
        media: { url?: string; base64?: string; mimetype?: string; filename?: string; caption?: string }
    ): Promise<MessageResponse> {
        return request(`/sessions/${sessionId}/messages/send-image`, {
            method: "POST",
            body: JSON.stringify({ chatId, ...media }),
        });
    },

    /** Send a video */
    sendVideo(
        sessionId: string,
        chatId: string,
        media: { url?: string; base64?: string; mimetype?: string; caption?: string }
    ): Promise<MessageResponse> {
        return request(`/sessions/${sessionId}/messages/send-video`, {
            method: "POST",
            body: JSON.stringify({ chatId, ...media }),
        });
    },

    /** Send an audio / voice note */
    sendAudio(
        sessionId: string,
        chatId: string,
        media: { url?: string; base64?: string; mimetype?: string }
    ): Promise<MessageResponse> {
        return request(`/sessions/${sessionId}/messages/send-audio`, {
            method: "POST",
            body: JSON.stringify({ chatId, ...media }),
        });
    },

    /** Send a document / file */
    sendDocument(
        sessionId: string,
        chatId: string,
        media: { url?: string; base64?: string; mimetype?: string; filename?: string; caption?: string }
    ): Promise<MessageResponse> {
        return request(`/sessions/${sessionId}/messages/send-document`, {
            method: "POST",
            body: JSON.stringify({ chatId, ...media }),
        });
    },

    /** Send a location pin */
    sendLocation(
        sessionId: string,
        chatId: string,
        latitude: number,
        longitude: number,
        description?: string,
        address?: string
    ): Promise<MessageResponse> {
        return request(`/sessions/${sessionId}/messages/send-location`, {
            method: "POST",
            body: JSON.stringify({ chatId, latitude, longitude, description, address }),
        });
    },

    /** Send a contact card */
    sendContact(
        sessionId: string,
        chatId: string,
        contactName: string,
        contactNumber: string
    ): Promise<MessageResponse> {
        return request(`/sessions/${sessionId}/messages/send-contact`, {
            method: "POST",
            body: JSON.stringify({ chatId, contactName, contactNumber }),
        });
    },

    /** Reply to a specific message */
    replyToMessage(
        sessionId: string,
        chatId: string,
        quotedMessageId: string,
        text: string
    ): Promise<MessageResponse> {
        return request(`/sessions/${sessionId}/messages/reply`, {
            method: "POST",
            body: JSON.stringify({ chatId, quotedMessageId, text }),
        });
    },

    /** Forward a message to another chat */
    forwardMessage(
        sessionId: string,
        fromChatId: string,
        toChatId: string,
        messageId: string
    ): Promise<MessageResponse> {
        return request(`/sessions/${sessionId}/messages/forward`, {
            method: "POST",
            body: JSON.stringify({ fromChatId, toChatId, messageId }),
        });
    },

    /** Add or remove a reaction (send empty emoji "" to remove) */
    reactToMessage(
        sessionId: string,
        chatId: string,
        messageId: string,
        emoji: string
    ): Promise<void> {
        return request(`/sessions/${sessionId}/messages/react`, {
            method: "POST",
            body: JSON.stringify({ chatId, messageId, emoji }),
        });
    },

    /** Delete a message (for everyone by default) */
    deleteMessage(
        sessionId: string,
        chatId: string,
        messageId: string,
        forEveryone = true
    ): Promise<void> {
        return request(`/sessions/${sessionId}/messages/delete`, {
            method: "POST",
            body: JSON.stringify({ chatId, messageId, forEveryone }),
        });
    },

    /**
     * Bulk send to multiple recipients (async batch).
     * Returns a batchId you can poll with getBatchStatus().
     */
    sendBulk(
        sessionId: string,
        messages: Array<{
            chatId: string;
            type: "text" | "image" | "video" | "audio" | "document";
            content: { text?: string; caption?: string; url?: string; base64?: string; mimetype?: string; filename?: string };
        }>,
        options?: { delayBetweenMessages?: number; randomizeDelay?: boolean; stopOnError?: boolean }
    ): Promise<{ batchId: string; status: string; totalMessages: number; statusUrl: string }> {
        return request(`/sessions/${sessionId}/messages/send-bulk`, {
            method: "POST",
            body: JSON.stringify({ messages, options }),
        });
    },

    /** Poll bulk batch status */
    getBatchStatus(sessionId: string, batchId: string): Promise<unknown> {
        return request(`/sessions/${sessionId}/messages/batch/${batchId}`);
    },

    /** Cancel a running batch */
    cancelBatch(sessionId: string, batchId: string): Promise<void> {
        return request(`/sessions/${sessionId}/messages/batch/${batchId}/cancel`, { method: "POST" });
    },

    // ─── MESSAGES - RECEIVE / HISTORY ─────────────────────────────────────────

    /**
     * Get stored message history from the local DB.
     * @param chatId optional - filter by a specific chat
     */
    getMessages(
        sessionId: string,
        options?: { chatId?: string; from?: string; limit?: number; offset?: number }
    ): Promise<unknown[]> {
        const params = new URLSearchParams();
        if (options?.chatId) params.set("chatId", options.chatId);
        if (options?.from) params.set("from", options.from);
        if (options?.limit !== undefined) params.set("limit", String(options.limit));
        if (options?.offset !== undefined) params.set("offset", String(options.offset));
        const qs = params.toString();
        return request(`/sessions/${sessionId}/messages${qs ? `?${qs}` : ""}`);
    },

    /**
     * Fetch live chat history directly from WhatsApp (bypasses local DB).
     * Useful for messages received before the gateway was started.
     */
    getChatHistory(
        sessionId: string,
        chatId: string,
        options?: { limit?: number; includeMedia?: boolean; deep?: boolean }
    ): Promise<unknown[]> {
        const params = new URLSearchParams();
        if (options?.limit !== undefined) params.set("limit", String(options.limit));
        if (options?.includeMedia) params.set("includeMedia", "true");
        if (options?.deep) params.set("deep", "true");
        const qs = params.toString();
        return request(`/sessions/${sessionId}/messages/${chatId}/history${qs ? `?${qs}` : ""}`);
    },

    /** Get chats list (most recent first) */
    getChats(sessionId: string, limit = 50, offset = 0): Promise<unknown[]> {
        return request(`/sessions/${sessionId}/chats?limit=${limit}&offset=${offset}`);
    },

    /** Mark a chat as read */
    markChatRead(sessionId: string, chatId: string): Promise<void> {
        return request(`/sessions/${sessionId}/chats/read`, {
            method: "POST",
            body: JSON.stringify({ chatId }),
        });
    },

    /** Send typing/recording indicator ("paused" to clear it) */
    sendTyping(sessionId: string, chatId: string, state: "typing" | "recording" | "paused"): Promise<void> {
        return request(`/sessions/${sessionId}/chats/typing`, {
            method: "POST",
            body: JSON.stringify({ chatId, state }),
        });
    },

    // ─── WEBHOOKS ─────────────────────────────────────────────────────────────

    /**
     * Register a webhook to receive events.
     * @param events Pass ["*"] to subscribe to all events, or pick specific ones.
     */
    createWebhook(
        sessionId: string,
        url: string,
        events: WebhookEvent[] = ["message.received", "session.status"],
        options?: { secret?: string; headers?: Record<string, string>; retryCount?: number }
    ): Promise<Webhook> {
        return request(`/sessions/${sessionId}/webhooks`, {
            method: "POST",
            body: JSON.stringify({ url, events, ...options }),
        });
    },

    /** List all webhooks for a session */
    listWebhooks(sessionId: string): Promise<Webhook[]> {
        return request(`/sessions/${sessionId}/webhooks`);
    },

    /** Get a single webhook */
    getWebhook(sessionId: string, webhookId: string): Promise<Webhook> {
        return request(`/sessions/${sessionId}/webhooks/${webhookId}`);
    },

    /** Update a webhook (e.g. change URL or events) */
    updateWebhook(
        sessionId: string,
        webhookId: string,
        updates: { url?: string; events?: string[]; secret?: string; active?: boolean; retryCount?: number }
    ): Promise<Webhook> {
        return request(`/sessions/${sessionId}/webhooks/${webhookId}`, {
            method: "PUT",
            body: JSON.stringify(updates),
        });
    },

    /** Send a test payload to the webhook */
    testWebhook(sessionId: string, webhookId: string): Promise<unknown> {
        return request(`/sessions/${sessionId}/webhooks/${webhookId}/test`, { method: "POST" });
    },

    /** Delete a webhook */
    deleteWebhook(sessionId: string, webhookId: string): Promise<null> {
        return request(`/sessions/${sessionId}/webhooks/${webhookId}`, { method: "DELETE" });
    },

    // ─── CONTACTS ─────────────────────────────────────────────────────────────

    /** List all contacts */
    getContacts(sessionId: string, limit = 1000, offset = 0): Promise<unknown[]> {
        return request(`/sessions/${sessionId}/contacts?limit=${limit}&offset=${offset}`);
    },

    /** Get a specific contact by ID (e.g. 212600123456@c.us) */
    getContact(sessionId: string, contactId: string): Promise<unknown> {
        return request(`/sessions/${sessionId}/contacts/${contactId}`);
    },

    /** Check whether a phone number has WhatsApp */
    checkNumber(sessionId: string, number: string): Promise<{ exists: boolean }> {
        return request(`/sessions/${sessionId}/contacts/check/${number}`);
    },

    /** Get a contact's profile picture URL */
    getProfilePicture(sessionId: string, contactId: string): Promise<{ url: string }> {
        return request(`/sessions/${sessionId}/contacts/${contactId}/profile-picture`);
    },

    // ─── GROUPS ───────────────────────────────────────────────────────────────

    /** List all groups */
    getGroups(sessionId: string, limit = 1000, offset = 0): Promise<unknown[]> {
        return request(`/sessions/${sessionId}/groups?limit=${limit}&offset=${offset}`);
    },

    /** Create a new group */
    createGroup(sessionId: string, name: string, participants: string[]): Promise<unknown> {
        return request(`/sessions/${sessionId}/groups`, {
            method: "POST",
            body: JSON.stringify({ name, participants }),
        });
    },

    /** Get group details */
    getGroup(sessionId: string, groupId: string): Promise<unknown> {
        return request(`/sessions/${sessionId}/groups/${groupId}`);
    },

    /** Leave a group */
    leaveGroup(sessionId: string, groupId: string): Promise<void> {
        return request(`/sessions/${sessionId}/groups/${groupId}/leave`, { method: "POST" });
    },

    /** Get group invite link */
    getGroupInviteCode(sessionId: string, groupId: string): Promise<{ inviteCode: string }> {
        return request(`/sessions/${sessionId}/groups/${groupId}/invite-code`);
    },

    // ─── HEALTH ───────────────────────────────────────────────────────────────

    /** Health check - returns true if the gateway is up */
    async isHealthy(): Promise<boolean> {
        try {
            await request("/health");
            return true;
        } catch {
            return false;
        }
    },
};
