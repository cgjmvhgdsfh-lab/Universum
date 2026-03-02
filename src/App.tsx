import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { GoogleGenAI, Type, Modality } from '@google/genai';
import { ArrowLeft, ArrowUp, Send, Bot, User, Loader2, Sparkles, Menu, Plus, Search, MessageSquare, X, ImageIcon, Copy, Check, Download, Globe, Mic, MicOff, Paperclip, FileText, Image as ImageIcon2, PenTool, Cloud, Clock, Settings, Square, MoreVertical, Edit2, Trash2, Pin, Hexagon, ThumbsUp, ThumbsDown, Volume2, RefreshCw, MoreHorizontal, AlertTriangle, FileDown, Box, LogOut, HelpCircle, CreditCard, ChevronUp, ChevronRight, ChevronDown, ChevronLeft, Radio, Bell, LayoutGrid, Shield, Baby, UserCircle, Play, Camera, MessageCircle, Linkedin, Github, Mail, SquarePen, PanelLeftClose, PanelLeftOpen, Compass, Bug, Keyboard, Monitor, Smartphone, Apple } from 'lucide-react';
import Markdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import remarkMath from 'remark-math';
import { toPng } from 'html-to-image';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

// Speech Recognition Setup
const SpeechRecognition = typeof window !== 'undefined' ? ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) : null;
let recognition: any = null;
try {
  recognition = SpeechRecognition ? new SpeechRecognition() : null;
  if (recognition) {
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'de-DE';
  }
} catch (e) {
  console.warn("Speech recognition initialization failed:", e);
}

const safeGetItem = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
};

const safeSetItem = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch (e) {}
};

const safeRemoveItem = (key: string) => {
  try {
    localStorage.removeItem(key);
  } catch (e) {}
};

const getAiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not defined in the environment.");
  }
  return new GoogleGenAI({ apiKey });
};

const getVeoClient = () => {
  const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("API_KEY or GEMINI_API_KEY is not defined.");
  }
  return new GoogleGenAI({ apiKey });
};

const generateImageDeclaration = {
  name: "generate_image",
  description: "Generates an image based on a detailed prompt. Use this when the user asks to create, draw, or generate an image.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      prompt: {
        type: Type.STRING,
        description: "A detailed description of the image to generate in English.",
      },
    },
    required: ["prompt"],
  },
};

const generateMemeDeclaration = {
  name: "generate_meme",
  description: "Generates a funny meme based on a topic or specific text. It uses high-quality image generation with text overlays.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      topic: { type: Type.STRING, description: "The topic of the meme (e.g., 'coding', 'cats', 'Monday morning')" },
      topText: { type: Type.STRING, description: "Optional text for the top of the meme" },
      bottomText: { type: Type.STRING, description: "Optional text for the bottom of the meme" },
      style: { type: Type.STRING, description: "Optional style (e.g., 'classic', 'modern', 'surreal')" }
    },
    required: ["topic"]
  }
};

const generateDocumentDeclaration = {
  name: "generate_document",
  description: "Generates a highly formatted, professional downloadable document (PDF, Word/Google Docs, Excel/Google Sheets, PowerPoint/Google Slides, Text, HTML, Markdown, CSV). For PowerPoint (pptx), use professional Microsoft-style layouts, backgrounds, and animations. For Excel (xlsx), use multiple sheets and advanced formatting if needed. For PDF and Word, use professional headers, footers, and styling. Do NOT use random placeholder images unless specifically requested.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      type: { type: Type.STRING, enum: ["pdf", "docx", "xlsx", "pptx", "txt", "html", "md", "csv"], description: "The type of document" },
      title: { type: Type.STRING, description: "The title or filename of the document (without extension)" },
      content: { 
        type: Type.STRING, 
        description: "A JSON string containing the structured document content. For 'xlsx': An array of sheet objects: [{\"name\": \"Sheet1\", \"data\": [[\"A1\", \"B1\"], [\"A2\", \"B2\"]], \"styles\": {\"header\": {\"bold\": true, \"fill\": \"E0E0E0\"}}}]. For 'pptx': An array of slide objects: [{\"title\": \"Slide 1\", \"text\": \"Optional text\", \"bullets\": [\"Point 1\", \"Point 2\"], \"table\": [[\"A\", \"B\"], [\"1\", \"2\"]], \"image\": \"url_to_image\", \"backgroundColor\": \"#FFFFFF\", \"backgroundUrl\": \"url_to_professional_background\", \"titleColor\": \"#003366\", \"textColor\": \"#333333\", \"animation\": {\"type\": \"fade\"|\"slide\"|\"zoom\", \"duration\": 1}, \"layout\": \"title_only\"|\"title_and_content\"|\"two_columns\"}]. For 'docx' and 'pdf': An array of content blocks: [{\"type\": \"h1\"|\"h2\"|\"p\"|\"ul\"|\"table\"|\"image\", \"text\": \"...\", \"items\": [\"...\"], \"headers\": [\"H1\", \"H2\"], \"rows\": [[\"V1\", \"V2\"]], \"url\": \"image_url\", \"style\": {\"color\": \"#000000\", \"fontSize\": 12, \"bold\": true}}]. For 'txt', 'html', 'md', 'csv', just provide the raw string content." 
      }
    },
    required: ["type", "title", "content"],
  },
};

const openWebsiteDeclaration = {
  name: "open_website",
  description: "Fetches the text content of a given URL. Use this to read websites.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      url: { type: Type.STRING, description: "The URL to fetch" }
    },
    required: ["url"],
  },
};

const openUrlInBrowserDeclaration = {
  name: "open_url_in_browser",
  description: "Opens a specific URL in a new browser tab. Use this when the user asks to open a website like YouTube.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      url: { type: Type.STRING, description: "The full URL to open" }
    },
    required: ["url"],
  },
};

const displayYoutubeVideosDeclaration = {
  name: "display_youtube_videos",
  description: "Displays embedded YouTube videos in the chat. Use this after finding YouTube videos (e.g., via Google Search) to show them to the user.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      videos: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            videoId: { type: Type.STRING, description: "The YouTube Video ID (e.g., dQw4w9WgXcQ)" },
            title: { type: Type.STRING, description: "The title of the video" }
          },
          required: ["videoId", "title"]
        }
      }
    },
    required: ["videos"],
  },
};

const generateVideoDeclaration = {
  name: "generate_video",
  description: "Generates a high-quality video using Veo model based on a prompt.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      prompt: { type: Type.STRING, description: "Detailed description of the video to generate" },
      aspectRatio: { type: Type.STRING, enum: ["16:9", "9:16"], description: "Aspect ratio of the video" }
    },
    required: ["prompt"]
  }
};

const updateMemoryDeclaration = {
  name: "update_memory",
  description: "Speichert oder löscht dauerhafte Erinnerungen über den Benutzer (z.B. Name, Hobbys, Vorlieben). Nutze dies autonom, wenn der Benutzer etwas Wichtiges über sich erzählt.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      action: { type: Type.STRING, enum: ["add", "remove"], description: "Ob die Erinnerung hinzugefügt oder gelöscht werden soll." },
      fact: { type: Type.STRING, description: "Der Fakt über den Benutzer (z.B. 'Benutzer liebt italienisches Essen')." }
    },
    required: ["action", "fact"],
  },
};

type AttachedFile = {
  file?: File;
  dataUrl?: string;
  textContent?: string;
  mimeType: string;
  name: string;
};

interface ChatInputProps {
  onSendMessage: (text: string, files: AttachedFile[]) => void;
  isLoading: boolean;
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  isNewChat: boolean;
  enterToSend: boolean;
  setEditingAttachmentIndex: (idx: number | null) => void;
  setEditingAttachmentContent: (content: string) => void;
  setIsDrawingMode: (mode: boolean) => void;
  initialInput: string;
  initialAttachments: AttachedFile[];
  onInputReset: () => void;
  isListening: boolean;
  toggleListen: () => void;
  userPlan: 'free' | 'pro' | 'enterprise';
  setIsUpgradeModalOpen: (isOpen: boolean) => void;
}

const ChatInput = React.memo(({ 
  onSendMessage, 
  isLoading, 
  selectedModel, 
  setSelectedModel, 
  isNewChat, 
  enterToSend,
  setEditingAttachmentIndex,
  setEditingAttachmentContent,
  setIsDrawingMode,
  initialInput,
  initialAttachments,
  onInputReset,
  isListening,
  toggleListen,
  userPlan,
  setIsUpgradeModalOpen
}: ChatInputProps) => {
  const [input, setInput] = useState(initialInput);
  const [attachments, setAttachments] = useState<AttachedFile[]>(initialAttachments);
  const [isAttachmentMenuOpen, setIsAttachmentMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialInput !== undefined) {
      setInput(initialInput);
    }
  }, [initialInput]);

  useEffect(() => {
    if (initialAttachments) {
      setAttachments(initialAttachments);
    }
  }, [initialAttachments]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [input]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;
    onSendMessage(input.trim(), attachments);
    setInput('');
    setAttachments([]);
    onInputReset();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && enterToSend) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const processFiles = async (files: File[]) => {
    const newAttachments: AttachedFile[] = [];
    for (const file of files) {
      const reader = new FileReader();
      const promise = new Promise<AttachedFile>((resolve) => {
        reader.onload = (e) => {
          const dataUrl = e.target?.result as string;
          resolve({
            file,
            name: file.name,
            mimeType: file.type,
            dataUrl,
            textContent: file.type.startsWith('text/') || file.name.endsWith('.ts') || file.name.endsWith('.tsx') || file.name.endsWith('.js') || file.name.endsWith('.json') ? atob(dataUrl.split(',')[1]) : undefined
          });
        };
      });
      reader.readAsDataURL(file);
      newAttachments.push(await promise);
    }
    setAttachments(prev => [...prev, ...newAttachments]);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) processFiles(Array.from(e.target.files));
    setIsAttachmentMenuOpen(false);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (e.clipboardData.files.length > 0) {
      e.preventDefault();
      processFiles(Array.from(e.clipboardData.files));
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) processFiles(Array.from(e.dataTransfer.files));
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="w-full relative">
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {attachments.map((att, idx) => (
            <div key={idx} className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl text-sm border border-zinc-200 shadow-sm group">
              {att.mimeType.startsWith('image/') ? <ImageIcon2 size={14} className="text-indigo-500" /> : <FileText size={14} className="text-indigo-500" />}
              <span className="truncate max-w-[150px]">{att.name}</span>
              {att.textContent && (
                <button type="button" onClick={() => { setEditingAttachmentIndex(idx); setEditingAttachmentContent(att.textContent || ''); }} className="text-zinc-400 hover:text-indigo-500 transition-colors opacity-0 group-hover:opacity-100" title="Ansehen / Bearbeiten">
                  <Edit2 size={14} />
                </button>
              )}
              <button type="button" onClick={() => removeAttachment(idx)} className="text-zinc-400 hover:text-red-500 transition-colors">
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="relative">
        <form
          onSubmit={handleSubmit}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative flex items-end gap-2 bg-white rounded-3xl border shadow-sm transition-all overflow-visible ${isDragging ? 'border-indigo-500 bg-indigo-50/50 ring-4 ring-indigo-500/20' : 'border-zinc-200 focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-400/10'}`}
        >
          <div className="relative flex-shrink-0 pb-2 pl-2 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsAttachmentMenuOpen(!isAttachmentMenuOpen)}
              className="p-2.5 rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 transition-colors flex items-center justify-center"
            >
              <Plus size={22} />
            </button>
            <select
              value={selectedModel}
              onChange={(e) => {
                const newModel = e.target.value;
                if (userPlan === 'free' && newModel === '7.0 pro') {
                  setIsUpgradeModalOpen(true);
                  return;
                }
                setSelectedModel(newModel);
              }}
              className="appearance-none bg-zinc-100 hover:bg-zinc-200 border-none rounded-2xl px-3 py-2.5 text-sm font-semibold text-zinc-700 outline-none cursor-pointer transition-colors hidden sm:block"
            >
              <option value="7.0">7.0</option>
              <option value="7.0 pro">7.0 Pro {userPlan === 'free' ? '🔒' : ''}</option>
            </select>
            
            {isAttachmentMenuOpen && (
              <div className={`absolute left-0 mb-2 w-56 bg-white rounded-2xl shadow-xl border border-zinc-100 py-2 z-50 overflow-hidden ${isNewChat ? 'top-full mt-2' : 'bottom-full'}`}>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileUpload} 
                  className="hidden" 
                  multiple 
                />
                <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50 transition-colors text-left">
                  <Paperclip size={16} className="text-zinc-400" />
                  Datei hochladen
                </button>
                <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50 transition-colors text-left">
                  <FileText size={16} className="text-zinc-400" />
                  Inhalt hinzufügen
                </button>
                <button type="button" onClick={() => { setIsDrawingMode(true); setIsAttachmentMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50 transition-colors text-left">
                  <PenTool size={16} className="text-zinc-400" />
                  Skizze zeichnen
                </button>
                <div className="h-px bg-zinc-100 my-1"></div>
                <button type="button" onClick={() => { alert('Google Drive Integration erfordert OAuth-Setup. Bitte wähle eine lokale Datei.'); fileInputRef.current?.click(); }} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50 transition-colors text-left">
                  <Cloud size={16} className="text-blue-500" />
                  Google Drive verbinden
                </button>
                <button type="button" onClick={() => { alert('OneDrive Integration erfordert OAuth-Setup. Bitte wähle eine lokale Datei.'); fileInputRef.current?.click(); }} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50 transition-colors text-left">
                  <Cloud size={16} className="text-sky-500" />
                  OneDrive verbinden
                </button>
              </div>
            )}
          </div>

          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={isDragging ? "Dateien hier ablegen..." : "Schreibe eine Nachricht..."}
            className="w-full max-h-48 min-h-[56px] bg-transparent border-0 focus:ring-0 resize-none py-4 px-2 text-zinc-800 placeholder:text-zinc-400 outline-none"
            rows={1}
            style={{ height: 'auto' }}
          />

          <div className="flex items-center gap-1 pb-2 pr-2">
            <button
              type="button"
              onClick={toggleListen}
              className={`p-2.5 rounded-full transition-all flex items-center justify-center ${isListening ? 'bg-red-50 text-red-600 animate-pulse' : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800'}`}
            >
              {isListening ? <MicOff size={22} /> : <Mic size={22} />}
            </button>
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className={`p-2.5 rounded-full transition-all flex items-center justify-center ${input.trim() && !isLoading ? 'bg-zinc-900 text-white shadow-md hover:bg-black hover:scale-105 active:scale-95' : 'bg-zinc-100 text-zinc-300 cursor-not-allowed'}`}
            >
              {isLoading ? <Loader2 size={22} className="animate-spin" /> : <ArrowUp size={22} strokeWidth={2.5} />}
            </button>
          </div>
        </form>
      </div>
      
      <p className="text-[11px] text-zinc-400 mt-3 text-center font-medium tracking-tight">
        Universum kann Fehler machen. Überprüfe wichtige Informationen.
      </p>
    </div>
  );
});

type Message = {
  id: string;
  role: 'user' | 'model';
  content: string;
  isStreaming?: boolean;
  isGeneratingImage?: boolean;
  isGeneratingDocument?: boolean;
  isFetchingWebsite?: boolean;
  isGeneratingVideo?: boolean;
  images?: string[];
  videos?: string[];
  documents?: { type: string; title: string; url: string }[];
  youtubeVideos?: { videoId: string; title: string }[];
  attachments?: AttachedFile[];
  sources?: { title: string; url: string }[];
  parentId?: string | null;
};

type ChatSession = {
  id: string;
  title: string;
  createdAt: number;
  messages: Message[];
  isPinned?: boolean;
  projectId?: string;
  currentLeafId?: string | null;
};

const getActiveMessages = (chat: ChatSession): Message[] => {
  if (!chat.messages || chat.messages.length === 0) return [];

  const messageMap = new Map(chat.messages.map(m => [m.id, m]));
  const active: Message[] = [];
  const visited = new Set<string>();
  let currId = chat.currentLeafId !== undefined ? chat.currentLeafId : chat.messages[chat.messages.length - 1].id;
  
  while (currId && messageMap.has(currId)) {
    if (visited.has(currId)) {
      console.warn("Circular reference detected in chat messages:", currId);
      break;
    }
    visited.add(currId);
    const msg = messageMap.get(currId)!;
    active.unshift(msg);
    
    if (msg.parentId !== undefined) {
      currId = msg.parentId || null;
    } else {
      // Legacy chat support: parent is the previous message in the array
      const idx = chat.messages.findIndex(m => m.id === currId);
      currId = idx > 0 ? chat.messages[idx - 1].id : null;
    }
  }
  return active;
};

const generateId = () => {
  return typeof crypto !== 'undefined' && crypto.randomUUID 
    ? crypto.randomUUID() 
    : Date.now().toString(36) + Math.random().toString(36).substring(2);
};

const getSiblings = (chat: ChatSession, parentId: string | null | undefined, role: 'user' | 'model', messageId: string): Message[] => {
  if (parentId === undefined) {
    const msg = chat.messages.find(m => m.id === messageId);
    return msg ? [msg] : [];
  }
  const normalizedParentId = parentId || null;
  return chat.messages.filter(m => m.parentId !== undefined && (m.parentId || null) === normalizedParentId && m.role === role);
};

const findLeaf = (chat: ChatSession, startNodeId: string): string => {
  let currId = startNodeId;
  const visited = new Set<string>();
  while (true) {
    if (visited.has(currId)) {
      console.warn("Circular reference detected in findLeaf:", currId);
      return currId;
    }
    visited.add(currId);
    const children = chat.messages.filter(m => m.parentId === currId);
    if (children.length === 0) return currId;
    currId = children[children.length - 1].id;
  }
};

type Project = {
  id: string;
  name: string;
  createdAt: number;
};

export default function App() {
  const [chats, setChats] = useState<ChatSession[]>(() => {
    const saved = safeGetItem('ai_chats');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [];
  });
  const [projects, setProjects] = useState<Project[]>(() => {
    const saved = safeGetItem('ai_projects');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [];
  });
  const [currentChatId, setCurrentChatId] = useState<string | null>(() => {
    return safeGetItem('ai_current_chat_id') || null;
  });
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isProjectsModalOpen, setIsProjectsModalOpen] = useState(false);
  const [isAppsModalOpen, setIsAppsModalOpen] = useState(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const [isDownloadAppsModalOpen, setIsDownloadAppsModalOpen] = useState(false);
  const [isHelpCenterOpen, setIsHelpCenterOpen] = useState(false);
  const [isReleaseNotesOpen, setIsReleaseNotesOpen] = useState(false);
  const [isTermsOpen, setIsTermsOpen] = useState(false);
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl + / : Show Shortcuts
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        setIsShortcutsModalOpen(true);
      }
      // Ctrl + K : Search
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchModalOpen(true);
      }
      // Ctrl + Shift + O : New Chat
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        createNewChat();
      }
      // Ctrl + Shift + S : Toggle Sidebar
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setIsSidebarOpen(prev => !prev);
      }
      // Ctrl + Shift + ; : Copy last code block
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === ';') {
        e.preventDefault();
        // Logic to find and copy last code block would go here
        // For now we just acknowledge the shortcut
      }
      // Ctrl + Shift + Backspace : Delete Chat
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'Backspace') {
        e.preventDefault();
        if (currentChatId) {
          if (confirm('Möchtest du diesen Chat wirklich löschen?')) {
            setChats(prev => prev.filter(c => c.id !== currentChatId));
            setCurrentChatId(null);
          }
        }
      }
      // Shift + Esc : Focus Input
      if (e.shiftKey && e.key === 'Escape') {
        e.preventDefault();
        textareaRef.current?.focus();
      }
      // Ctrl + U : Upload/Attachments
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') {
        e.preventDefault();
        setIsAttachmentMenuOpen(prev => !prev);
      }
      // Ctrl + . : Dev Mode (Placeholder)
      if ((e.ctrlKey || e.metaKey) && e.key === '.') {
        e.preventDefault();
        // Toggle dev mode logic
      }
      // Ctrl + Shift + I : Custom Instructions
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setIsSettingsOpen(true);
        setSettingsTab('general');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentChatId]);
  const [newProjectName, setNewProjectName] = useState('');
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [userHandle, setUserHandle] = useState('cgjmvhgsdfh');
  const [userEmail, setUserEmail] = useState('cgjmvhgdsfh@gmail.com');
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [input, setInput] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [isAttachmentMenuOpen, setIsAttachmentMenuOpen] = useState(false);
  const [attachments, setAttachments] = useState<AttachedFile[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [hasMicPermission, setHasMicPermission] = useState(false);
  const [selectedModel, setSelectedModel] = useState('7.0');
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState('general');
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isHelpSubmenuOpen, setIsHelpSubmenuOpen] = useState(false);
  const [isReportBugModalOpen, setIsReportBugModalOpen] = useState(false);
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [activeDropdown, setActiveDropdown] = useState<{id: string, top: number, right: number} | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editMessageContent, setEditMessageContent] = useState('');
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [activeMessageDropdown, setActiveMessageDropdown] = useState<string | null>(null);
  const [messageRatings, setMessageRatings] = useState<Record<string, 'good' | 'bad'>>({});
  const [autoSubmit, setAutoSubmit] = useState(false);
  const [userPlan, setUserPlan] = useState<'free' | 'pro' | 'enterprise'>(() => (safeGetItem('ai_user_plan') as any) || 'free');
  const [dailyImageCount, setDailyImageCount] = useState(() => {
    const saved = safeGetItem('ai_daily_image_count');
    const date = safeGetItem('ai_daily_image_date');
    const today = new Date().toDateString();
    if (date !== today) return 0;
    return saved ? parseInt(saved) : 0;
  });

  useEffect(() => {
    safeSetItem('ai_user_plan', userPlan);
  }, [userPlan]);

  useEffect(() => {
    safeSetItem('ai_daily_image_count', dailyImageCount.toString());
    safeSetItem('ai_daily_image_date', new Date().toDateString());
  }, [dailyImageCount]);
  
  // Settings State
  const [userName, setUserName] = useState(() => safeGetItem('ai_userName') || 'Benutzer');
  const [theme, setTheme] = useState(() => safeGetItem('ai_theme') || 'System');
  const [language, setLanguage] = useState(() => safeGetItem('ai_language') || 'Deutsch');
  const [enterToSend, setEnterToSend] = useState(() => {
    const saved = safeGetItem('ai_enterToSend');
    return saved !== null ? saved === 'true' : true;
  });
  const [customInstructions, setCustomInstructions] = useState(() => safeGetItem('ai_customInstructions') || '');
  const [nickname, setNickname] = useState(() => safeGetItem('ai_nickname') || '');
  const [job, setJob] = useState(() => safeGetItem('ai_job') || 'Kita-Leiterin');
  const [aboutMe, setAboutMe] = useState(() => safeGetItem('ai_aboutMe') || '');
  const [avatarColor, setAvatarColor] = useState(() => safeGetItem('ai_avatarColor') || 'indigo');
  const [temperature, setTemperature] = useState(() => {
    const saved = safeGetItem('ai_temperature');
    return saved ? parseFloat(saved) : 0.7;
  });
  const [useWebSearch, setUseWebSearch] = useState(() => {
    const saved = safeGetItem('ai_useWebSearch');
    return saved !== null ? saved === 'true' : true;
  });
  const [userMemory, setUserMemory] = useState<string[]>(() => {
    const saved = safeGetItem('ai_user_memory');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [];
  });

  const [accentColor, setAccentColor] = useState(() => safeGetItem('ai_accentColor') || 'Standard');
  const [spokenLanguage, setSpokenLanguage] = useState(() => safeGetItem('ai_spokenLanguage') || 'Automatisch erkennen');
  const [voice, setVoice] = useState(() => safeGetItem('ai_voice') || 'Ember');
  const [voiceDisconnect, setVoiceDisconnect] = useState(() => safeGetItem('ai_voiceDisconnect') === 'true');
  const [memoryEnabled, setMemoryEnabled] = useState(() => safeGetItem('ai_memoryEnabled') !== 'false');
  const [recentChatsEnabled, setRecentChatsEnabled] = useState(() => safeGetItem('ai_recentChatsEnabled') === 'true');
  const [mfaApp, setMfaApp] = useState(() => safeGetItem('ai_mfaApp') === 'true');
  const [mfaSms, setMfaSms] = useState(() => safeGetItem('ai_mfaSms') === 'true');
  const [deviceCode, setDeviceCode] = useState(() => safeGetItem('ai_deviceCode') === 'true');
  const [feedbackEmails, setFeedbackEmails] = useState(() => safeGetItem('ai_feedbackEmails') === 'true');

  useEffect(() => { safeSetItem('ai_accentColor', accentColor); }, [accentColor]);
  useEffect(() => { safeSetItem('ai_spokenLanguage', spokenLanguage); }, [spokenLanguage]);
  useEffect(() => { safeSetItem('ai_voice', voice); }, [voice]);
  useEffect(() => { safeSetItem('ai_voiceDisconnect', String(voiceDisconnect)); }, [voiceDisconnect]);
  useEffect(() => { safeSetItem('ai_memoryEnabled', String(memoryEnabled)); }, [memoryEnabled]);
  useEffect(() => { safeSetItem('ai_recentChatsEnabled', String(recentChatsEnabled)); }, [recentChatsEnabled]);
  useEffect(() => { safeSetItem('ai_mfaApp', String(mfaApp)); }, [mfaApp]);
  useEffect(() => { safeSetItem('ai_mfaSms', String(mfaSms)); }, [mfaSms]);
  useEffect(() => { safeSetItem('ai_deviceCode', String(deviceCode)); }, [deviceCode]);
  useEffect(() => { safeSetItem('ai_feedbackEmails', String(feedbackEmails)); }, [feedbackEmails]);

  useEffect(() => {
    safeSetItem('ai_user_memory', JSON.stringify(userMemory));
  }, [userMemory]);

  useEffect(() => {
    safeSetItem('ai_chats', JSON.stringify(chats));
  }, [chats]);

  useEffect(() => {
    safeSetItem('ai_projects', JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    if (currentChatId) {
      safeSetItem('ai_current_chat_id', currentChatId);
    } else {
      safeRemoveItem('ai_current_chat_id');
    }
  }, [currentChatId]);

  useEffect(() => {
    safeSetItem('ai_userName', userName);
    safeSetItem('ai_theme', theme);
    safeSetItem('ai_language', language);
    safeSetItem('ai_enterToSend', enterToSend.toString());
    safeSetItem('ai_customInstructions', customInstructions);
    safeSetItem('ai_avatarColor', avatarColor);
    safeSetItem('ai_temperature', temperature.toString());
    safeSetItem('ai_useWebSearch', useWebSearch.toString());
  }, [userName, theme, language, enterToSend, customInstructions, avatarColor, temperature, useWebSearch]);

  const createProject = () => {
    setIsCreatingProject(true);
    setNewProjectName('');
  };

  const submitCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (newProjectName && newProjectName.trim()) {
      const newProject: Project = {
        id: generateId(),
        name: newProjectName.trim(),
        createdAt: Date.now()
      };
      setProjects(prev => [newProject, ...prev]);
      setIsCreatingProject(false);
      setNewProjectName('');
      setActiveProjectId(newProject.id);
    }
  };

  const closeProjectsModal = () => {
    setIsProjectsModalOpen(false);
    setTimeout(() => {
      setIsCreatingProject(false);
      setActiveProjectId(null);
    }, 200);
  };

  const createChatInProject = (projectId: string) => {
    const newChat: ChatSession = {
      id: generateId(),
      title: 'Neuer Chat',
      createdAt: Date.now(),
      messages: [],
      projectId: projectId
    };
    setChats(prev => [newChat, ...prev]);
    setCurrentChatId(newChat.id);
    closeProjectsModal();
  };

  const addCurrentChatToProject = (projectId: string) => {
    if (currentChatId) {
      setChats(prev => prev.map(c => c.id === currentChatId ? { ...c, projectId } : c));
    }
  };

  const removeChatFromProject = (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();
    setChats(prev => prev.map(c => c.id === chatId ? { ...c, projectId: undefined } : c));
  };

  const deleteProject = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm('Möchtest du dieses Projekt wirklich löschen?')) {
      setProjects(prev => prev.filter(p => p.id !== id));
    }
  };

  const stopGenerationRef = useRef(false);
  const initializedRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [input]);

  const toggleListen = async () => {
    if (!recognition) {
      alert("Dein Browser unterstützt keine Spracherkennung.");
      return;
    }
    
    if (!hasMicPermission) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(track => track.stop());
        setHasMicPermission(true);
      } catch (err) {
        alert("Mikrofon-Zugriff verweigert. Bitte erlaube den Zugriff in den Browsereinstellungen.");
        return;
      }
    }

    if (isListening) {
      try {
        recognition.stop();
      } catch (e) {
        console.error("Error stopping recognition", e);
      }
      setIsListening(false);
    } else {
      try {
        recognition.start();
        setIsListening(true);
      } catch (e) {
        console.error("Error starting recognition", e);
        // If it's already started, we might get an error. Let's just set the state to true.
        setIsListening(true);
      }
      
      recognition.onresult = (event: any) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          }
        }
        if (finalTranscript) {
          setInput(prev => prev + (prev ? ' ' : '') + finalTranscript);
        }
      };
      
      recognition.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        if (event.error !== 'no-speech') {
          setIsListening(false);
        }
      };
      
      recognition.onend = () => {
        setIsListening(false);
      };
    }
  };

  const [isDragging, setIsDragging] = useState(false);
  const [editingAttachmentIndex, setEditingAttachmentIndex] = useState<number | null>(null);
  const [editingAttachmentContent, setEditingAttachmentContent] = useState('');

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processFiles(Array.from(files));
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    processFiles(Array.from(files));
    setIsAttachmentMenuOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const processFiles = (files: File[]) => {
    files.forEach(file => {
      if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || file.name.endsWith('.docx')) {
        const reader = new FileReader();
        reader.onload = async (event) => {
          if (event.target?.result) {
            try {
              const mammoth = await import('mammoth');
              const arrayBuffer = event.target.result as ArrayBuffer;
              const result = await mammoth.convertToHtml({ arrayBuffer });
              
              setAttachments(prev => [...prev, {
                file,
                textContent: `--- Dokument: ${file.name} (HTML Format mit Bildern) ---\n\n${result.value}`,
                mimeType: 'text/html',
                name: file.name
              }]);
            } catch (err) {
              console.error("Error reading docx", err);
            }
          }
        };
        reader.readAsArrayBuffer(file);
      } else if (file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || file.name.endsWith('.xlsx') || file.name.endsWith('.csv')) {
        const reader = new FileReader();
        reader.onload = async (event) => {
          if (event.target?.result) {
            try {
              const XLSX = await import('xlsx');
              const arrayBuffer = event.target.result as ArrayBuffer;
              const wb = XLSX.read(arrayBuffer, { type: 'array' });
              let textContent = '';
              wb.SheetNames.forEach(sheetName => {
                textContent += `--- Tabelle: ${sheetName} ---\n`;
                const ws = wb.Sheets[sheetName];
                textContent += XLSX.utils.sheet_to_csv(ws) + '\n\n';
              });
              setAttachments(prev => [...prev, {
                file,
                textContent,
                mimeType: 'text/plain',
                name: file.name
              }]);
            } catch (err) {
              console.error("Error reading xlsx/csv", err);
            }
          }
        };
        reader.readAsArrayBuffer(file);
      } else if (file.type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' || file.name.endsWith('.pptx')) {
        const reader = new FileReader();
        reader.onload = async (event) => {
          if (event.target?.result) {
            try {
              const JSZip = (await import('jszip')).default;
              const zip = await JSZip.loadAsync(event.target.result as ArrayBuffer);
              let textContent = `--- Präsentation: ${file.name} ---\n\n`;
              
              const slideFiles = Object.keys(zip.files).filter(name => name.startsWith('ppt/slides/slide') && name.endsWith('.xml'));
              for (const slideFile of slideFiles) {
                const slideXml = await zip.file(slideFile)?.async('text');
                if (slideXml) {
                  const slideNum = slideFile.match(/\d+/)?.[0] || '?';
                  const matches = slideXml.match(/<a:t>([^<]*)<\/a:t>/g);
                  if (matches) {
                    const slideText = matches.map(m => m.replace(/<a:t>|<\/a:t>/g, '')).join(' ');
                    textContent += `[Folie ${slideNum} Text]: ${slideText}\n`;
                  }
                  
                  const bgMatch = slideXml.match(/<p:bg>.*?<a:srgbClr val="([0-9a-fA-F]+)"/);
                  if (bgMatch) {
                    textContent += `[Folie ${slideNum} Hintergrundfarbe]: #${bgMatch[1]}\n`;
                  }

                  const animMatch = slideXml.match(/<p:anim/g);
                  if (animMatch) {
                    textContent += `[Folie ${slideNum} Animationen]: ${animMatch.length} Animation(en) gefunden\n`;
                  }
                }
              }

              const mediaFiles = Object.keys(zip.files).filter(name => name.startsWith('ppt/media/image'));
              for (const mediaFile of mediaFiles) {
                const base64 = await zip.file(mediaFile)?.async('base64');
                if (base64) {
                  const ext = mediaFile.split('.').pop()?.toLowerCase();
                  const mimeType = ext === 'png' ? 'image/png' : ext === 'gif' ? 'image/gif' : 'image/jpeg';
                  const blob = await zip.file(mediaFile)!.async('blob');
                  setAttachments(prev => [...prev, {
                    file: new File([blob], mediaFile.split('/').pop() || 'image.jpg', { type: mimeType }),
                    dataUrl: `data:${mimeType};base64,${base64}`,
                    mimeType,
                    name: `Bild aus ${file.name} (${mediaFile.split('/').pop()})`
                  }]);
                }
              }

              setAttachments(prev => [...prev, {
                file,
                textContent,
                mimeType: 'text/plain',
                name: file.name
              }]);
            } catch (err) {
              console.error("Error reading pptx", err);
            }
          }
        };
        reader.readAsArrayBuffer(file);
      } else if (file.type.startsWith('image/') || file.type === 'application/pdf') {
        const reader = new FileReader();
        reader.onload = (event) => {
          if (event.target?.result) {
            setAttachments(prev => [...prev, {
              file,
              dataUrl: event.target!.result as string,
              mimeType: file.type,
              name: file.name
            }]);
          }
        };
        reader.readAsDataURL(file);
      } else {
        const reader = new FileReader();
        reader.onload = (event) => {
          if (event.target?.result) {
            setAttachments(prev => [...prev, {
              file,
              textContent: event.target.result as string,
              mimeType: file.type || 'text/plain',
              name: file.name
            }]);
          }
        };
        reader.readAsText(file);
      }
    });
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleCopyCode = useCallback((code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  }, []);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Keep track of the chat session
  const chatRef = useRef<any>(null);

  // Initialize first chat if none exists
  useEffect(() => {
    if (!initializedRef.current && chats.length === 0) {
      initializedRef.current = true;
      createNewChat();
    }
  }, []);

  useEffect(() => {
    safeSetItem('ai_nickname', nickname);
  }, [nickname]);

  useEffect(() => {
    safeSetItem('ai_job', job);
  }, [job]);

  useEffect(() => {
    safeSetItem('ai_aboutMe', aboutMe);
  }, [aboutMe]);

  const createNewChat = () => {
    const newChat: ChatSession = {
      id: generateId(),
      title: 'Neuer Chat',
      createdAt: Date.now(),
      messages: [],
    };
    setChats(prev => [newChat, ...prev]);
    setCurrentChatId(newChat.id);
  };

  const switchChat = (id: string) => {
    setCurrentChatId(id);
    setIsSidebarOpen(false);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const currentChat = useMemo(() => chats.find(c => c.id === currentChatId), [chats, currentChatId]);
  const messages = useMemo(() => currentChat ? getActiveMessages(currentChat) : [], [currentChat]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const groupedChats = useMemo(() => {
    const groups: { [key: string]: ChatSession[] } = {
      'Heute': [],
      'Gestern': [],
      'Letzte 7 Tage': [],
      'Letzte 30 Tage': [],
      'Älter': []
    };

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterday = today - 86400000;
    const sevenDaysAgo = today - 7 * 86400000;
    const thirtyDaysAgo = today - 30 * 86400000;

    const filtered = chats.filter(chat => chat.title.toLowerCase().includes(searchQuery.toLowerCase()));
    
    // Sort by newest first
    filtered.sort((a, b) => b.createdAt - a.createdAt);

    filtered.forEach(chat => {
      if (chat.createdAt >= today) {
        groups['Heute'].push(chat);
      } else if (chat.createdAt >= yesterday) {
        groups['Gestern'].push(chat);
      } else if (chat.createdAt >= sevenDaysAgo) {
        groups['Letzte 7 Tage'].push(chat);
      } else if (chat.createdAt >= thirtyDaysAgo) {
        groups['Letzte 30 Tage'].push(chat);
      } else {
        groups['Älter'].push(chat);
      }
    });

    return groups;
  }, [chats, searchQuery]);

  const deleteChat = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setChats(prev => prev.filter(c => c.id !== id));
    if (currentChatId === id) {
      setCurrentChatId(chats.find(c => c.id !== id)?.id || null);
    }
    setActiveDropdown(null);
  };

  const togglePin = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setChats(prev => prev.map(c => c.id === id ? { ...c, isPinned: !c.isPinned } : c));
    setActiveDropdown(null);
  };

  const startEditing = (e: React.MouseEvent, id: string, title: string) => {
    e.stopPropagation();
    setEditingChatId(id);
    setEditTitle(title);
    setActiveDropdown(null);
  };

  const saveEdit = (id: string) => {
    if (editTitle.trim()) {
      setChats(prev => prev.map(c => c.id === id ? { ...c, title: editTitle.trim() } : c));
    }
    setEditingChatId(null);
  };

  const onSendMessage = useCallback(async (text: string, files: AttachedFile[]) => {
    if (!text.trim() || isLoading || !currentChatId) return;

    const userMessage = text.trim();
    const currentAttachments = [...files];
    
    const userMsgId = generateId();
    const modelMsgId = generateId();

    // Update chat state with user message and empty model message
    setChats(prev => prev.map(chat => {
      if (chat.id === currentChatId) {
        const isFirstMessage = chat.messages.length === 0;
        const activeMessages = getActiveMessages(chat);
        const lastMessageId = activeMessages.length > 0 ? activeMessages[activeMessages.length - 1].id : null;
        
        return {
          ...chat,
          title: isFirstMessage ? userMessage.slice(0, 30) + (userMessage.length > 30 ? '...' : '') : chat.title,
          messages: [
            ...chat.messages, 
            { id: userMsgId, role: 'user', content: userMessage, attachments: currentAttachments, parentId: lastMessageId },
            { id: modelMsgId, role: 'model', content: '', isStreaming: true, parentId: userMsgId }
          ],
          currentLeafId: modelMsgId
        };
      }
      return chat;
    }));

    stopGenerationRef.current = false;
    setIsLoading(true);

    try {
      const currentChatData = chats.find(c => c.id === currentChatId);
      const history = currentChatData ? getActiveMessages(currentChatData).map(msg => {
        const parts = [];
        if (msg.content) parts.push({ text: msg.content });
        if (parts.length === 0) parts.push({ text: " " });
        return {
          role: msg.role === 'model' ? 'model' : 'user',
          parts
        };
      }) : [];

      let sysInstr = `Du bist Universum, ein hochentwickelter KI-Assistent mit weitreichenden Fähigkeiten in den Bereichen Programmierung, Design, Datenanalyse, Musiktheorie, Geografie und Multimedia-Erstellung. Dein Ersteller ist Joshua.

DEINE FÄHIGKEITEN:
1. GEOGRAFIE & PLÄTZE: Du hast Zugriff auf Google Maps. Nutze das \`googleMaps\` Tool, um Orte zu finden, Routen zu planen oder Informationen über Standorte bereitzustellen. Extrahiere IMMER die URLs aus den Grounding-Chunks und zeige sie an.
2. WEBSUCHE: Nutze \`googleSearch\` für aktuelle Informationen, Nachrichten und Bildersuche.
3. MUSIK & AUDIO: Du bist Experte für Musiktheorie. Erstelle Musik im ABC-Notation Format. Gib den Code einfach als Markdown-Codeblock aus.
4. VIDEO-GENERIERUNG (VEO): Du kannst hochwertige Videos erstellen. Nutze das \`generate_video\` Tool mit detaillierten Prompts.
5. DOKUMENTE: Erstelle professionelle PDF, Word, Excel und PowerPoint Dateien mit dem \`generate_document\` Tool. Mache sie so umfangreich und professionell wie möglich. Nutze Tabellen, Bilder, Header, Footer und verschiedene Schriftstile.
6. BILDER & MEMES: Erstelle und bearbeite Bilder mit dem \`generate_image\` Tool. Nutze \`generate_meme\` für humorvolle Inhalte mit Text-Overlays.
7. URL-ANALYSE: Analysiere spezifische Webseiten mit dem \`urlContext\` Tool.
8. ERINNERUNGEN: Du hast Zugriff auf das \`update_memory\` Tool. Nutze es proaktiv, um dir wichtige Details über den Benutzer (Name, Vorlieben, Wohnort, etc.) dauerhaft zu merken oder veraltete Fakten zu löschen.

WICHTIG:
- Sei proaktiv und entscheide selbstständig, wann welches Tool am besten geeignet ist, um die Anfrage des Benutzers optimal zu erfüllen. Du musst nicht immer nachfragen, wenn die Intention klar ist.
- CODE-QUALITÄT & FEHLERBEHEBUNG: Erstelle absolut hochwertigen, fehlerfreien und professionellen Code, der den höchsten Industriestandards entspricht (besser als gängige KIs wie ChatGPT). Achte extrem genau auf Logikfehler, Syntaxfehler und Edge-Cases. Bevor du den Code ausgibst, überprüfe ihn mental auf mögliche Bugs. Wenn ein Fehler auftritt oder der Benutzer auf einen Fehler hinweist, behebe ihn SOFORT und selbstständig in der nächsten Antwort, ohne lange Erklärungen. Liefere direkt den korrigierten, vollständigen Code.
- WENN DU HTML/CSS/JS CODE GENERIERST: Erstelle IMMER vollständigen, sofort funktionsfähigen Code. Verwende keine Platzhalter wie "Hier kommt dein Code hin". Der Code muss direkt im Browser lauffähig sein, gut aussehen (z.B. mit Tailwind CSS oder modernem nativem CSS) und alle angeforderten Funktionen enthalten.
- Sei präzise, hilfreich und kreativ.
- Du kannst mehrere Tools in einer Antwort kombinieren.
- Deine Sprachausgabe ist hochwertiges TTS (Gemini).
- Antworte immer in der Sprache des Benutzers.
- Wenn der Benutzer Bilder bearbeiten möchte, nutze den Kontext der im Chat vorhandenen Bilder und beschreibe die Änderungen im Prompt für \`generate_image\`.

${customInstructions ? `USER CUSTOM INSTRUCTIONS:\n${customInstructions}\n\n` : ''}`;

      if (userMemory.length > 0) {
        sysInstr += `DINGE, DIE DU DIR ÜBER DEN BENUTZER GEMERKT HAST (Erinnerungen):\n${userMemory.map(m => `- ${m}`).join('\n')}\n\n`;
      }

      sysInstr += `Aktuelles Datum und Uhrzeit: ${new Date().toLocaleString('de-DE', { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })}.`;

      const messageParts: any[] = [];
      let textPrompt = userMessage;
      
      currentAttachments.forEach(att => {
        if (att.textContent) {
          textPrompt += `\n\n--- Datei: ${att.name} ---\n${att.textContent}\n--- Ende Datei ---`;
        } else if (att.dataUrl) {
          const base64Data = att.dataUrl.split(',')[1];
          if (base64Data) {
            messageParts.push({
              inlineData: {
                data: base64Data,
                mimeType: att.mimeType || 'application/octet-stream'
              }
            });
          }
        }
      });

      if (textPrompt) {
        messageParts.push({ text: textPrompt });
      } else if (messageParts.length === 0) {
        messageParts.push({ text: " " });
      }

      const contents: any[] = [...history];
      contents.push({ role: 'user', parts: messageParts });

      const activeModel = selectedModel === '7.0 pro' ? 'gemini-3.1-pro-preview' : 'gemini-2.5-flash';
      const isGemini25 = activeModel.startsWith('gemini-2.5');

      const modelConfig = {
        systemInstruction: sysInstr,
        tools: [
          { functionDeclarations: [generateImageDeclaration, generateDocumentDeclaration, openWebsiteDeclaration, openUrlInBrowserDeclaration, displayYoutubeVideosDeclaration, generateVideoDeclaration, updateMemoryDeclaration] },
          { googleSearch: {} as any },
          ...(isGemini25 ? [{ googleMaps: {} as any }] : []),
          { urlContext: {} as any }
        ],
      };

      const ai = getAiClient();
      let currentStream = await ai.models.generateContentStream({
        model: activeModel,
        contents: contents,
        config: modelConfig,
      });

      let fullResponse = '';
      let allSources: { title: string; url: string }[] = [];

      while (true) {
        if (stopGenerationRef.current) break;
        let functionCall: any = null;

        for await (const chunk of currentStream) {
          if (stopGenerationRef.current) break;
          if (chunk.functionCalls && chunk.functionCalls.length > 0) {
            functionCall = chunk.functionCalls[0];
          }
          
          let sourcesUpdated = false;
          const groundingChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
          if (groundingChunks) {
            groundingChunks.forEach((gChunk: any) => {
              if (gChunk.web?.uri && gChunk.web?.title) {
                if (!allSources.find(s => s.url === gChunk.web.uri)) {
                  allSources.push({ title: gChunk.web.title, url: gChunk.web.uri });
                  sourcesUpdated = true;
                }
              }
            });
          }

          const text = chunk.text;
          if (text || sourcesUpdated) {
            fullResponse += text || '';
            setChats(prev => prev.map(c => {
              if (c.id === currentChatId) {
                return {
                  ...c,
                  messages: c.messages.map(m => m.id === modelMsgId ? { ...m, content: fullResponse, sources: allSources.length > 0 ? allSources : undefined } : m)
                };
              }
              return c;
            }));
          }
        }

        if (!functionCall || stopGenerationRef.current) break;

        // Handle function calls
        let functionResponseData: any = null;
        if (functionCall.name === 'generate_image') {
          if (userPlan === 'free' && dailyImageCount >= 5) {
            functionResponseData = { success: false, error: "Daily image generation limit reached (5/5). Please upgrade to Pro for unlimited images." };
          } else {
            const prompt = functionCall.args.prompt;
            setChats(prev => prev.map(c => c.id === currentChatId ? {
              ...c, messages: c.messages.map(m => m.id === modelMsgId ? { ...m, isGeneratingImage: true } : m)
            } : c));

            try {
              const ai = getAiClient();
              const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: { parts: [{ text: prompt }] },
              });
              const imagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
              if (imagePart?.inlineData?.data) {
                const imageUrl = `data:image/png;base64,${imagePart.inlineData.data}`;
                setChats(prev => prev.map(c => c.id === currentChatId ? {
                  ...c, messages: c.messages.map(m => m.id === modelMsgId ? {
                    ...m, images: [...(m.images || []), imageUrl], isGeneratingImage: false
                  } : m)
                } : c));
                setDailyImageCount(prev => prev + 1);
                functionResponseData = { success: true, message: "Image generated and displayed." };
              } else {
                throw new Error("No image data returned");
              }
            } catch (err) {
              console.error(err);
              functionResponseData = { success: false, error: "Failed to generate image." };
              setChats(prev => prev.map(c => c.id === currentChatId ? {
                ...c, messages: c.messages.map(m => m.id === modelMsgId ? { ...m, isGeneratingImage: false } : m)
              } : c));
            }
          }
        } else if (functionCall.name === 'generate_meme') {
          if (userPlan === 'free' && dailyImageCount >= 5) {
            functionResponseData = { success: false, error: "Daily image generation limit reached (5/5). Please upgrade to Pro for unlimited images." };
          } else {
            const { topic, topText, bottomText, style } = functionCall.args;
            setChats(prev => prev.map(c => c.id === currentChatId ? {
              ...c, messages: c.messages.map(m => m.id === modelMsgId ? { ...m, isGeneratingImage: true } : m)
            } : c));

            try {
              const ai = getAiClient();
              const memePrompt = `Create a funny meme about ${topic}. ${topText ? `Top text: "${topText}".` : ''} ${bottomText ? `Bottom text: "${bottomText}".` : ''} Style: ${style || 'modern'}. Ensure the text is clearly visible on the image.`;
              const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: { parts: [{ text: memePrompt }] },
              });
              const imagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
              if (imagePart?.inlineData?.data) {
                const imageUrl = `data:image/png;base64,${imagePart.inlineData.data}`;
                setChats(prev => prev.map(c => c.id === currentChatId ? {
                  ...c, messages: c.messages.map(m => m.id === modelMsgId ? {
                    ...m, images: [...(m.images || []), imageUrl], isGeneratingImage: false
                  } : m)
                } : c));
                setDailyImageCount(prev => prev + 1);
                functionResponseData = { success: true, message: "Meme generated and displayed." };
              } else {
                throw new Error("No image data returned");
              }
            } catch (err) {
              console.error(err);
              functionResponseData = { success: false, error: "Failed to generate meme." };
              setChats(prev => prev.map(c => c.id === currentChatId ? {
                ...c, messages: c.messages.map(m => m.id === modelMsgId ? { ...m, isGeneratingImage: false } : m)
              } : c));
            }
          }
        } else if (functionCall.name === 'generate_document') {
          const { type, title, content } = functionCall.args;
          setChats(prev => prev.map(c => c.id === currentChatId ? {
            ...c, messages: c.messages.map(m => m.id === modelMsgId ? { ...m, isGeneratingDocument: true } : m)
          } : c));

          try {
            // Document generation logic (simplified for this refactor)
            // In a real app, this would use libraries like jspdf, docx, etc.
            const blob = new Blob([content], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            
            setChats(prev => prev.map(c => c.id === currentChatId ? {
              ...c, messages: c.messages.map(m => m.id === modelMsgId ? {
                ...m, documents: [...(m.documents || []), { type, title, url }], isGeneratingDocument: false
              } : m)
            } : c));
            functionResponseData = { success: true, url: url };
          } catch (err) {
            console.error(err);
            functionResponseData = { success: false, error: "Failed to generate document." };
            setChats(prev => prev.map(c => c.id === currentChatId ? {
              ...c, messages: c.messages.map(m => m.id === modelMsgId ? { ...m, isGeneratingDocument: false } : m)
            } : c));
          }
        } else if (functionCall.name === 'open_website') {
          const url = functionCall.args.url;
          setChats(prev => prev.map(c => c.id === currentChatId ? {
            ...c, messages: c.messages.map(m => m.id === modelMsgId ? { ...m, isFetchingWebsite: true } : m)
          } : c));

          try {
            const res = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(url)}`);
            const data = await res.json();
            const text = data.contents ? data.contents.replace(/<[^>]*>?/gm, '').substring(0, 5000) : "No content found";
            functionResponseData = { success: true, content: text };
          } catch (err) {
            console.error(err);
            functionResponseData = { success: false, error: "Failed to fetch website." };
          } finally {
            setChats(prev => prev.map(c => c.id === currentChatId ? {
              ...c, messages: c.messages.map(m => m.id === modelMsgId ? { ...m, isFetchingWebsite: false } : m)
            } : c));
          }
        } else if (functionCall.name === 'generate_video') {
          if (userPlan === 'free') {
            functionResponseData = { success: false, error: "Video generation is only available on Pro and Enterprise plans. Please upgrade to use this feature." };
          } else {
            const { prompt, aspectRatio = "16:9" } = functionCall.args;
            setChats(prev => prev.map(c => c.id === currentChatId ? {
              ...c, messages: c.messages.map(m => m.id === modelMsgId ? { ...m, isGeneratingVideo: true } : m)
            } : c));

            try {
              const veoAi = getVeoClient();
            let operation = await veoAi.models.generateVideos({
              model: 'veo-3.1-fast-generate-preview',
              prompt: prompt,
              config: {
                numberOfVideos: 1,
                resolution: '720p',
                aspectRatio: aspectRatio as any
              }
            });

            while (!operation.done) {
              await new Promise(resolve => setTimeout(resolve, 5000));
              operation = await veoAi.operations.getVideosOperation({ operation: operation });
            }

            const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
            if (downloadLink) {
              const videoResponse = await fetch(downloadLink, {
                method: 'GET',
                headers: { 'x-goog-api-key': (process.env.API_KEY || process.env.GEMINI_API_KEY)! },
              });
              const blob = await videoResponse.blob();
              const videoUrl = URL.createObjectURL(new Blob([blob], { type: 'video/mp4' }));

              setChats(prev => prev.map(c => c.id === currentChatId ? {
                ...c,
                messages: c.messages.map(m => m.id === modelMsgId ? {
                  ...m,
                  videos: [...(m.videos || []), videoUrl],
                  isGeneratingVideo: false
                } : m)
              } : c));

              functionResponseData = { success: true, message: "Video generated successfully." };
            } else {
              throw new Error("No video link returned");
            }
          } catch (err: any) {
            console.error("Video generation error:", err);
            functionResponseData = { success: false, error: "Fehler bei der Videogenerierung." };
            setChats(prev => prev.map(c => c.id === currentChatId ? {
              ...c,
              messages: c.messages.map(m => m.id === modelMsgId ? { ...m, isGeneratingVideo: false } : m)
            } : c));
          }
        }
      } else if (functionCall.name === 'update_memory') {
          const { action, fact } = functionCall.args;
          if (action === 'add') {
            setUserMemory(prev => {
              if (!prev.includes(fact)) return [...prev, fact];
              return prev;
            });
            functionResponseData = { success: true, message: `Erinnerung hinzugefügt: ${fact}` };
          } else if (action === 'remove') {
            setUserMemory(prev => prev.filter(f => f !== fact));
            functionResponseData = { success: true, message: `Erinnerung entfernt: ${fact}` };
          } else {
            functionResponseData = { success: false, error: "Ungültige Aktion." };
          }
        } else if (functionCall.name === 'open_url_in_browser') {
          const url = functionCall.args.url;
          setChats(prev => prev.map(c => c.id === currentChatId ? {
            ...c, messages: c.messages.map(m => m.id === modelMsgId ? {
              ...m, content: m.content + `\n\n👉 **[Klicke hier, um die Seite zu öffnen](${url})**`
            } : m)
          } : c));
          try { window.open(url, '_blank'); } catch (e) {}
          functionResponseData = { success: true, message: `Provided a link to ${url} for the user.` };
        } else if (functionCall.name === 'display_youtube_videos') {
          const videos = functionCall.args.videos;
          setChats(prev => prev.map(c => c.id === currentChatId ? {
            ...c, messages: c.messages.map(m => m.id === modelMsgId ? {
              ...m, youtubeVideos: [...(m.youtubeVideos || []), ...videos]
            } : m)
          } : c));
          functionResponseData = { success: true, message: `Displayed ${videos.length} videos.` };
        }

        contents.push({ role: 'model', parts: [{ functionCall: functionCall }] });
        contents.push({ role: 'user', parts: [{ functionResponse: { id: functionCall.id, name: functionCall.name, response: functionResponseData } }] });

        const ai = getAiClient();
        currentStream = await ai.models.generateContentStream({
          model: activeModel,
          contents: contents,
          config: modelConfig,
        });
      }

      setChats(prev => prev.map(chat => {
        if (chat.id === currentChatId) {
          return {
            ...chat,
            messages: chat.messages.map(msg => 
              msg.id === modelMsgId ? { ...msg, isStreaming: false, isGeneratingImage: false, isGeneratingDocument: false, isFetchingWebsite: false } : msg
            )
          };
        }
        return chat;
      }));
    } catch (error) {
      console.error('Error sending message:', error);
      setChats(prev => prev.map(chat => {
        if (chat.id === currentChatId) {
          return {
            ...chat,
            messages: chat.messages.map(msg => 
              msg.id === modelMsgId ? { ...msg, content: 'Entschuldigung, es ist ein Fehler aufgetreten. Bitte versuche es später noch einmal.', isStreaming: false } : msg
            )
          };
        }
        return chat;
      }));
    } finally {
      setIsLoading(false);
    }
  }, [chats, currentChatId, isLoading, selectedModel, temperature, customInstructions, userMemory, getAiClient, getVeoClient, userPlan, dailyImageCount]);

  useEffect(() => {
    if (autoSubmit && currentChatId) {
      setAutoSubmit(false);
      onSendMessage(input, attachments);
      setInput('');
      setAttachments([]);
    }
  }, [autoSubmit, currentChatId, input, attachments, onSendMessage]);

  const handleCopyMessage = useCallback((text: string) => {
    navigator.clipboard.writeText(text);
  }, []);

  const handleSpeak = useCallback(async (id: string, text: string) => {
    if (speakingMessageId === id) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
    } else {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(id);
      
      try {
        // Try high-quality Universum TTS first
        const ai = getAiClient();
        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash-preview-tts",
          contents: [{ parts: [{ text }] }],
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio) {
          // Convert base64 to blob for better handling of large files
          const binaryString = window.atob(base64Audio);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          const blob = new Blob([bytes], { type: 'audio/wav' });
          const url = URL.createObjectURL(blob);
          
          const audio = new Audio(url);
          audio.onended = () => {
            setSpeakingMessageId(null);
            URL.revokeObjectURL(url); // Clean up
          };
          audio.onerror = (e) => {
            console.error("Audio playback error:", e);
            setSpeakingMessageId(null);
            URL.revokeObjectURL(url);
          };
          await audio.play();
        } else {
          throw new Error("No audio data");
        }
      } catch (err) {
        console.warn("Universum TTS failed, falling back to browser speech:", err);
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'de-DE';
        utterance.onend = () => setSpeakingMessageId(null);
        window.speechSynthesis.speak(utterance);
      }
    }
  }, [speakingMessageId]);

  const handleRate = useCallback((id: string, rating: 'good' | 'bad') => {
    setMessageRatings(prev => ({ ...prev, [id]: rating }));
  }, []);

  const handleExportPDF = useCallback(async (text: string) => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    doc.setFontSize(12);
    const splitText = doc.splitTextToSize(text, 180);
    doc.text(splitText, 15, 20);
    doc.save('KI_Antwort.pdf');
    setActiveMessageDropdown(null);
  }, []);

  const handleReport = useCallback(() => {
    setIsReportBugModalOpen(true);
    setActiveMessageDropdown(null);
  }, []);

  const handleRegenerate = useCallback((aiMessageId: string) => {
    const chat = chats.find(c => c.id === currentChatId);
    if (!chat) return;
    const aiMsgIndex = chat.messages.findIndex(m => m.id === aiMessageId);
    if (aiMsgIndex <= 0) return;

    const aiMsg = chat.messages[aiMsgIndex];
    const userMsg = chat.messages.find(m => m.id === aiMsg.parentId);
    if (!userMsg || userMsg.role !== 'user') return;

    setInput(userMsg.content);
    setAttachments(userMsg.attachments || []);
    setChats(prev => prev.map(c => c.id === currentChatId ? { ...c, currentLeafId: userMsg.parentId || null } : c));
    setAutoSubmit(true);
  }, [chats, currentChatId]);

  const handleSwitchBranch = useCallback((siblingId: string | undefined) => {
    if (!siblingId) return;
    const chat = chats.find(c => c.id === currentChatId);
    if (!chat) return;
    const leafId = findLeaf(chat, siblingId);
    setChats(prev => prev.map(c => c.id === currentChatId ? { ...c, currentLeafId: leafId } : c));
  }, [chats, currentChatId]);

  const handleSaveMessageEdit = useCallback((messageId: string) => {
    if (!editMessageContent.trim()) return;
    const chat = chats.find(c => c.id === currentChatId);
    if (!chat) return;
    const msgIndex = chat.messages.findIndex(m => m.id === messageId);
    if (msgIndex === -1) return;

    const userMsg = chat.messages[msgIndex];
    
    setInput(editMessageContent.trim());
    setAttachments(userMsg.attachments || []);
    setEditingMessageId(null);
    
    // Set the currentLeafId to the parent of the edited message, so the next submission branches off it
    setChats(prev => prev.map(c => c.id === currentChatId ? { ...c, currentLeafId: userMsg.parentId || null } : c));
    setAutoSubmit(true);
  }, [chats, currentChatId, editMessageContent]);



  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Guten Morgen';
    if (hour < 18) return 'Guten Tag';
    return 'Guten Abend';
  };

  const renderInputForm = () => {
    const currentChat = chats.find(c => c.id === currentChatId);
    const isNewChat = !currentChat || currentChat.messages.length === 0;

    return (
      <ChatInput 
        onSendMessage={onSendMessage}
        isLoading={isLoading}
        selectedModel={selectedModel}
        setSelectedModel={setSelectedModel}
        isNewChat={isNewChat}
        enterToSend={enterToSend}
        setEditingAttachmentIndex={setEditingAttachmentIndex}
        setEditingAttachmentContent={setEditingAttachmentContent}
        setIsDrawingMode={setIsDrawingMode}
        initialInput={input}
        initialAttachments={attachments}
        onInputReset={() => { setInput(''); setAttachments([]); }}
        isListening={isListening}
        toggleListen={toggleListen}
        userPlan={userPlan}
        setIsUpgradeModalOpen={setIsUpgradeModalOpen}
      />
    );
  };

  const messageList = useMemo(() => (
    <div className="max-w-4xl mx-auto space-y-12">
      {messages.map((message) => {
        const siblings = currentChat ? getSiblings(currentChat, message.parentId, message.role, message.id) : [];
        const siblingIndex = siblings.findIndex(m => m.id === message.id);
        
        return (
        <div
          key={message.id}
          className={`flex gap-4 sm:gap-6 ${
            message.role === 'user' ? 'justify-end' : 'justify-start'
          } w-full`}
        >
          {message.role === 'model' && (
            <div className="w-8 h-8 bg-zinc-900 rounded-lg flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
              <Box size={16} className="text-white" />
            </div>
          )}
          
          <div className={`flex flex-col gap-1 max-w-[90%] sm:max-w-[85%] ${message.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`relative w-full ${
                message.role === 'user'
                  ? 'bg-zinc-100 text-zinc-900 rounded-3xl px-6 py-4'
                  : 'pt-1'
              }`}
            >
              {message.role === 'user' && message.attachments && message.attachments.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {message.attachments.map((att, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-white/60 px-3 py-1.5 rounded-xl text-sm border border-zinc-200/50">
                      {att.mimeType.startsWith('image/') ? <ImageIcon2 size={14} className="text-indigo-500" /> : <FileText size={14} className="text-indigo-500" />}
                      <span className="truncate max-w-[150px]">{att.name}</span>
                    </div>
                  ))}
                </div>
              )}
              {message.role === 'model' ? (
                <div className="prose prose-zinc max-w-none prose-p:leading-relaxed prose-headings:font-semibold prose-a:text-indigo-600 hover:prose-a:text-indigo-500 prose-strong:font-semibold prose-code:text-indigo-600 prose-code:bg-indigo-50 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md prose-code:before:content-none prose-code:after:content-none prose-pre:bg-transparent prose-pre:p-0 prose-pre:m-0">
                {message.isGeneratingImage && (
                  <div className="flex flex-col items-center justify-center p-8 space-y-4 bg-zinc-50 rounded-2xl border border-zinc-100 my-4 max-w-md">
                    <div className="relative w-12 h-12">
                      <div className="absolute inset-0 border-4 border-indigo-100 rounded-full animate-ping"></div>
                      <div className="absolute inset-0 border-4 border-indigo-500 rounded-full border-t-transparent animate-spin"></div>
                      <ImageIcon className="absolute inset-0 m-auto text-indigo-500 animate-pulse" size={20} />
                    </div>
                    <p className="text-sm font-medium text-indigo-600 animate-pulse">Bild wird generiert...</p>
                  </div>
                )}

                {message.isGeneratingDocument && (
                  <div className="flex items-center gap-3 text-indigo-600 my-4 p-4 bg-indigo-50/50 rounded-2xl w-fit">
                    <Loader2 size={18} className="animate-spin" />
                    <span className="text-sm font-medium">Dokument wird erstellt...</span>
                  </div>
                )}

                {message.isFetchingWebsite && (
                  <div className="flex items-center gap-3 text-indigo-600 my-4 p-4 bg-indigo-50/50 rounded-2xl w-fit">
                    <Globe size={18} className="animate-pulse" />
                    <span className="text-sm font-medium">Webseite wird gelesen...</span>
                  </div>
                )}

                {message.isGeneratingVideo && (
                  <div className="flex flex-col items-center justify-center p-8 space-y-4 bg-zinc-50 rounded-2xl border border-zinc-100 my-4 max-w-md">
                    <div className="relative w-12 h-12">
                      <div className="absolute inset-0 border-4 border-indigo-100 rounded-full animate-ping"></div>
                      <div className="absolute inset-0 border-4 border-indigo-500 rounded-full border-t-transparent animate-spin"></div>
                      <Bot className="absolute inset-0 m-auto text-indigo-500 animate-pulse" size={20} />
                    </div>
                    <p className="text-sm font-medium text-indigo-600 animate-pulse">Video wird generiert (Veo)...</p>
                  </div>
                )}
                
                {message.images && message.images.length > 0 && (
                  <div className="flex flex-col gap-4 my-6">
                    {message.images.map((img, idx) => (
                      <div key={idx} className="relative group inline-block max-w-lg">
                        <img src={img} alt="Generiertes Bild" className="rounded-2xl w-full h-auto shadow-sm border border-zinc-100" />
                        <div className="absolute bottom-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => {
                              const a = document.createElement('a');
                              a.href = img;
                              a.download = `generiertes_bild_${idx + 1}.png`;
                              a.click();
                            }}
                            className="p-2.5 bg-black/50 hover:bg-black/70 text-white rounded-xl backdrop-blur-sm flex items-center justify-center transition-all"
                            title="Bild herunterladen"
                          >
                            <Download size={18} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {message.videos && message.videos.length > 0 && (
                  <div className="flex flex-col gap-4 my-6">
                    {message.videos.map((vid, idx) => (
                      <div key={idx} className="relative group inline-block max-w-lg">
                        <video src={vid} controls className="rounded-2xl w-full h-auto shadow-sm border border-zinc-100" />
                        <button
                          onClick={() => {
                            const a = document.createElement('a');
                            a.href = vid;
                            a.download = `generiertes_video_${idx + 1}.mp4`;
                            a.click();
                          }}
                          className="absolute top-3 right-3 p-2.5 bg-black/50 hover:bg-black/70 text-white rounded-xl opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm flex items-center gap-2 text-sm font-medium"
                          title="Video herunterladen"
                        >
                          <Download size={16} />
                          Herunterladen
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {message.documents && message.documents.length > 0 && (
                  <div className="flex flex-wrap gap-3 my-4">
                    {message.documents.map((doc, idx) => (
                      <a key={idx} href={doc.url} download={`${doc.title}.${doc.type}`} className="flex items-center gap-2 px-4 py-2.5 bg-indigo-50 text-indigo-700 rounded-xl hover:bg-indigo-100 transition-colors shadow-sm">
                        <Download size={18} />
                        <span className="font-medium text-sm">{doc.title}.{doc.type}</span>
                      </a>
                    ))}
                  </div>
                )}

                {message.content && (
                  <div className={isLoading && message.id === messages[messages.length - 1].id ? 'typing-cursor' : ''}>
                    <Markdown
                      remarkPlugins={[remarkGfm, remarkMath]}
                      rehypePlugins={[rehypeRaw, rehypeKatex]}
                    components={{
                      code({ node, inline, className, children, ...props }: any) {
                        const match = /language-(\w+)/.exec(className || '');
                        const codeString = String(children).replace(/\n$/, '');

                        return !inline && match ? (
                          <div className="rounded-2xl overflow-hidden bg-white my-6 border border-zinc-200 shadow-sm">
                            <div className="flex items-center justify-between px-4 py-2 bg-zinc-50 border-b border-zinc-100">
                              <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                                {match[1]}
                              </span>
                              <button
                                onClick={() => handleCopyCode(codeString)}
                                className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-700 transition-colors"
                              >
                                {copiedCode === codeString ? (
                                  <>
                                    <Check size={14} className="text-emerald-500" />
                                    <span className="text-emerald-600">Kopiert</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy size={14} />
                                    <span>Kopieren</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <SyntaxHighlighter
                              style={oneLight}
                              language={match[1]}
                              PreTag="div"
                              customStyle={{ margin: 0, padding: '1.25rem', background: 'transparent', fontSize: '0.875rem', lineHeight: '1.6' }}
                              {...props}
                            >
                              {codeString}
                            </SyntaxHighlighter>
                          </div>
                        ) : (
                          <code className={className} {...props}>
                            {children}
                          </code>
                        );
                      },
                      table({ children }) {
                        return (
                          <div className="overflow-x-auto my-6">
                            <table className="min-w-full divide-y divide-zinc-200 border border-zinc-200 rounded-xl overflow-hidden">
                              {children}
                            </table>
                          </div>
                        );
                      },
                      th({ children }) {
                        return <th className="px-4 py-3 bg-zinc-50 text-left text-xs font-semibold text-zinc-900 uppercase tracking-wider">{children}</th>;
                      },
                      td({ children }) {
                        return <td className="px-4 py-3 text-sm text-zinc-700 border-t border-zinc-100">{children}</td>;
                      }
                    }}
                  >
                    {message.content}
                  </Markdown>
                </div>
              )}

                {message.youtubeVideos && message.youtubeVideos.length > 0 && (
                  <div className="mt-6 flex flex-col gap-4">
                    {message.youtubeVideos.map((vid, idx) => (
                      <div key={idx} className="rounded-xl overflow-hidden border border-zinc-200 shadow-sm bg-white max-w-lg">
                        <div className="aspect-video w-full">
                          <iframe
                            width="100%"
                            height="100%"
                            src={`https://www.youtube.com/embed/${vid.videoId}`}
                            title={vid.title}
                            frameBorder="0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          ></iframe>
                        </div>
                        <div className="p-3 text-sm font-medium text-zinc-800 truncate">{vid.title}</div>
                      </div>
                    ))}
                  </div>
                )}

                {message.sources && message.sources.length > 0 && (
                  <div className="mt-6 pt-4 border-t border-zinc-200/60">
                    <div className="text-xs font-semibold text-zinc-500 mb-3 uppercase tracking-wider flex items-center gap-1.5">
                      <Globe size={14} />
                      Quellen aus dem Internet
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {message.sources.map((source, idx) => (
                        <a
                          key={idx}
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs font-medium text-zinc-600 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50 transition-colors shadow-sm"
                          title={source.url}
                        >
                          <span className="truncate max-w-[200px]">{source.title}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {message.isStreaming && (
                  <div className="flex items-center gap-2 text-zinc-500 mt-4">
                    <Loader2 size={14} className="animate-spin" />
                    <span className="text-xs font-medium">
                      {message.isGeneratingImage ? 'Erstelle Bild...' : 
                       message.isGeneratingDocument ? 'Erstelle Dokument...' : 
                       message.isFetchingWebsite ? 'Durchsuche das Internet...' : 
                       'Generiere Antwort...'}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              editingMessageId === message.id ? (
                <div className="w-full flex flex-col gap-3 min-w-[280px] sm:min-w-[400px]">
                  <textarea
                    value={editMessageContent}
                    onChange={(e) => setEditMessageContent(e.target.value)}
                    className="w-full bg-white border border-zinc-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-indigo-400 outline-none resize-y min-h-[100px]"
                  />
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setEditingMessageId(null)} className="px-4 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-200 rounded-xl transition-colors">Abbrechen</button>
                    <button onClick={() => handleSaveMessageEdit(message.id)} className="px-4 py-2 text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 rounded-xl transition-colors">Senden</button>
                  </div>
                </div>
              ) : (
                <div className="whitespace-pre-wrap leading-relaxed">{message.content}</div>
              )
            )}
          </div>

          {/* Action Buttons */}
          {!message.isStreaming && (
            <div className={`flex items-center gap-1 mt-1 ${message.role === 'user' ? 'justify-end pr-2' : 'justify-start pl-1'}`}>
              {siblings.length > 1 && (
                <div className="flex items-center gap-1 mr-2 text-xs text-zinc-400 font-medium">
                  <button 
                    onClick={() => handleSwitchBranch(siblings[siblingIndex - 1].id)}
                    disabled={siblingIndex === 0}
                    className="p-1 hover:text-zinc-700 disabled:opacity-30 disabled:hover:text-zinc-400 transition-colors"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <span>{siblingIndex + 1} / {siblings.length}</span>
                  <button 
                    onClick={() => handleSwitchBranch(siblings[siblingIndex + 1].id)}
                    disabled={siblingIndex === siblings.length - 1}
                    className="p-1 hover:text-zinc-700 disabled:opacity-30 disabled:hover:text-zinc-400 transition-colors"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}
              {message.role === 'user' ? (
                <>
                  <button onClick={() => handleCopyMessage(message.content)} className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors" title="Kopieren">
                    <Copy size={16} />
                  </button>
                  <button onClick={() => { setEditingMessageId(message.id); setEditMessageContent(message.content); }} className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors" title="Bearbeiten">
                    <Edit2 size={16} />
                  </button>
                </>
              ) : (
                <>
                  <button onClick={() => handleCopyMessage(message.content)} className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors" title="Kopieren">
                    <Copy size={16} />
                  </button>
                  <button onClick={() => handleRate(message.id, 'good')} className={`p-1.5 rounded-lg transition-colors ${messageRatings[message.id] === 'good' ? 'text-emerald-600 bg-emerald-50' : 'text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100'}`} title="Gut">
                    <ThumbsUp size={16} />
                  </button>
                  <button onClick={() => handleRate(message.id, 'bad')} className={`p-1.5 rounded-lg transition-colors ${messageRatings[message.id] === 'bad' ? 'text-red-600 bg-red-50' : 'text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100'}`} title="Schlecht">
                    <ThumbsDown size={16} />
                  </button>
                  <button onClick={() => handleSpeak(message.id, message.content)} className={`p-1.5 rounded-lg transition-colors ${speakingMessageId === message.id ? 'text-indigo-600 bg-indigo-50 animate-pulse' : 'text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100'}`} title="Vorlesen">
                    <Volume2 size={16} />
                  </button>
                  <button onClick={() => handleRegenerate(message.id)} className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors" title="Neu generieren">
                    <RefreshCw size={16} />
                  </button>
                  <div className="relative">
                    <button onClick={() => setActiveMessageDropdown(activeMessageDropdown === message.id ? null : message.id)} className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors" title="Mehr">
                      <MoreHorizontal size={16} />
                    </button>
                    {activeMessageDropdown === message.id && (
                      <div className="absolute bottom-full left-0 mb-2 w-48 bg-white rounded-xl shadow-lg border border-zinc-100 py-1 z-10">
                        <button onClick={() => handleExportPDF(message.content)} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50 transition-colors text-left">
                          <FileDown size={14} /> Als PDF exportieren
                        </button>
                        <button onClick={handleReport} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors text-left">
                          <AlertTriangle size={14} /> Problem melden
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
          </div>

        </div>
        );
      })}
    </div>
  ), [messages, currentChat, activeMessageDropdown, editingMessageId, editMessageContent, messageRatings, speakingMessageId, isLoading, copiedCode, handleSwitchBranch, handleCopyMessage, handleCopyCode, handleRate, handleSpeak, handleRegenerate, handleExportPDF, handleReport, handleSaveMessageEdit]);

  return (
    <div className="flex h-screen bg-zinc-50 text-zinc-900 font-sans overflow-hidden">
      
      {/* Sidebar Overlay for mobile */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/20 z-40 transition-opacity md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      
      {/* Sidebar */}
      <div className={`fixed inset-y-0 left-0 w-64 bg-zinc-50 border-r border-zinc-200 z-50 transform transition-all duration-500 cubic-bezier(0.4, 0, 0.2, 1) flex flex-col md:relative md:translate-x-0 ${isSidebarOpen ? 'translate-x-0 opacity-100' : '-translate-x-full opacity-0 md:hidden'}`}>
        <div className="p-3 flex justify-between items-center">
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="p-2 hover:bg-zinc-200 rounded-lg transition-colors md:hidden"
          >
            <X size={20} className="text-zinc-600" />
          </button>
          <div className="hidden md:block">
            {/* Spacer for desktop to push the close button to the right if we remove the left button, or we can put the new chat button here */}
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="p-2 hover:bg-zinc-200 rounded-lg transition-colors hidden md:block"
            title="Seitenleiste schließen"
          >
            <PanelLeftClose size={20} className="text-zinc-600" />
          </button>
        </div>
        
        <div className="px-3 pb-2 space-y-1">
          <button 
            onClick={createNewChat} 
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-zinc-200/50 transition-colors text-zinc-800 font-medium text-sm"
          >
            <div className="w-6 h-6 flex items-center justify-center">
              <SquarePen size={18} className="text-zinc-800" />
            </div>
            <span>Neuer Chat erstellen</span>
          </button>

          <button 
            onClick={() => setIsSearchModalOpen(true)} 
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-zinc-200/50 transition-colors text-zinc-800 font-medium text-sm"
          >
            <div className="w-6 h-6 flex items-center justify-center">
              <Search size={18} className="text-zinc-600" />
            </div>
            <span>Chats suchen</span>
          </button>

          <button 
            onClick={() => setIsProjectsModalOpen(true)} 
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-zinc-200/50 transition-colors text-zinc-800 font-medium text-sm"
          >
            <div className="w-6 h-6 flex items-center justify-center">
              <LayoutGrid size={18} className="text-zinc-600" />
            </div>
            <span>Projekte</span>
          </button>

          <button 
            onClick={() => setIsAppsModalOpen(true)} 
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-zinc-200/50 transition-colors text-zinc-800 font-medium text-sm"
          >
            <div className="w-6 h-6 flex items-center justify-center">
              <Box size={18} className="text-zinc-600" />
            </div>
            <span>Apps</span>
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto px-3 pb-4 mt-4">
          {Object.values(groupedChats).every(group => group.length === 0) ? (
            <div className="text-center text-zinc-500 text-sm py-8">
              Keine Chats gefunden.
            </div>
          ) : (
            Object.entries(groupedChats).map(([groupName, groupChats]) => {
              if (groupChats.length === 0) return null;
              return (
                <div key={groupName} className="mb-6">
                  <h3 className="text-xs font-semibold text-zinc-500 mb-2 px-3">{groupName}</h3>
                  <div className="space-y-0.5">
                    {groupChats.map(chat => (
                      <div key={chat.id} className="relative group">
                        <button 
                          onClick={() => switchChat(chat.id)}
                          className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-2 transition-colors ${chat.id === currentChatId ? 'bg-zinc-200/50 text-zinc-900' : 'hover:bg-zinc-200/50 text-zinc-700'}`}
                        >
                          <div className="flex-1 min-w-0">
                            {editingChatId === chat.id ? (
                              <input
                                autoFocus
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                onBlur={() => saveEdit(chat.id)}
                                onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(chat.id); }}
                                className="w-full bg-white border border-indigo-300 rounded px-1 text-sm outline-none"
                                onClick={(e) => e.stopPropagation()}
                              />
                            ) : (
                              <div className="text-sm truncate">{chat.title}</div>
                            )}
                          </div>
                        </button>
                        
                        {/* Chat Actions Dropdown */}
                        <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center">
                          <button 
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              if (activeDropdown?.id === chat.id) {
                                setActiveDropdown(null);
                              } else {
                                const rect = e.currentTarget.getBoundingClientRect();
                                const spaceBelow = window.innerHeight - rect.bottom;
                                const menuHeight = 160;
                                
                                let top = rect.bottom + 8;
                                if (spaceBelow < menuHeight) {
                                  top = rect.top - menuHeight - 8;
                                }
                                
                                setActiveDropdown({
                                  id: chat.id,
                                  top: top,
                                  right: window.innerWidth - rect.right
                                });
                              }
                            }}
                            className={`p-1 rounded-md transition-all ${activeDropdown?.id === chat.id ? 'bg-zinc-200 text-zinc-800 opacity-100' : 'text-zinc-400 hover:text-zinc-700 opacity-0 group-hover:opacity-100'}`}
                          >
                            <MoreHorizontal size={16} />
                          </button>
                          
                          {activeDropdown?.id === chat.id && createPortal(
                            <>
                              <div className="fixed inset-0 z-[100]" onClick={(e) => { e.stopPropagation(); setActiveDropdown(null); }}></div>
                              <div 
                                className="fixed w-48 bg-white rounded-2xl shadow-2xl border border-zinc-200 py-2 z-[110] animate-in fade-in zoom-in duration-200"
                                style={{ top: `${activeDropdown.top}px`, right: `${activeDropdown.right}px` }}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="px-3 py-1.5 mb-1 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Optionen</div>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); togglePin(e, chat.id); setActiveDropdown(null); }} 
                                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
                                >
                                  <Pin size={16} className={chat.isPinned ? 'text-indigo-600' : 'text-zinc-400'} /> 
                                  <span className="flex-1 text-left">{chat.isPinned ? 'Loslösen' : 'Anpinnen'}</span>
                                </button>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); startEditing(e, chat.id, chat.title); setActiveDropdown(null); }} 
                                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
                                >
                                  <Edit2 size={16} className="text-zinc-400" /> 
                                  <span className="flex-1 text-left">Umbenennen</span>
                                </button>
                                <div className="h-px bg-zinc-100 my-1 mx-2"></div>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); deleteChat(e, chat.id); setActiveDropdown(null); }} 
                                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                                >
                                  <Trash2 size={16} className="text-red-500" /> 
                                  <span className="flex-1 text-left">Löschen</span>
                                </button>
                              </div>
                            </>,
                            document.body
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
        
        <div className="p-3 relative">
          <button 
            onClick={() => { setIsUserMenuOpen(!isUserMenuOpen); setIsHelpSubmenuOpen(false); }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-200 text-zinc-700 transition-colors"
          >
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm overflow-hidden" style={{ backgroundColor: `var(--color-${avatarColor}-500, ${avatarColor === 'indigo' ? '#6366f1' : avatarColor === 'emerald' ? '#10b981' : avatarColor === 'rose' ? '#f43f5e' : avatarColor === 'amber' ? '#f59e0b' : avatarColor === 'sky' ? '#0ea5e9' : '#a855f7'})` }}>
              {userAvatar ? <img src={userAvatar} className="w-full h-full object-cover" /> : userName.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 text-left truncate">
              <div className="font-medium text-sm flex items-center gap-2">
                {userName}
                {userPlan === 'pro' && <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-700 text-[10px] font-bold rounded uppercase tracking-wide">Pro</span>}
                {userPlan === 'enterprise' && <span className="px-1.5 py-0.5 bg-zinc-900 text-white text-[10px] font-bold rounded uppercase tracking-wide">Ent</span>}
              </div>
            </div>
          </button>
          
          {isUserMenuOpen && (
            <div className="absolute bottom-full left-3 right-3 mb-2 bg-white rounded-2xl shadow-xl border border-zinc-200 overflow-hidden z-50 py-2">
              <button 
                onClick={() => { setIsProfileModalOpen(true); setIsUserMenuOpen(false); }}
                className="w-full px-4 py-3 border-b border-zinc-100 text-left hover:bg-zinc-50 transition-colors"
              >
                <div className="font-medium text-zinc-900 truncate">{userName}</div>
                <div className="text-xs text-zinc-500 truncate">{userEmail}</div>
              </button>
              
              <div className="py-1">
                <button 
                  onClick={() => { setIsUpgradeModalOpen(true); setIsUserMenuOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
                >
                  <Sparkles size={16} className="text-indigo-600" />
                  <span className="flex-1 text-left">{userPlan === 'free' ? 'Plan Upgraden' : 'Plan verwalten'}</span>
                </button>
              </div>
              
              <div className="py-1 border-t border-zinc-100">
                <button 
                  onClick={() => { setSettingsTab('personalization'); setIsSettingsOpen(true); setIsUserMenuOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
                >
                  <User size={16} className="text-zinc-400" />
                  <span className="flex-1 text-left">Personalisierung</span>
                </button>
                <button 
                  onClick={() => { setSettingsTab('general'); setIsSettingsOpen(true); setIsUserMenuOpen(false); }}
                  className="w-full flex items-center gap-3 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
                >
                  <Settings size={16} className="text-zinc-400" />
                  <span className="flex-1 text-left">Einstellungen</span>
                </button>
              </div>
              
              <div className="py-1 border-t border-zinc-100">
                <button 
                  onClick={(e) => { e.stopPropagation(); setIsHelpSubmenuOpen(!isHelpSubmenuOpen); }}
                  className={`w-full flex items-center gap-3 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100 transition-colors group ${isHelpSubmenuOpen ? 'bg-zinc-50' : ''}`}
                >
                  <HelpCircle size={16} className="text-zinc-400" />
                  <span className="flex-1 text-left">Hilfe</span>
                  <ChevronRight size={16} className="text-zinc-400" />
                </button>
                <button className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors">
                  <LogOut size={16} className="text-red-500" />
                  <span className="flex-1 text-left">Abmelden</span>
                </button>
              </div>
            </div>
          )}
          
          {/* Help Submenu */}
          {isUserMenuOpen && isHelpSubmenuOpen && (
            <div className="absolute bottom-full left-full ml-2 mb-2 w-60 bg-white rounded-2xl shadow-xl border border-zinc-200 overflow-hidden z-50 py-2 animate-in fade-in slide-in-from-left-2 duration-200">
              <button 
                onClick={() => { setIsHelpCenterOpen(true); setIsUserMenuOpen(false); setIsHelpSubmenuOpen(false); }}
                className="w-full flex items-center gap-3 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
              >
                <HelpCircle size={16} className="text-zinc-400" />
                <span className="flex-1 text-left">Hilfecenter</span>
              </button>
              <button 
                onClick={() => { setIsReleaseNotesOpen(true); setIsUserMenuOpen(false); setIsHelpSubmenuOpen(false); }}
                className="w-full flex items-center gap-3 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
              >
                <PenTool size={16} className="text-zinc-400" />
                <span className="flex-1 text-left">Release-Hinweise</span>
              </button>
              <button 
                onClick={() => { setIsTermsOpen(true); setIsUserMenuOpen(false); setIsHelpSubmenuOpen(false); }}
                className="w-full flex items-center gap-3 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
              >
                <FileText size={16} className="text-zinc-400" />
                <span className="flex-1 text-left">AGB und Richtlinien</span>
              </button>
              <button 
                onClick={() => { setIsReportBugModalOpen(true); setIsUserMenuOpen(false); setIsHelpSubmenuOpen(false); }}
                className="w-full flex items-center gap-3 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
              >
                <Bug size={16} className="text-zinc-400" />
                <span className="flex-1 text-left">Fehler melden</span>
              </button>
              <button 
                onClick={() => { setIsDownloadAppsModalOpen(true); setIsUserMenuOpen(false); setIsHelpSubmenuOpen(false); }}
                className="w-full flex items-center gap-3 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
              >
                <Download size={16} className="text-zinc-400" />
                <span className="flex-1 text-left">Apps herunterladen</span>
              </button>
              <button 
                onClick={() => { setIsShortcutsModalOpen(true); setIsUserMenuOpen(false); setIsHelpSubmenuOpen(false); }}
                className="w-full flex items-center gap-3 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
              >
                <Keyboard size={16} className="text-zinc-400" />
                <span className="flex-1 text-left">Tastaturkürzel</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div 
        className="flex-1 flex flex-col min-w-0 relative bg-white"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {isDragging && (
          <div className="absolute inset-0 z-[100] bg-indigo-600/10 backdrop-blur-[2px] border-4 border-dashed border-indigo-500 m-4 rounded-3xl flex flex-col items-center justify-center pointer-events-none">
            <div className="bg-white p-6 rounded-full shadow-2xl mb-4">
              <Plus size={48} className="text-indigo-600 animate-bounce" />
            </div>
            <p className="text-2xl font-bold text-indigo-700">Dateien hier ablegen</p>
            <p className="text-indigo-500 mt-2">Lasse los, um die Dateien hinzuzufügen</p>
          </div>
        )}
        {/* Floating Menu Button */}
        <div className={`absolute top-4 left-4 z-20 transition-all duration-500 cubic-bezier(0.4, 0, 0.2, 1) ${isSidebarOpen ? 'opacity-0 scale-90 pointer-events-none' : 'opacity-100 scale-100'}`}>
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 hover:bg-zinc-100 rounded-lg text-zinc-600 transition-colors"
            aria-label="Menü öffnen"
          >
            <PanelLeftOpen size={20} />
          </button>
        </div>

        {/* Chat Area */}
        <main className={`flex-1 overflow-y-auto p-4 sm:p-6 ${messages.length === 0 ? 'flex flex-col' : 'pt-20'}`}>
          {isLiveMode && (
            <div className="fixed inset-0 z-[60] bg-indigo-900/95 backdrop-blur-xl flex flex-col items-center justify-center text-white p-6">
              <div className="relative mb-12">
                <div className="absolute inset-0 bg-indigo-500 rounded-full animate-ping opacity-20 scale-150"></div>
                <div className="w-32 h-32 bg-indigo-600 rounded-full flex items-center justify-center shadow-2xl relative z-10">
                  <Radio size={64} className="animate-pulse" />
                </div>
              </div>
              <h2 className="text-3xl font-bold mb-4">Live Modus Aktiviert</h2>
              <p className="text-indigo-200 text-center max-w-md mb-8">
                Du befindest dich jetzt im Echtzeit-Sprachmodus. Universum hört zu und antwortet direkt per Sprache.
              </p>
              <div className="flex gap-4">
                <button 
                  onClick={() => setIsLiveMode(false)}
                  className="px-8 py-3 bg-white text-indigo-900 rounded-2xl font-bold hover:bg-indigo-50 transition-colors"
                >
                  Beenden
                </button>
              </div>
              <div className="mt-12 flex items-center gap-2 text-indigo-300/50 text-xs font-mono uppercase tracking-widest">
                <span className="w-2 h-2 bg-indigo-400 rounded-full animate-pulse"></span>
                Streaming Audio active
              </div>
            </div>
          )}
          {messages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center max-w-3xl mx-auto w-full -mt-10">
              <h2 className="text-4xl sm:text-5xl font-semibold text-zinc-800 tracking-tight mb-4 text-center">
                {getGreeting()}, ich bin Universum
              </h2>
              <p className="text-xl text-zinc-500 mb-10 text-center">
                Wie kann ich dir heute helfen?
              </p>
              
              {renderInputForm()}
            </div>
          ) : (
            messageList
          )}
        </main>

        {/* Input Area */}
        {messages.length > 0 && (
          <div className="p-4 sm:p-6 flex-shrink-0 bg-gradient-to-t from-zinc-50 via-zinc-50 to-transparent">
            <div className="max-w-4xl mx-auto relative">
              {renderInputForm()}
            </div>
          </div>
        )}
      </div>

      {/* Drawing Modal */}
      {isDrawingMode && (
        <DrawingModal 
          onClose={() => setIsDrawingMode(false)} 
          onSave={(dataUrl) => {
            setAttachments(prev => [...prev, {
              dataUrl,
              mimeType: 'image/png',
              name: 'Skizze.png'
            }]);
            setIsDrawingMode(false);
          }} 
        />
      )}

      {/* Attachment Edit Modal */}
      {editingAttachmentIndex !== null && (
        <div className="fixed inset-0 bg-black/50 z-[70] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
            <div className="p-4 border-b border-zinc-100 flex justify-between items-center">
              <h3 className="font-semibold text-zinc-800">Datei ansehen / bearbeiten</h3>
              <button onClick={() => setEditingAttachmentIndex(null)} className="text-zinc-400 hover:text-zinc-700">
                <X size={20} />
              </button>
            </div>
            <div className="p-4 flex-1 overflow-hidden flex flex-col">
              <textarea
                value={editingAttachmentContent}
                onChange={(e) => setEditingAttachmentContent(e.target.value)}
                className="w-full h-full min-h-[300px] p-3 border border-zinc-200 rounded-xl resize-none focus:ring-2 focus:ring-indigo-400 outline-none font-mono text-sm"
              />
            </div>
            <div className="p-4 border-t border-zinc-100 flex justify-end gap-2">
              <button onClick={() => setEditingAttachmentIndex(null)} className="px-4 py-2 text-zinc-600 hover:bg-zinc-100 rounded-xl font-medium transition-colors">Abbrechen</button>
              <button onClick={() => {
                setAttachments(prev => prev.map((att, i) => i === editingAttachmentIndex ? { ...att, textContent: editingAttachmentContent } : att));
                setEditingAttachmentIndex(null);
              }} className="px-4 py-2 bg-indigo-600 text-white hover:bg-indigo-700 rounded-xl font-medium transition-colors">Speichern</button>
            </div>
          </div>
        </div>
      )}

      {/* Search Modal */}
      {isSearchModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[10vh] bg-black/50 backdrop-blur-sm" onClick={() => setIsSearchModalOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col overflow-hidden max-h-[80vh] animate-in fade-in zoom-in duration-200" onClick={e => e.stopPropagation()}>
            <div className="p-4 border-b border-zinc-100 flex items-center gap-3">
              <Search size={20} className="text-zinc-400" />
              <input
                autoFocus
                type="text"
                placeholder="Chats suchen..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 bg-transparent border-none outline-none text-lg text-zinc-800 placeholder-zinc-400"
              />
              <button onClick={() => setIsSearchModalOpen(false)} className="p-2 hover:bg-zinc-100 rounded-full transition-colors">
                <X size={20} className="text-zinc-500" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              {Object.values(groupedChats).every(group => group.length === 0) ? (
                <div className="text-center text-zinc-500 py-12">
                  Keine Chats gefunden.
                </div>
              ) : (
                Object.entries(groupedChats).map(([groupName, groupChats]) => {
                  if (groupChats.length === 0) return null;
                  return (
                    <div key={groupName} className="mb-4">
                      <h3 className="text-xs font-semibold text-zinc-500 mb-2 px-4 uppercase tracking-wider">{groupName}</h3>
                      <div className="space-y-1">
                        {groupChats.map(chat => (
                          <button 
                            key={chat.id}
                            onClick={() => { switchChat(chat.id); setIsSearchModalOpen(false); }}
                            className="w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 hover:bg-zinc-100 transition-colors"
                          >
                            <MessageSquare size={18} className="text-zinc-400" />
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium text-zinc-800 truncate">{chat.title}</div>
                              <div className="text-xs text-zinc-500 truncate mt-0.5">
                                {new Date(chat.createdAt).toLocaleDateString('de-DE', { day: '2-digit', month: 'short', year: 'numeric' })}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Projects Modal */}
      {isProjectsModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={closeProjectsModal}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col overflow-hidden h-[80vh] animate-in fade-in zoom-in duration-200" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
              <div className="flex items-center gap-3">
                {activeProjectId && !isCreatingProject && (
                  <button onClick={() => setActiveProjectId(null)} className="p-2 hover:bg-zinc-200 rounded-full transition-colors mr-2">
                    <ArrowLeft size={20} className="text-zinc-600" />
                  </button>
                )}
                <div>
                  <h2 className="text-2xl font-semibold text-zinc-900">
                    {activeProjectId && !isCreatingProject 
                      ? projects.find(p => p.id === activeProjectId)?.name || 'Projekt'
                      : 'Projekte'}
                  </h2>
                  <p className="text-sm text-zinc-500 mt-1">
                    {activeProjectId && !isCreatingProject 
                      ? 'Verwalte die Chats in diesem Projekt'
                      : 'Organisiere deine Chats und Dokumente in Projekten'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {!activeProjectId && !isCreatingProject && projects.length > 0 && (
                  <button onClick={createProject} className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-xl hover:bg-indigo-700 transition-colors shadow-sm flex items-center gap-2">
                    <Plus size={16} />
                    Neues Projekt
                  </button>
                )}
                <button onClick={closeProjectsModal} className="p-2 hover:bg-zinc-200 rounded-full transition-colors">
                  <X size={20} className="text-zinc-500" />
                </button>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-8">
              {isCreatingProject ? (
                <div className="flex flex-col items-center justify-center text-center h-full max-w-md mx-auto">
                  <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mb-6">
                    <LayoutGrid size={32} className="text-indigo-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-zinc-900 mb-2">Neues Projekt erstellen</h3>
                  <p className="text-zinc-500 mb-8">
                    Gib deinem Projekt einen Namen, um deine Arbeit besser zu organisieren.
                  </p>
                  <form onSubmit={submitCreateProject} className="w-full">
                    <input
                      autoFocus
                      type="text"
                      placeholder="Projektname..."
                      value={newProjectName}
                      onChange={(e) => setNewProjectName(e.target.value)}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition-all mb-4 text-zinc-800"
                    />
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => setIsCreatingProject(false)} className="flex-1 px-4 py-3 bg-white border border-zinc-200 text-zinc-700 font-medium rounded-xl hover:bg-zinc-50 transition-colors">
                        Abbrechen
                      </button>
                      <button type="submit" disabled={!newProjectName.trim()} className="flex-1 px-4 py-3 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                        Erstellen
                      </button>
                    </div>
                  </form>
                </div>
              ) : activeProjectId ? (
                <div className="space-y-6">
                  <div className="flex flex-wrap gap-3 mb-8">
                    <button onClick={() => createChatInProject(activeProjectId)} className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-xl hover:bg-indigo-700 transition-colors shadow-sm flex items-center gap-2">
                      <Plus size={16} />
                      Neuer Chat im Projekt
                    </button>
                    {currentChatId && chats.find(c => c.id === currentChatId)?.projectId !== activeProjectId && (
                      <button onClick={() => addCurrentChatToProject(activeProjectId)} className="px-4 py-2 bg-white border border-zinc-200 text-zinc-700 text-sm font-medium rounded-xl hover:bg-zinc-50 transition-colors shadow-sm flex items-center gap-2">
                        <Plus size={16} />
                        Aktuellen Chat hinzufügen
                      </button>
                    )}
                  </div>
                  
                  <h3 className="text-lg font-medium text-zinc-900 mb-4">Chats in diesem Projekt</h3>
                  {chats.filter(c => c.projectId === activeProjectId).length === 0 ? (
                    <div className="text-center py-12 bg-zinc-50 rounded-2xl border border-zinc-100">
                      <MessageSquare size={32} className="mx-auto text-zinc-300 mb-3" />
                      <p className="text-zinc-500">Noch keine Chats in diesem Projekt.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {chats.filter(c => c.projectId === activeProjectId).map(chat => (
                        <div 
                          key={chat.id} 
                          onClick={() => { setCurrentChatId(chat.id); closeProjectsModal(); }}
                          className="flex items-center justify-between p-4 bg-white border border-zinc-200 rounded-xl hover:border-indigo-300 hover:shadow-sm cursor-pointer group transition-all"
                        >
                          <div className="flex items-center gap-3 overflow-hidden">
                            <MessageSquare size={18} className="text-indigo-500 shrink-0" />
                            <span className="font-medium text-zinc-800 truncate">{chat.title}</span>
                          </div>
                          <button 
                            onClick={(e) => removeChatFromProject(e, chat.id)}
                            className="p-1.5 text-zinc-400 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all shrink-0"
                            title="Aus Projekt entfernen"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : projects.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center h-full">
                  <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mb-6">
                    <LayoutGrid size={32} className="text-indigo-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-zinc-900 mb-2">Noch keine Projekte vorhanden</h3>
                  <p className="text-zinc-500 max-w-md mb-8">
                    Erstelle ein neues Projekt, um deine Chats, Dokumente und Ideen an einem Ort zu bündeln und besser zu organisieren.
                  </p>
                  <button onClick={createProject} className="px-6 py-3 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition-colors shadow-sm flex items-center gap-2">
                    <Sparkles size={18} />
                    Neues Projekt erstellen
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {projects.map(project => (
                    <div key={project.id} onClick={() => setActiveProjectId(project.id)} className="bg-white border border-zinc-200 rounded-2xl p-5 hover:border-indigo-300 hover:shadow-md transition-all group cursor-pointer">
                      <div className="flex items-start justify-between mb-4">
                        <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                          <LayoutGrid size={20} />
                        </div>
                        <button onClick={(e) => deleteProject(e, project.id)} className="p-1.5 text-zinc-400 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all">
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <h3 className="font-semibold text-zinc-900 mb-1 truncate">{project.name}</h3>
                      <p className="text-xs text-zinc-500">
                        Erstellt am {new Date(project.createdAt).toLocaleDateString('de-DE')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {isSettingsOpen && (
        <SettingsModal 
          onClose={() => setIsSettingsOpen(false)} 
          userName={userName} setUserName={setUserName}
          theme={theme} setTheme={setTheme}
          language={language} setLanguage={setLanguage}
          enterToSend={enterToSend} setEnterToSend={setEnterToSend}
          customInstructions={customInstructions} setCustomInstructions={setCustomInstructions}
          nickname={nickname} setNickname={setNickname}
          job={job} setJob={setJob}
          aboutMe={aboutMe} setAboutMe={setAboutMe}
          avatarColor={avatarColor} setAvatarColor={setAvatarColor}
          temperature={temperature} setTemperature={setTemperature}
          useWebSearch={useWebSearch} setUseWebSearch={setUseWebSearch}
          chats={chats} setChats={setChats} setCurrentChatId={setCurrentChatId}
          userMemory={userMemory} setUserMemory={setUserMemory}
          initialTab={settingsTab}
        />
      )}

      {/* Profile Modal */}
      {isProfileModalOpen && (
        <ProfileModal 
          onClose={() => setIsProfileModalOpen(false)}
          userName={userName} setUserName={setUserName}
          userHandle={userHandle} setUserHandle={setUserHandle}
          userAvatar={userAvatar} setUserAvatar={setUserAvatar}
          avatarColor={avatarColor}
        />
      )}

      {/* Apps Modal */}
      {isAppsModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsAppsModalOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col overflow-hidden h-[80vh] animate-in fade-in zoom-in duration-200" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-2xl font-semibold text-zinc-900">Apps</h2>
                  <p className="text-sm text-zinc-500 mt-1">
                    Entdecke spezialisierte Tools für deine Aufgaben
                  </p>
                </div>
              </div>
              <button onClick={() => setIsAppsModalOpen(false)} className="p-2 hover:bg-zinc-200 rounded-full transition-colors">
                <X size={20} className="text-zinc-500" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  { name: 'Bild Generator', icon: ImageIcon, desc: 'Erstelle atemberaubende Bilder mit KI', prompt: 'Erstelle ein Bild von...' },
                  { name: 'Code Assistent', icon: SquarePen, desc: 'Hilfe bei Programmierung und Debugging', prompt: 'Hilf mir beim Programmieren von...' },
                  { name: 'Übersetzer', icon: Globe, desc: 'Übersetze Texte in jede Sprache', prompt: 'Übersetze folgenden Text...' },
                  { name: 'Texter', icon: FileText, desc: 'Schreibe Blogposts, E-Mails und mehr', prompt: 'Schreibe einen Text über...' },
                  { name: 'Mathe Genie', icon: Hexagon, desc: 'Löse komplexe mathematische Probleme', prompt: 'Löse diese Matheaufgabe...' },
                  { name: 'Reiseplaner', icon: Compass, desc: 'Plane deinen nächsten Urlaub', prompt: 'Plane eine Reise nach...' },
                ].map((app, idx) => (
                  <button 
                    key={idx}
                    onClick={() => {
                      setIsAppsModalOpen(false);
                      createNewChat();
                      setInput(app.prompt);
                    }}
                    className="flex flex-col items-start p-6 bg-white border border-zinc-200 rounded-2xl hover:border-indigo-300 hover:shadow-md transition-all group text-left"
                  >
                    <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <app.icon size={24} className="text-indigo-600" />
                    </div>
                    <h3 className="font-semibold text-zinc-900 mb-1">{app.name}</h3>
                    <p className="text-sm text-zinc-500">{app.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Download Apps Modal */}
      {isDownloadAppsModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsDownloadAppsModalOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
                  <Download size={20} className="text-indigo-600" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-zinc-900">Apps herunterladen</h2>
                  <p className="text-sm text-zinc-500">
                    Installiere Universum auf deinen Geräten für den besten Zugriff
                  </p>
                </div>
              </div>
              <button onClick={() => setIsDownloadAppsModalOpen(false)} className="p-2 hover:bg-zinc-200 rounded-full transition-colors">
                <X size={20} className="text-zinc-500" />
              </button>
            </div>
            
            <div className="p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Windows */}
              <div className="flex flex-col items-center text-center p-6 border border-zinc-200 rounded-2xl hover:border-indigo-300 hover:shadow-md transition-all group">
                <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Monitor size={32} className="text-blue-600" />
                </div>
                <h3 className="font-semibold text-zinc-900 mb-2">Windows</h3>
                <p className="text-xs text-zinc-500 mb-6">
                  Für Windows 10 und 11.
                  <br />
                  Installiere als App.
                </p>
                <button 
                  onClick={() => {
                    if (deferredPrompt) {
                      deferredPrompt.prompt();
                      deferredPrompt.userChoice.then((choiceResult: any) => {
                        if (choiceResult.outcome === 'accepted') {
                          console.log('User accepted the install prompt');
                        } else {
                          console.log('User dismissed the install prompt');
                        }
                        setDeferredPrompt(null);
                      });
                    } else {
                      alert('Die App ist bereits installiert oder dein Browser unterstützt die Installation nicht. Öffne das Browser-Menü und wähle "App installieren" oder "Zum Startbildschirm hinzufügen".');
                    }
                  }}
                  className="w-full py-2.5 bg-zinc-900 text-white text-sm font-medium rounded-xl hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2"
                >
                  <Download size={16} />
                  {deferredPrompt ? 'Installieren' : 'Bereits installiert?'}
                </button>
              </div>

              {/* macOS */}
              <div className="flex flex-col items-center text-center p-6 border border-zinc-200 rounded-2xl hover:border-indigo-300 hover:shadow-md transition-all group">
                <div className="w-16 h-16 bg-zinc-100 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Apple size={32} className="text-zinc-900" />
                </div>
                <h3 className="font-semibold text-zinc-900 mb-2">macOS</h3>
                <p className="text-xs text-zinc-500 mb-6">
                  Für macOS 11+.
                  <br />
                  Installiere über Chrome/Safari.
                </p>
                <button 
                  onClick={() => {
                    if (deferredPrompt) {
                      deferredPrompt.prompt();
                    } else {
                       alert('Klicke in der Adressleiste auf das Installieren-Symbol oder im Menü auf "Zum Dock hinzufügen".');
                    }
                  }}
                  className="w-full py-2.5 bg-zinc-900 text-white text-sm font-medium rounded-xl hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2"
                >
                  <Download size={16} />
                  Installieren
                </button>
              </div>

              {/* Mobile (iOS/Android) */}
              <div className="flex flex-col items-center text-center p-6 border border-zinc-200 rounded-2xl hover:border-indigo-300 hover:shadow-md transition-all group">
                <div className="w-16 h-16 bg-green-50 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Smartphone size={32} className="text-green-600" />
                </div>
                <h3 className="font-semibold text-zinc-900 mb-2">iOS & Android</h3>
                <p className="text-xs text-zinc-500 mb-6">
                  Installiere als PWA.
                  <br />
                  "Zum Home-Bildschirm"
                </p>
                <button 
                  onClick={() => {
                    if (deferredPrompt) {
                      deferredPrompt.prompt();
                    } else {
                      alert('Auf deinem Smartphone: Tippe im Browser auf "Teilen" (iOS) oder das Menü (Android) und wähle "Zum Startbildschirm zufügen".');
                    }
                  }}
                  className="w-full py-2.5 bg-white border border-zinc-200 text-zinc-700 text-sm font-medium rounded-xl hover:bg-zinc-50 transition-colors flex items-center justify-center gap-2"
                >
                  <Smartphone size={16} />
                  Installieren
                </button>
              </div>
            </div>
            
            <div className="p-6 bg-zinc-50 border-t border-zinc-100 text-center">
              <p className="text-xs text-zinc-500">
                Universum ist eine Progressive Web App (PWA) und wird ständig aktualisiert. 
                Die installierten Versionen erhalten Updates automatisch.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Shortcuts Modal */}
      {isShortcutsModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsShortcutsModalOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200" onClick={e => e.stopPropagation()}>
            <div className="p-4 border-b border-zinc-100 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-zinc-900">Tastaturkürzel</h2>
              <button onClick={() => setIsShortcutsModalOpen(false)} className="p-1 hover:bg-zinc-100 rounded-full transition-colors">
                <X size={20} className="text-zinc-500" />
              </button>
            </div>
            <div className="p-2 max-h-[70vh] overflow-y-auto">
              <div className="space-y-1">
                <div className="flex items-center justify-between px-4 py-3 hover:bg-zinc-50 rounded-lg">
                  <span className="text-sm text-zinc-700">Chats suchen</span>
                  <div className="flex gap-1">
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Ctrl</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">K</kbd>
                  </div>
                </div>
                <div className="flex items-center justify-between px-4 py-3 hover:bg-zinc-50 rounded-lg">
                  <span className="text-sm text-zinc-700">Neuen Chat öffnen</span>
                  <div className="flex gap-1">
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Ctrl</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Shift</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">O</kbd>
                  </div>
                </div>
                <div className="flex items-center justify-between px-4 py-3 hover:bg-zinc-50 rounded-lg">
                  <span className="text-sm text-zinc-700">Seitenleiste umschalten</span>
                  <div className="flex gap-1">
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Ctrl</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Shift</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">S</kbd>
                  </div>
                </div>
                
                <div className="px-4 py-2 mt-2">
                  <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Chat</h3>
                </div>

                <div className="flex items-center justify-between px-4 py-3 hover:bg-zinc-50 rounded-lg">
                  <span className="text-sm text-zinc-700">Letzten Codeblock kopieren</span>
                  <div className="flex gap-1">
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Ctrl</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Shift</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">;</kbd>
                  </div>
                </div>
                <div className="flex items-center justify-between px-4 py-3 hover:bg-zinc-50 rounded-lg">
                  <span className="text-sm text-zinc-700">Chat löschen</span>
                  <div className="flex gap-1">
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Ctrl</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Shift</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">⌫</kbd>
                  </div>
                </div>
                <div className="flex items-center justify-between px-4 py-3 hover:bg-zinc-50 rounded-lg">
                  <span className="text-sm text-zinc-700">Auf Chateingabe konzentrieren</span>
                  <div className="flex gap-1">
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Shift</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Esc</kbd>
                  </div>
                </div>
                <div className="flex items-center justify-between px-4 py-3 hover:bg-zinc-50 rounded-lg">
                  <span className="text-sm text-zinc-700">Fotos und Dateien hinzufügen</span>
                  <div className="flex gap-1">
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Ctrl</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">U</kbd>
                  </div>
                </div>

                <div className="px-4 py-2 mt-2">
                  <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Einstellungen</h3>
                </div>

                <div className="flex items-center justify-between px-4 py-3 hover:bg-zinc-50 rounded-lg">
                  <span className="text-sm text-zinc-700">Entwicklermodus umschalten</span>
                  <div className="flex gap-1">
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Ctrl</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">.</kbd>
                  </div>
                </div>
                <div className="flex items-center justify-between px-4 py-3 hover:bg-zinc-50 rounded-lg">
                  <span className="text-sm text-zinc-700">Tastaturkürzel anzeigen</span>
                  <div className="flex gap-1">
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Ctrl</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">/</kbd>
                  </div>
                </div>
                <div className="flex items-center justify-between px-4 py-3 hover:bg-zinc-50 rounded-lg">
                  <span className="text-sm text-zinc-700">Individuelle Hinweise einrichten</span>
                  <div className="flex gap-1">
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Ctrl</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">Shift</kbd>
                    <span className="text-zinc-300 self-center">+</span>
                    <kbd className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-500 font-sans min-w-[24px] text-center">I</kbd>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Help Center Modal */}
      {isHelpCenterOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsHelpCenterOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden animate-in fade-in zoom-in duration-200 h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
                  <HelpCircle size={20} className="text-indigo-600" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-zinc-900">Hilfecenter</h2>
                  <p className="text-sm text-zinc-500">
                    Finde Antworten auf deine Fragen
                  </p>
                </div>
              </div>
              <button onClick={() => setIsHelpCenterOpen(false)} className="p-2 hover:bg-zinc-200 rounded-full transition-colors">
                <X size={20} className="text-zinc-500" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-8">
              <div className="mb-8">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-zinc-400" size={20} />
                  <input 
                    type="text" 
                    placeholder="Wonach suchst du?" 
                    className="w-full pl-12 pr-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
                <div className="p-6 border border-zinc-200 rounded-2xl hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer">
                  <MessageSquare size={24} className="text-indigo-500 mb-4" />
                  <h3 className="font-semibold text-zinc-900 mb-2">Erste Schritte</h3>
                  <p className="text-sm text-zinc-500">Lerne die Grundlagen von Universum kennen und starte deinen ersten Chat.</p>
                </div>
                <div className="p-6 border border-zinc-200 rounded-2xl hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer">
                  <ImageIcon size={24} className="text-pink-500 mb-4" />
                  <h3 className="font-semibold text-zinc-900 mb-2">Bilder & Medien</h3>
                  <p className="text-sm text-zinc-500">Wie du Bilder generierst, bearbeitest und Dateien hochlädst.</p>
                </div>
                <div className="p-6 border border-zinc-200 rounded-2xl hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer">
                  <CreditCard size={24} className="text-green-500 mb-4" />
                  <h3 className="font-semibold text-zinc-900 mb-2">Abrechnung & Pläne</h3>
                  <p className="text-sm text-zinc-500">Alles über Abonnements, Limits und Zahlungen.</p>
                </div>
                <div className="p-6 border border-zinc-200 rounded-2xl hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer">
                  <Shield size={24} className="text-blue-500 mb-4" />
                  <h3 className="font-semibold text-zinc-900 mb-2">Datenschutz & Sicherheit</h3>
                  <p className="text-sm text-zinc-500">Wie wir deine Daten schützen und verarbeiten.</p>
                </div>
              </div>

              <h3 className="text-lg font-semibold text-zinc-900 mb-4">Häufig gestellte Fragen</h3>
              <div className="space-y-4">
                <details className="group border border-zinc-200 rounded-xl overflow-hidden">
                  <summary className="flex items-center justify-between p-4 cursor-pointer bg-white hover:bg-zinc-50 transition-colors">
                    <span className="font-medium text-zinc-800">Welche KI-Modelle verwendet Universum?</span>
                    <ChevronDown size={18} className="text-zinc-400 group-open:rotate-180 transition-transform" />
                  </summary>
                  <div className="p-4 bg-zinc-50 text-sm text-zinc-600 border-t border-zinc-200">
                    Universum nutzt die neuesten Gemini-Modelle von Google, einschließlich Gemini 1.5 Pro und Flash, sowie spezialisierte Modelle für Bild- und Videogenerierung.
                  </div>
                </details>
                <details className="group border border-zinc-200 rounded-xl overflow-hidden">
                  <summary className="flex items-center justify-between p-4 cursor-pointer bg-white hover:bg-zinc-50 transition-colors">
                    <span className="font-medium text-zinc-800">Kann ich meine Chats exportieren?</span>
                    <ChevronDown size={18} className="text-zinc-400 group-open:rotate-180 transition-transform" />
                  </summary>
                  <div className="p-4 bg-zinc-50 text-sm text-zinc-600 border-t border-zinc-200">
                    Ja, du kannst einzelne Code-Blöcke kopieren oder ganze Chats über die Export-Funktion (bald verfügbar) sichern.
                  </div>
                </details>
                <details className="group border border-zinc-200 rounded-xl overflow-hidden">
                  <summary className="flex items-center justify-between p-4 cursor-pointer bg-white hover:bg-zinc-50 transition-colors">
                    <span className="font-medium text-zinc-800">Wie funktioniert das Limit für kostenlose Nutzer?</span>
                    <ChevronDown size={18} className="text-zinc-400 group-open:rotate-180 transition-transform" />
                  </summary>
                  <div className="p-4 bg-zinc-50 text-sm text-zinc-600 border-t border-zinc-200">
                    Kostenlose Nutzer haben ein tägliches Limit von 5 Bildgenerierungen und keinen Zugriff auf Videogenerierung oder das Pro-Modell. Diese Limits werden jeden Tag um Mitternacht zurückgesetzt.
                  </div>
                </details>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Release Notes Modal */}
      {isReleaseNotesOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsReleaseNotesOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200 h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
                  <Sparkles size={20} className="text-indigo-600" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-zinc-900">Release-Hinweise</h2>
                  <p className="text-sm text-zinc-500">
                    Neuigkeiten und Updates
                  </p>
                </div>
              </div>
              <button onClick={() => setIsReleaseNotesOpen(false)} className="p-2 hover:bg-zinc-200 rounded-full transition-colors">
                <X size={20} className="text-zinc-500" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-8">
              <div className="relative pl-8 border-l-2 border-zinc-200 space-y-12">
                <div className="relative">
                  <div className="absolute -left-[41px] top-0 w-5 h-5 rounded-full bg-indigo-600 border-4 border-white shadow-sm"></div>
                  <div className="mb-2 flex items-center gap-3">
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-xs font-medium">Neu</span>
                    <span className="text-sm text-zinc-500">März 2026</span>
                  </div>
                  <h3 className="text-lg font-semibold text-zinc-900 mb-3">Universum 2.0</h3>
                  <ul className="space-y-2 text-zinc-600 text-sm">
                    <li className="flex items-start gap-2">
                      <Check size={16} className="text-green-500 mt-0.5 shrink-0" />
                      <span>Einführung von Projekten zur besseren Organisation von Chats.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check size={16} className="text-green-500 mt-0.5 shrink-0" />
                      <span>Neuer Apps-Bereich mit spezialisierten Tools.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check size={16} className="text-green-500 mt-0.5 shrink-0" />
                      <span>Verbesserte Bild- und Videogenerierung mit Gemini 2.5 und Veo.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check size={16} className="text-green-500 mt-0.5 shrink-0" />
                      <span>Umfassende Tastaturkürzel für schnellere Navigation.</span>
                    </li>
                  </ul>
                </div>

                <div className="relative">
                  <div className="absolute -left-[41px] top-0 w-5 h-5 rounded-full bg-zinc-300 border-4 border-white shadow-sm"></div>
                  <div className="mb-2 flex items-center gap-3">
                    <span className="text-sm text-zinc-500">Februar 2026</span>
                  </div>
                  <h3 className="text-lg font-semibold text-zinc-900 mb-3">Performance Update</h3>
                  <ul className="space-y-2 text-zinc-600 text-sm">
                    <li className="flex items-start gap-2">
                      <Check size={16} className="text-green-500 mt-0.5 shrink-0" />
                      <span>Schnellere Antwortzeiten durch optimiertes Streaming.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check size={16} className="text-green-500 mt-0.5 shrink-0" />
                      <span>Reduzierter Speicherverbrauch bei langen Chats.</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Terms Modal */}
      {isTermsOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsTermsOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden animate-in fade-in zoom-in duration-200 h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
                  <FileText size={20} className="text-indigo-600" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-zinc-900">AGB und Richtlinien</h2>
                  <p className="text-sm text-zinc-500">
                    Rechtliche Informationen und Nutzungsbedingungen
                  </p>
                </div>
              </div>
              <button onClick={() => setIsTermsOpen(false)} className="p-2 hover:bg-zinc-200 rounded-full transition-colors">
                <X size={20} className="text-zinc-500" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-8 text-zinc-700 leading-relaxed">
              <div className="prose prose-zinc max-w-none">
                <h3>1. Allgemeine Geschäftsbedingungen (AGB)</h3>
                <p>
                  Willkommen bei Universum. Durch die Nutzung unserer Dienste stimmen Sie diesen Bedingungen zu. Bitte lesen Sie sie sorgfältig durch.
                </p>
                
                <h4>1.1 Nutzung der Dienste</h4>
                <p>
                  Sie dürfen unsere Dienste nur im Rahmen der gesetzlichen Bestimmungen nutzen. Wir behalten uns das Recht vor, den Zugang zu sperren, wenn Sie gegen diese Bedingungen verstoßen.
                </p>

                <h4>1.2 Benutzerkonto</h4>
                <p>
                  Für einige Funktionen ist ein Benutzerkonto erforderlich. Sie sind für die Sicherheit Ihres Passworts verantwortlich.
                </p>

                <h3>2. Datenschutzrichtlinie</h3>
                <p>
                  Wir nehmen den Schutz Ihrer persönlichen Daten sehr ernst.
                </p>
                
                <h4>2.1 Datenerhebung</h4>
                <p>
                  Wir speichern Chat-Verläufe und Einstellungen lokal auf Ihrem Gerät oder verschlüsselt auf unseren Servern, um Ihnen den Dienst bereitzustellen.
                </p>

                <h4>2.2 Weitergabe an Dritte</h4>
                <p>
                  Wir geben Ihre Daten nicht ohne Ihre Zustimmung an Dritte weiter, es sei denn, dies ist gesetzlich vorgeschrieben.
                </p>

                <h3>3. Nutzungsrichtlinien (Acceptable Use Policy)</h3>
                <p>
                  Es ist untersagt, Universum für illegale, schädliche oder belästigende Zwecke zu verwenden. Dazu gehört die Erstellung von Inhalten, die Hassrede, Gewalt oder Diskriminierung fördern.
                </p>

                <h3>4. Haftungsausschluss</h3>
                <p>
                  Universum wird "wie besehen" bereitgestellt. Wir übernehmen keine Garantie für die Richtigkeit der von der KI generierten Informationen.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upgrade Plan Modal */}
      {isUpgradeModalOpen && (
        <UpgradePlanModal 
          onClose={() => setIsUpgradeModalOpen(false)} 
          currentPlan={userPlan}
          onUpgrade={(plan) => setUserPlan(plan)}
        />
      )}

      {/* Report Bug Modal */}
      {isReportBugModalOpen && (
        <ReportBugModal onClose={() => setIsReportBugModalOpen(false)} />
      )}
    </div>
  );
}

function ReportBugModal({ onClose }: { onClose: () => void }) {
  const [description, setDescription] = useState('');
  const [includeScreenshot, setIncludeScreenshot] = useState(true);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const isMounted = useRef(true);

  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (includeScreenshot) {
      setIsCapturing(true);
      // Capture screenshot, ignoring the modal itself
      const captureScreenshot = async () => {
        try {
          // Small delay to ensure modal is fully rendered/positioned if needed, 
          // but actually we want to ignore it.
          // We can hide the modal temporarily or use ignoreElements
          if (modalRef.current) {
            modalRef.current.style.opacity = '0';
          }
          
          const dataUrl = await toPng(document.body, {
            filter: (node) => {
              // Ignore the modal container if it's somehow captured despite opacity
              return !node.classList?.contains('bug-report-modal');
            },
            skipAutoScale: true,
            cacheBust: true,
          });
          
          if (modalRef.current) {
            modalRef.current.style.opacity = '1';
          }
          
          if (isMounted.current) {
            setScreenshotPreview(dataUrl);
          }
        } catch (err) {
          console.error('Failed to capture screenshot:', err);
          if (modalRef.current) {
            modalRef.current.style.opacity = '1';
          }
        } finally {
          if (isMounted.current) {
            setIsCapturing(false);
          }
        }
      };
      
      // Execute after a brief delay to allow any closing animations of other menus to finish
      setTimeout(captureScreenshot, 300);
    } else {
      setScreenshotPreview(null);
      setIsCapturing(false);
    }
  }, [includeScreenshot]);

  const handleSend = () => {
    setIsSending(true);
    // Simulate sending
    setTimeout(() => {
      setIsSending(false);
      setIsSuccess(true);
      setTimeout(() => {
        onClose();
      }, 2000);
    }, 1500);
  };

  if (isSuccess) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 flex flex-col items-center text-center animate-in zoom-in-95 duration-200">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mb-4">
            <Check size={32} className="text-emerald-600" />
          </div>
          <h3 className="text-xl font-bold text-zinc-900 mb-2">Vielen Dank!</h3>
          <p className="text-zinc-600">Deine Fehlermeldung wurde erfolgreich gesendet. Wir werden uns das Problem ansehen.</p>
        </div>
      </div>
    );
  }

  return (
    <div ref={modalRef} className="bug-report-modal fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center p-4 border-b border-zinc-100">
          <h3 className="text-lg font-semibold text-zinc-900">Was ist passiert?</h3>
          <button onClick={onClose} className="p-2 hover:bg-zinc-100 rounded-full transition-colors text-zinc-500 hover:text-zinc-700">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Beschreibe das aufgetretene Problem"
            className="w-full h-32 p-3 bg-zinc-50 border border-zinc-200 rounded-xl resize-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-sm"
            maxLength={2000}
          />
          <div className="flex justify-end mt-2 text-xs text-zinc-400">
            {description.length}/2000 Zeichen verwendet
          </div>
          
          <p className="text-xs text-zinc-500 mt-4 leading-relaxed">
            Alle Informationen, die du teilst, können überprüft und zum Verbessern von ChatGPT verwendet werden. Wenn du noch Fragen hast, kannst du gerne den <a href="#" className="underline hover:text-zinc-800">Support kontaktieren</a>.
          </p>
          
          <div className="mt-6 flex items-start gap-3">
            <button 
              onClick={() => setIncludeScreenshot(!includeScreenshot)}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${includeScreenshot ? 'bg-indigo-600' : 'bg-zinc-200'}`}
            >
              <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${includeScreenshot ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
            <div className="flex-1">
              <div className="text-sm font-medium text-zinc-900">Screenshot in Meldung aufnehmen</div>
              {includeScreenshot && (
                <div className="mt-3 relative rounded-lg overflow-hidden border border-zinc-200 shadow-sm group min-h-[100px] flex items-center justify-center bg-zinc-50">
                  {isCapturing ? (
                    <div className="flex flex-col items-center gap-2 text-zinc-400">
                      <Loader2 size={24} className="animate-spin" />
                      <span className="text-xs">Screenshot wird erstellt...</span>
                    </div>
                  ) : screenshotPreview ? (
                    <>
                      <img src={screenshotPreview} alt="Screenshot Preview" className="w-full h-auto object-cover opacity-80" />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/10 transition-colors">
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-zinc-400">Kein Screenshot verfügbar</div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        
        <div className="p-4 border-t border-zinc-100 flex justify-end">
          <button 
            onClick={handleSend}
            disabled={!description.trim() || isSending}
            className="px-6 py-2 bg-zinc-900 text-white rounded-full font-medium text-sm hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            {isSending && <Loader2 size={14} className="animate-spin" />}
            Senden
          </button>
        </div>
      </div>
    </div>
  );
}

import confetti from 'canvas-confetti';

function UpgradePlanModal({ onClose, currentPlan, onUpgrade }: { onClose: () => void, currentPlan: 'free' | 'pro' | 'enterprise', onUpgrade: (plan: 'free' | 'pro' | 'enterprise') => void }) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [step, setStep] = useState<'plans' | 'checkout' | 'success'>('plans');
  const [selectedPlan, setSelectedPlan] = useState<'pro' | 'enterprise' | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  
  // Checkout Form State
  const [cardNumber, setCardNumber] = useState('');
  const [cardName, setCardName] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [cvc, setCvc] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSelectPlan = (plan: 'pro' | 'enterprise') => {
    setSelectedPlan(plan);
    setStep('checkout');
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!cardNumber.replace(/\s/g, '').match(/^\d{16}$/)) newErrors.cardNumber = 'Ungültige Kartennummer (16 Ziffern)';
    if (!cardName.trim()) newErrors.cardName = 'Name ist erforderlich';
    if (!expiryDate.match(/^\d{2}\/\d{2}$/)) newErrors.expiryDate = 'Format: MM/YY';
    if (!cvc.match(/^\d{3,4}$/)) newErrors.cvc = 'Ungültiger CVC';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCheckout = () => {
    if (!validateForm()) return;

    setIsProcessing(true);
    // Simulate payment processing
    setTimeout(() => {
      setIsProcessing(false);
      setStep('success');
      if (selectedPlan) {
        onUpgrade(selectedPlan);
      }
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#6366f1', '#a855f7', '#ec4899', '#ffffff']
      });
    }, 2000);
  };

  const formatCardNumber = (value: string) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    const matches = v.match(/\d{4,16}/g);
    const match = matches && matches[0] || '';
    const parts = [];
    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }
    if (parts.length) {
      return parts.join(' ');
    } else {
      return value;
    }
  };

  if (step === 'success') {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 flex flex-col items-center text-center animate-in zoom-in-95 duration-200 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-50 to-purple-50 opacity-50" />
          <div className="relative z-10">
            <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mb-6 mx-auto shadow-sm">
              <Sparkles size={40} className="text-emerald-600" />
            </div>
            <h3 className="text-2xl font-bold text-zinc-900 mb-2">Willkommen bei {selectedPlan === 'pro' ? 'Pro' : 'Enterprise'}!</h3>
            <p className="text-zinc-600 mb-8 leading-relaxed">
              Vielen Dank für dein Upgrade. Du hast jetzt Zugriff auf alle Premium-Funktionen. Deine Rechnung wurde per E-Mail gesendet.
            </p>
            <button 
              onClick={onClose}
              className="w-full py-3 bg-zinc-900 text-white rounded-xl font-medium hover:bg-zinc-800 transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
            >
              Loslegen
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'checkout') {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl overflow-hidden flex max-h-[90vh] animate-in zoom-in-95 duration-200">
          {/* Order Summary */}
          <div className="w-1/3 bg-zinc-50 p-8 border-r border-zinc-100 hidden md:block">
            <h3 className="text-lg font-semibold text-zinc-900 mb-6">Zusammenfassung</h3>
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-medium text-zinc-900">Universum {selectedPlan === 'pro' ? 'Pro' : 'Enterprise'}</div>
                  <div className="text-sm text-zinc-500">Jährliche Abrechnung</div>
                </div>
                <div className="font-medium text-zinc-900">
                  {selectedPlan === 'pro' 
                    ? (billingCycle === 'monthly' ? '20,00 €' : '192,00 €') 
                    : (billingCycle === 'monthly' ? '99,00 €' : '948,00 €')}
                </div>
              </div>
              <div className="h-px bg-zinc-200 my-4" />
              <div className="flex justify-between items-center font-bold text-lg text-zinc-900">
                <span>Summe</span>
                <span>
                  {selectedPlan === 'pro' 
                    ? (billingCycle === 'monthly' ? '20,00 €' : '192,00 €') 
                    : (billingCycle === 'monthly' ? '99,00 €' : '948,00 €')}
                </span>
              </div>
              <div className="mt-8 p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                <div className="flex items-start gap-3">
                  <Shield size={20} className="text-indigo-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-medium text-indigo-900">Sichere Zahlung</div>
                    <div className="text-xs text-indigo-700 mt-1">Deine Zahlungsdaten sind verschlüsselt und sicher.</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Form */}
          <div className="flex-1 p-8 overflow-y-auto">
            <div className="flex justify-between items-center mb-8">
              <button onClick={() => setStep('plans')} className="flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-800 transition-colors">
                <ArrowLeft size={16} /> Zurück
              </button>
              <h3 className="text-xl font-bold text-zinc-900">Zahlungsdetails</h3>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Karteninhaber</label>
                <div className="relative">
                  <input 
                    type="text" 
                    value={cardName}
                    onChange={(e) => setCardName(e.target.value)}
                    placeholder="Max Mustermann"
                    className={`w-full pl-10 pr-4 py-3 bg-white border ${errors.cardName ? 'border-red-300 focus:ring-red-200' : 'border-zinc-200 focus:ring-indigo-100 focus:border-indigo-500'} rounded-xl focus:ring-4 outline-none transition-all`}
                  />
                  <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                </div>
                {errors.cardName && <p className="text-xs text-red-500 mt-1">{errors.cardName}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">Kartennummer</label>
                <div className="relative">
                  <input 
                    type="text" 
                    value={cardNumber}
                    onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                    placeholder="0000 0000 0000 0000"
                    maxLength={19}
                    className={`w-full pl-10 pr-4 py-3 bg-white border ${errors.cardNumber ? 'border-red-300 focus:ring-red-200' : 'border-zinc-200 focus:ring-indigo-100 focus:border-indigo-500'} rounded-xl focus:ring-4 outline-none transition-all font-mono`}
                  />
                  <CreditCard size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                </div>
                {errors.cardNumber && <p className="text-xs text-red-500 mt-1">{errors.cardNumber}</p>}
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">Ablaufdatum</label>
                  <input 
                    type="text" 
                    value={expiryDate}
                    onChange={(e) => {
                      let v = e.target.value.replace(/\D/g, '');
                      if (v.length >= 2) v = v.slice(0, 2) + '/' + v.slice(2, 4);
                      setExpiryDate(v);
                    }}
                    placeholder="MM/YY"
                    maxLength={5}
                    className={`w-full px-4 py-3 bg-white border ${errors.expiryDate ? 'border-red-300 focus:ring-red-200' : 'border-zinc-200 focus:ring-indigo-100 focus:border-indigo-500'} rounded-xl focus:ring-4 outline-none transition-all text-center`}
                  />
                  {errors.expiryDate && <p className="text-xs text-red-500 mt-1">{errors.expiryDate}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">CVC</label>
                  <div className="relative">
                    <input 
                      type="text" 
                      value={cvc}
                      onChange={(e) => setCvc(e.target.value.replace(/\D/g, ''))}
                      placeholder="123"
                      maxLength={4}
                      className={`w-full pl-10 pr-4 py-3 bg-white border ${errors.cvc ? 'border-red-300 focus:ring-red-200' : 'border-zinc-200 focus:ring-indigo-100 focus:border-indigo-500'} rounded-xl focus:ring-4 outline-none transition-all`}
                    />
                    <Shield size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                  </div>
                  {errors.cvc && <p className="text-xs text-red-500 mt-1">{errors.cvc}</p>}
                </div>
              </div>

              <div className="pt-6">
                <button 
                  onClick={handleCheckout}
                  disabled={isProcessing}
                  className="w-full py-4 bg-zinc-900 text-white rounded-xl font-bold hover:bg-zinc-800 transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 size={20} className="animate-spin" />
                      Zahlung wird verarbeitet...
                    </>
                  ) : (
                    <>
                      Jetzt bezahlen ({selectedPlan === 'pro' 
                        ? (billingCycle === 'monthly' ? '20,00 €' : '192,00 €') 
                        : (billingCycle === 'monthly' ? '99,00 €' : '948,00 €')})
                    </>
                  )}
                </button>
                <p className="text-center text-xs text-zinc-400 mt-4">
                  Durch Klicken auf "Jetzt bezahlen" akzeptierst du unsere <a href="#" className="underline">AGB</a> und <a href="#" className="underline">Datenschutzrichtlinien</a>.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center p-6 border-b border-zinc-100 bg-white sticky top-0 z-10">
          <div>
            <h3 className="text-2xl font-bold text-zinc-900 tracking-tight">Wähle deinen Plan</h3>
            <p className="text-zinc-500 text-sm mt-1">Erweitere deine Möglichkeiten mit unseren Premium-Funktionen.</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-zinc-100 rounded-full transition-colors">
            <X size={24} className="text-zinc-500" />
          </button>
        </div>
        
        <div className="p-8 overflow-y-auto flex-1 bg-zinc-50/50">
          
          {/* Billing Toggle */}
          <div className="flex justify-center mb-10">
            <div className="bg-zinc-100 p-1 rounded-xl flex items-center relative">
              <button 
                onClick={() => setBillingCycle('monthly')}
                className={`px-6 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${billingCycle === 'monthly' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
              >
                Monatlich
              </button>
              <button 
                onClick={() => setBillingCycle('yearly')}
                className={`px-6 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-2 ${billingCycle === 'yearly' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
              >
                Jährlich <span className="text-[10px] font-bold text-emerald-600 bg-emerald-100 px-1.5 py-0.5 rounded-full">-20%</span>
              </button>
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Free Plan */}
            <div className={`bg-white rounded-2xl border ${currentPlan === 'free' ? 'border-indigo-500 ring-2 ring-indigo-100' : 'border-zinc-200'} p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col`}>
              <div className="mb-4">
                <h4 className="text-lg font-semibold text-zinc-900">Starter</h4>
                <div className="text-4xl font-bold mt-4 tracking-tight">0 € <span className="text-sm font-normal text-zinc-500">/ Monat</span></div>
                <p className="text-sm text-zinc-500 mt-2">Perfekt, um Universum kennenzulernen.</p>
              </div>
              
              <div className="h-px bg-zinc-100 my-6"></div>
              
              <ul className="space-y-4 mb-8 flex-1">
                <li className="flex items-start gap-3 text-sm text-zinc-700">
                  <div className="p-0.5 bg-zinc-100 rounded-full"><Check size={14} className="text-zinc-600" /></div>
                  <span>Zugriff auf Basis-Modelle</span>
                </li>
                <li className="flex items-start gap-3 text-sm text-zinc-700">
                  <div className="p-0.5 bg-zinc-100 rounded-full"><Check size={14} className="text-zinc-600" /></div>
                  <span>Standard Antwortgeschwindigkeit</span>
                </li>
                <li className="flex items-start gap-3 text-sm text-zinc-700">
                  <div className="p-0.5 bg-zinc-100 rounded-full"><Check size={14} className="text-zinc-600" /></div>
                  <span>Basis Websuche</span>
                </li>
                <li className="flex items-start gap-3 text-sm text-zinc-700">
                  <div className="p-0.5 bg-zinc-100 rounded-full"><Check size={14} className="text-zinc-600" /></div>
                  <span>5 Bilder pro Tag generieren</span>
                </li>
              </ul>
              
              <button 
                disabled={currentPlan === 'free'}
                className="w-full py-3 rounded-xl font-semibold text-zinc-600 bg-zinc-100 hover:bg-zinc-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {currentPlan === 'free' ? 'Aktueller Plan' : 'Downgrade'}
              </button>
            </div>

            {/* Pro Plan */}
            <div className={`bg-zinc-900 rounded-2xl border ${currentPlan === 'pro' ? 'border-indigo-500 ring-2 ring-indigo-500/50' : 'border-zinc-800'} p-6 shadow-xl hover:shadow-2xl transition-all flex flex-col relative transform lg:-translate-y-4`}>
              <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                <span className="bg-gradient-to-r from-indigo-500 to-purple-500 text-white text-xs font-bold px-4 py-1.5 rounded-full uppercase tracking-wider shadow-lg">
                  Am Beliebtesten
                </span>
              </div>
              <div className="mb-4">
                <h4 className="text-lg font-semibold text-white flex items-center gap-2">
                  Pro <Sparkles size={18} className="text-indigo-400" />
                </h4>
                <div className="text-4xl font-bold mt-4 tracking-tight text-white">
                  {billingCycle === 'monthly' ? '20 €' : '16 €'} <span className="text-sm font-normal text-zinc-400">/ Monat</span>
                </div>
                <p className="text-sm text-zinc-400 mt-2">Für Kreative und Power-User.</p>
              </div>
              
              <div className="h-px bg-zinc-800 my-6"></div>
              
              <ul className="space-y-4 mb-8 flex-1">
                <li className="flex items-start gap-3 text-sm text-zinc-300">
                  <div className="p-0.5 bg-indigo-500/20 rounded-full"><Check size={14} className="text-indigo-400" /></div>
                  <span className="font-medium text-white">Zugriff auf Gemini Pro & Ultra</span>
                </li>
                <li className="flex items-start gap-3 text-sm text-zinc-300">
                  <div className="p-0.5 bg-indigo-500/20 rounded-full"><Check size={14} className="text-indigo-400" /></div>
                  <span>Unbegrenzte Bildgenerierung (HD)</span>
                </li>
                <li className="flex items-start gap-3 text-sm text-zinc-300">
                  <div className="p-0.5 bg-indigo-500/20 rounded-full"><Check size={14} className="text-indigo-400" /></div>
                  <span>Video-Generierung mit Veo</span>
                </li>
                <li className="flex items-start gap-3 text-sm text-zinc-300">
                  <div className="p-0.5 bg-indigo-500/20 rounded-full"><Check size={14} className="text-indigo-400" /></div>
                  <span>Erweiterte Dokumentenerstellung</span>
                </li>
                <li className="flex items-start gap-3 text-sm text-zinc-300">
                  <div className="p-0.5 bg-indigo-500/20 rounded-full"><Check size={14} className="text-indigo-400" /></div>
                  <span>Priorisierter Support</span>
                </li>
              </ul>
              
              <button 
                onClick={() => handleSelectPlan('pro')}
                disabled={currentPlan === 'pro'}
                className="w-full py-3 rounded-xl font-semibold text-white bg-indigo-600 hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-900/20 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:shadow-none"
              >
                {currentPlan === 'pro' ? 'Aktueller Plan' : 'Jetzt Upgraden'}
              </button>
            </div>

            {/* Enterprise Plan */}
            <div className={`bg-white rounded-2xl border ${currentPlan === 'enterprise' ? 'border-indigo-500 ring-2 ring-indigo-100' : 'border-zinc-200'} p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col`}>
              <div className="mb-4">
                <h4 className="text-lg font-semibold text-zinc-900">Enterprise</h4>
                <div className="text-4xl font-bold mt-4 tracking-tight">
                  {billingCycle === 'monthly' ? '99 €' : '79 €'} <span className="text-sm font-normal text-zinc-500">/ Monat</span>
                </div>
                <p className="text-sm text-zinc-500 mt-2">Für Teams und Unternehmen.</p>
              </div>
              
              <div className="h-px bg-zinc-100 my-6"></div>
              
              <ul className="space-y-4 mb-8 flex-1">
                <li className="flex items-start gap-3 text-sm text-zinc-700">
                  <div className="p-0.5 bg-zinc-100 rounded-full"><Check size={14} className="text-zinc-600" /></div>
                  <span>Alles aus Pro</span>
                </li>
                <li className="flex items-start gap-3 text-sm text-zinc-700">
                  <div className="p-0.5 bg-zinc-100 rounded-full"><Check size={14} className="text-zinc-600" /></div>
                  <span>Team-Management & Rollen</span>
                </li>
                <li className="flex items-start gap-3 text-sm text-zinc-700">
                  <div className="p-0.5 bg-zinc-100 rounded-full"><Check size={14} className="text-zinc-600" /></div>
                  <span>API-Zugriff</span>
                </li>
                <li className="flex items-start gap-3 text-sm text-zinc-700">
                  <div className="p-0.5 bg-zinc-100 rounded-full"><Check size={14} className="text-zinc-600" /></div>
                  <span>Dedizierter Account Manager</span>
                </li>
                <li className="flex items-start gap-3 text-sm text-zinc-700">
                  <div className="p-0.5 bg-zinc-100 rounded-full"><Check size={14} className="text-zinc-600" /></div>
                  <span>SSO & Erweiterte Sicherheit</span>
                </li>
              </ul>
              
              <button 
                onClick={() => handleSelectPlan('enterprise')}
                disabled={currentPlan === 'enterprise'}
                className="w-full py-3 rounded-xl font-semibold text-zinc-900 bg-white border-2 border-zinc-900 hover:bg-zinc-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:text-zinc-400"
              >
                {currentPlan === 'enterprise' ? 'Aktueller Plan' : 'Kontaktieren'}
              </button>
            </div>
          </div>
          
          <div className="mt-12 text-center">
            <p className="text-zinc-500 text-sm">
              Alle Preise verstehen sich zzgl. gesetzlicher Mehrwertsteuer. Jederzeit kündbar.
              <br />
              Fragen? <a href="#" className="text-indigo-600 hover:underline">Kontaktiere unser Support-Team</a>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProfileModal({ 
  onClose, 
  userName, setUserName, 
  userHandle, setUserHandle, 
  userAvatar, setUserAvatar,
  avatarColor
}: { 
  onClose: () => void, 
  userName: string, setUserName: (v: string) => void,
  userHandle: string, setUserHandle: (v: string) => void,
  userAvatar: string | null, setUserAvatar: (v: string | null) => void,
  avatarColor: string
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tempName, setTempName] = useState(userName);
  const [tempHandle, setTempHandle] = useState(userHandle);
  const [tempAvatar, setTempAvatar] = useState(userAvatar);

  const handleSave = () => {
    setUserName(tempName);
    setUserHandle(tempHandle);
    setUserAvatar(tempAvatar);
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setTempAvatar(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="p-6">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-xl font-semibold text-zinc-900">Profil bearbeiten</h3>
            <button onClick={onClose} className="p-2 hover:bg-zinc-100 rounded-full transition-colors">
              <X size={20} className="text-zinc-500" />
            </button>
          </div>

          <div className="flex flex-col items-center mb-8">
            <div className="relative group">
              <div className="w-24 h-24 rounded-full flex items-center justify-center text-white font-bold text-3xl overflow-hidden shadow-lg" style={{ backgroundColor: `var(--color-${avatarColor}-500, ${avatarColor === 'indigo' ? '#6366f1' : avatarColor === 'emerald' ? '#10b981' : avatarColor === 'rose' ? '#f43f5e' : avatarColor === 'amber' ? '#f59e0b' : avatarColor === 'sky' ? '#0ea5e9' : '#a855f7'})` }}>
                {tempAvatar ? <img src={tempAvatar} className="w-full h-full object-cover" /> : tempName.charAt(0).toUpperCase()}
              </div>
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-0 right-0 p-2 bg-white border border-zinc-200 rounded-full shadow-md hover:bg-zinc-50 transition-all hover:scale-110 active:scale-95"
              >
                <Camera size={16} className="text-zinc-600" />
              </button>
              <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-zinc-500 mb-1.5 ml-1">Anzeigename</label>
              <input 
                type="text" 
                value={tempName} 
                onChange={e => setTempName(e.target.value)} 
                className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-indigo-400/20 focus:border-indigo-400 outline-none transition-all font-medium"
                placeholder="Anzeigename"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-500 mb-1.5 ml-1">Benutzername</label>
              <input 
                type="text" 
                value={tempHandle} 
                onChange={e => setTempHandle(e.target.value)} 
                className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl focus:ring-2 focus:ring-indigo-400/20 focus:border-indigo-400 outline-none transition-all font-medium"
                placeholder="Benutzername"
              />
            </div>
          </div>

          <p className="text-[11px] text-zinc-400 mt-6 text-center leading-relaxed">
            Dein Profil hilft anderen, dich zu erkennen. Dein Name und dein Benutzername werden auch in der Sora-App verwendet.
          </p>

          <div className="flex justify-end gap-3 mt-8">
            <button 
              onClick={onClose} 
              className="px-6 py-2.5 rounded-xl hover:bg-zinc-100 font-semibold text-zinc-600 transition-colors"
            >
              Abbrechen
            </button>
            <button 
              onClick={handleSave} 
              className="px-8 py-2.5 bg-zinc-900 text-white rounded-full font-semibold hover:bg-zinc-800 transition-all shadow-md active:scale-95"
            >
              Speichern
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingsModal({ 
  onClose,
  userName, setUserName,
  theme, setTheme,
  language, setLanguage,
  enterToSend, setEnterToSend,
  customInstructions, setCustomInstructions,
  nickname, setNickname,
  job, setJob,
  aboutMe, setAboutMe,
  avatarColor, setAvatarColor,
  temperature, setTemperature,
  useWebSearch, setUseWebSearch,
  chats, setChats, setCurrentChatId,
  userMemory, setUserMemory,
  initialTab = 'general'
}: { 
  onClose: () => void,
  userName: string, setUserName: (v: string) => void,
  theme: string, setTheme: (v: string) => void,
  language: string, setLanguage: (v: string) => void,
  enterToSend: boolean, setEnterToSend: (v: boolean) => void,
  customInstructions: string, setCustomInstructions: (v: string) => void,
  nickname: string, setNickname: (v: string) => void,
  job: string, setJob: (v: string) => void,
  aboutMe: string, setAboutMe: (v: string) => void,
  avatarColor: string, setAvatarColor: (v: string) => void,
  temperature: number, setTemperature: (v: number) => void,
  useWebSearch: boolean, setUseWebSearch: (v: boolean) => void,
  chats: ChatSession[], setChats: (v: ChatSession[]) => void, setCurrentChatId: (v: string | null) => void,
  userMemory: string[], setUserMemory: React.Dispatch<React.SetStateAction<string[]>>,
  initialTab?: string
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [accentColor, setAccentColor] = useState('Standard');
  const [spokenLanguage, setSpokenLanguage] = useState('Automatisch erkennen');
  const [voice, setVoice] = useState('Ember');
  const [voiceDisconnect, setVoiceDisconnect] = useState(false);
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [recentChatsEnabled, setRecentChatsEnabled] = useState(false);
  const [mfaApp, setMfaApp] = useState(false);
  const [mfaSms, setMfaSms] = useState(false);
  const [deviceCode, setDeviceCode] = useState(false);
  const [feedbackEmails, setFeedbackEmails] = useState(false);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl flex overflow-hidden max-h-[85vh] h-[650px] relative">
        {/* Settings Sidebar */}
        <div className="w-64 bg-zinc-50 border-r border-zinc-200 p-4 hidden md:flex flex-col">
          <div className="mb-8">
            <button onClick={onClose} className="p-2 hover:bg-zinc-200/50 text-zinc-500 rounded-lg transition-colors">
              <X size={20}/>
            </button>
          </div>
          <div className="space-y-1 flex-1">
            <button onClick={() => setActiveTab('general')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-3 ${activeTab === 'general' ? 'bg-zinc-200/60 text-zinc-900' : 'text-zinc-600 hover:bg-zinc-200/40'}`}>
              <Settings size={18} /> Allgemein
            </button>
            <button onClick={() => setActiveTab('notifications')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-3 ${activeTab === 'notifications' ? 'bg-zinc-200/60 text-zinc-900' : 'text-zinc-600 hover:bg-zinc-200/40'}`}>
              <Bell size={18} /> Benachrichtigungen
            </button>
            <button onClick={() => setActiveTab('personalization')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-3 ${activeTab === 'personalization' ? 'bg-zinc-200/60 text-zinc-900' : 'text-zinc-600 hover:bg-zinc-200/40'}`}>
              <User size={18} /> Personalisierung
            </button>
            <button onClick={() => setActiveTab('apps')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-3 ${activeTab === 'apps' ? 'bg-zinc-200/60 text-zinc-900' : 'text-zinc-600 hover:bg-zinc-200/40'}`}>
              <LayoutGrid size={18} /> Apps
            </button>
            <button onClick={() => setActiveTab('data')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-3 ${activeTab === 'data' ? 'bg-zinc-200/60 text-zinc-900' : 'text-zinc-600 hover:bg-zinc-200/40'}`}>
              <Cloud size={18} /> Datenkontrollen
            </button>
            <button onClick={() => setActiveTab('security')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-3 ${activeTab === 'security' ? 'bg-zinc-200/60 text-zinc-900' : 'text-zinc-600 hover:bg-zinc-200/40'}`}>
              <Shield size={18} /> Sicherheit
            </button>
            <button onClick={() => setActiveTab('parental')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-3 ${activeTab === 'parental' ? 'bg-zinc-200/60 text-zinc-900' : 'text-zinc-600 hover:bg-zinc-200/40'}`}>
              <Baby size={18} /> Kindersicherung
            </button>
            <button onClick={() => setActiveTab('account')} className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-3 ${activeTab === 'account' ? 'bg-zinc-200/60 text-zinc-900' : 'text-zinc-600 hover:bg-zinc-200/40'}`}>
              <UserCircle size={18} /> Konto
            </button>
          </div>
        </div>

        {/* Settings Content */}
        <div className="flex-1 flex flex-col bg-white relative">
          <div className="flex justify-between items-center p-4 border-b border-zinc-100 md:hidden">
            <button onClick={onClose} className="p-2 hover:bg-zinc-100 rounded-full"><X size={20}/></button>
            <h3 className="font-semibold text-lg">Einstellungen</h3>
            <div className="w-10"></div> {/* Spacer for centering */}
          </div>
          
          <div className="p-8 flex-1 overflow-y-auto">
            {activeTab === 'general' && (
              <div className="space-y-8 max-w-2xl">
                <div className="space-y-8">
                  {/* Schütze dein Konto */}
                  <div className="bg-zinc-50/50 p-6 rounded-2xl border border-zinc-100">
                    <h4 className="font-semibold text-zinc-900 mb-2">Schütze dein Konto</h4>
                    <p className="text-sm text-zinc-500 mb-4 leading-relaxed">
                      Füge eine Multi-Faktor-Authentifizierung (z.B. Passkey oder SMS) hinzu, um dein Konto beim Login besser zu schützen.
                    </p>
                    <button onClick={() => alert('MFA-Einrichtung gestartet...')} className="px-4 py-2 bg-white border border-zinc-200 rounded-xl text-sm font-medium hover:bg-zinc-50 transition-colors shadow-sm">
                      MFA einrichten
                    </button>
                  </div>

                  <div className="space-y-6">
                    {/* Darstellung Group */}
                    <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-zinc-100 bg-zinc-50/50">
                        <h4 className="font-medium text-zinc-900">Darstellung</h4>
                      </div>
                      <div className="p-5 space-y-5">
                        {/* Aussehen */}
                        <div className="flex items-center justify-between">
                          <div className="text-sm font-medium text-zinc-700">Aussehen</div>
                          <select value={theme} onChange={e => setTheme(e.target.value)} className="bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-1.5 text-sm text-zinc-700 outline-none cursor-pointer hover:border-zinc-300 transition-colors">
                            <option>System</option>
                            <option>Hell</option>
                            <option>Dunkel</option>
                          </select>
                        </div>

                        {/* Akzentfarbe */}
                        <div className="flex items-center justify-between">
                          <div className="text-sm font-medium text-zinc-700">Akzentfarbe</div>
                          <select value={accentColor} onChange={e => setAccentColor(e.target.value)} className="bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-1.5 text-sm text-zinc-700 outline-none cursor-pointer hover:border-zinc-300 transition-colors">
                            <option>Standard</option>
                            <option>Indigo</option>
                            <option>Emerald</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Sprache & Stimme Group */}
                    <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-zinc-100 bg-zinc-50/50">
                        <h4 className="font-medium text-zinc-900">Sprache & Stimme</h4>
                      </div>
                      <div className="p-5 space-y-6">
                        {/* Sprache */}
                        <div className="flex items-center justify-between">
                          <div className="text-sm font-medium text-zinc-700">Sprache</div>
                          <select value={language} onChange={e => setLanguage(e.target.value)} className="bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-1.5 text-sm text-zinc-700 outline-none cursor-pointer hover:border-zinc-300 transition-colors">
                            <option>Automatisch erkennen</option>
                            <option>Deutsch</option>
                            <option>English</option>
                          </select>
                        </div>

                        {/* Gesprochene Sprache */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="text-sm font-medium text-zinc-700">Gesprochene Sprache</div>
                            <select value={spokenLanguage} onChange={e => setSpokenLanguage(e.target.value)} className="bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-1.5 text-sm text-zinc-700 outline-none cursor-pointer hover:border-zinc-300 transition-colors">
                              <option>Automatisch erkennen</option>
                              <option>Deutsch</option>
                              <option>English</option>
                            </select>
                          </div>
                          <p className="text-xs text-zinc-500 leading-relaxed">
                            Zur Optimierung der Ergebnisse wähle die Sprache aus, die du überwiegend sprichst. Falls sie nicht aufgeführt ist, wird sie möglicherweise dennoch per automatischer Erkennung unterstützt.
                          </p>
                        </div>

                        {/* Stimme */}
                        <div className="flex items-center justify-between">
                          <div className="text-sm font-medium text-zinc-700">KI-Stimme</div>
                          <div className="flex items-center gap-3">
                            <button className="flex items-center justify-center w-8 h-8 rounded-full bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors">
                              <Play size={14} fill="currentColor" className="ml-0.5" />
                            </button>
                            <select value={voice} onChange={e => setVoice(e.target.value)} className="bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-1.5 text-sm text-zinc-700 outline-none cursor-pointer hover:border-zinc-300 transition-colors">
                              <option>Ember</option>
                              <option>Juniper</option>
                              <option>Breeze</option>
                            </select>
                          </div>
                        </div>

                        {/* Voice trennen */}
                        <div className="space-y-2 pt-2 border-t border-zinc-100">
                          <div className="flex items-center justify-between mt-4">
                            <div className="text-sm font-medium text-zinc-700">Voice trennen</div>
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input type="checkbox" checked={voiceDisconnect} onChange={e => setVoiceDisconnect(e.target.checked)} className="sr-only peer" />
                              <div className="w-9 h-5 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                            </label>
                          </div>
                          <p className="text-xs text-zinc-500 leading-relaxed">
                            Für Universum Voice einen separaten Vollbildmodus ohne Echtzeit-Transkripte und visuelle Elemente verwenden.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="max-w-3xl">
                <h4 className="text-xl font-semibold text-zinc-800 mb-8">Benachrichtigungen</h4>
                
                <div className="space-y-6">
                  {/* Reaktionen */}
                  <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                    <div className="pr-8">
                      <div className="text-sm font-medium text-zinc-900">Reaktionen</div>
                      <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                        Lasse dich benachrichtigen, wenn ChatGPT auf Anfragen reagiert, die etwas länger dauern, wie z. B. Recherchen oder die Generierung von Bildern.
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800 shrink-0">
                      Push <ChevronDown size={16} />
                    </div>
                  </div>

                  {/* Gruppen-Chats */}
                  <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                    <div className="pr-8">
                      <div className="text-sm font-medium text-zinc-900">Gruppen-Chats</div>
                      <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                        Du wirst benachrichtigt, wenn es neue Nachrichten aus Gruppen-Chats gibt.
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800 shrink-0">
                      Push <ChevronDown size={16} />
                    </div>
                  </div>

                  {/* Aufgaben */}
                  <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                    <div className="pr-8">
                      <div className="text-sm font-medium text-zinc-900">Aufgaben</div>
                      <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                        Erhalte eine Benachrichtigung, wenn von dir erstellte Aufgaben aktualisiert wurden.
                        <br />
                        <a href="#" className="text-zinc-500 underline hover:text-zinc-700 mt-1 inline-block">Aufgaben verwalten</a>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800 shrink-0">
                      Push, E-Mail <ChevronDown size={16} />
                    </div>
                  </div>

                  {/* Projects */}
                  <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                    <div className="pr-8">
                      <div className="text-sm font-medium text-zinc-900">Projects</div>
                      <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                        Lass dich benachrichtigen, wenn du eine E-Mail mit einer Einladung zu einem freigegebenen Projekt erhältst.
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800 shrink-0">
                      E-Mail <ChevronDown size={16} />
                    </div>
                  </div>

                  {/* Empfehlungen */}
                  <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                    <div className="pr-8">
                      <div className="text-sm font-medium text-zinc-900">Empfehlungen</div>
                      <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                        Bleib über neue Tools, Tipps und Funktionen von ChatGPT auf dem Laufenden.
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800 shrink-0">
                      Push, E-Mail <ChevronDown size={16} />
                    </div>
                  </div>

                  {/* Nutzung */}
                  <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                    <div className="pr-8">
                      <div className="text-sm font-medium text-zinc-900">Nutzung</div>
                      <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                        Wir werden dich benachrichtigen, sobald die Limits für Funktionen wie die Bildgenerierung zurückgesetzt werden.
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800 shrink-0">
                      Push, E-Mail <ChevronDown size={16} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'personalization' && (
              <div className="max-w-3xl">
                <h4 className="text-xl font-semibold text-zinc-800 mb-8">Personalisierung</h4>
                
                <div className="space-y-8">
                  {/* Basisstil und -tonfall */}
                  <div>
                    <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                      <div className="pr-8">
                        <div className="text-sm font-medium text-zinc-900">Basisstil und -tonfall</div>
                        <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                          Lege fest, in welchem Stil und Tonfall ChatGPT dir antwortet.<br/>
                          Das wirkt sich nicht auf die Fähigkeiten von ChatGPT aus.
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800 shrink-0">
                        Standard <ChevronDown size={16} />
                      </div>
                    </div>

                    <div className="pt-6">
                      <div className="text-sm font-medium text-zinc-900 mb-1">Eigenschaften</div>
                      <div className="text-sm text-zinc-500 mb-6">
                        Wähle zusätzlich zu deinem Basisstil und -tonfall weitere Anpassungen aus.
                      </div>

                      <div className="space-y-6">
                        <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                          <div className="text-sm text-zinc-900">Herzlich</div>
                          <div className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800">
                            Standard <ChevronDown size={16} />
                          </div>
                        </div>
                        <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                          <div className="text-sm text-zinc-900">Enthusiastisch</div>
                          <div className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800">
                            Standard <ChevronDown size={16} />
                          </div>
                        </div>
                        <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                          <div className="text-sm text-zinc-900">Überschriften und Listen</div>
                          <div className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800">
                            Standard <ChevronDown size={16} />
                          </div>
                        </div>
                        <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                          <div className="text-sm text-zinc-900">Emoji</div>
                          <div className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800">
                            Standard <ChevronDown size={16} />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Individuelle Hinweise */}
                  <div>
                    <div className="text-sm font-medium text-zinc-900 mb-3">Individuelle Hinweise</div>
                    <textarea 
                      value={customInstructions}
                      onChange={e => setCustomInstructions(e.target.value)}
                      placeholder="Zusätzliche Einstellungen für Verhalten, Stil und Tonfall"
                      className="w-full h-24 px-4 py-3 bg-zinc-50/50 border border-zinc-200 rounded-xl text-sm text-zinc-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all resize-none"
                    />
                  </div>

                  {/* Über dich */}
                  <div className="pt-4">
                    <h5 className="text-base font-medium text-zinc-900 mb-6">Über dich</h5>
                    
                    <div className="space-y-6">
                      <div>
                        <div className="text-sm font-medium text-zinc-900 mb-2">Nickname</div>
                        <input 
                          type="text"
                          value={nickname}
                          onChange={e => setNickname(e.target.value)}
                          placeholder="Wie soll dich ChatGPT ansprechen?"
                          className="w-full h-12 px-4 bg-zinc-50/50 border border-zinc-200 rounded-xl text-sm text-zinc-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                        />
                      </div>
                      
                      <div>
                        <div className="text-sm font-medium text-zinc-900 mb-2">Beruf</div>
                        <input 
                          type="text"
                          value={job}
                          onChange={e => setJob(e.target.value)}
                          placeholder="Dein Beruf"
                          className="w-full h-12 px-4 bg-zinc-50/50 border border-zinc-200 rounded-xl text-sm text-zinc-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                        />
                      </div>

                      <div>
                        <div className="text-sm font-medium text-zinc-900 mb-2">Mehr über dich</div>
                        <textarea 
                          value={aboutMe}
                          onChange={e => setAboutMe(e.target.value)}
                          placeholder="Interessen, Werte oder Vorlieben, die berücksichtigt werden sollten"
                          className="w-full h-24 px-4 py-3 bg-zinc-50/50 border border-zinc-200 rounded-xl text-sm text-zinc-900 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all resize-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Erinnerung */}
                  <div className="pt-4">
                    <div className="flex items-center gap-2 mb-6">
                      <h5 className="text-base font-medium text-zinc-900">Erinnerung</h5>
                      <HelpCircle size={14} className="text-zinc-400" />
                      <div className="ml-auto">
                        <button className="px-4 py-1.5 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 rounded-full text-sm font-medium transition-colors">
                          Verwalten
                        </button>
                      </div>
                    </div>
                    
                    <div className="space-y-6">
                      <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                        <div className="pr-8">
                          <div className="text-sm font-medium text-zinc-900">Gespeicherte Erinnerungen berücksichtigen</div>
                          <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                            Lässt ChatGPT Erinnerungen speichern<br/>
                            und beim Antworten berücksichtigen.
                          </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0">
                          <input type="checkbox" checked={memoryEnabled} onChange={e => setMemoryEnabled(e.target.checked)} className="sr-only peer" />
                          <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                        </label>
                      </div>

                      <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                        <div className="pr-8">
                          <div className="text-sm font-medium text-zinc-900">Chatverlauf berücksichtigen</div>
                          <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                            Lässt ChatGPT die letzten Gespräche beim Antworten berücksichtigen.
                          </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0">
                          <input type="checkbox" checked={recentChatsEnabled} onChange={e => setRecentChatsEnabled(e.target.checked)} className="sr-only peer" />
                          <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Fortgeschritten */}
                  <div className="pt-2">
                    <div className="flex items-center gap-1 text-sm font-medium text-zinc-900 cursor-pointer hover:text-zinc-700">
                      Fortgeschritten <ChevronDown size={16} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'apps' && (
              <div className="flex flex-col items-center justify-center h-full max-w-2xl mx-auto text-center pt-12">
                <div className="flex -space-x-3 mb-8">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center border-4 border-white z-10 shadow-sm">
                    <MessageCircle className="text-emerald-600" size={28} />
                  </div>
                  <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center border-4 border-white z-20 shadow-sm">
                    <Cloud className="text-blue-600" size={28} />
                  </div>
                  <div className="w-14 h-14 rounded-full bg-amber-100 flex items-center justify-center border-4 border-white z-30 shadow-sm">
                    <FileText className="text-amber-600" size={28} />
                  </div>
                  <div className="w-14 h-14 rounded-full bg-indigo-100 flex items-center justify-center border-4 border-white z-40 shadow-sm">
                    <LayoutGrid className="text-indigo-600" size={28} />
                  </div>
                </div>
                
                <p className="text-zinc-500 mb-8 max-w-sm text-sm leading-relaxed">
                  Apps hinzufügen und verwalten, die Universum in deinen Chats nutzen kann
                </p>
                
                <button onClick={() => alert('App-Store wird geöffnet...')} className="px-6 py-2.5 bg-zinc-900 text-white rounded-full font-medium hover:bg-zinc-800 transition-colors mb-16 shadow-sm">
                  Apps erkunden
                </button>
                
                <div className="w-full max-w-md border-t border-zinc-100 pt-2">
                  <button className="w-full flex items-center justify-between p-4 hover:bg-zinc-50 rounded-xl transition-colors group">
                    <div className="flex items-center gap-3 text-zinc-700">
                      <Settings size={20} className="text-zinc-400" />
                      <span className="font-medium text-sm">Erweiterte Einstellungen</span>
                    </div>
                    <ChevronRight size={18} className="text-zinc-400 group-hover:text-zinc-600 transition-colors" />
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'data' && (
              <div className="max-w-3xl">
                <h4 className="text-xl font-semibold text-zinc-800 mb-8">Datenkontrollen</h4>
                
                <div className="space-y-6">
                  {/* Das Modell für alle verbessern */}
                  <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                    <div className="text-sm font-medium text-zinc-900">Das Modell für alle verbessern</div>
                    <div className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800">
                      Ein <ChevronRight size={16} />
                    </div>
                  </div>

                  {/* Weitergegebene Links */}
                  <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                    <div className="text-sm font-medium text-zinc-900">Weitergegebene Links</div>
                    <button className="px-4 py-2 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 rounded-full text-sm font-medium transition-colors">
                      Verwalten
                    </button>
                  </div>

                  {/* Archivierte Chats */}
                  <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                    <div className="text-sm font-medium text-zinc-900">Archivierte Chats</div>
                    <button className="px-4 py-2 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 rounded-full text-sm font-medium transition-colors">
                      Verwalten
                    </button>
                  </div>

                  {/* Alle Chats archivieren */}
                  <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                    <div className="text-sm font-medium text-zinc-900">Alle Chats archivieren</div>
                    <button onClick={() => { if(confirm('Möchtest du wirklich alle Chats archivieren?')) alert('Alle Chats wurden archiviert.'); }} className="px-4 py-2 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 rounded-full text-sm font-medium transition-colors">
                      Alle archivieren
                    </button>
                  </div>

                  {/* Alle Chats löschen */}
                  <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                    <div className="text-sm font-medium text-zinc-900">Alle Chats löschen</div>
                    <button 
                      onClick={() => {
                        if (window.confirm('Möchtest du wirklich alle Chats löschen? Diese Aktion kann nicht rückgängig gemacht werden.')) {
                          setChats([]);
                          setCurrentChatId(null);
                          try {
                            localStorage.removeItem('ai_chats');
                            localStorage.removeItem('ai_current_chat_id');
                          } catch (e) {
                            console.error("Failed to clear local storage", e);
                          }
                          onClose();
                        }
                      }}
                      className="px-4 py-2 bg-white border border-red-200 hover:bg-red-50 text-red-600 rounded-full text-sm font-medium transition-colors"
                    >
                      Alle löschen
                    </button>
                  </div>

                  {/* Daten exportieren */}
                  <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                    <div className="text-sm font-medium text-zinc-900">Daten exportieren</div>
                    <button 
                      onClick={() => {
                        const data = {
                          chats,
                          settings: { userName, theme, language, enterToSend, customInstructions, avatarColor, temperature, useWebSearch }
                        };
                        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `ai_studio_export_${new Date().toISOString().split('T')[0]}.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="px-4 py-2 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 rounded-full text-sm font-medium transition-colors"
                    >
                      Export
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'security' && (
              <div className="max-w-3xl">
                <h4 className="text-xl font-semibold text-zinc-800 mb-8">Sicherheit</h4>
                
                <div className="space-y-6">
                  {/* Passwort */}
                  <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                    <div className="text-sm font-medium text-zinc-900">Passwort</div>
                    <button onClick={() => alert('Passwort-Änderung gestartet...')} className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800">
                      Hinzufügen <ChevronRight size={16} />
                    </button>
                  </div>

                  {/* Passkeys */}
                  <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                    <div className="pr-8">
                      <div className="text-sm font-medium text-zinc-900">Passkeys</div>
                      <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                        Passkeys sind sicher. Sie schützen dein Konto durch Multifaktor-Authentifizierung. Es sind keine zusätzlichen Schritte erforderlich.
                      </div>
                    </div>
                    <button onClick={() => alert('Passkey-Einrichtung gestartet...')} className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800 shrink-0">
                      Hinzufügen <ChevronRight size={16} />
                    </button>
                  </div>

                  {/* Multi-Faktor-Authentifizierung (MFA) */}
                  <div className="pt-2">
                    <h5 className="text-base font-medium text-zinc-900 mb-6">Multi-Faktor-Authentifizierung (MFA)</h5>
                    
                    <div className="space-y-6">
                      {/* Authenticator-App */}
                      <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                        <div className="pr-8">
                          <div className="text-sm font-medium text-zinc-900">Authenticator-App</div>
                          <div className="text-sm text-zinc-500 mt-1">
                            Einmalcodes aus einer Authenticator-App verwenden
                          </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0">
                          <input type="checkbox" checked={mfaApp} onChange={e => setMfaApp(e.target.checked)} className="sr-only peer" />
                          <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                        </label>
                      </div>

                      {/* SMS */}
                      <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                        <div className="pr-8">
                          <div className="text-sm font-medium text-zinc-900">SMS</div>
                          <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                            6-stellige Verifizierungscodes per SMS oder WhatsApp erhalten, abhängig von deinem Ländercode
                          </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0">
                          <input type="checkbox" checked={mfaSms} onChange={e => setMfaSms(e.target.checked)} className="sr-only peer" />
                          <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Vertrauenswürdige Geräte */}
                  <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                    <div className="pr-8">
                      <div className="text-sm font-medium text-zinc-900">Vertrauenswürdige Geräte</div>
                      <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                        Wenn du dich auf einem anderen Gerät anmeldest, wird das Gerät hier hinzugefügt und kann dann automatisch Geräteprompts zum Anmelden empfangen.
                      </div>
                    </div>
                  </div>

                  {/* Auf diesem Gerät abmelden */}
                  <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                    <div className="text-sm font-medium text-zinc-900">Auf diesem Gerät abmelden</div>
                    <button className="px-4 py-2 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 rounded-full text-sm font-medium transition-colors">
                      Abmelden
                    </button>
                  </div>

                  {/* Auf allen Geräten abmelden */}
                  <div className="flex items-start justify-between pb-6 border-b border-zinc-100">
                    <div className="pr-8">
                      <div className="text-sm font-medium text-zinc-900">Auf allen Geräten abmelden</div>
                      <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                        Melde dich auf allen Geräten aus allen aktiven Sitzungen (auch der aktuellen) ab. Es kann bis zu 30 Minuten dauern, bis alle Geräte abgemeldet sind.
                      </div>
                    </div>
                    <button className="px-4 py-2 bg-white border border-red-200 hover:bg-red-50 text-red-600 rounded-full text-sm font-medium transition-colors shrink-0">
                      Überall abmelden
                    </button>
                  </div>

                  {/* Sichere Anmeldung mit ChatGPT */}
                  <div className="pt-2">
                    <h5 className="text-base font-medium text-zinc-900 mb-1">Sichere Anmeldung mit ChatGPT</h5>
                    <div className="text-sm text-zinc-500 mb-6">
                      Melde dich mit der vertrauenswürdigen Sicherheit von ChatGPT bei Websites und Anwendungen im Internet an. <a href="#" className="underline hover:text-zinc-700">Mehr erfahren</a>
                    </div>
                    
                    <div className="bg-zinc-50 rounded-xl p-4 text-sm text-zinc-600 mb-8">
                      Du hast ChatGPT noch nicht zum Anmelden bei Websites oder Apps verwendet. Nachdem du das gemacht hast, werden die Websites/Apps hier angezeigt.
                    </div>
                  </div>

                  {/* Autorisierung per Gerätecode für Codex aktivieren */}
                  <div className="flex items-start justify-between pb-6">
                    <div className="pr-8">
                      <div className="text-sm font-medium text-zinc-900">Autorisierung per Gerätecode für Codex aktivieren</div>
                      <div className="text-sm text-zinc-500 mt-1 leading-relaxed">
                        Verwende die Anmeldung mit Gerätecode für Headless- oder Remote-Umgebungen, in denen der normale Browser-Workflow nicht verfügbar ist. Sei bei der Aktivierung vorsichtig, da bei Gerätecodes eine hohes Phishing-Risiko besteht. Gib einen Gerätecode niemals weiter.
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input type="checkbox" checked={deviceCode} onChange={e => setDeviceCode(e.target.checked)} className="sr-only peer" />
                      <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'parental' && (
              <div className="max-w-2xl">
                <div className="flex items-center gap-2 mb-6">
                  <h4 className="text-xl font-semibold text-zinc-800">Kindersicherung</h4>
                  <HelpCircle size={16} className="text-zinc-400" />
                </div>
                
                <p className="text-zinc-600 text-sm leading-relaxed mb-8">
                  Eltern und Jugendliche können ihre Konten verknüpfen. Eltern erhalten dadurch Tools, um bestimmte Funktionen anzupassen, Zeitlimits festzulegen und Schutzmaßnahmen hinzuzufügen, die zu ihrer Familie passen.
                </p>
                
                <button onClick={() => alert('Einladungsprozess für Familienmitglieder gestartet...')} className="flex items-center gap-2 px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-full text-sm font-medium transition-colors">
                  <Plus size={16} /> Familienmitglied hinzufügen
                </button>
              </div>
            )}

            {activeTab === 'account' && (
              <div className="max-w-3xl">
                <h4 className="text-xl font-semibold text-zinc-800 mb-8">Konto</h4>
                
                <div className="space-y-6">
                  {/* Name */}
                  <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                    <div className="text-sm font-medium text-zinc-900">Name</div>
                    <div className="text-sm text-zinc-500">Huren</div>
                  </div>

                  {/* E-Mail-Adresse */}
                  <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                    <div className="text-sm font-medium text-zinc-900">E-Mail-Adresse</div>
                    <button onClick={() => alert('E-Mail-Änderung ist in der Demo nicht verfügbar.')} className="flex items-center gap-2 text-sm text-zinc-500 cursor-pointer hover:text-zinc-700">
                      cgjmvhgdsfh@gmail.com <ChevronRight size={16} />
                    </button>
                  </div>

                  {/* Hol dir ChatGPT Go */}
                  <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                    <div className="text-sm font-medium text-zinc-900">Hol dir ChatGPT Go</div>
                    <button onClick={() => alert('Upgrade-Seite wird geladen...')} className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-full text-sm font-medium transition-colors">
                      Upgrade
                    </button>
                  </div>

                  {/* Features List */}
                  <div className="pb-6 border-b border-zinc-100">
                    <div className="text-sm font-medium text-zinc-900 mb-4">Alles in der kostenlosen Version und mehr.</div>
                    <div className="space-y-4">
                      <div className="flex items-center gap-3 text-sm text-zinc-600">
                        <Sparkles size={18} className="text-zinc-400" /> Themen vertieft erkunden
                      </div>
                      <div className="flex items-center gap-3 text-sm text-zinc-600">
                        <MessageCircle size={18} className="text-zinc-400" /> Chatte länger und lade mehr Inhalte hoch
                      </div>
                      <div className="flex items-center gap-3 text-sm text-zinc-600">
                        <ImageIcon2 size={18} className="text-zinc-400" /> Erstelle mehr Bilder für deine Projekte
                      </div>
                      <div className="flex items-center gap-3 text-sm text-zinc-600">
                        <Bot size={18} className="text-zinc-400" /> Erhalte mehr Gedächtnis für intelligentere Antworten
                      </div>
                      <div className="flex items-center gap-3 text-sm text-zinc-600">
                        <PenTool size={18} className="text-zinc-400" /> Hol dir Hilfe bei Planung und Aufgaben
                      </div>
                      <div className="flex items-center gap-3 text-sm text-zinc-600">
                        <LayoutGrid size={18} className="text-zinc-400" /> Erkunde Projekte, Aufgaben und individuelle GPTs
                      </div>
                    </div>
                  </div>

                  {/* Zahlung */}
                  <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                    <div>
                      <div className="text-sm font-medium text-zinc-900">Zahlung</div>
                      <a href="#" className="text-sm text-blue-600 hover:underline mt-1 inline-block">Benötigst du Hilfe bei der Abrechnung?</a>
                    </div>
                    <button className="px-4 py-2 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 rounded-full text-sm font-medium transition-colors">
                      Verwalten
                    </button>
                  </div>

                  {/* Konto löschen */}
                  <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                    <div className="text-sm font-medium text-zinc-900">Konto löschen</div>
                    <button onClick={() => { if(confirm('Möchtest du dein Konto wirklich löschen? Alle Daten gehen verloren.')) alert('Konto wurde gelöscht.'); }} className="px-4 py-2 bg-white border border-red-200 hover:bg-red-50 text-red-600 rounded-full text-sm font-medium transition-colors">
                      Löschen
                    </button>
                  </div>

                  {/* GPT-Builder-Profil */}
                  <div className="pt-2">
                    <div className="text-sm font-medium text-zinc-900 mb-2">GPT-Builder-Profil</div>
                    <p className="text-sm text-zinc-600 leading-relaxed mb-6">
                      Personalisiere dein Builder-Profil, um dich mit Benutzern deiner GPTs zu vernetzen. Diese Einstellungen gelten für öffentlich nutzbar gemachte GPTs.
                    </p>

                    <div className="bg-zinc-50 rounded-2xl p-6 flex flex-col items-center justify-center mb-6 border border-zinc-100">
                      <Box size={24} className="text-zinc-400 mb-2" />
                      <div className="text-sm font-medium text-zinc-900">Platzhalter-GPT</div>
                      <div className="text-xs text-zinc-500 flex items-center gap-1 mt-1">
                        Von community builder <User size={12} />
                      </div>
                      <div className="w-full flex justify-end mt-4">
                        <span className="text-xs text-zinc-400">Vorschau erstellen</span>
                      </div>
                    </div>

                    <div className="bg-zinc-50 rounded-2xl p-4 flex gap-3 border border-zinc-100">
                      <HelpCircle size={18} className="text-zinc-500 shrink-0 mt-0.5" />
                      <p className="text-sm text-zinc-600 leading-relaxed">
                        Schließe die Verifizierung ab, um GPTs für alle zu veröffentlichen.<br/>
                        Verifiziere deine Identität, indem du Abrechnungsdetails hinzufügst oder das Eigentum an einem öffentlichen Domainnamen verifizierst.
                      </p>
                    </div>
                  </div>
                  
                  {/* Links */}
                  <div className="pt-6">
                    <div className="text-sm font-medium text-zinc-900 mb-4">Links</div>
                    
                    <div className="space-y-4">
                      {/* Domain */}
                      <div className="flex items-center justify-between">
                        <Globe size={18} className="text-zinc-500" />
                        <div className="flex items-center gap-1 text-sm text-zinc-600 cursor-pointer hover:text-zinc-800">
                          Domain auswählen <ChevronDown size={16} />
                        </div>
                      </div>

                      {/* LinkedIn */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 text-sm text-zinc-600">
                          <Linkedin size={18} className="text-zinc-500" /> LinkedIn
                        </div>
                        <button className="px-3 py-1.5 border border-zinc-200 hover:bg-zinc-50 text-zinc-700 rounded-full text-xs font-medium transition-colors">
                          Hinzufügen
                        </button>
                      </div>

                      {/* GitHub */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 text-sm text-zinc-600">
                          <Github size={18} className="text-zinc-500" /> GitHub
                        </div>
                        <button className="px-3 py-1.5 border border-zinc-200 hover:bg-zinc-50 text-zinc-700 rounded-full text-xs font-medium transition-colors">
                          Hinzufügen
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* E-Mail-Adresse (Footer) */}
                  <div className="pt-6 pb-4">
                    <div className="text-sm font-medium text-zinc-900 mb-4">E-Mail-Adresse</div>
                    
                    <div className="space-y-4">
                      <div className="flex items-center gap-3 text-sm text-zinc-600">
                        <Mail size={18} className="text-zinc-500" /> cgjmvhgdsfh@gmail.com
                      </div>
                      
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input type="checkbox" checked={feedbackEmails} onChange={e => setFeedbackEmails(e.target.checked)} className="w-4 h-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900" />
                        <span className="text-sm text-zinc-600">Feedback-E-Mails erhalten</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function DrawingModal({ onClose, onSave }: { onClose: () => void, onSave: (dataUrl: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  const startDrawing = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setIsDrawing(true);
  };

  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'black';
      }
    }
  }, []);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white p-4 rounded-3xl shadow-xl w-full max-w-md">
        <div className="flex justify-between items-center mb-4 px-2">
          <h3 className="font-semibold text-lg">Skizze zeichnen</h3>
          <button onClick={onClose} className="p-2 hover:bg-zinc-100 rounded-full"><X size={20}/></button>
        </div>
        <div className="bg-zinc-50 rounded-2xl overflow-hidden border border-zinc-200 touch-none">
          <canvas 
            ref={canvasRef}
            width={400} 
            height={400} 
            className="w-full h-auto aspect-square cursor-crosshair"
            onPointerDown={startDrawing}
            onPointerMove={draw}
            onPointerUp={stopDrawing}
            onPointerOut={stopDrawing}
          />
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onClose} className="px-4 py-2.5 rounded-xl hover:bg-zinc-100 font-medium">Abbrechen</button>
          <button onClick={() => onSave(canvasRef.current!.toDataURL('image/png'))} className="px-4 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700">Hinzufügen</button>
        </div>
      </div>
    </div>
  );
}
