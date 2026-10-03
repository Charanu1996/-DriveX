import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  X,
  FileText,
  Loader2,
  Bot,
  User,
  ExternalLink,
  AlertCircle,
  RotateCcw,
  Info,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { DriveFile } from '../../types/file';
import { AIChatMessage } from '../../types/ai';
import { askAI } from '../../api/aiApi';

interface AIAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetFile?: DriveFile | null;
  onClearTargetFile?: () => void;
  onOpenFilePreview?: (fileId: string) => void;
}

const SUGGESTED_PROMPTS = [
  'Summarize the key information in this document',
  'What are the main requirements and objectives?',
  'List any action items, dates, or next steps',
  'What are the critical conclusions or findings?'
];

export const AIAssistantModal: React.FC<AIAssistantModalProps> = ({
  isOpen,
  onClose,
  targetFile = null,
  onClearTargetFile,
  onOpenFilePreview,
}) => {
  const [messages, setMessages] = useState<AIChatMessage[]>([]);
  const [inputQuestion, setInputQuestion] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [expandedSources, setExpandedSources] = useState<{ [messageId: string]: boolean }>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom of chat when new message arrives
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen, targetFile]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Reset or initialize greeting when opened
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([
        {
          id: 'welcome',
          sender: 'assistant',
          text: targetFile
            ? `Hello! I'm ready to answer questions specifically about "${targetFile.name}". Ask me anything about its contents!`
            : "Hello! I'm your DriveX Document Assistant. Ask me questions about any of your authorized documents, and I'll find the answers with verified citations.",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }
  }, [isOpen, targetFile]);

  if (!isOpen) return null;

  const handleSend = async (questionText?: string) => {
    const question = (questionText || inputQuestion).trim();
    if (!question || isLoading) return;

    const userMessageId = `user-${Date.now()}`;
    const assistantMessageId = `assistant-${Date.now()}`;

    const userMsg: AIChatMessage = {
      id: userMessageId,
      sender: 'user',
      text: question,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      scopedFileName: targetFile ? targetFile.name : undefined,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuestion('');
    setIsLoading(true);

    try {
      const response = await askAI({
        question,
        fileId: targetFile?.id,
      });

      const assistantMsg: AIChatMessage = {
        id: assistantMessageId,
        sender: 'assistant',
        text: response.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        sources: response.sources,
        scopedFileName: targetFile ? targetFile.name : undefined,
      };

      setMessages((prev) => [...prev, assistantMsg]);
      // Expand sources by default if returned
      if (response.sources && response.sources.length > 0) {
        setExpandedSources((prev) => ({ ...prev, [assistantMessageId]: true }));
      }
    } catch (err: any) {
      const errorMsg: AIChatMessage = {
        id: assistantMessageId,
        sender: 'assistant',
        text: err.message || 'Sorry, I encountered an error while processing your request.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        error: err.message,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSources = (messageId: string) => {
    setExpandedSources((prev) => ({
      ...prev,
      [messageId]: !prev[messageId],
    }));
  };

  const handleClearHistory = () => {
    setMessages([
      {
        id: 'reset',
        sender: 'assistant',
        text: targetFile
          ? `Conversation cleared. Asking about "${targetFile.name}".`
          : 'Conversation cleared. What would you like to know about your documents?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  return (
    <div 
      className="fixed inset-0 z-50 overflow-hidden flex justify-end bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200"
        role="dialog"
        aria-labelledby="ai-assistant-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center p-1 shadow-inner shrink-0">
              <img
                src="/drivex-icon.png"
                alt="DriveX"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h2 id="ai-assistant-title" className="text-sm font-bold flex items-center gap-1.5 leading-tight">
                DriveX AI Assistant
                <Sparkles size={13} className="text-amber-300 animate-pulse" />
                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.2 bg-white/20 rounded-md">
                  RAG
                </span>
              </h2>
              <p className="text-[11px] text-white/80">Permission-aware document intelligence</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleClearHistory}
              className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
              title="Clear chat history"
              aria-label="Clear chat"
            >
              <RotateCcw size={16} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
              aria-label="Close AI Assistant"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scope Indicator Bar */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="text-slate-400 font-medium shrink-0">Search Scope:</span>
            {targetFile ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 font-semibold truncate max-w-[280px]">
                <FileText size={13} className="shrink-0" />
                <span className="truncate">{targetFile.name}</span>
                {onClearTargetFile && (
                  <button
                    type="button"
                    onClick={onClearTargetFile}
                    className="p-0.5 hover:bg-indigo-100 rounded-md text-indigo-500 hover:text-indigo-800 transition-colors ml-1"
                    title="Search all authorized files instead"
                  >
                    <X size={12} />
                  </button>
                )}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                All Authorized Documents
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-400 ml-2 shrink-0 flex items-center gap-1" title="Only files you have permission to view are searched">
            <Info size={12} />
            <span>Secure</span>
          </div>
        </div>

        {/* Chat Messages Flow */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.sender === 'assistant' && (
                <div className="w-7 h-7 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-0.5 shrink-0 shadow-2xs mt-0.5">
                  <img
                    src="/drivex-icon.png"
                    alt="DriveX Assistant"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}

              <div className={`max-w-[85%] space-y-2 ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                {/* Bubble */}
                <div
                  className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-2xs ${
                    msg.sender === 'user'
                      ? 'bg-blue-600 text-white rounded-br-xs'
                      : msg.error
                      ? 'bg-rose-50 border border-rose-200 text-rose-800 rounded-bl-xs'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs'
                  }`}
                >
                  {msg.error && (
                    <div className="flex items-center gap-1.5 font-bold text-rose-700 mb-1">
                      <AlertCircle size={14} />
                      <span>Request Error</span>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                </div>

                {/* Sources & Citations Accordion */}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="w-full bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                    <button
                      type="button"
                      onClick={() => toggleSources(msg.id)}
                      className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-100/80 border-b border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-700 transition-colors"
                    >
                      <span className="flex items-center gap-1.5 text-indigo-600 font-bold">
                        <FileText size={13} />
                        <span>Sources & Verified Evidence ({msg.sources.length})</span>
                      </span>
                      {expandedSources[msg.id] ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>

                    {expandedSources[msg.id] && (
                      <div className="p-2.5 space-y-2 max-h-56 overflow-y-auto">
                        {msg.sources.map((src, idx) => (
                          <div
                            key={`${src.fileId}-${src.chunkIndex}-${idx}`}
                            className="p-2 rounded-lg bg-slate-50/70 border border-slate-100 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-slate-800 flex items-center gap-1 truncate max-w-[200px]" title={src.fileName}>
                                <FileText size={12} className="text-blue-500 shrink-0" />
                                <span className="truncate">{src.fileName}</span>
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold border border-blue-100">
                                  {Math.round(src.similarity * 100)}% match
                                </span>
                                {onOpenFilePreview && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenFilePreview(src.fileId)}
                                    className="p-1 text-slate-400 hover:text-blue-600 transition-colors"
                                    title="Open file preview"
                                  >
                                    <ExternalLink size={12} />
                                  </button>
                                )}
                              </div>
                            </div>
                            <blockquote className="text-[11px] text-slate-600 italic bg-white p-1.5 rounded border border-slate-100 leading-snug break-words">
                              "{src.snippet}"
                            </blockquote>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Timestamp */}
                <div
                  className={`text-[10px] text-slate-400 px-1 ${
                    msg.sender === 'user' ? 'text-right' : 'text-left'
                  }`}
                >
                  {msg.timestamp}
                </div>
              </div>

              {msg.sender === 'user' && (
                <div className="w-7 h-7 rounded-xl bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                  <User size={15} />
                </div>
              )}
            </div>
          ))}

          {/* Loading Indicator */}
          {isLoading && (
            <div className="flex gap-3 justify-start items-center">
              <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Bot size={15} />
              </div>
              <div className="p-3 rounded-2xl bg-white border border-slate-200 text-slate-600 rounded-bl-xs text-xs flex items-center gap-2 shadow-2xs">
                <Loader2 size={15} className="animate-spin text-blue-600" />
                <span>Searching authorized documents & generating response...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Prompts if chat is young */}
        {messages.length <= 2 && !isLoading && (
          <div className="px-4 py-2 bg-white border-t border-slate-100 overflow-x-auto">
            <div className="flex items-center gap-1.5">
              {SUGGESTED_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="px-2.5 py-1 text-[11px] font-medium bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 rounded-lg whitespace-nowrap transition-colors shrink-0 cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input Bar */}
        <div className="p-3.5 bg-white border-t border-slate-200">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <input
                ref={inputRef}
                type="text"
                value={inputQuestion}
                onChange={(e) => setInputQuestion(e.target.value.slice(0, 500))}
                placeholder={
                  targetFile
                    ? `Ask about "${targetFile.name}"...`
                    : 'Ask a question about your documents...'
                }
                disabled={isLoading}
                className="w-full px-3.5 py-2.5 pr-14 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all disabled:opacity-60"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 select-none">
                {inputQuestion.length}/500
              </span>
            </div>

            <button
              type="submit"
              disabled={isLoading || !inputQuestion.trim()}
              className="px-3.5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:from-blue-800 active:to-indigo-800 disabled:opacity-50 text-white rounded-xl shadow-xs transition-all flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Send question"
            >
              {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </form>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400 px-1">
            <span>Answers synthesized strictly from your authorized documents</span>
            <span>Esc to close</span>
          </div>
        </div>
      </div>
    </div>
  );
};
