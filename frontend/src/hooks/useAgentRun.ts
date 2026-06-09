/**
 * useAgentRun — real API-backed hook for the 6-agent LangGraph pipeline.
 *
 * Fixes applied:
 *  - Project discovery properly awaited before startRun
 *  - startRun throws real errors for callers to handle
 *  - 2-second polling shows live run state
 *  - Step output extracted from output_data JSON field
 *  - No silent failures anywhere
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import apiClient from '@/config/api';

export type AgentName =
  | 'planner'
  | 'analyst'
  | 'ml_engineer'
  | 'code_executor'
  | 'researcher'
  | 'reviewer'
  | 'report_writer';

export type StepStatus = 'idle' | 'running' | 'done' | 'error' | 'skipped';

export type RunStatus =
  | 'idle'
  | 'running'
  | 'awaiting_approval'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface AgentStep {
  id: string;
  agentName: AgentName;
  label: string;
  status: StepStatus;
  output?: string;
  outputData?: Record<string, unknown>;
  duration?: number;
  startedAt?: Date;
  completedAt?: Date;
}

export interface LiveMessage {
  id: string;
  agentName: AgentName;
  type: 'started' | 'progress' | 'completed' | 'error' | 'info';
  text: string;
  timestamp: Date;
}

export interface AgentRun {
  id: string;
  objective: string;
  status: RunStatus;
  steps: AgentStep[];
  messages: LiveMessage[];
  reviewerOutput?: Record<string, unknown>;
  finalOutput?: Record<string, any> | null;
  retryCount: number;
  startedAt?: Date;
  completedAt?: Date;
}

// ── Agent metadata ────────────────────────────────────────────────────────────

const AGENT_META: Record<string, { label: string }> = {
  planner:        { label: 'Planner Agent' },
  analyst:        { label: 'Data Analyst Agent' },
  ml_engineer:    { label: 'ML Engineer Agent' },
  code_executor:  { label: 'Code Executor Agent' },
  researcher:     { label: 'Research Agent' },
  reviewer:       { label: 'Reviewer Agent' },
  report_writer:  { label: 'Report Writer' },
};

const AGENT_ORDER: AgentName[] = [
  'planner', 'analyst', 'researcher', 'ml_engineer', 'code_executor', 'reviewer', 'report_writer'
];

const INITIAL_STEPS: AgentStep[] = AGENT_ORDER.map(name => ({
  id: name,
  agentName: name,
  label: AGENT_META[name].label,
  status: 'idle' as StepStatus,
}));

// ── Status mappers ────────────────────────────────────────────────────────────

function mapStatus(s: string): StepStatus {
  const m: Record<string, StepStatus> = {
    pending: 'idle', running: 'running', completed: 'done', failed: 'error', skipped: 'skipped',
  };
  return m[s] || 'idle';
}

function mapRunStatus(s: string): RunStatus {
  const m: Record<string, RunStatus> = {
    pending: 'running', running: 'running', awaiting_approval: 'awaiting_approval',
    completed: 'completed', failed: 'failed', cancelled: 'cancelled',
  };
  return m[s] || 'idle';
}

// ── Build agent steps from backend step records ───────────────────────────────

function buildStepsFromBackend(backendSteps: any[]): AgentStep[] {
  const byAgent = new Map<string, any>();
  backendSteps.forEach(s => byAgent.set(s.agent_name, s));

  return INITIAL_STEPS.map(step => {
    const b = byAgent.get(step.agentName);
    if (!b) return { ...step };

    const od: any = b.output_data || {};
    const outputText: string | null =
      od.summary_text ||
      od.summary ||
      od.report_text ||
      (od.best_model_name ? `Best model: ${od.best_model_name}` : null) ||
      (od.approach_label ? `Approach: ${od.approach_label}` : null) ||
      null;

    return {
      ...step,
      status: mapStatus(b.status),
      output: outputText || undefined,
      outputData: b.output_data || undefined,
      startedAt: b.started_at ? new Date(b.started_at) : undefined,
      completedAt: b.completed_at ? new Date(b.completed_at) : undefined,
      duration: b.duration_ms || undefined,
    };
  });
}

// ── Build live messages from backend steps ────────────────────────────────────

function buildMessages(backendSteps: any[], runStatus: string): LiveMessage[] {
  const msgs: LiveMessage[] = [];

  msgs.push({
    id: 'status',
    agentName: 'planner',
    type: 'info',
    text: `🔄 Pipeline ${runStatus === 'running' ? 'running' : runStatus}`,
    timestamp: new Date(),
  });

  backendSteps.forEach((step, i) => {
    const label = AGENT_META[step.agent_name as AgentName]?.label || step.agent_name;
    if (['running', 'completed', 'failed'].includes(step.status)) {
      msgs.push({
        id: `${step.agent_name}-s-${i}`,
        agentName: step.agent_name as AgentName,
        type: step.status === 'running' ? 'started' : 'progress',
        text: `⚙️ ${label} ${step.status === 'running' ? 'running...' : 'started'}`,
        timestamp: step.started_at ? new Date(step.started_at) : new Date(),
      });
    }
    if (step.status === 'completed') {
      const od: any = step.output_data || {};
      const summary =
        od.summary_text || od.summary || od.report_text ||
        (od.best_model_name ? `Best: ${od.best_model_name} AUC=${od.best_model_metrics?.roc_auc ?? '?'}` : null) ||
        `${label} completed`;
      msgs.push({
        id: `${step.agent_name}-d-${i}`,
        agentName: step.agent_name as AgentName,
        type: 'completed',
        text: `✅ ${summary}`,
        timestamp: step.completed_at ? new Date(step.completed_at) : new Date(),
      });
    }
    if (step.status === 'failed') {
      msgs.push({
        id: `${step.agent_name}-e-${i}`,
        agentName: step.agent_name as AgentName,
        type: 'error',
        text: `❌ ${label} failed: ${step.error_message || (step.output_data as any)?.error_message || 'unknown error'}`,
        timestamp: step.completed_at ? new Date(step.completed_at) : new Date(),
      });
    }
  });
  return msgs;
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useAgentRun(projectId?: string) {
  const [currentRun, setCurrentRun]     = useState<AgentRun | null>(null);
  const [history, setHistory]           = useState<AgentRun[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | undefined>(projectId);
  const [projectLoading, setProjectLoading]   = useState(!projectId);
  const [projectError, setProjectError]       = useState<string | null>(null);
  const pollRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  const runIdRef   = useRef<string | null>(null);

  // ── Discover project ──────────────────────────────────────────────────────
  useEffect(() => {
    if (projectId) {
      setActiveProjectId(projectId);
      setProjectLoading(false);
      return;
    }

    let cancelled = false;
    setProjectLoading(true);
    setProjectError(null);

    (async () => {
      try {
        // Try flat /projects first
        const res = await apiClient.get('/projects');
        const projects = Array.isArray(res.data) ? res.data : [];
        if (projects.length > 0 && !cancelled) {
          console.log('[useAgentRun] Project found via /projects:', projects[0].id, projects[0].name);
          setActiveProjectId(projects[0].id);
          setProjectError(null);
          return;
        }
        // Fallback: workspace → project
        const wsRes = await apiClient.get('/workspaces');
        const workspaces = Array.isArray(wsRes.data) ? wsRes.data : [];
        if (workspaces.length === 0) {
          if (!cancelled) setProjectError('No workspaces found. Please create a workspace and project first.');
          return;
        }
        const pRes = await apiClient.get(`/workspaces/${workspaces[0].id}/projects`);
        const wProjects = Array.isArray(pRes.data) ? pRes.data : [];
        if (wProjects.length > 0 && !cancelled) {
          console.log('[useAgentRun] Project found via workspace:', wProjects[0].id);
          setActiveProjectId(wProjects[0].id);
          setProjectError(null);
        } else if (!cancelled) {
          setProjectError('No projects found. Create a project and upload a dataset first.');
        }
      } catch (err: any) {
        if (!cancelled) {
          console.error('[useAgentRun] Project discovery error:', err);
          setProjectError(err?.response?.data?.detail || 'Could not load projects. Check your connection.');
        }
      } finally {
        if (!cancelled) setProjectLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [projectId]);

  // ── Load run history ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!activeProjectId) return;
    console.log('[useAgentRun] Loading run history for project:', activeProjectId);
    apiClient.get(`/projects/${activeProjectId}/agent-runs`, { params: { limit: 10 } })
      .then(res => {
        const items = res.data?.items || [];
        console.log('[useAgentRun] Run history:', items.length, 'runs');
        setHistory(items.map((r: any) => ({
          id: r.id,
          objective: r.objective || '',
          status: mapRunStatus(r.status),
          steps: INITIAL_STEPS.map(s => ({ ...s })),
          messages: [],
          retryCount: r.retry_count || 0,
          startedAt: r.started_at ? new Date(r.started_at) : undefined,
          completedAt: r.completed_at ? new Date(r.completed_at) : undefined,
        })));
      })
      .catch(err => console.error('[useAgentRun] History load failed:', err));
  }, [activeProjectId]);

  // ── Poll run status ───────────────────────────────────────────────────────
  const startPolling = useCallback((runId: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    runIdRef.current = runId;
    console.log('[useAgentRun] Starting poll for run:', runId);

    const poll = async () => {
      if (runIdRef.current !== runId) return;
      try {
        const [runRes, stepsRes] = await Promise.all([
          apiClient.get(`/agent-runs/${runId}`),
          apiClient.get(`/agent-runs/${runId}/steps`),
        ]);
        const r = runRes.data;
        const steps = Array.isArray(stepsRes.data) ? stepsRes.data : [];
        const builtSteps = buildStepsFromBackend(steps);
        const builtMsgs  = buildMessages(steps, r.status);
        const newStatus  = mapRunStatus(r.status);

        console.log(`[useAgentRun] Poll: status=${r.status} agent=${r.current_agent} steps=${steps.length}`);

        setCurrentRun(prev => ({
          id: r.id,
          objective: r.objective || prev?.objective || '',
          status: newStatus,
          steps: builtSteps,
          messages: builtMsgs,
          retryCount: r.retry_count || 0,
          startedAt: r.started_at ? new Date(r.started_at) : prev?.startedAt,
          completedAt: r.completed_at ? new Date(r.completed_at) : undefined,
          reviewerOutput: r.final_output?.reviewer_output || prev?.reviewerOutput,
          finalOutput: r.final_output || prev?.finalOutput || null,
        }));

        // Stop polling when terminal state
        if (['completed', 'failed', 'cancelled', 'awaiting_approval'].includes(r.status)) {
          console.log('[useAgentRun] Terminal status reached:', r.status);
          clearInterval(pollRef.current!);
          pollRef.current = null;
          runIdRef.current = null;

          if (['completed', 'failed', 'cancelled'].includes(r.status)) {
            setHistory(h => [
              {
                id: r.id, objective: r.objective || '', status: newStatus,
                steps: builtSteps, messages: builtMsgs, retryCount: r.retry_count || 0,
                startedAt: r.started_at ? new Date(r.started_at) : undefined,
                completedAt: r.completed_at ? new Date(r.completed_at) : new Date(),
              },
              ...h.filter(x => x.id !== r.id).slice(0, 9),
            ]);
          }
        }
      } catch (err) {
        console.error('[useAgentRun] Poll error:', err);
      }
    };

    poll();
    pollRef.current = setInterval(poll, 2000);
  }, []);

  const stopPolling = useCallback(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = null;
    runIdRef.current = null;
  }, []);

  // ── Start run ─────────────────────────────────────────────────────────────
  const startRun = useCallback(async (objective: string) => {
    if (projectLoading) throw new Error('Still loading project — wait a moment and retry.');
    if (!activeProjectId) throw new Error(projectError || 'No project found. Create a project first.');

    console.log('[useAgentRun] Creating run for project:', activeProjectId);
    const res = await apiClient.post(`/projects/${activeProjectId}/agent-runs`, { objective });
    const r = res.data;
    console.log('[useAgentRun] Run created:', r.id, 'status:', r.status);

    const newRun: AgentRun = {
      id: r.id,
      objective: r.objective || objective,
      status: 'running',
      steps: INITIAL_STEPS.map(s => ({ ...s })),
      messages: [{
        id: `init-${Date.now()}`,
        agentName: 'planner',
        type: 'info',
        text: `🚀 Run ${r.id.slice(-8)} created. Background pipeline starting...`,
        timestamp: new Date(),
      }],
      retryCount: 0,
      startedAt: new Date(),
    };

    setCurrentRun(newRun);
    startPolling(r.id);
    return r;
  }, [activeProjectId, projectLoading, projectError, startPolling]);

  // ── Approve ───────────────────────────────────────────────────────────────
  const approve = useCallback(async () => {
    if (!currentRun || currentRun.status !== 'awaiting_approval') return;
    try {
      await apiClient.post(`/agent-runs/${currentRun.id}/approve`, {
        decision: 'approve', feedback: 'Approved by user',
      });
      setCurrentRun(prev => prev ? { ...prev, status: 'running' } : prev);
      startPolling(currentRun.id);
    } catch (err) {
      console.error('[useAgentRun] Approve failed:', err);
    }
  }, [currentRun, startPolling]);

  // ── Reject ────────────────────────────────────────────────────────────────
  const reject = useCallback(async (reason: string) => {
    if (!currentRun) return;
    try {
      await apiClient.post(`/agent-runs/${currentRun.id}/reject`, {
        decision: 'reject', feedback: reason,
      });
      setCurrentRun(prev => prev ? { ...prev, status: 'failed', completedAt: new Date() } : prev);
      stopPolling();
    } catch (err) {
      console.error('[useAgentRun] Reject failed:', err);
    }
  }, [currentRun, stopPolling]);

  // ── Cancel ────────────────────────────────────────────────────────────────
  const cancel = useCallback(async () => {
    if (!currentRun) return;
    try {
      await apiClient.post(`/agent-runs/${currentRun.id}/cancel`);
      setCurrentRun(prev => prev ? { ...prev, status: 'cancelled', completedAt: new Date() } : prev);
      stopPolling();
    } catch (err) {
      console.error('[useAgentRun] Cancel failed:', err);
    }
  }, [currentRun, stopPolling]);

  useEffect(() => () => stopPolling(), [stopPolling]);

  return {
    currentRun,
    history,
    startRun,
    approve,
    reject,
    cancel,
    isRunning: currentRun?.status === 'running',
    hasProject: !!activeProjectId && !projectLoading,
    projectLoading,
    projectError,
    activeProjectId,
  };
}
