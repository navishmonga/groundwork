import React from 'react';
import { Zap, Sparkles } from 'lucide-react';

interface HeroSectionProps {
  docCount: number;
  chunkCount: number;
  onExplore: () => void;
  onUpload: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ docCount, chunkCount, onExplore, onUpload }) => {
  return (
    <section className="bg-bg-dark border-b border-border-subtle-dark pt-10 pb-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background glow effect */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-accent-lime/5 rounded-full blur-3xl pointer-events-none -z-0"></div>

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Headline & Value Proposition */}
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-bg-dark-alt border border-border-subtle-dark text-xs text-text-on-dark-muted font-medium tracking-wide">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-lime"></span>
              — AI Document Assistant
            </div>

            <h1 className="text-3xl sm:text-5xl font-heading font-extrabold text-text-on-dark tracking-tight leading-[1.1]">
              Instant Answers. Exact Citations. <br className="hidden sm:inline" />
              <span className="text-accent-lime">Zero Guesswork.</span>
            </h1>

            <p className="text-sm sm:text-base text-text-on-dark-muted leading-relaxed max-w-2xl">
              Upload your documents, manuals, and reports to ask questions in plain English. Get instant, verifiable answers backed by exact page citations with zero made-up information.
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={onUpload}
                className="px-6 py-3 rounded-full bg-accent-lime text-bg-dark font-bold text-sm hover:bg-[#c2eb5e] transition-transform active:scale-95 shadow-md flex items-center gap-2"
              >
                <Zap className="w-4 h-4 fill-bg-dark" />
                Upload Document
              </button>

              <button
                onClick={onExplore}
                className="px-6 py-3 rounded-full bg-transparent border border-border-subtle-dark text-text-on-dark hover:bg-bg-dark-alt font-medium text-sm transition-colors flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-accent-lime" />
                Ask a Question
              </button>
            </div>
          </div>

          {/* Stat Cards Matrix */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="bg-bg-dark-alt p-5 rounded-card border border-border-subtle-dark hover:border-accent-lime/40 transition-colors">
              <div className="text-xs uppercase tracking-wider text-text-on-dark-muted font-semibold mb-1">
                Answer Accuracy
              </div>
              <div className="text-3xl font-heading font-bold text-accent-lime">100%</div>
              <div className="text-xs text-text-on-dark-muted mt-1">Grounded in file facts</div>
            </div>

            <div className="bg-bg-dark-alt p-5 rounded-card border border-border-subtle-dark hover:border-accent-lime/40 transition-colors">
              <div className="text-xs uppercase tracking-wider text-text-on-dark-muted font-semibold mb-1">
                Response Speed
              </div>
              <div className="text-3xl font-heading font-bold text-text-on-dark">&lt; 1.2s</div>
              <div className="text-xs text-text-on-dark-muted mt-1">Instant search & answer</div>
            </div>

            <div className="bg-bg-dark-alt p-5 rounded-card border border-border-subtle-dark hover:border-accent-lime/40 transition-colors">
              <div className="text-xs uppercase tracking-wider text-text-on-dark-muted font-semibold mb-1">
                Active Documents
              </div>
              <div className="text-3xl font-heading font-bold text-text-on-dark">{docCount}</div>
              <div className="text-xs text-text-on-dark-muted mt-1">{chunkCount} sections organized</div>
            </div>

            <div className="bg-bg-dark-alt p-5 rounded-card border border-border-subtle-dark hover:border-accent-lime/40 transition-colors">
              <div className="text-xs uppercase tracking-wider text-text-on-dark-muted font-semibold mb-1">
                Factual Grounding
              </div>
              <div className="text-3xl font-heading font-bold text-accent-lime">100%</div>
              <div className="text-xs text-text-on-dark-muted mt-1">Rejects unverified claims</div>
            </div>
          </div>
        </div>

        {/* 01-02-03 How It Works Strip */}
        <div className="mt-10 pt-8 border-t border-border-subtle-dark/50 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-bg-dark-alt/40 border border-border-subtle-dark/30">
            <span className="font-heading font-extrabold text-accent-lime text-base">01</span>
            <div>
              <h4 className="text-xs font-bold text-text-on-dark uppercase tracking-wider">Upload Documents</h4>
              <p className="text-xs text-text-on-dark-muted mt-0.5">Upload PDFs, Word docs, or notes to your secure workspace.</p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-bg-dark-alt/40 border border-border-subtle-dark/30">
            <span className="font-heading font-extrabold text-accent-lime text-base">02</span>
            <div>
              <h4 className="text-xs font-bold text-text-on-dark uppercase tracking-wider">Smart Search</h4>
              <p className="text-xs text-text-on-dark-muted mt-0.5">AI indexes every section to find the most relevant context in seconds.</p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-bg-dark-alt/40 border border-border-subtle-dark/30">
            <span className="font-heading font-extrabold text-accent-lime text-base">03</span>
            <div>
              <h4 className="text-xs font-bold text-text-on-dark uppercase tracking-wider">Verified Answers</h4>
              <p className="text-xs text-text-on-dark-muted mt-0.5">Read clear answers accompanied by clickable page citations.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
