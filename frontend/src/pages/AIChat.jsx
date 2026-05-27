import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Database, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

const API_BASE = 'http://localhost:8000';

export default function AIChat() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Hello. I am ThreatLens AI, your cybersecurity analyst. How can I assist you today?', sources: [] }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const messagesEndRef = useRef(null);
  const navigate = useNavigate();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const getToken = () => localStorage.getItem('tl_token');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userQuery = input.trim();
    setInput('');
    setApiError('');
    setMessages(prev => [...prev, { role: 'user', content: userQuery }]);
    setIsLoading(true);

    const token = getToken();
    if (!token) {
      navigate('/login');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ query: userQuery }),
      });

      if (res.status === 401) {
        localStorage.removeItem('tl_token');
        navigate('/login');
        return;
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Server error: ${res.status}`);
      }

      const data = await res.json();
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: data.response,
        sources: data.sources || [],
      }]);
    } catch (err) {
      setApiError(err.message);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `Error connecting to backend: ${err.message}`,
        sources: [],
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] glass-card rounded-xl border-glow overflow-hidden">
      <div className="p-4 border-b border-white/10 bg-cyber-dark/50 flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold font-mono text-cyber-blue">RAG Assistant</h2>
          <p className="text-xs text-gray-400">Powered by LangChain & FAISS</p>
        </div>
        <div className="flex items-center gap-2 text-xs bg-cyber-green/10 text-cyber-green px-3 py-1 rounded-full border border-cyber-green/20">
          <Database className="w-3 h-3" /> Vectors Connected
        </div>
      </div>

      {apiError && (
        <div className="mx-4 mt-3 flex items-center gap-2 text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {apiError}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.map((msg, idx) => (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            key={idx}
            className={`flex gap-4 max-w-[80%] ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
          >
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
              msg.role === 'user' ? 'bg-cyber-purple/20 text-cyber-purple' : 'bg-cyber-blue/20 text-cyber-blue'
            }`}>
              {msg.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
            </div>

            <div className={`flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`p-4 rounded-xl whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-cyber-purple/10 border border-cyber-purple/30 text-white'
                  : 'bg-white/5 border border-white/10 text-gray-200'
              }`}>
                {msg.content}
              </div>

              {msg.sources && msg.sources.length > 0 && (
                <div className="text-xs text-gray-400 flex flex-col gap-1 mt-1 bg-black/30 p-2 rounded border border-white/5">
                  <span className="text-cyber-blue flex items-center gap-1 font-mono">
                    <Database className="w-3 h-3" /> Sources Retrieved:
                  </span>
                  {msg.sources.map((s, i) => (
                    <span key={i}>• {typeof s === 'string' ? s.slice(0, 120) + (s.length > 120 ? '...' : '') : s}</span>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        ))}

        {isLoading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-4 max-w-[80%]">
            <div className="w-8 h-8 rounded-full bg-cyber-blue/20 text-cyber-blue flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-gray-400 flex gap-2 items-center">
              <div className="w-2 h-2 rounded-full bg-cyber-blue animate-bounce" />
              <div className="w-2 h-2 rounded-full bg-cyber-blue animate-bounce" style={{ animationDelay: '0.2s' }} />
              <div className="w-2 h-2 rounded-full bg-cyber-blue animate-bounce" style={{ animationDelay: '0.4s' }} />
            </div>
          </motion.div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-cyber-dark/80 border-t border-white/10">
        <form onSubmit={handleSubmit} className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about threats, vulnerabilities, or upload logs..."
            className="w-full bg-black/50 border border-white/20 rounded-lg px-4 py-4 pr-12 focus:outline-none focus:border-cyber-blue focus:ring-1 focus:ring-cyber-blue transition-all"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-cyber-blue/20 text-cyber-blue rounded-md hover:bg-cyber-blue hover:text-cyber-dark transition-colors disabled:opacity-50"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
