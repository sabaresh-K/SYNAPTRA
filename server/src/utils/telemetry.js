import { AgentLog } from '../models/index.js';

const sseClients = new Set();

const agentLiveState = {
  Orchestrator: { status: 'idle', currentAction: 'Standing by', lastMode: 'gemini', updatedAt: new Date().toISOString() },
  Inventory: { status: 'idle', currentAction: 'Standing by', lastMode: 'deterministic', updatedAt: new Date().toISOString() },
  Procurement: { status: 'idle', currentAction: 'Standing by', lastMode: 'deterministic', updatedAt: new Date().toISOString() },
  Transport: { status: 'idle', currentAction: 'Standing by', lastMode: 'deterministic', updatedAt: new Date().toISOString() },
  Finance: { status: 'idle', currentAction: 'Standing by', lastMode: 'deterministic', updatedAt: new Date().toISOString() },
  Operations: { status: 'idle', currentAction: 'Standing by', lastMode: 'deterministic', updatedAt: new Date().toISOString() },
};

export function registerSseClient(res) {
  sseClients.add(res);
  res.write(`event: agent_state\ndata: ${JSON.stringify(agentLiveState)}\n\n`);
  return () => {
    sseClients.delete(res);
  };
}

export function broadcastEvent(event, payload) {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(data);
    } catch {
      sseClients.delete(client);
    }
  }
}

export function setAgentStatus(agent, status, currentAction, lastMode = 'gemini') {
  if (!agentLiveState[agent]) return;
  agentLiveState[agent] = {
    status,
    currentAction,
    lastMode,
    updatedAt: new Date().toISOString(),
  };
  broadcastEvent('agent_state', agentLiveState);
}

export function getAgentStates() {
  return agentLiveState;
}

export async function recordAgentLog({
  orderId = 'SYSTEM',
  agent,
  action,
  mode = 'deterministic',
  inputSummary = '',
  outputSummary = '',
  status = 'success',
  durationMs = 0,
}) {
  const log = await AgentLog.create({
    logId: `LOG-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
    timestamp: new Date(),
    orderId,
    agent,
    action,
    mode,
    inputSummary: String(inputSummary).slice(0, 400),
    outputSummary: String(outputSummary).slice(0, 600),
    status,
    durationMs,
  });
  broadcastEvent('agent_log', log);
  return log;
}
