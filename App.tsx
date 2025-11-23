import React, { useState, useEffect, useRef } from 'react';
import { Language, DictionaryEntry, ViewState, ChatMessage } from './types';
import { LANGUAGES, PLACEHOLDER_IMAGE } from './constants';
import * as GeminiService from './services/geminiService';
import { AudioButton } from './components/AudioButton';

export default function App() {
  // State
  const [nativeLang, setNativeLang] = useState<Language | null>(null);
  const [targetLang, setTargetLang] = useState<Language | null>(null);
  const [currentView, setCurrentView] = useState<ViewState>('SETUP');
  
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [currentEntry, setCurrentEntry] = useState<DictionaryEntry | null>(null);
  
  // Notebook / Persistence
  const [savedItems, setSavedItems] = useState<DictionaryEntry[]>(() => {
    const saved = localStorage.getItem('lingopop_notebook');
    return saved ? JSON.parse(saved) : [];
  });

  // Chat
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatting, setIsChatting] = useState(false);
  const [chatInput, setChatInput] = useState('');

  // Story & Flashcards
  const [story, setStory] = useState<string | null>(null);
  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem('lingopop_notebook', JSON.stringify(savedItems));
  }, [savedItems]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Handlers
  const handleSearch = async () => {
    if (!query.trim() || !nativeLang || !targetLang) return;
    setIsSearching(true);
    setChatMessages([]);
    setCurrentEntry(null);
    setCurrentView('SEARCH');

    try {
      // 1. Text Analysis
      const partialEntry = await GeminiService.generateDictionaryEntry(query, targetLang, nativeLang);
      
      // Temporary entry to show text while loading media
      const tempEntry: DictionaryEntry = {
          ...partialEntry as DictionaryEntry,
          imageUrl: undefined,
          audioBase64: undefined
      };
      setCurrentEntry(tempEntry);

      // 2. Parallel Load: Image & Audio
      const [imgUrl, audioData] = await Promise.all([
          GeminiService.generateImageForWord(tempEntry.word, tempEntry.definition),
          GeminiService.generateSpeech(tempEntry.word)
      ]);

      setCurrentEntry(prev => prev ? { ...prev, imageUrl: imgUrl, audioBase64: audioData } : null);

    } catch (error) {
      console.error(error);
      alert("Oops! Something went wrong finding that word.");
    } finally {
      setIsSearching(false);
    }
  };

  const handleSave = () => {
    if (currentEntry && !savedItems.find(i => i.id === currentEntry.id)) {
      setSavedItems([currentEntry, ...savedItems]);
    }
  };

  const handleChatSend = async () => {
    if (!chatInput.trim() || !currentEntry) return;
    
    const newUserMsg: ChatMessage = { role: 'user', text: chatInput };
    setChatMessages(prev => [...prev, newUserMsg]);
    setChatInput('');
    setIsChatting(true);

    try {
        const historyForApi = chatMessages.map(m => ({ role: m.role, parts: [{ text: m.text }] }));
        const responseText = await GeminiService.chatWithAi(historyForApi, newUserMsg.text, currentEntry.word);
        
        setChatMessages(prev => [...prev, { role: 'model', text: responseText || "I couldn't think of a response." }]);
    } catch (e) {
        console.error(e);
    } finally {
        setIsChatting(false);
    }
  };

  const handleGenerateStory = async () => {
    if (savedItems.length === 0 || !targetLang || !nativeLang) return;
    setIsGeneratingStory(true);
    try {
      const words = savedItems.slice(0, 5).map(i => i.word); // Limit to top 5 for simplicity
      const storyText = await GeminiService.generateStory(words, targetLang, nativeLang);
      setStory(storyText);
    } catch (e) {
      console.error(e);
    } finally {
      setIsGeneratingStory(false);
    }
  };

  // Views
  if (currentView === 'SETUP') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full space-y-6">
          <div className="text-center">
            <h1 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-pink-600 mb-2">LingoPop!</h1>
            <p className="text-slate-500">Choose your language journey</p>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">I speak...</label>
              <select 
                className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-indigo-500 outline-none"
                onChange={(e) => setNativeLang(e.target.value as Language)}
                value={nativeLang || ''}
              >
                <option value="" disabled>Select Native Language</option>
                {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            
            <div className="flex justify-center text-slate-300">
               <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
               </svg>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">I want to learn...</label>
              <select 
                className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-pink-500 outline-none"
                onChange={(e) => setTargetLang(e.target.value as Language)}
                value={targetLang || ''}
              >
                <option value="" disabled>Select Target Language</option>
                {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
          </div>

          <button 
            disabled={!nativeLang || !targetLang}
            onClick={() => setCurrentView('SEARCH')}
            className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold text-lg shadow-lg shadow-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed transform transition active:scale-95"
          >
            Start Adventure 🚀
          </button>
        </div>
      </div>
    );
  }

  // Shared Layout for main app
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pb-20">
      
      {/* Sticky Header & Search */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200 p-4 shadow-sm">
        <div className="max-w-2xl mx-auto flex gap-2">
            <button onClick={() => setCurrentView('SEARCH')} className="font-bold text-indigo-600 italic text-xl mr-2">LP!</button>
          <input 
            type="text" 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder={`Type in ${targetLang} or ${nativeLang}...`}
            className="flex-1 bg-slate-100 rounded-full px-5 py-3 outline-none focus:ring-2 focus:ring-indigo-400 transition-all"
          />
          <button 
            onClick={handleSearch}
            disabled={isSearching}
            className="bg-indigo-600 text-white p-3 rounded-full shadow-md hover:bg-indigo-700 transition-colors disabled:opacity-70"
          >
            {isSearching ? <div className="animate-spin h-6 w-6 border-2 border-white border-t-transparent rounded-full" /> : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
            )}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-2xl mx-auto w-full p-4 overflow-x-hidden">
        
        {/* Search View */}
        {currentView === 'SEARCH' && (
          <div className="space-y-6">
            {!currentEntry && !isSearching && (
              <div className="text-center py-20 opacity-50">
                 <p className="text-xl">Search for anything to begin!</p>
                 <p className="text-sm mt-2">Words, phrases, or sentences.</p>
              </div>
            )}

            {currentEntry && (
              <div className="animate-fade-in-up space-y-6">
                {/* Hero Card */}
                <div className="bg-white rounded-3xl p-6 shadow-xl border border-indigo-50 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                     <svg className="w-32 h-32" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-6">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h2 className="text-4xl font-black text-indigo-900 tracking-tight">{currentEntry.word}</h2>
                        <AudioButton text={currentEntry.word} initialBase64={currentEntry.audioBase64} />
                      </div>
                      <p className="text-xl text-slate-600 font-medium mb-4">{currentEntry.definition}</p>
                      
                      {/* Friend Note */}
                      <div className="bg-yellow-50 rounded-2xl p-4 border border-yellow-100 mb-4">
                        <div className="flex items-center gap-2 mb-2">
                           <span className="text-2xl">💡</span>
                           <h3 className="font-bold text-yellow-800">Friend Note</h3>
                        </div>
                        <p className="text-yellow-900 text-sm leading-relaxed font-medium">
                            {currentEntry.usageNote}
                        </p>
                      </div>
                    </div>

                    <div className="w-full sm:w-40 shrink-0">
                        {currentEntry.imageUrl ? (
                             <img src={currentEntry.imageUrl} alt={currentEntry.word} className="w-full h-40 object-cover rounded-2xl shadow-md bg-slate-100" />
                        ) : (
                            <div className="w-full h-40 bg-slate-100 rounded-2xl flex items-center justify-center animate-pulse">
                                <span className="text-slate-400 text-xs">Generating Visual...</span>
                            </div>
                        )}
                    </div>
                  </div>

                  <div className="mt-6 flex gap-3">
                     <button 
                       onClick={handleSave}
                       className={`flex-1 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${savedItems.find(i => i.id === currentEntry.id) ? 'bg-green-100 text-green-700' : 'bg-indigo-600 text-white shadow-lg hover:shadow-indigo-200'}`}
                     >
                       {savedItems.find(i => i.id === currentEntry.id) ? (
                         <><span>Saved</span><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg></>
                       ) : (
                         <><span>Save to Notebook</span><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg></>
                       )}
                     </button>
                  </div>
                </div>

                {/* Examples */}
                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-slate-400 uppercase tracking-wider text-xs ml-2">Real World Usage</h3>
                  {currentEntry.examples.map((ex, idx) => (
                    <div key={idx} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-start gap-3">
                      <AudioButton text={ex.target} />
                      <div>
                        <p className="text-lg text-indigo-900 font-medium">{ex.target}</p>
                        <p className="text-slate-500">{ex.native}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Chat Section */}
                <div className="bg-white rounded-3xl p-6 shadow-lg border border-slate-100 mt-8">
                   <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                     <span className="text-2xl">💬</span> Ask AI about "{currentEntry.word}"
                   </h3>
                   <div className="max-h-60 overflow-y-auto space-y-3 mb-4 pr-2">
                      {chatMessages.map((msg, i) => (
                          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                              <div className={`max-w-[85%] rounded-2xl p-3 text-sm ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-slate-100 text-slate-800 rounded-tl-none'}`}>
                                  {msg.text}
                              </div>
                          </div>
                      ))}
                      <div ref={chatEndRef} />
                   </div>
                   <div className="flex gap-2">
                      <input 
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-indigo-500"
                        placeholder="Eg: Is this formal? Can I use it with my boss?"
                        value={chatInput}
                        onChange={e => setChatInput(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleChatSend()}
                      />
                      <button 
                        onClick={handleChatSend}
                        disabled={isChatting}
                        className="bg-slate-800 text-white rounded-xl px-4 py-2 disabled:opacity-50"
                      >
                        Send
                      </button>
                   </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Notebook View */}
        {currentView === 'NOTEBOOK' && (
          <div className="space-y-6">
             <div className="flex justify-between items-end">
                <h2 className="text-3xl font-black text-indigo-900">My Notebook</h2>
                <span className="text-slate-400 font-bold">{savedItems.length} items</span>
             </div>

             {/* Story Generator */}
             <div className="bg-gradient-to-r from-pink-500 to-rose-500 rounded-3xl p-6 text-white shadow-lg relative overflow-hidden">
                <div className="absolute -right-6 -top-6 bg-white/10 w-32 h-32 rounded-full blur-2xl"></div>
                <h3 className="font-bold text-xl mb-2 relative z-10">Magic Story Maker ✨</h3>
                <p className="text-pink-100 text-sm mb-4 relative z-10">We'll weave your saved words into a silly story to help you remember.</p>
                {story ? (
                    <div className="bg-white/10 rounded-xl p-4 backdrop-blur-sm text-sm leading-relaxed animate-fade-in relative z-10">
                        {story}
                        <button onClick={() => setStory(null)} className="block mt-2 text-xs font-bold underline opacity-80">Clear</button>
                    </div>
                ) : (
                    <button 
                        onClick={handleGenerateStory}
                        disabled={isGeneratingStory || savedItems.length === 0}
                        className="bg-white text-pink-600 px-6 py-2 rounded-full font-bold text-sm shadow-md hover:bg-pink-50 transition active:scale-95 disabled:opacity-50 relative z-10"
                    >
                        {isGeneratingStory ? 'Writing...' : 'Generate Story'}
                    </button>
                )}
             </div>

             <div className="grid gap-4">
                {savedItems.length === 0 ? (
                    <div className="text-center py-10 text-slate-400">Nothing saved yet. Go search!</div>
                ) : (
                    savedItems.map((item) => (
                        <div key={item.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex justify-between items-center group">
                            <div onClick={() => { setCurrentEntry(item); setCurrentView('SEARCH'); }} className="cursor-pointer">
                                <h4 className="font-bold text-lg text-slate-800 group-hover:text-indigo-600 transition-colors">{item.word}</h4>
                                <p className="text-slate-500 text-sm truncate max-w-[200px]">{item.definition}</p>
                            </div>
                            <div className="flex gap-2">
                                <AudioButton text={item.word} initialBase64={item.audioBase64} className="bg-slate-100 text-slate-600 hover:bg-indigo-100 hover:text-indigo-600" />
                                <button onClick={(e) => { e.stopPropagation(); setSavedItems(savedItems.filter(i => i.id !== item.id))}} className="p-2 text-red-300 hover:text-red-500">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                </button>
                            </div>
                        </div>
                    ))
                )}
             </div>
          </div>
        )}

        {/* Flashcards View */}
        {currentView === 'FLASHCARDS' && (
             <div className="h-[70vh] flex flex-col items-center justify-center">
                 <h2 className="text-2xl font-bold text-slate-800 mb-6">Study Mode</h2>
                 {savedItems.length === 0 ? (
                     <p className="text-slate-400">Save words to start studying!</p>
                 ) : (
                     <FlashcardDeck items={savedItems} />
                 )}
             </div>
        )}

      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-6 py-3 flex justify-around items-center z-50 pb-safe">
        <NavBtn active={currentView === 'SEARCH'} onClick={() => setCurrentView('SEARCH')} icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>} label="Search" />
        <NavBtn active={currentView === 'NOTEBOOK'} onClick={() => setCurrentView('NOTEBOOK')} icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>} label="Notebook" />
        <NavBtn active={currentView === 'FLASHCARDS'} onClick={() => setCurrentView('FLASHCARDS')} icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>} label="Study" />
      </nav>
    </div>
  );
}

// Subcomponents

const NavBtn = ({ active, onClick, icon, label }: any) => (
    <button onClick={onClick} className={`flex flex-col items-center gap-1 transition-colors ${active ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}>
        {icon}
        <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
    </button>
);

const FlashcardDeck = ({ items }: { items: DictionaryEntry[] }) => {
    const [index, setIndex] = useState(0);
    const [flipped, setFlipped] = useState(false);
    const current = items[index];

    const next = (e: any) => { e.stopPropagation(); setFlipped(false); setTimeout(() => setIndex((index + 1) % items.length), 200); };
    
    return (
        <div className="relative w-full max-w-sm aspect-[3/4] perspective-1000 cursor-pointer group" onClick={() => setFlipped(!flipped)}>
            <div className={`relative w-full h-full text-center transition-transform duration-500 transform-style-3d shadow-2xl rounded-3xl ${flipped ? 'rotate-y-180' : ''}`}>
                
                {/* Front */}
                <div className="absolute w-full h-full backface-hidden bg-white rounded-3xl p-8 flex flex-col items-center justify-between border-2 border-indigo-50">
                    <div className="w-full flex justify-between text-slate-300 text-xs font-bold uppercase">
                        <span>LingoPop Flashcard</span>
                        <span>{index + 1} / {items.length}</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center justify-center gap-6">
                        {current.imageUrl ? (
                             <img src={current.imageUrl} className="w-48 h-48 object-cover rounded-full shadow-lg border-4 border-indigo-50" />
                        ) : (
                            <div className="w-48 h-48 bg-indigo-50 rounded-full flex items-center justify-center text-4xl">?</div>
                        )}
                        <h2 className="text-4xl font-black text-indigo-900">{current.word}</h2>
                    </div>
                    <p className="text-slate-400 text-sm animate-pulse">Tap to flip</p>
                </div>

                {/* Back */}
                <div className="absolute w-full h-full backface-hidden bg-gradient-to-br from-indigo-600 to-purple-700 text-white rounded-3xl p-8 flex flex-col rotate-y-180 shadow-2xl">
                     <div className="flex-1 flex flex-col justify-center items-center text-center space-y-6">
                        <div>
                            <p className="text-indigo-200 text-xs font-bold uppercase mb-2">Definition</p>
                            <p className="text-xl font-medium">{current.definition}</p>
                        </div>
                        <div className="w-full h-px bg-white/20"></div>
                        <div>
                            <p className="text-indigo-200 text-xs font-bold uppercase mb-2">Example</p>
                            <p className="text-lg italic opacity-90">"{current.examples[0].target}"</p>
                            <p className="text-sm opacity-70 mt-1">{current.examples[0].native}</p>
                        </div>
                     </div>
                     <button 
                        onClick={next}
                        className="mt-4 bg-white text-indigo-900 py-3 rounded-xl font-bold hover:bg-indigo-50 active:scale-95 transition-transform"
                     >
                        Next Card
                     </button>
                </div>
            </div>
        </div>
    )
}
