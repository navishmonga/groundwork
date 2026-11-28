import React, { useState, useEffect } from 'react';
import type { EvalRun } from '../lib/types';
import { api } from '../lib/api';
import { useAuth } from '../lib/AuthContext';
import { 
  Play, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  RotateCw, 
  ChevronDown, 
  ChevronUp,
  ShieldCheck,
  Target,
  FileCheck2,
  Clock
} from 'lucide-react';

export const EvalReportView: React.FC = () => {
  const { workspace } = useAuth();
  const [evalRun, setEvalRun] = useState<EvalRun | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(null);

  useEffect(() => {
    loadLatestRun();
  }, [workspace?.id]);

  const loadLatestRun = async () => {
    try {
      const data = await api.getLatestEvalRun(workspace?.id);
      setEvalRun(data);
    } catch (e) {
      console.log('No previous eval run, waiting for user trigger.');
    }
  };

  const handleRunEvaluation = async () => {
    // BUG-16: Confirmation safeguard to prevent accidental quota exhaustion
    const confirmed = window.confirm(
      'Running the Quality Audit executes automated test queries against your documents with multiple LLM and embedding calls.\n\nThis will take 15–30 seconds. Do you want to proceed?'
    );
    if (!confirmed) return;

    setIsRunning(true);
    setError(null);
    try {
      const run = await api.runEvaluation(workspace?.id);
      setEvalRun(run);
    } catch (err: any) {
      setError(err.message || 'Evaluation run failed');
    } finally {
      setIsRunning(false);
    }
  };


  const summary = evalRun?.summary;

  return (
    <div className="w-full px-4 sm:px-8 space-y-8">
      {/* Header and Trigger Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 bg-white p-7 rounded-[28px] border border-border-light shadow-card-soft">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[11px] uppercase tracking-wider font-extrabold text-text-main bg-accent-lime px-2.5 py-0.5 rounded-full shadow-sm">
              Quality & Accuracy
            </span>
            <span className="text-border-light">•</span>
            <span className="text-xs font-semibold text-text-muted">Automated Benchmark</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-text-main tracking-tight">
            AI Accuracy & Reliability Report
          </h2>
          <p className="text-xs sm:text-sm text-text-muted mt-1 font-medium max-w-2xl">
            Continuous quality audit measuring search accuracy, answer reliability, citation integrity, and hallucination defense.
          </p>
        </div>

        <button
          onClick={handleRunEvaluation}
          disabled={isRunning}
          className="flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-text-main hover:bg-black text-white font-heading font-bold text-xs uppercase tracking-wider transition-transform active:scale-95 disabled:opacity-50 shrink-0 shadow-md"
        >
          {isRunning ? (
            <>
              <RotateCw className="w-4 h-4 animate-spin text-accent-lime" />
              <span>Auditing Quality...</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-accent-lime text-accent-lime" />
              <span>Run Quality Audit</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-status-warning/30 text-xs font-semibold text-status-warning">
          {error}
        </div>
      )}

      {/* Metrics Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          <div className="bg-white p-6 rounded-[26px] border border-border-light shadow-card-soft hover:shadow-card-hover transition-all">
            <div className="flex items-center gap-2 text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
              <Target className="w-3.5 h-3.5 text-text-main" />
              <span>Search Accuracy</span>
            </div>
            <div className="text-3xl sm:text-4xl font-heading font-extrabold text-text-main mt-1">
              {summary.retrieval_hit_rate}%
            </div>
            <div className="text-[11px] text-text-muted mt-1 font-medium">Relevant document section found</div>
          </div>

          <div className="bg-white p-6 rounded-[26px] border border-border-light shadow-card-soft hover:shadow-card-hover transition-all">
            <div className="flex items-center gap-2 text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5 text-text-main" />
              <span>Answer Quality Score</span>
            </div>
            <div className="text-3xl sm:text-4xl font-heading font-extrabold text-text-main mt-1">
              {summary.avg_answer_relevance} <span className="text-lg text-text-muted font-normal">/ 5.0</span>
            </div>
            <div className="text-[11px] text-text-muted mt-1 font-medium">Scored against reference facts</div>
          </div>

          <div className="bg-white p-6 rounded-[26px] border border-border-light shadow-card-soft hover:shadow-card-hover transition-all">
            <div className="flex items-center gap-2 text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
              <FileCheck2 className="w-3.5 h-3.5 text-text-main" />
              <span>Source Verification</span>
            </div>
            <div className="text-3xl sm:text-4xl font-heading font-extrabold text-text-main mt-1">
              {summary.citation_accuracy}%
            </div>
            <div className="text-[11px] text-text-muted mt-1 font-medium">Citations match source documents</div>
          </div>

          <div className="bg-white p-6 rounded-[26px] border border-border-light shadow-card-soft hover:shadow-card-hover transition-all">
            <div className="flex items-center gap-2 text-xs font-bold text-text-muted uppercase tracking-wider mb-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Hallucination Defense</span>
            </div>
            <div className="text-3xl sm:text-4xl font-heading font-extrabold text-text-main mt-1">
              {summary.insufficient_info_accuracy}%
            </div>
            <div className="text-[11px] text-text-muted mt-1 font-medium">Refuses unanswerable questions</div>
          </div>
        </div>
      )}

      {/* Test Cases Table */}
      {evalRun ? (
        <div className="bg-white rounded-[28px] border border-border-light overflow-hidden shadow-card-soft">
          <div className="p-6 border-b border-border-light flex items-center justify-between">
            <h3 className="font-heading font-extrabold text-base text-text-main">
              Test Case Results ({evalRun.results.length} cases)
            </h3>
            <span className="text-xs font-medium text-text-muted">
              Run timestamp: {new Date(evalRun.run_at).toLocaleString()}
            </span>
          </div>

          <div className="divide-y divide-border-light">
            {evalRun.results.map((res, i) => {
              // P3-07: Ensure unique caseKey even if case_id is null/undefined
              const caseKey = res.case_id || `case-${i}`;
              const isExpanded = expandedCaseId === caseKey;
              const isPassed = res.retrieval_hit && res.answer_relevance_score >= 3.5;

              return (
                <div key={caseKey} className="p-5 hover:bg-gray-50/60 transition-colors">
                  <div
                    onClick={() => setExpandedCaseId(isExpanded ? null : caseKey)}
                    className="flex items-start justify-between gap-4 cursor-pointer"
                  >
                    <div className="flex items-start gap-3.5">

                      <div className="mt-0.5">
                        {isPassed ? (
                          <div className="w-6 h-6 rounded-full bg-accent-lime text-text-main flex items-center justify-center font-bold">
                            <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                          </div>
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-red-100 text-status-warning flex items-center justify-center font-bold">
                            <AlertCircle className="w-4 h-4 stroke-[2.5]" />
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="text-xs sm:text-sm font-extrabold text-text-main">
                          {res.question}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px]">
                          <span className="px-2.5 py-0.5 rounded-full bg-bg-canvas text-text-main font-bold border border-border-light">
                            Score: {res.answer_relevance_score}/5
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-bold ${
                              res.citation_correct
                                ? 'bg-accent-lavender text-text-main'
                                : 'bg-red-50 text-status-warning'
                            }`}
                          >
                            Citations: {res.citation_correct ? 'Verified' : 'Mismatch'}
                          </span>
                          {res.insufficient_info_detected && (
                            <span className="px-2.5 py-0.5 rounded-full bg-accent-lime text-text-main font-bold">
                              Grounding Refusal Triggered
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button className="text-text-muted p-1 hover:text-text-main">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-border-light space-y-3 text-xs">
                      <div>
                        <div className="font-extrabold text-text-main mb-1">Generated Response:</div>
                        <div className="p-3.5 rounded-2xl bg-bg-canvas text-text-main font-medium border border-border-light">
                          {res.generated_answer}
                        </div>
                      </div>

                      {res.expected_answer && (
                        <div>
                          <div className="font-extrabold text-text-muted mb-1">Expected Grounding Truth:</div>
                          <div className="p-3 rounded-2xl bg-gray-50 text-text-muted font-medium border border-border-light">
                            {res.expected_answer}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-3 text-[11px] text-text-muted pt-1">
                        <span>Retrieved Chunks: <strong>{res.retrieved_chunk_ids.length}</strong></span>
                        <span>•</span>
                        <span>Hit: <strong className={res.retrieval_hit ? 'text-text-main' : 'text-status-warning'}>{res.retrieval_hit ? 'Yes' : 'No'}</strong></span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-[28px] border border-border-light shadow-card-soft">
          <Sparkles className="w-10 h-10 mx-auto text-text-muted mb-3" />
          <div className="text-sm font-bold text-text-main mb-1">No evaluation runs recorded yet</div>
          <p className="text-xs text-text-muted max-w-sm mx-auto font-medium">
            Click "Run Evaluation Suite" above to benchmark retrieval hit rate, hallucination defense, and relevance.
          </p>
        </div>
      )}
    </div>
  );
};
