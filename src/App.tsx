import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, Mic, MicOff, Volume2, VolumeX, 
  BookOpen, ShieldAlert, Code2, Sparkles, 
  Menu, X, Shark, Shield, Book, Code, Bot
} from 'lucide-react';
import { generateChatResponseStream, Persona } from './lib/gemini';
import { marked } from 'marked';

// Helper for marked to avoid warnings
marked.setOptions({
  gfm: true,
  breaks: true
});

type Message = {
  id: string;
  role: 'user' | 'model';
  content: string;
};

const PERSONA_INFO: Record<Persona, { name: string; icon: React.ReactNode; color: string; bg: string }> = {
  homework: { name: 'Homework Helper', icon: <Book className="w-5 h-5" />, color: 'text-blue-400', bg: 'bg-blue-500/10' },
  hacking: { name: 'Ethical Hacking', icon: <Shield className="w-5 h-5" />, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
  coding: { name: 'Coding Mentor', icon: <Code className="w-5 h-5" />, color: 'text-sky-400', bg: 'bg-sky-500/10' },
  pro: { name: 'Pro Chat', icon: <Bot className="w-5 h-5" />, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
};

export default function App() {
  const [messages, setMessages] = useState<Message[]>([{
    id: '1',
    role: 'model',
    content: "Hello! I am Blue Shark AI. How can I help you today?"
  }]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [persona, setPersona] = useState<Persona>('pro');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  // Voice State
  const [isListening, setIsListening] = useState(false);
  const [isSpeakingEnabled, setIsSpeakingEnabled] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Speech Recognition Setup
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = (e: any) => {
        console.error("Speech Recognition Error:", e);
        setIsListening(false);
      };
      
      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((result: any) => result[0])
          .map(result => result.transcript)
          .join('');
        setInput(transcript);
      };
      
      recognitionRef.current = recognition;
    }
  }, []);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      setInput('');
      recognitionRef.current?.start();
    }
  };

  const speakText = (text: string) => {
    if (!isSpeakingEnabled || !window.speechSynthesis) return;
    
    // Stop any current speech
    window.speechSynthesis.cancel();
    
    // Remove markdown symbols for better reading
    const cleanText = text.replace(/[#*_~`\[\]()]/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    // Try to find a good English voice
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(v => v.name.includes('Google US English') || v.name.includes('Male')) || voices[0];
    if (preferredVoice) utterance.voice = preferredVoice;
    
    utterance.rate = 1.05; // Slightly faster
    utterance.pitch = 0.9; // Slightly deeper for "shark" vibe
    
    window.speechSynthesis.speak(utterance);
  };

  const handleSendText = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;
    
    const userMessage: Message = { id: Date.now().toString(), role: 'user', content: textToSend };
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const history = messages.map(m => ({
        role: m.role,
        parts: [{ text: m.content }]
      }));
      
      const messageId = (Date.now() + 1).toString();
      let fullResponseText = '';
      
      setMessages(prev => [...prev, { id: messageId, role: 'model', content: '' }]);

      await generateChatResponseStream(textToSend, persona, history, (chunk) => {
        fullResponseText += chunk;
        setMessages(prev => prev.map(m => m.id === messageId ? { ...m, content: fullResponseText } : m));
      });
      
      speakText(fullResponseText);
      
    } catch (error: any) {
      let errorMessage = "**Error:** Could not connect to AI. Please check your API key setup.";
      
      // Handle specifically the 429 quota exhaustion error
      const errObj = error?.error || error;
      if (errObj?.status === 429 || errObj?.code === 429 || errObj?.message?.includes("exceeded your current quota") || errObj?.status === "RESOURCE_EXHAUSTED" || error?.message?.includes("429")) {
        errorMessage = "**Rate Limit Exceeded:** You have exceeded your current API quota. Please check your plan and billing details in Google AI Studio. The quota will reset tomorrow.";
      }

      setMessages(prev => {
        const lastMessage = prev[prev.length - 1];
        if (lastMessage.role === 'model' && lastMessage.content === '') {
          return prev.map((m, i) => i === prev.length - 1 ? { ...m, content: errorMessage } : m);
        } else {
          return [...prev, { id: Date.now().toString(), role: 'model', content: errorMessage }];
        }
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = () => {
    const text = input;
    setInput('');
    handleSendText(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const currentInfo = PERSONA_INFO[persona];

  return (
    <div className="flex h-screen w-full shark-gradient p-2 sm:p-6 gap-2 sm:gap-6 text-slate-200 font-sans overflow-hidden">
      
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 z-20 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed inset-y-4 left-4 w-64 glass rounded-3xl p-6 flex flex-col gap-6 z-30 transform transition-transform duration-300 md:relative md:translate-x-0 md:inset-0
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-[120%]'}
      `}>
        <div className="flex items-center justify-between mb-4 md:mb-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-sky-500 rounded-xl flex items-center justify-center neon-glow">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-sky-400">BLUE SHARK</h1>
          </div>
          <button className="md:hidden text-slate-400 hover:text-white" onClick={() => setIsSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <nav className="flex flex-col gap-2">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2 px-2">Engines</div>
          {Object.entries(PERSONA_INFO).map(([key, info]) => (
            <button
              key={key}
              onClick={() => {
                setPersona(key as Persona);
                setIsSidebarOpen(false);
                setMessages([{ id: Date.now().toString(), role: 'model', content: `Switched to **${info.name}**. How can I assist you?`}]);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200
                ${persona === key 
                  ? 'bg-sky-600/20 text-sky-300 border border-sky-500/30' 
                  : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-transparent'
                }
              `}
            >
              <div className={persona === key ? info.color : 'text-slate-500'}>
                {info.icon}
              </div>
              <span className="font-medium text-sm">{info.name}</span>
            </button>
          ))}
        </nav>

        <div className="mt-auto">
          <div className="p-4 glass rounded-2xl border-sky-900/50 mb-4">
            <div className="text-xs text-sky-400 mb-1">System Status</div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
              <div className="text-sm font-mono">Deep Sea Online</div>
            </div>
          </div>
          <button
             onClick={() => setIsSpeakingEnabled(!isSpeakingEnabled)}
             className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium transition-colors
               ${isSpeakingEnabled 
                 ? 'bg-sky-600/20 text-sky-300 border border-sky-500/30' 
                 : 'hover:bg-slate-800 text-slate-400 border border-transparent'
               }
             `}
           >
             {isSpeakingEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
             {isSpeakingEnabled ? 'Voice Active' : 'Voice Off'}
           </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 flex flex-col gap-4 md:gap-6 pt-4 md:pt-0 min-w-0">
        
        {/* Topbar */}
        <header className="flex justify-between items-center px-2">
          <div className="flex items-center gap-3">
             <button className="md:hidden text-slate-400 hover:text-white p-2 glass rounded-full" onClick={() => setIsSidebarOpen(true)}>
               <Menu className="w-6 h-6" />
             </button>
             <div className="flex items-center gap-4 text-sm text-slate-400">
               <span className="flex items-center gap-2">
                 <span className={`w-2 h-2 ${currentInfo.bg.replace('/10', '')} rounded-full`}></span> {currentInfo.name} Sync
               </span>
               <span className="hidden sm:flex items-center gap-2">
                 <span className={`w-2 h-2 ${isSpeakingEnabled ? 'bg-indigo-500' : 'bg-slate-500'} rounded-full`}></span> Voice {isSpeakingEnabled ? 'Active' : 'Off'}
               </span>
             </div>
          </div>
          <div className="hidden sm:flex gap-2">
            <button className="w-8 h-8 rounded-full glass flex items-center justify-center text-slate-400">?</button>
            <div className="w-8 h-8 rounded-full bg-slate-700 border border-slate-600"></div>
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col gap-4 overflow-y-auto scroll-hide pb-2 px-1">
          {messages.map((message) => (
             message.role === 'user' ? (
                <div key={message.id} className="flex justify-end mb-2">
                  <div className="bg-sky-600 text-white px-6 py-4 rounded-3xl rounded-tr-none max-w-[85%] md:max-w-md shadow-lg">
                    {message.content}
                  </div>
                </div>
             ) : (
                <div key={message.id} className="flex gap-4">
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="text-[10px] uppercase tracking-widest text-slate-500 font-bold ml-2">Result: {currentInfo.name}</div>
                    <div className={`glass rounded-3xl p-6 flex-1 border-${currentInfo.color.split('-')[1] || 'sky'}-400/10 overflow-hidden relative`}>
                      <div className="flex justify-between items-start mb-4">
                        <span className={`text-xs font-mono ${currentInfo.color}`}>{persona.toUpperCase()}_ENGINE_V3</span>
                        <div className="flex gap-2">
                          <button onClick={() => speakText(message.content)} className={`${currentInfo.color} hover:scale-110 transition-transform`} title="Listen to response">
                             <Volume2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                      <div 
                        className="prose prose-sm md:prose-base prose-invert prose-p:leading-relaxed prose-pre:bg-black/40 prose-pre:border prose-pre:border-emerald-900/30 prose-pre:text-emerald-400 prose-pre:p-4 prose-pre:rounded-xl prose-pre:shadow-inner max-w-none break-words"
                        dangerouslySetInnerHTML={{ __html: marked.parse(message.content) }}
                      />
                    </div>
                  </div>
                </div>
             )
          ))}
          {isLoading && (
            <div className="flex justify-start">
               <div className="flex-1 flex flex-col gap-2 max-w-sm">
                  <div className="text-[10px] uppercase tracking-widest text-slate-500 font-bold ml-2">Generating</div>
                  <div className={`glass rounded-3xl p-6 flex gap-2 items-center border-${currentInfo.color.split('-')[1] || 'sky'}-400/10`}>
                    <div className={`w-2 h-2 rounded-full ${currentInfo.bg.replace('/10', '')} animate-pulse`}></div>
                    <div className={`w-2 h-2 rounded-full ${currentInfo.bg.replace('/10', '')} animate-pulse delay-75`}></div>
                    <div className={`w-2 h-2 rounded-full ${currentInfo.bg.replace('/10', '')} animate-pulse delay-150`}></div>
                  </div>
               </div>
            </div>
          )}
          {persona === 'homework' && messages.length > 1 && !isLoading && (
            <div className="flex justify-center mt-4 mb-2">
              <button
                onClick={() => handleSendText("Please generate a short practice quiz based on our discussion.")}
                className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors border ${currentInfo.color.split('-')[1] ? `border-${currentInfo.color.split('-')[1]}-500/50 text-${currentInfo.color.split('-')[1]}-400 hover:bg-${currentInfo.color.split('-')[1]}-500/10` : 'border-blue-500/50 text-blue-400 hover:bg-blue-500/10'}`}
              >
                Generate Practice Quiz
              </button>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <footer className="glass rounded-3xl p-2 sm:p-3 flex items-center gap-2 md:gap-4 mb-2 md:mb-0 border-sky-400/20 shrink-0">
          <button
            onClick={toggleListening}
            className={`w-10 h-10 sm:w-12 sm:h-12 flex-shrink-0 rounded-2xl flex items-center justify-center transition-all
              ${isListening 
                ? 'bg-red-500/20 text-red-400 neon-glow animate-pulse' 
                : 'bg-sky-500/20 text-sky-400 hover:bg-sky-500 hover:text-white'
              }
            `}
            title={isListening ? "Stop listening" : "Start speaking"}
          >
            {isListening ? <MicOff className="w-5 h-5 sm:w-6 sm:h-6" /> : <Mic className="w-5 h-5 sm:w-6 sm:h-6" />}
          </button>
          
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Tell Blue Shark what you need...`}
            className="flex-1 bg-white/5 rounded-2xl px-4 sm:px-6 py-2.5 sm:py-3.5 text-slate-200 text-sm focus:outline-none focus:ring-1 focus:ring-sky-500/50 resize-none overflow-hidden"
            rows={1}
            style={{ 
              minHeight: '44px',
            }}
            onInput={(e) => {
              const target = e.target as HTMLTextAreaElement;
              target.style.height = 'auto';
              target.style.height = `${Math.min(target.scrollHeight, 128)}px`;
            }}
          />
          
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="px-4 sm:px-8 py-2.5 sm:py-3 bg-sky-600 rounded-2xl text-white font-bold text-xs sm:text-sm neon-glow hover:bg-sky-500 transition-colors disabled:opacity-50 disabled:shadow-none flex-shrink-0"
          >
            SEND
          </button>
        </footer>

      </main>
    </div>
  );
}
