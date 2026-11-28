import React, { useState, useEffect } from 'react';
import type { LogEntry, SystemStats } from '../lib/types';
import { api } from '../lib/api';
import { useAuth } from '../lib/AuthContext';
import { 
  Activity, 
  RefreshCw, 
  Clock, 
  Database, 
  Cpu, 
  Layers,
  Terminal,
  Zap
} from 'lucide-react';

export const LogsView: React.FC = () => {
  const { workspace } = useAuth();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [filterLevel, setFilterLevel] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, [workspace?.id]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [logsData, statsData] = await Promise.all([
        api.getSystemLogs(60, true, workspace?.id),
        api.getSystemStats(workspace?.id)
      ]);

      setLogs(logsData);
      setStats(statsData);
    } catch (e) {
      console.error('Failed to load logs or stats:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredLogs = filterLevel === 'ALL'
    ? logs
    : logs.filter((l) => l.level === filterLevel);

  return (
    <div className="w-full px-4 sm:px-8 space-y-8">
      {/* Top Architecture & Stats Banner (White Bento Cards) */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
          <div className="bg-white p-6 rounded-[26px] border border-border-light shadow-card-soft hover:shadow-card-hover transition-all">
            <div className="flex items-center gap-1.5 text-xs font-bold text-text-muted mb-2">
              <Database className="w-3.5 h-3.5 text-text-main" />
              <span>Knowledge Storage</span>
            </div>
            <div className="text-lg font-heading font-extrabold text-text-main truncate">
              Cloud Database
            </div>
            <div className="text-[11px] font-extrabold text-emerald-600 mt-1 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-lime"></span>
              Search Index Ready
            </div>
          </div>

          <div className="bg-white p-6 rounded-[26px] border border-border-light shadow-card-soft hover:shadow-card-hover transition-all">
            <div className="flex items-center gap-1.5 text-xs font-bold text-text-muted mb-2">
              <Cpu className="w-3.5 h-3.5 text-text-main" />
              <span>AI Assistant Engine</span>
            </div>
            <div className="text-lg font-heading font-extrabold text-text-main truncate">
              {stats.generation_model}
            </div>
            <div className="text-[11px] text-text-muted font-medium mt-1">High-Speed Processing</div>
          </div>

          <div className="bg-white p-6 rounded-[26px] border border-border-light shadow-card-soft hover:shadow-card-hover transition-all">
            <div className="flex items-center gap-1.5 text-xs font-bold text-text-muted mb-2">
              <Layers className="w-3.5 h-3.5 text-text-main" />
              <span>Indexed Knowledge</span>
            </div>
            <div className="text-lg font-heading font-extrabold text-text-main">
              {stats.total_chunks} sections
            </div>
            <div className="text-[11px] text-text-muted font-medium mt-1">{stats.total_documents} active files</div>
          </div>

          <div className="bg-white p-6 rounded-[26px] border border-border-light shadow-card-soft hover:shadow-card-hover transition-all">
            <div className="flex items-center gap-1.5 text-xs font-bold text-text-muted mb-2">
              <Clock className="w-3.5 h-3.5 text-text-main" />
              <span>Response Speed</span>
            </div>
            <div className="text-lg font-heading font-extrabold text-text-main">
              {stats.avg_latency_ms || 240} ms
            </div>
            <div className="text-[11px] font-bold text-text-main mt-1">Real-time streaming</div>
          </div>
        </div>
      )}

      {/* Logs Table Card (Signature Dark Bento Container like Sleep Analysis) */}
      <div className="bg-bg-dark-card text-text-light rounded-[28px] border border-border-dark overflow-hidden shadow-xl">
        <div className="p-6 border-b border-border-dark/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-heading font-extrabold text-base text-white flex items-center gap-2">
              <Terminal className="w-4 h-4 text-accent-lime" />
              System Activity & Event History
            </h3>
            <p className="text-xs text-text-light-muted mt-0.5">
              Live record of document indexing, queries, and system operations
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Level Filter */}
            <div className="flex rounded-full bg-white/10 p-1 border border-white/5 text-xs">
              {['ALL', 'INFO', 'WARNING', 'ERROR'].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setFilterLevel(lvl)}
                  className={`px-3 py-1 rounded-full font-bold transition-colors ${
                    filterLevel === lvl
                      ? 'bg-accent-lime text-text-main shadow-sm'
                      : 'text-text-light-muted hover:text-white'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <button
              onClick={loadData}
              disabled={isLoading}
              className="p-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/5 text-text-light-muted hover:text-white transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Logs Table */}
        <div className="overflow-x-auto dark-scroll">
          <table className="w-full text-left text-xs">
            <thead className="bg-black/30 text-text-light-muted uppercase font-bold text-[10px] tracking-wider border-b border-border-dark">
              <tr>
                <th className="py-3.5 px-6">Level</th>
                <th className="py-3.5 px-6">Timestamp</th>
                <th className="py-3.5 px-6">Route / Service</th>
                <th className="py-3.5 px-6">Message</th>
                <th className="py-3.5 px-6">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-dark/40 font-mono">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-text-light-muted">
                    No logs found matching this filter.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-3 px-6 font-sans">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          log.level === 'INFO'
                            ? 'bg-accent-lime text-text-main'
                            : log.level === 'WARNING'
                            ? 'bg-yellow-400 text-text-main'
                            : 'bg-status-warning text-white'
                        }`}
                      >
                        {log.level}
                      </span>
                    </td>
                    <td className="py-3 px-6 text-text-light-muted whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-3 px-6 text-accent-lavender font-semibold whitespace-nowrap">
                      {log.route}
                    </td>
                    <td className="py-3 px-6 text-text-light-muted font-sans max-w-md truncate">
                      {log.message}
                    </td>
                    <td className="py-3 px-6 text-accent-lime font-bold whitespace-nowrap">
                      {log.latency_ms ? `${log.latency_ms} ms` : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
