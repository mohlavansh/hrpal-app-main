import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, Send, X, Bot, User, Minimize2, Maximize2 } from 'lucide-react';
import { processAIQuery, ChatMessage } from '@/lib/aiStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';

export function HRChatAssistant() {
    const [isOpen, setIsOpen] = useState(false);
    const [isMinimized, setIsMinimized] = useState(false);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            role: 'assistant',
            content: 'Hello! I am your HR AI Assistant. Ask me anything about salaries, PF, or attendance.',
            timestamp: new Date().toISOString()
        }
    ]);

    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages]);

    const handleSend = () => {
        if (!input.trim()) return;

        const userMsg: ChatMessage = {
            role: 'user',
            content: input,
            timestamp: new Date().toISOString()
        };

        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setIsTyping(true);

        // Simulate AI thinking (min delay for UX, the API call might take longer, so we await it)
        setTimeout(async () => {
            const response = await processAIQuery(input);
            const assistantMsg: ChatMessage = {
                role: 'assistant',
                content: response,
                timestamp: new Date().toISOString()
            };
            setMessages(prev => [...prev, assistantMsg]);
            setIsTyping(false);
        }, 1500);
    };

    if (!isOpen) {
        return (
            <button
                onClick={() => setIsOpen(true)}
                className="fixed bottom-6 right-6 h-14 w-14 rounded-full bg-primary text-white shadow-xl hover:scale-110 active:scale-95 transition-all duration-300 flex items-center justify-center z-50 group border-4 border-white dark:border-slate-800"
            >
                <MessageSquare className="h-6 w-6 group-hover:rotate-12 transition-transform" />
                <span className="absolute -top-1 -right-1 h-3 w-3 bg-destructive rounded-full border-2 border-white dark:border-slate-800 animate-pulse" />
            </button>
        );
    }

    return (
        <div className={`fixed bottom-6 right-6 w-80 sm:w-96 liquid-glass-card border-none shadow-none border border-border shadow-2xl rounded-2xl flex flex-col overflow-hidden z-50 transition-all duration-300 ${isMinimized ? 'h-14' : 'h-[500px]'}`}>
            {/* Header */}
            <div className="bg-primary p-4 text-white flex items-center justify-between cursor-pointer" onClick={() => setIsMinimized(!isMinimized)}>
                <div className="flex items-center gap-2">
                    <div className="bg-white/20 p-1.5 rounded-lg">
                        <Bot className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="font-bold text-sm">HR Assistant AI</h3>
                        <div className="flex items-center gap-1">
                            <span className="h-1.5 w-1.5 bg-green-400 rounded-full animate-pulse" />
                            <span className="text-[10px] opacity-80 font-medium">Online</span>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-1">
                    <button
                        onClick={(e) => { e.stopPropagation(); setIsMinimized(!isMinimized); }}
                        className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                    >
                        {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); setIsOpen(false); }}
                        className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            </div>

            {!isMinimized && (
                <>
                    {/* Messages */}
                    <ScrollArea className="flex-1 p-4 bg-muted/30">
                        <div className="space-y-4">
                            {messages.map((msg, idx) => (
                                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`flex gap-2 max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                                        <div className={`mt-1 h-8 w-8 rounded-full flex items-center justify-center shrink-0 border ${msg.role === 'user'
                                            ? 'bg-primary/10 border-primary/20 text-primary'
                                            : 'liquid-glass-card shadow-none'
                                            }`}>
                                            {msg.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4 text-primary" />}
                                        </div>
                                        <div>
                                            <div className={`p-3 rounded-2xl text-sm shadow-sm ${msg.role === 'user'
                                                ? 'bg-primary text-white rounded-tr-none'
                                                : 'liquid-glass-card border-none shadow-none border border-border rounded-tl-none text-foreground'
                                                }`}>
                                                {msg.content}
                                            </div>
                                            <span className="text-[10px] text-muted-foreground mt-1 block px-1">
                                                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                            {isTyping && (
                                <div className="flex justify-start">
                                    <div className="flex gap-2 max-w-[85%]">
                                        <div className="mt-1 h-8 w-8 rounded-full flex items-center justify-center shrink-0 border liquid-glass-card shadow-none">
                                            <Bot className="h-4 w-4 text-primary" />
                                        </div>
                                        <div>
                                            <div className="p-3 rounded-2xl text-sm shadow-sm liquid-glass-card border-none shadow-none border border-border rounded-tl-none text-foreground flex items-center gap-1 h-[44px]">
                                                <span className="flex gap-1 items-center justify-center h-full">
                                                    <span className="h-1.5 w-1.5 bg-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                                    <span className="h-1.5 w-1.5 bg-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                                    <span className="h-1.5 w-1.5 bg-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                            <div ref={scrollRef} />
                        </div>
                    </ScrollArea>

                    {/* Input */}
                    <div className="p-4 border-t border-border liquid-glass-card border-none shadow-none">
                        <form
                            onSubmit={(e) => { e.preventDefault(); handleSend(); }}
                            className="flex gap-2"
                        >
                            <Input
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Type your question..."
                                className="rounded-full bg-muted border-none ring-offset-0 focus-visible:ring-1 focus-visible:ring-primary"
                            />
                            <Button
                                type="submit"
                                size="icon"
                                className="rounded-full bg-primary shrink-0 hover:bg-primary/90"
                                disabled={!input.trim()}
                            >
                                <Send className="h-4 w-4 text-white" />
                            </Button>
                        </form>
                        <div className="flex gap-2 mt-2 overflow-x-auto pb-1 scrollbar-hide">
                            {['Pending Salaries', 'Average Salary', 'Engineering Headcount', 'Recent Hires'].map(hint => (
                                <button
                                    key={hint}
                                    onClick={() => setInput(hint)}
                                    className="text-[10px] bg-muted hover:bg-muted-foreground/10 px-2 py-1 rounded-full text-muted-foreground transition-colors shrink-0 whitespace-nowrap"
                                >
                                    {hint}
                                </button>
                            ))}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
