import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { HeroOverviewBento } from './components/HeroOverviewBento';
import { DocumentManager } from './components/DocumentManager';
import { ChatView } from './components/ChatView';
import { EvalReportView } from './components/EvalReportView';
import { LogsView } from './components/LogsView';
import { AuthModal } from './components/AuthModal';
import type { DocumentItem } from './lib/types';
import { api } from './lib/api';
import { AlertCircle, X } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || (typeof window !== 'undefined' && window.location.port === '5173' ? 'http://localhost:8000/api' : '/api');

const AppContent: React.FC = () => {
  const { workspace, isAuthenticated, authError, clearAuthError } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'documents' | 'chat' | 'eval' | 'logs'>('overview');
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState<boolean>(true);
  const [systemStatus, setSystemStatus] = useState<'healthy' | 'degraded' | 'checking'>('checking');
  const [preselectedDocId, setPreselectedDocId] = useState<string | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    loadDocs();
  }, [workspace?.id]);

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  const checkHealth = async () => {
    try {
      const res = await fetch(`${API_BASE}/health`);
      if (res.ok) {
        const data = await res.json();
        setSystemStatus(data.status === 'healthy' ? 'healthy' : 'degraded');
      } else {
        setSystemStatus('degraded');
      }
    } catch {
      setSystemStatus('degraded');
    }
  };

  const loadDocs = async () => {
    setIsLoadingDocs(true);
    try {
      const list = await api.listDocuments(workspace?.id);
      setDocuments(list);
    } catch (e) {
      console.log('Documents load waiting for connection:', e);
    } finally {
      setIsLoadingDocs(false);
    }
  };

  const handleSelectDocForChat = (docId: string) => {
    setPreselectedDocId(docId);
    setActiveTab('chat');
  };

  const totalChunks = documents.reduce((acc, d) => acc + (d.chunk_count || 0), 0);

  // Dynamic header titles based on tab
  const getHeaderInfo = () => {
    switch (activeTab) {
      case 'overview':
        return {
          title: 'Document Intelligence Overview',
          subtitle: 'Welcome! Search, summarize, and ask questions across all your files.'
        };
      case 'documents':
        return {
          title: 'Your Documents',
          subtitle: 'Upload and manage your PDFs, contracts, manuals, and notes.'
        };
      case 'chat':
        return {
          title: 'Ask Assistant',
          subtitle: 'Ask questions and get instant, accurate answers with citations from your files.'
        };
      case 'eval':
        return {
          title: 'Accuracy & Quality Insights',
          subtitle: 'Continuous benchmarks verifying the accuracy and reliability of answers.'
        };
      case 'logs':
        return {
          title: 'Activity & System Health',
          subtitle: 'Real-time performance, response speeds, and system status.'
        };
      default:
        return {
          title: 'Groundwork AI',
          subtitle: 'Your Intelligent Document Assistant'
        };
    }
  };

  const headerInfo = getHeaderInfo();

  return (
    <div className="min-h-screen bg-bg-canvas text-text-main flex flex-col lg:flex-row antialiased">
      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        docCount={documents.length}
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onOpenAuth={() => setIsAuthOpen(true)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top Header */}
        <Header
          title={headerInfo.title}
          subtitle={headerInfo.subtitle}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onOpenAuth={() => setIsAuthOpen(true)}
        />

        {/* BUG-10: Non-blocking inline banner for OAuth & Auth notifications */}
        {authError && (
          <div className="mx-4 sm:mx-8 mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center justify-between shadow-sm animate-fade-in">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{authError}</span>
            </div>
            <button
              onClick={clearAuthError}
              className="p-1 rounded-full hover:bg-amber-100 text-amber-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Tab Views */}
        <main className="flex-1 pb-12">
          {activeTab === 'overview' && (
            <HeroOverviewBento
              docCount={documents.length}
              chunkCount={totalChunks}
              isLoading={isLoadingDocs}
              onExploreChat={() => setActiveTab('chat')}
              onUploadDoc={() => {
                if (!isAuthenticated) {
                  setIsAuthOpen(true);
                } else {
                  setActiveTab('documents');
                }
              }}
            />
          )}

          {activeTab === 'documents' && (
            <DocumentManager
              documents={documents}
              onRefresh={loadDocs}
              onSelectDocForChat={handleSelectDocForChat}
              onOpenAuth={() => setIsAuthOpen(true)}
            />
          )}

          {activeTab === 'chat' && (
            <ChatView
              documents={documents}
              preselectedDocId={preselectedDocId}
              onClearPreselectedDoc={() => setPreselectedDocId(null)}
              onOpenAuth={() => setIsAuthOpen(true)}
            />
          )}

          {activeTab === 'eval' && <EvalReportView />}

          {activeTab === 'logs' && <LogsView />}
        </main>

        {/* Dynamic System Status Footer (P3-03) */}
        <footer className="border-t border-border-light py-5 px-4 sm:px-8 text-xs text-text-muted bg-white/50 backdrop-blur-sm">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="font-medium">
              Groundwork AI — Intelligent Document Assistant
            </span>
            <div className="flex items-center gap-3 font-semibold">
              {systemStatus === 'healthy' ? (
                <span className="text-emerald-600 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                  All Systems Operational
                </span>
              ) : systemStatus === 'checking' ? (
                <span className="text-text-muted flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-gray-400 inline-block animate-pulse"></span>
                  Connecting to Services...
                </span>
              ) : (
                <span className="text-amber-600 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500 inline-block"></span>
                  Degraded Performance
                </span>
              )}
              <span>•</span>
              <span className="text-text-muted">
                Privacy & Data Security Protected
              </span>
            </div>
          </div>
        </footer>
      </div>

      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
