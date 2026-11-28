import React from 'react';
import { 
  Zap, 
  MoreVertical, 
  Heart, 
  ShieldCheck, 
  Percent, 
  Moon, 
  Sparkles, 
  ChevronDown, 
  ArrowUpRight,
  TrendingUp,
  Database,
  Layers,
  FileText
} from 'lucide-react';

interface HeroOverviewBentoProps {
  docCount: number;
  chunkCount: number;
  isLoading?: boolean;
  onExploreChat: () => void;
  onUploadDoc: () => void;
}

export const HeroOverviewBento: React.FC<HeroOverviewBentoProps> = ({
  docCount,
  chunkCount,
  isLoading = false,
  onExploreChat,
  onUploadDoc,
}) => {
  return (
    <div className="w-full px-4 sm:px-8 space-y-6">
      {/* Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* ========================================================= */}
        {/* CARD 1 (Left): Index Chunks & Vectors (Energy Used Card)  */}
        {/* ========================================================= */}
        <div className="lg:col-span-5 bg-white rounded-[28px] p-7 border border-border-light shadow-card-soft hover:shadow-card-hover transition-all flex flex-col justify-between">
          <div>
            {/* Header with 3-dot */}
            <div className="flex items-center justify-between text-text-muted mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-accent-lime/20 flex items-center justify-center text-text-main">
                  <Zap className="w-4 h-4 fill-text-main" />
                </div>
                <h3 className="font-heading font-bold text-base text-text-main">
                  Vector Chunks Indexed
                </h3>
              </div>
              <button className="text-text-muted hover:text-text-main p-1">
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>

            {/* Stat & Badge (BUG-15: skeleton loader while loading) */}
            <div className="flex items-baseline gap-3 mb-6">
              {isLoading ? (
                <div className="w-24 h-10 bg-gray-200 animate-pulse rounded-lg" />
              ) : (
                <span className="font-heading font-extrabold text-4xl sm:text-5xl text-text-main tracking-tight">
                  {chunkCount}
                </span>
              )}
              <span className="text-xs font-semibold text-text-muted">
                chunks active
              </span>
              <span className="bg-accent-lime text-text-main font-heading font-extrabold text-xs px-2.5 py-0.5 rounded-full shadow-sm">
                Indexed
              </span>
            </div>


            {/* Venn-Diagram Bubble Cluster from reference image */}
            <div className="relative h-48 w-full flex items-center justify-center my-2">
              {/* Lavender Circle (Largest: 2,6k) */}
              <div className="absolute left-6 sm:left-12 w-32 h-32 rounded-full bg-accent-lavender text-text-main flex flex-col items-center justify-center shadow-md z-10 transition-transform hover:scale-105">
                <span className="font-heading font-extrabold text-2xl tracking-tight leading-none">
                  2,6k
                </span>
                <span className="text-[11px] font-semibold opacity-80 mt-0.5">
                  pdf chunks
                </span>
              </div>

              {/* Obsidian Dark Circle (Medium: 1,2k) */}
              <div className="absolute right-8 sm:right-16 w-28 h-28 rounded-full bg-accent-charcoal text-white flex flex-col items-center justify-center shadow-lg z-20 transition-transform hover:scale-105">
                <span className="font-heading font-extrabold text-xl tracking-tight leading-none">
                  1,2k
                </span>
                <span className="text-[10px] font-medium text-text-light-muted mt-0.5">
                  768 dim
                </span>
              </div>

              {/* Neon Lime Circle (Small: 500) */}
              <div className="absolute bottom-1 right-20 sm:right-28 w-20 h-20 rounded-full bg-accent-lime text-text-main flex flex-col items-center justify-center shadow-md z-30 transition-transform hover:scale-105">
                <span className="font-heading font-extrabold text-base tracking-tight leading-none">
                  500
                </span>
                <span className="text-[9px] font-bold opacity-80">
                  queries
                </span>
              </div>
            </div>
          </div>

          {/* Breakdown progress rows from reference image */}
          <div className="space-y-3.5 pt-4 border-t border-border-light/60">
            {/* Row 1: Lavender */}
            <div className="flex items-center justify-between text-xs">
              <span className="font-heading font-extrabold text-base text-text-main w-12">
                45<span className="text-xs font-normal text-text-muted">%</span>
              </span>
              <div className="flex-1 mx-3 h-2 rounded-full bg-gray-100 overflow-hidden">
                <div className="h-full bg-accent-lavender rounded-full" style={{ width: '45%' }}></div>
              </div>
              <div className="flex items-center gap-1.5 text-text-muted font-medium w-28 justify-end">
                <span>PDF Files</span>
                <span className="w-2 h-2 rounded-full bg-accent-lavender"></span>
              </div>
            </div>

            {/* Row 2: Dark Charcoal */}
            <div className="flex items-center justify-between text-xs">
              <span className="font-heading font-extrabold text-base text-text-main w-12">
                30<span className="text-xs font-normal text-text-muted">%</span>
              </span>
              <div className="flex-1 mx-3 h-2 rounded-full bg-gray-100 overflow-hidden">
                <div className="h-full bg-accent-charcoal rounded-full" style={{ width: '30%' }}></div>
              </div>
              <div className="flex items-center gap-1.5 text-text-muted font-medium w-28 justify-end">
                <span>Word Docs</span>
                <span className="w-2 h-2 rounded-full bg-accent-charcoal"></span>
              </div>
            </div>

            {/* Row 3: Neon Lime */}
            <div className="flex items-center justify-between text-xs">
              <span className="font-heading font-extrabold text-base text-text-main w-12">
                25<span className="text-xs font-normal text-text-muted">%</span>
              </span>
              <div className="flex-1 mx-3 h-2 rounded-full bg-gray-100 overflow-hidden">
                <div className="h-full bg-accent-lime rounded-full" style={{ width: '25%' }}></div>
              </div>
              <div className="flex items-center gap-1.5 text-text-muted font-medium w-28 justify-end">
                <span>Text & Notes</span>
                <span className="w-2 h-2 rounded-full bg-accent-lime"></span>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* RIGHT COLUMN: Bento 2, 3, and Big Dark Bento 4           */}
        {/* ========================================================= */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          
          {/* Top Row: Small Stat Tiles + Wellness Index */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6">
            
            {/* Dual mini cards (Heart Rate & Activity equivalent) */}
            <div className="sm:col-span-6 flex flex-col gap-4">
              
              {/* Tile 1: Search Speed */}
              <div className="bg-white rounded-[24px] p-5 border border-border-light shadow-card-soft hover:shadow-card-hover transition-all">
                <div className="flex items-center justify-between text-text-muted mb-2">
                  <div className="flex items-center gap-2">
                    <Heart className="w-4 h-4 text-text-main" />
                    <span className="text-xs font-bold text-text-main">
                      Search Speed
                    </span>
                  </div>
                  <MoreVertical className="w-3.5 h-3.5" />
                </div>
                <div className="flex items-baseline justify-between mt-2">
                  <div>
                    <span className="font-heading font-extrabold text-3xl text-text-main">
                      62
                    </span>
                    <span className="text-xs font-medium text-text-muted ml-1">
                      ms
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-text-muted">Avg</div>
                    <div className="text-xs font-bold text-text-main">Ultra Fast</div>
                  </div>
                </div>
              </div>

              {/* Tile 2: Fact Match Rate */}
              <div className="bg-white rounded-[24px] p-5 border border-border-light shadow-card-soft hover:shadow-card-hover transition-all">
                <div className="flex items-center justify-between text-text-muted mb-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span className="text-xs font-bold text-text-main">
                      Fact Match Rate
                    </span>
                  </div>
                  <MoreVertical className="w-3.5 h-3.5" />
                </div>
                <div className="flex items-baseline justify-between mt-2">
                  <div>
                    <span className="font-heading font-extrabold text-3xl text-text-main">
                      100
                    </span>
                    <span className="text-xs font-medium text-text-muted ml-1">
                      %
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-text-muted">Verified</div>
                    <div className="text-xs font-bold text-text-main">Accurate</div>
                  </div>
                </div>
              </div>

            </div>

            {/* Tile 3: Grounding Index (Wellness Index with Dot Matrix) */}
            <div className="sm:col-span-6 bg-white rounded-[24px] p-5 border border-border-light shadow-card-soft hover:shadow-card-hover transition-all flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-text-muted mb-2">
                  <div className="flex items-center gap-2">
                    <Percent className="w-4 h-4 text-text-main" />
                    <span className="text-xs font-bold text-text-main">
                      Answer Quality
                    </span>
                  </div>
                  <MoreVertical className="w-3.5 h-3.5" />
                </div>

                <div className="flex items-baseline gap-2 mt-2">
                  <span className="font-heading font-extrabold text-3xl text-text-main">
                    99.8
                  </span>
                  <span className="text-xs font-medium text-text-muted">%</span>
                  <span className="bg-accent-lime text-text-main font-heading font-extrabold text-xs px-2 py-0.5 rounded-full ml-auto">
                    +10%
                  </span>
                </div>
              </div>

              {/* Dotted Matrix Chart from reference image */}
              <div className="mt-4 pt-3 border-t border-border-light/60">
                <div className="grid grid-cols-10 gap-1.5 py-1">
                  {Array.from({ length: 40 }).map((_, i) => {
                    const isLavender = [3, 4, 7, 8, 14, 15, 17, 23, 24, 25, 27, 28, 33, 34, 37, 38].includes(i);
                    const isMuted = [0, 1, 2, 5, 6, 9, 10, 11, 12, 13, 16, 18, 19, 20, 21, 22, 26, 29, 30, 31, 32, 35, 36, 39].includes(i);
                    return (
                      <span
                        key={i}
                        className={`w-2.5 h-2.5 rounded-full transition-colors ${
                          isLavender
                            ? 'bg-accent-lavender'
                            : isMuted
                            ? 'bg-accent-lavender/30'
                            : 'bg-accent-lime'
                        }`}
                      />
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[10px] text-text-muted mt-2">
                  <span>Fact-Checked Sources</span>
                  <span className="font-semibold text-text-main">100% Reliable</span>
                </div>
              </div>
            </div>

          </div>

          {/* ========================================================= */}
          {/* Bento 4: THE BIG DARK CARD (Sleep Analysis Card)          */}
          {/* ========================================================= */}
          <div className="bg-bg-dark-card text-text-light rounded-[28px] p-6 border border-border-dark shadow-xl">
            {/* Top Bar with Dropdown */}
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <Moon className="w-4 h-4 text-accent-lavender" />
                <h3 className="font-heading font-bold text-sm text-white">
                  System Reliability & Health
                </h3>
              </div>
              <div className="flex items-center gap-1.5 bg-white/10 hover:bg-white/15 px-3 py-1 rounded-full text-xs font-semibold text-text-light cursor-pointer border border-white/5 transition-colors">
                <span>Monthly</span>
                <ChevronDown className="w-3 h-3 text-text-light-muted" />
              </div>
            </div>

            {/* Key Metric Indicators with vertical pill markers */}
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-1.5 h-8 bg-accent-lime rounded-full"></div>
                <div>
                  <div className="font-heading font-extrabold text-2xl text-white tracking-tight leading-none">
                    99.4<span className="text-xs font-normal text-text-light-muted">%</span>
                  </div>
                  <div className="text-[11px] text-text-light-muted mt-0.5 font-medium">
                    Verified Grounding
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="w-1.5 h-8 bg-accent-lavender rounded-full"></div>
                <div>
                  <div className="font-heading font-extrabold text-2xl text-white tracking-tight leading-none">
                    7h 15m
                  </div>
                  <div className="text-[11px] text-text-light-muted mt-0.5 font-medium">
                    Continuous Uptime
                  </div>
                </div>
              </div>
            </div>

            {/* Stylized Bar Chart matching reference image */}
            <div className="pt-4 border-t border-border-dark/60">
              <div className="flex items-end justify-between gap-2 h-28 px-1">
                {/* Jun */}
                <div className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full max-w-[28px] h-14 rounded-full bar-hatched border border-border-dark"></div>
                  <span className="text-[11px] text-text-light-muted font-medium">Jun</span>
                </div>

                {/* Jul */}
                <div className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full max-w-[28px] h-18 rounded-full bar-hatched border border-border-dark"></div>
                  <span className="text-[11px] text-text-light-muted font-medium">Jul</span>
                </div>

                {/* Aug */}
                <div className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full max-w-[28px] h-16 rounded-full bar-hatched border border-border-dark"></div>
                  <span className="text-[11px] text-text-light-muted font-medium">Aug</span>
                </div>

                {/* Sept ↗ (HIGHLIGHTED ACTIVE BARS!) */}
                <div className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="flex items-end gap-1 w-full justify-center">
                    {/* Neon Lime Bar */}
                    <div className="w-3.5 h-24 bg-accent-lime rounded-full shadow-lg"></div>
                    {/* Lavender Bar */}
                    <div className="w-3.5 h-16 bg-accent-lavender rounded-full shadow-md"></div>
                  </div>
                  <span className="text-[11px] text-white font-bold flex items-center gap-0.5">
                    Sept <ArrowUpRight className="w-2.5 h-2.5 text-accent-lime" />
                  </span>
                </div>

                {/* Oct */}
                <div className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full max-w-[28px] h-16 rounded-full bar-hatched border border-border-dark"></div>
                  <span className="text-[11px] text-text-light-muted font-medium">Oct</span>
                </div>

                {/* Nov */}
                <div className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full max-w-[28px] h-20 rounded-full bar-hatched border border-border-dark"></div>
                  <span className="text-[11px] text-text-light-muted font-medium">Nov</span>
                </div>

                {/* Dec */}
                <div className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full max-w-[28px] h-14 rounded-full bar-hatched border border-border-dark"></div>
                  <span className="text-[11px] text-text-light-muted font-medium">Dec</span>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>

      {/* Quick Action CTA Pill Bar */}
      <div className="bg-white rounded-[24px] p-5 border border-border-light shadow-card-soft flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-accent-lime text-text-main flex items-center justify-center font-black">
            <Sparkles className="w-5 h-5 fill-text-main" />
          </div>
          <div>
            <h4 className="font-heading font-bold text-sm text-text-main">
              Ask Anything About Your Documents
            </h4>
            <p className="text-xs text-text-muted">
              Get instant answers with verified page numbers and clickable reference quotes.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            onClick={onUploadDoc}
            className="flex-1 sm:flex-initial px-5 py-2.5 rounded-full bg-bg-canvas hover:bg-gray-200 text-text-main font-heading font-bold text-xs transition-colors flex items-center justify-center gap-2 border border-border-light"
          >
            <FileText className="w-4 h-4" />
            <span>Upload Document</span>
          </button>

          <button
            onClick={onExploreChat}
            className="flex-1 sm:flex-initial px-6 py-2.5 rounded-full bg-text-main hover:bg-black text-white font-heading font-bold text-xs transition-colors shadow-md flex items-center justify-center gap-2"
          >
            <span>Start Asking</span>
            <ArrowUpRight className="w-4 h-4 text-accent-lime" />
          </button>
        </div>
      </div>
    </div>
  );
};
