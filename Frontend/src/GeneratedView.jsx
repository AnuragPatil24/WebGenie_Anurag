import React, { useState } from 'react';
import { ArrowLeft, Sparkles, Loader2, ExternalLink } from 'lucide-react';

export default function GeneratedView({ projectFiles, setProjectFiles, plan, onBack }) {
  const [refinePrompt, setRefinePrompt] = useState("");
  const [isRefining, setIsRefining] = useState(false);
  const [error, setError] = useState(null);

  const serverUrl = projectFiles?.url;
  const filesDict = projectFiles?.files || {};

  const handleRefine = async () => {
    if (!refinePrompt.trim()) return;
    setIsRefining(true);
    setError(null);
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";
      const res = await fetch(`${API_BASE_URL}/refine`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: plan,
          refine_prompt: refinePrompt,
          files_dict: filesDict
        })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      
      setProjectFiles(data);
      setRefinePrompt("");
    } catch (e) {
      setError(e.message);
    } finally {
      setIsRefining(false);
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 flex flex-col">
      {/* Floating Header */}
      <div className="absolute top-6 left-6 z-50 flex gap-4 items-center">
        <button onClick={onBack} className="bg-slate-900/90 backdrop-blur text-white px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 hover:bg-slate-800 transition shadow-lg border border-slate-700">
          <ArrowLeft size={16} /> Exit to Menu
        </button>
        {serverUrl && (
          <a href={serverUrl} target="_blank" rel="noreferrer" className="bg-blue-600/90 backdrop-blur text-white px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 hover:bg-blue-500 transition shadow-lg shadow-blue-500/20 border border-blue-500">
            Open in New Tab <ExternalLink size={16} />
          </a>
        )}
      </div>

      {/* Dynamic Render Canvas (Iframe) */}
      <div className="flex-1 w-full h-full bg-white mt-20 rounded-t-3xl overflow-hidden relative shadow-[0_-10px_40px_rgba(0,0,0,0.3)]">
        {error ? (
          <div className="p-10 text-red-500 bg-red-50 font-mono text-sm h-full flex flex-col items-center justify-center text-center">
            <h1 className="text-2xl font-bold mb-4">Refinement Failed</h1>
            <pre className="max-w-3xl whitespace-pre-wrap">{error}</pre>
          </div>
        ) : serverUrl ? (
          <iframe 
            src={serverUrl} 
            className="w-full h-full border-none"
            title="Generated App"
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 bg-slate-50 gap-4">
            <Loader2 size={32} className="animate-spin text-blue-500" />
            <span className="font-medium text-slate-500">Waiting for Vite Dev Server...</span>
          </div>
        )}
      </div>

      {/* Floating Refinement Bar */}
      <div className="absolute bottom-10 left-1/2 -translate-x-[50%] z-50 w-full max-w-3xl">
        <div className="bg-slate-900/95 backdrop-blur-xl border border-slate-700 shadow-2xl rounded-2xl p-3 flex gap-3 items-center">
          <input 
            className="flex-1 bg-transparent border-none text-white px-4 focus:ring-0 outline-none placeholder:text-slate-400"
            placeholder="Refine this design... (e.g., 'Make the header dark mode')"
            value={refinePrompt}
            onChange={e => setRefinePrompt(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !isRefining && handleRefine()}
            disabled={isRefining}
          />
          <button 
            onClick={handleRefine}
            disabled={isRefining}
            className="bg-blue-600 hover:bg-blue-500 text-white p-3 rounded-xl transition flex items-center justify-center min-w-[50px] disabled:opacity-50"
          >
            {isRefining ? <Loader2 size={20} className="animate-spin" /> : <Sparkles size={20} />}
          </button>
        </div>
      </div>
    </div>
  );
}
