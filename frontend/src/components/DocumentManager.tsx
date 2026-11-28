import React, { useState, useRef } from 'react';
import type { DocumentItem } from '../lib/types';
import { api } from '../lib/api';
import { useAuth } from '../lib/AuthContext';
import { 
  UploadCloud, 
  FileText, 
  Trash2, 
  RefreshCw, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Sparkles,
  Layers,
  ArrowRight,
  Database,
  FileCheck,
  Lock,
  LogIn
} from 'lucide-react';

interface DocumentManagerProps {
  documents: DocumentItem[];
  onRefresh: () => void;
  onSelectDocForChat: (docId: string) => void;
  onOpenAuth: () => void;
}

export const DocumentManager: React.FC<DocumentManagerProps> = ({
  documents,
  onRefresh,
  onSelectDocForChat,
  onOpenAuth,
}) => {
  const { workspace, isAuthenticated } = useAuth();
  const [isUploading, setIsUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    if (!isAuthenticated) {
      setUploadError('Please sign in first to upload and process documents.');
      onOpenAuth();
      return;
    }

    const file = files[0];
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'docx', 'doc', 'txt', 'md'].includes(ext || '')) {
      setUploadError('Unsupported format. Please upload PDF, DOCX, or TXT files.');
      return;
    }

    // Client-side 25 MB file size limit
    const MAX_SIZE_BYTES = 25 * 1024 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setUploadError(`File exceeds the maximum size limit of 25 MB (selected file is ${sizeMb} MB).`);
      return;
    }

    setUploadError(null);
    setIsUploading(true);
    try {
      await api.uploadDocument(file, workspace?.id);
      onRefresh();
    } catch (err: any) {
      setUploadError(err.message || 'Upload failed');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (docId: string, filename: string) => {
    if (!isAuthenticated) {
      onOpenAuth();
      return;
    }

    if (!window.confirm(`Are you sure you want to delete "${filename}"? All associated vector chunks will be permanently removed.`)) {
      return;
    }
    setActionLoadingId(docId);
    try {
      await api.deleteDocument(docId, workspace?.id);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to delete document');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReprocess = async (docId: string) => {
    if (!isAuthenticated) {
      onOpenAuth();
      return;
    }

    setActionLoadingId(docId);
    try {
      await api.reprocessDocument(docId, workspace?.id);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Reprocessing failed');
    } finally {
      setActionLoadingId(null);
    }
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className="w-full px-4 sm:px-8 space-y-8">
      {/* Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (isUploading) return;
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (isUploading) return;
          if (!isAuthenticated) {
            setUploadError('Please sign in first to upload documents.');
            onOpenAuth();
            return;
          }
          handleFiles(e.dataTransfer.files);
        }}
        onClick={!isAuthenticated ? onOpenAuth : undefined}

        className={`border-2 border-dashed rounded-[28px] p-8 sm:p-12 text-center transition-all bg-white shadow-card-soft ${
          !isAuthenticated ? 'cursor-pointer hover:border-accent-lime/60' : ''
        } ${
          dragActive
            ? 'border-accent-lime bg-accent-lime/5 scale-[1.005]'
            : 'border-border-light hover:border-text-main/40'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.doc,.txt,.md"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />

        {!isAuthenticated ? (
          <div className="flex flex-col items-center">
            <div className="w-14 h-14 mx-auto rounded-full bg-accent-charcoal text-accent-lime flex items-center justify-center mb-4 shadow-sm">
              <Lock className="w-7 h-7 stroke-[2.2]" />
            </div>

            <h3 className="text-lg sm:text-xl font-heading font-extrabold text-text-main mb-1 tracking-tight">
              Sign In to Upload Documents
            </h3>
            <p className="text-xs sm:text-sm text-text-muted max-w-md mx-auto mb-6 font-medium">
              Document uploading and private workspace indexing require an account. Please sign in to upload files and generate verified answers.
            </p>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenAuth();
              }}
              className="px-6 py-3 rounded-full bg-text-main hover:bg-black text-white font-heading font-bold text-xs uppercase tracking-wider transition-transform active:scale-95 shadow-md flex items-center gap-2"
            >
              <LogIn className="w-4 h-4 text-accent-lime stroke-[2.2]" />
              <span>Sign In to Upload</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="w-14 h-14 mx-auto rounded-full bg-accent-lime text-text-main flex items-center justify-center mb-4 shadow-sm">
              <UploadCloud className="w-7 h-7 stroke-[2.2]" />
            </div>

            <h3 className="text-lg sm:text-xl font-heading font-extrabold text-text-main mb-1 tracking-tight">
              Upload Knowledge Documents
            </h3>
            <p className="text-xs sm:text-sm text-text-muted max-w-md mx-auto mb-6 font-medium">
              Drag and drop PDF, Word documents, or text files here. Supports documents up to <strong className="text-text-main font-semibold">25 MB</strong> and up to <strong className="text-text-main font-semibold">100 pages</strong>.
            </p>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="px-6 py-3 rounded-full bg-text-main hover:bg-black text-white font-heading font-bold text-xs uppercase tracking-wider transition-transform active:scale-95 disabled:opacity-50 shadow-md flex items-center gap-2"
              >
                <FileText className="w-4 h-4 text-accent-lime" />
                <span>{isUploading ? 'Processing Document...' : 'Select File from Device'}</span>
              </button>
            </div>
          </div>
        )}

        {uploadError && (
          <div className="mt-4 text-xs font-semibold text-status-warning bg-status-warning/10 border border-status-warning/20 rounded-full py-1.5 px-4 inline-block">
            {uploadError}
          </div>
        )}
      </div>

      {/* Document List Header & Stats */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-xl font-heading font-extrabold text-text-main tracking-tight flex items-center gap-2">
              Your Files
              <span className="bg-accent-lime text-text-main text-xs px-2.5 py-0.5 rounded-full font-heading font-bold">
                {documents.length}
              </span>
            </h2>
            <p className="text-xs text-text-muted font-medium mt-0.5">
              Saved securely in workspace '{workspace?.name || 'General'}'
            </p>
          </div>

          <button
            onClick={onRefresh}
            className="self-start sm:self-auto flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-border-light text-xs font-bold text-text-main hover:bg-gray-50 transition-colors shadow-card-soft"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Collection</span>
          </button>
        </div>

        {/* Document Cards Grid */}
        {documents.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-[28px] border border-border-light shadow-card-soft">
            <div className="w-12 h-12 mx-auto rounded-full bg-bg-canvas flex items-center justify-center text-text-muted mb-3">
              <FileText className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-text-main mb-1">No documents in this workspace yet</div>
            <p className="text-xs text-text-muted max-w-sm mx-auto font-medium">
              Upload a PDF policy, technical spec, or TXT file above to start querying with Groundwork AI.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {documents.map((doc) => {
              const isBusy = actionLoadingId === doc.id || doc.status === 'processing';

              return (
                <div
                  key={doc.id}
                  className="bg-white rounded-[26px] p-6 border border-border-light hover:border-text-main/20 hover:shadow-card-hover transition-all flex flex-col justify-between shadow-card-soft group"
                >
                  <div>
                    {/* Top Row: Type & Status Badges */}
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-[10px] uppercase font-extrabold tracking-wider px-2.5 py-1 rounded-full bg-bg-canvas text-text-main border border-border-light">
                        {doc.file_type}
                      </span>

                      {/* Status Badges */}
                      {doc.status === 'ready' && (
                        <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-text-main bg-accent-lime px-3 py-1 rounded-full shadow-sm">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Ready
                        </span>
                      )}
                      {doc.status === 'processing' && (
                        <span className="flex items-center gap-1.5 text-[11px] font-bold text-text-main bg-accent-lavender px-3 py-1 rounded-full animate-pulse">
                          <Clock className="w-3.5 h-3.5" />
                          Processing
                        </span>
                      )}
                      {doc.status === 'uploaded' && (
                        <span className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted bg-gray-100 px-3 py-1 rounded-full">
                          Pending
                        </span>
                      )}
                      {doc.status === 'failed' && (
                        <span className="flex items-center gap-1.5 text-[11px] font-bold text-status-warning bg-status-warning/10 px-3 py-1 rounded-full" title={doc.error_message || 'Processing failed'}>
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Failed
                        </span>
                      )}
                    </div>

                    {/* File Title */}
                    <h3 className="font-heading font-extrabold text-sm text-text-main truncate mb-2 group-hover:text-black transition-colors" title={doc.filename}>
                      {doc.filename}
                    </h3>

                    {/* Metadata specs */}
                    <div className="flex items-center gap-3 text-xs text-text-muted font-medium mt-2">
                      <span>{formatBytes(doc.size_bytes)}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1 text-text-main font-semibold">
                        <Layers className="w-3 h-3 text-accent-lime fill-accent-lime" />
                        <span>{doc.chunk_count}</span> chunks
                      </span>
                      {doc.page_count && (
                        <>
                          <span>•</span>
                          <span>{doc.page_count} pages</span>
                        </>
                      )}
                    </div>

                    {doc.error_message && (
                      <p className="mt-3 text-xs text-status-warning bg-status-warning/10 p-3 rounded-2xl line-clamp-2">
                        {doc.error_message}
                      </p>
                    )}
                  </div>

                  {/* Action buttons */}
                  <div className="mt-6 pt-4 border-t border-border-light flex items-center justify-between">
                    <button
                      onClick={() => onSelectDocForChat(doc.id)}
                      className="inline-flex items-center gap-1.5 text-xs text-text-main font-heading font-bold hover:text-black bg-bg-canvas hover:bg-gray-200 px-3.5 py-1.5 rounded-full transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-text-main" />
                      <span>Query</span>
                      <ArrowRight className="w-3 h-3 text-text-muted" />
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleReprocess(doc.id)}
                        disabled={isBusy}
                        title="Reprocess chunks & embeddings"
                        className="p-2 rounded-full text-text-muted hover:text-text-main hover:bg-bg-canvas transition-colors disabled:opacity-40"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                      </button>

                      <button
                        onClick={() => handleDelete(doc.id, doc.filename)}
                        disabled={isBusy}
                        title="Delete document"
                        className="p-2 rounded-full text-text-muted hover:text-status-warning hover:bg-red-50 transition-colors disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
