
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GoogleGenAI } from "@google/genai";
import { VideoGenerationState, AspectRatio, ImagePreview } from './types';

const App: React.FC = () => {
  const [apiKeySelected, setApiKeySelected] = useState<boolean>(false);
  const [image, setImage] = useState<ImagePreview | null>(null);
  const [prompt, setPrompt] = useState<string>("La donna deve comporre il bouquet di fiori, partendo dalla selezione dei fiori che ha sul tavolo. Il video deve essere molto naturale e fluido.");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(AspectRatio.LANDSCAPE);
  const [genState, setGenState] = useState<VideoGenerationState>({
    isGenerating: false,
    status: '',
    error: null,
    videoUrl: null,
    operationId: null,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check for API key on mount
  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        setApiKeySelected(hasKey);
      }
    };
    checkKey();
  }, []);

  const handleOpenKeyDialog = async () => {
    if (window.aistudio) {
      await window.aistudio.openSelectKey();
      // Assume success as per guidelines to avoid race conditions
      setApiKeySelected(true);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const previewUrl = URL.createObjectURL(file);
      setImage({ file, previewUrl });
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64String = (reader.result as string).split(',')[1];
        resolve(base64String);
      };
      reader.onerror = (error) => reject(error);
    });
  };

  const generateVideo = async () => {
    if (!image) return;
    
    setGenState(prev => ({ ...prev, isGenerating: true, status: 'Initializing generation...', error: null, videoUrl: null }));

    try {
      // Create instance right before making the generation call
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const base64Image = await fileToBase64(image.file);

      setGenState(prev => ({ ...prev, status: 'Starting Veo operation...' }));
      
      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: prompt,
        image: {
          imageBytes: base64Image,
          mimeType: image.file.type,
        },
        config: {
          numberOfVideos: 1,
          resolution: '720p',
          aspectRatio: aspectRatio
        }
      });

      setGenState(prev => ({ ...prev, status: 'Generation in progress... This may take a few minutes.' }));

      // Polling
      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        try {
          // Re-instantiate before polling to ensure latest key is used if session refreshed
          const pollAi = new GoogleGenAI({ apiKey: process.env.API_KEY });
          operation = await pollAi.operations.getVideosOperation({ operation: operation });
          setGenState(prev => ({ ...prev, status: 'Still working on your masterpiece...' }));
        } catch (e: any) {
          if (e.message?.includes("Requested entity was not found")) {
            setApiKeySelected(false);
            throw new Error("API Key session expired or invalid. Please re-select your API key.");
          }
          throw e;
        }
      }

      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (downloadLink) {
        setGenState(prev => ({ ...prev, status: 'Finalizing video download...' }));
        // Ensure API key is appended for fetching the binary content
        const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
        const blob = await response.blob();
        const videoUrl = URL.createObjectURL(blob);
        setGenState(prev => ({ ...prev, isGenerating: false, status: 'Done!', videoUrl }));
      } else {
        throw new Error("Failed to get download link from Veo.");
      }

    } catch (error: any) {
      console.error("Video generation error:", error);
      setGenState(prev => ({ ...prev, isGenerating: false, error: error.message || 'An unexpected error occurred.', status: '' }));
    }
  };

  if (!apiKeySelected) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center space-y-6">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full border border-stone-200">
          <h1 className="text-3xl font-serif text-stone-800 mb-4">HelloFlora Studio</h1>
          <p className="text-stone-600 mb-6">
            To use high-quality video generation, you must select a paid API key from a project with billing enabled.
          </p>
          <a 
            href="https://ai.google.dev/gemini-api/docs/billing" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-amber-700 hover:text-amber-800 underline block mb-8 text-sm"
          >
            Learn about Gemini API billing
          </a>
          <button
            onClick={handleOpenKeyDialog}
            className="w-full bg-stone-900 text-stone-50 py-3 px-6 rounded-lg font-medium hover:bg-stone-800 transition-colors shadow-lg"
          >
            Select API Key
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <header className="mb-12 text-center">
        <h1 className="text-4xl font-serif text-stone-800 mb-2">HelloFlora Studio Animator</h1>
        <p className="text-stone-500 italic">Transform still arrangements into natural cinematic moments.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Input Section */}
        <section className="space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-stone-200">
            <h2 className="text-lg font-medium text-stone-700 mb-4 flex items-center">
              <span className="w-8 h-8 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center mr-2 text-sm">1</span>
              Upload Reference Image
            </h2>
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer border-2 border-dashed border-stone-200 rounded-xl p-8 text-center hover:border-amber-300 transition-colors bg-stone-50 group"
            >
              {image ? (
                <div className="relative aspect-square">
                  <img src={image.previewUrl} alt="Preview" className="w-full h-full object-cover rounded-lg shadow-sm" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-lg">
                    <span className="text-white text-sm font-medium">Change Photo</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <svg className="mx-auto h-12 w-12 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p className="text-stone-500">Click to select a photo</p>
                </div>
              )}
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                className="hidden" 
                accept="image/*"
              />
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-stone-200">
            <h2 className="text-lg font-medium text-stone-700 mb-4 flex items-center">
              <span className="w-8 h-8 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center mr-2 text-sm">2</span>
              Animation Details
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stone-600 mb-1">Animation Prompt</label>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="w-full p-3 rounded-lg border border-stone-200 focus:ring-2 focus:ring-amber-200 focus:border-amber-400 outline-none transition-all h-32 text-sm"
                  placeholder="Describe the movement..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stone-600 mb-1">Aspect Ratio</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setAspectRatio(AspectRatio.LANDSCAPE)}
                    className={`py-2 px-4 rounded-lg text-sm font-medium transition-colors ${aspectRatio === AspectRatio.LANDSCAPE ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-stone-100 text-stone-600'}`}
                  >
                    Landscape (16:9)
                  </button>
                  <button
                    onClick={() => setAspectRatio(AspectRatio.PORTRAIT)}
                    className={`py-2 px-4 rounded-lg text-sm font-medium transition-colors ${aspectRatio === AspectRatio.PORTRAIT ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-stone-100 text-stone-600'}`}
                  >
                    Portrait (9:16)
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={generateVideo}
            disabled={!image || genState.isGenerating}
            className={`w-full py-4 rounded-2xl font-semibold shadow-lg transition-all ${!image || genState.isGenerating ? 'bg-stone-200 text-stone-400 cursor-not-allowed' : 'bg-amber-600 text-white hover:bg-amber-700 active:transform active:scale-[0.98]'}`}
          >
            {genState.isGenerating ? 'Generating Video...' : 'Animate Scene'}
          </button>
        </section>

        {/* Output Section */}
        <section className="space-y-6">
          <div className="bg-stone-100 rounded-2xl border border-stone-200 aspect-video relative flex flex-col items-center justify-center overflow-hidden">
            {genState.videoUrl ? (
              <video 
                src={genState.videoUrl} 
                controls 
                autoPlay 
                loop 
                className="w-full h-full object-cover"
              />
            ) : genState.isGenerating ? (
              <div className="text-center px-8">
                <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-6"></div>
                <p className="text-stone-700 font-medium animate-pulse">{genState.status}</p>
                <p className="text-stone-400 text-xs mt-2">Quality animations take time. This usually takes 1-3 minutes.</p>
              </div>
            ) : genState.error ? (
              <div className="text-center px-8 text-red-500">
                <svg className="w-12 h-12 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <p className="font-medium">Generation Failed</p>
                <p className="text-sm mt-1 opacity-80">{genState.error}</p>
                <button 
                  onClick={() => setApiKeySelected(false)}
                  className="mt-4 text-xs underline text-red-600 hover:text-red-700"
                >
                  Try re-selecting API key
                </button>
              </div>
            ) : (
              <div className="text-center text-stone-400 space-y-2">
                <svg className="w-16 h-16 mx-auto opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p>Output video will appear here</p>
              </div>
            )}
          </div>

          {genState.videoUrl && (
            <div className="flex justify-center">
              <a 
                href={genState.videoUrl} 
                download="animated-flowers.mp4"
                className="bg-stone-900 text-stone-50 py-3 px-8 rounded-full font-medium flex items-center space-x-2 hover:bg-stone-800 transition-colors shadow-md"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                <span>Download Result</span>
              </a>
            </div>
          )}
        </section>
      </div>

      <footer className="mt-24 pt-8 border-t border-stone-200 text-center text-stone-400 text-xs">
        <p>Powered by Google Veo & Gemini 3.1 • Designed for HelloFlora</p>
      </footer>
    </div>
  );
};

export default App;
