import React, { useState } from 'react';
import { Bot, Code, Sparkles, LayoutTemplate, Palette, Cpu, FileText, CheckCircle, RefreshCw } from 'lucide-react';
import GeneratedView from './GeneratedView';
import ReactMarkdown from 'react-markdown';

export default function App() {
  const [step, setStep] = useState(1);
  const [projectFiles, setProjectFiles] = useState(null);
  const [error, setError] = useState(null);
  
  // Plan states
  const [currentPlan, setCurrentPlan] = useState("");
  const [feedback, setFeedback] = useState("");
  
  const [formData, setFormData] = useState({
    theme: '',
    features: '',
    customPrompt: ''
  });

  const wordCount = formData.customPrompt.trim().split(/\s+/).filter(word => word.length > 0).length;
  const isOverLimit = wordCount > 600;

  // Step 1 -> Step 3 (Get Plan)
  const handleGeneratePlan = async () => {
    if (isOverLimit || !formData.customPrompt.trim()) return;
    setStep(2); // Loading plan screen
    setError(null);
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";
      const res = await fetch(`${API_BASE_URL}/plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          prompt: formData,
          previous_plan: currentPlan ? currentPlan : null,
          feedback: feedback ? feedback : null
        })
      });
      const data = await res.json();
      
      if (data.error) throw new Error(data.error);
      
      setCurrentPlan(data.plan);
      setFeedback(""); // Reset feedback
      setStep(3); // Review Plan screen
    } catch (e) {
      console.error(e);
      setError(e.message);
      setStep(1); // Go back to form on error
    }
  };

  // Step 3 -> Step 5 (Generate Code from Plan)
  const handleApprovePlan = async () => {
    setStep(4); // Loading code screen
    setError(null);
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";
      const res = await fetch(`${API_BASE_URL}/code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: currentPlan })
      });
      const data = await res.json();
      
      if (data.error) throw new Error(data.error);
      
      setProjectFiles(data);
      setStep(5); // Render screen
    } catch (e) {
      console.error(e);
      setError(e.message);
      setStep(3); // Go back to plan review on error
    }
  };

  // Step 5: Full screen generated view
  if (step === 5 && projectFiles) {
    return (
      <GeneratedView 
        projectFiles={projectFiles} 
        setProjectFiles={setProjectFiles}
        plan={currentPlan}
        onBack={() => setStep(1)} 
      />
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white font-sans p-4 py-12 relative overflow-hidden">
      
      {step === 1 && (
        <div className="w-full max-w-4xl relative z-10 flex flex-col md:flex-row gap-8 items-center">
          <div className="w-full md:w-1/3 space-y-6">
            <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg">
              <Bot size={32} className="text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold tracking-tight mb-3">
                Web <span className="text-blue-500">Genie</span>
              </h1>
              <p className="text-slate-400 leading-relaxed">
                Your AI-powered web architect. Describe your vision, and we will compile, style, and launch your application in seconds.
              </p>
            </div>
          </div>

          <div className="w-full md:w-2/3 bg-slate-900 border border-slate-800 shadow-2xl rounded-3xl p-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
            {error && (
              <div className="mb-6 p-4 bg-red-950 border border-red-900 text-red-400 rounded-xl text-sm">
                <strong className="block mb-1">Generation Failed</strong>
                {error}
              </div>
            )}

            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="group">
                  <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                    <Palette size={14} /> Aesthetic Theme
                  </label>
                  <input 
                    type="text"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-5 py-4 text-white placeholder:text-slate-600 focus:bg-slate-950 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                    placeholder="e.g. Dark Minimalist..."
                    value={formData.theme}
                    onChange={e => setFormData({...formData, theme: e.target.value})}
                  />
                </div>

                <div className="group">
                  <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                    <Cpu size={14} /> Core Features
                  </label>
                  <input 
                    type="text"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-5 py-4 text-white placeholder:text-slate-600 focus:bg-slate-950 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                    placeholder="e.g. Charts, Data Grid..."
                    value={formData.features}
                    onChange={e => setFormData({...formData, features: e.target.value})}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-end mb-3">
                  <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <LayoutTemplate size={14} /> Master Prompt
                  </label>
                  <span className={`text-xs font-medium px-2 py-1 rounded-md ${isOverLimit ? 'bg-red-950 text-red-400' : 'bg-slate-800 text-slate-400'}`}>
                    {wordCount} / 600 words
                  </span>
                </div>
                
                <div className="relative group">
                  <textarea 
                    rows={6}
                    className={`w-full bg-slate-950 border rounded-xl px-5 py-4 text-white placeholder:text-slate-600 outline-none resize-none transition-all ${
                      isOverLimit 
                      ? 'border-red-500 focus:ring-1 focus:ring-red-500' 
                      : 'border-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500'
                    }`}
                    placeholder="Describe your exact vision. e.g., 'Build a dashboard with a sidebar on the left, a large revenue line chart in the center...'"
                    value={formData.customPrompt}
                    onChange={e => setFormData({...formData, customPrompt: e.target.value})}
                  />
                  {isOverLimit && (
                    <p className="absolute -bottom-6 left-0 text-red-400 text-xs animate-pulse">
                      You have exceeded the 600 word limit.
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-6">
                <button 
                  onClick={handleGeneratePlan}
                  disabled={!formData.customPrompt.trim() || isOverLimit}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-xl font-semibold flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  <FileText size={20} />
                  Draft Architecture Plan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="relative z-10 flex flex-col items-center justify-center text-center animate-in fade-in duration-700">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg mb-8 animate-pulse">
            <FileText size={32} className="text-white" />
          </div>
          <h2 className="text-3xl font-bold tracking-tight mb-3">Drafting Architecture Plan</h2>
          <p className="text-slate-400 max-w-md mx-auto text-lg">
            Analyzing requirements and designing the component hierarchy...
          </p>
        </div>
      )}

      {step === 3 && (
        <div className="w-full max-w-5xl relative z-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
          <div className="bg-slate-900 border border-slate-800 shadow-2xl rounded-3xl p-8 flex flex-col md:flex-row gap-8">
            
            {/* Left Side: The Plan */}
            <div className="w-full md:w-2/3 flex flex-col h-[70vh]">
              <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                <FileText size={24} className="text-blue-500" />
                Implementation Plan
              </h2>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 flex-1 overflow-y-auto text-slate-300 text-sm leading-relaxed">
                <ReactMarkdown
                  components={{
                    h1: ({node, ...props}) => <h1 className="text-2xl font-bold text-white mt-6 mb-4" {...props} />,
                    h2: ({node, ...props}) => <h2 className="text-xl font-bold text-white mt-5 mb-3" {...props} />,
                    h3: ({node, ...props}) => <h3 className="text-lg font-semibold text-blue-400 mt-4 mb-2" {...props} />,
                    p: ({node, ...props}) => <p className="mb-4" {...props} />,
                    ul: ({node, ...props}) => <ul className="list-disc pl-5 mb-4 space-y-1" {...props} />,
                    ol: ({node, ...props}) => <ol className="list-decimal pl-5 mb-4 space-y-1" {...props} />,
                    li: ({node, ...props}) => <li className="mb-1" {...props} />,
                    strong: ({node, ...props}) => <strong className="font-semibold text-white" {...props} />,
                    em: ({node, ...props}) => <em className="italic text-slate-400" {...props} />,
                    code: ({node, inline, ...props}) => inline ? <code className="bg-slate-800 px-1.5 py-0.5 rounded text-blue-300 text-xs" {...props} /> : <code className="block bg-slate-900 p-3 rounded-lg overflow-x-auto text-xs my-3 text-blue-300" {...props} />,
                  }}
                >
                  {currentPlan}
                </ReactMarkdown>
              </div>
            </div>

            {/* Right Side: Feedback & Actions */}
            <div className="w-full md:w-1/3 flex flex-col justify-between space-y-6">
              <div>
                <h3 className="text-lg font-bold mb-2">Review & Refine</h3>
                <p className="text-sm text-slate-400 mb-6">
                  Review the plan generated by the AI. If anything is missing or incorrect, provide feedback below to regenerate the plan.
                </p>

                {error && (
                  <div className="mb-4 p-3 bg-red-950 border border-red-900 text-red-400 rounded-lg text-sm">
                    {error}
                  </div>
                )}

                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Suggestions / Changes
                </label>
                <textarea 
                  rows={4}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white placeholder:text-slate-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all resize-none mb-4"
                  placeholder="e.g. Add a dark mode toggle to the navbar..."
                  value={feedback}
                  onChange={e => setFeedback(e.target.value)}
                />
                
                <button 
                  onClick={handleGeneratePlan}
                  disabled={!feedback.trim()}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-white px-6 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-50 transition-all border border-slate-700"
                >
                  <RefreshCw size={18} />
                  Update Plan
                </button>
              </div>

              <div className="pt-6 border-t border-slate-800">
                <button 
                  onClick={handleApprovePlan}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white px-6 py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-600/20"
                >
                  <CheckCircle size={20} />
                  Approve & Build Code
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="relative z-10 flex flex-col items-center justify-center text-center animate-in fade-in duration-700">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg mb-8 animate-pulse">
            <Code size={32} className="text-white" />
          </div>
          <h2 className="text-3xl font-bold tracking-tight mb-3">Writing React Code</h2>
          <p className="text-slate-400 max-w-md mx-auto text-lg">
            Synthesizing components, applying styles, and running the virtual compiler...
          </p>
        </div>
      )}
    </div>
  );
}
