import React, { useEffect, useState } from 'react';
import { Send, Bot, User } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';

export default function TaxAssistantPage() {
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      title: 'Welcome to TaxEase Virtual Tax Assistant',
      text: 'Ask me any common income tax question—such as Form 16, Form 26AS, AIS, TDS, Old vs New Regime, Section 80C/80D, ITR form selection, or refund tracking.',
    },
  ]);
  const [suggestions, setSuggestions] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api
      .get('/assistant/suggestions')
      .then((res) => setSuggestions(res.data.suggestedQuestions || []))
      .catch(() => {});
  }, []);

  const sendQuery = async (text) => {
    const q = String(text || '').trim();
    if (!q) return;
    setMessages((prev) => [...prev, { sender: 'user', text: q }]);
    setInput('');
    setSending(true);
    try {
      const res = await api.post('/assistant/query', { query: q });
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          title: res.data.title,
          text: res.data.answer,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          title: 'Connection Error',
          text: extractErrorMessage(err),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuery(input);
  };

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Virtual Tax Assistant</h2>
        <p className="text-sm text-slate-600 mt-1">
          Interactive rule-based assistant providing plain-language explanations of tax concepts and portal workflows.
        </p>
      </div>

      {/* Quick Suggested Questions */}
      <div className="card p-4">
        <div className="text-xs font-bold uppercase text-slate-500 mb-2.5">
          Frequently Asked Topics (Click to Ask)
        </div>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendQuery(q)}
              className="px-3 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 text-[#0f3d7a] text-xs font-semibold border border-blue-200 transition"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Window */}
      <div className="card flex flex-col h-[460px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-3 ${m.sender === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  m.sender === 'user'
                    ? 'bg-[#0f3d7a] text-white'
                    : 'bg-blue-100 text-[#0f3d7a]'
                }`}
              >
                {m.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line ${
                  m.sender === 'user'
                    ? 'bg-[#0f3d7a] text-white rounded-tr-none'
                    : 'bg-slate-100 text-slate-800 rounded-tl-none'
                }`}
              >
                {m.title && <div className="font-bold mb-1 text-[#0f3d7a]">{m.title}</div>}
                <div>{m.text}</div>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-3 border-t border-slate-200 bg-slate-50 rounded-b-xl flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question (e.g., What is Section 80C?)"
            className="input-field bg-white"
          />
          <button type="submit" disabled={sending || !input.trim()} className="btn-primary shrink-0">
            <Send className="w-4 h-4" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
