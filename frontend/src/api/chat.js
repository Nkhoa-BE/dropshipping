import { api } from './client';

// Trợ lý AI cho người bán (Contract V2.15, A.13). #62 chờ AI Service tối đa 60 giây ở Backend → Frontend chờ lâu hơn (E).
const CHAT_TIMEOUT_MS = 75000;

export const chatApi = {
  sendMessage: ({ message, productId }) =>
    api.post('/api/chat/messages', { message, productId: productId ?? null }, { timeoutMs: CHAT_TIMEOUT_MS }), // #62
  listMessages: (limit) => api.get('/api/chat/messages', limit ? { query: { limit } } : undefined), // #63
  clearMessages: () => api.del('/api/chat/messages'), // #64
};
