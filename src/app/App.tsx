import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  Activity,
  AlertTriangle,
  Archive,
  BatteryCharging,
  BrainCircuit,
  Check,
  ChevronRight,
  Clock3,
  Cpu,
  FileText,
  Gauge,
  History,
  Home,
  LayoutDashboard,
  MessageSquare,
  Network,
  Orbit,
  Plus,
  Radio,
  RotateCcw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Timer,
  TrendingDown,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react'
import '../styles/App.css'

// ─── Types ────────────────────────────────────────────────────────────────────

type MissionClass = 'stable' | 'attention' | 'critical'
type EventCategory = 'ai' | 'energy' | 'communication' | 'failure' | 'stabilization' | 'alert' | 'thermal' | 'operation'
type Screen = 'dashboard' | 'telemetryDetail' | 'ai' | 'timeline' | 'predictive' | 'predictions' | 'cascade' | 'systems' | 'energy' | 'simulation' | 'replay' | 'reports' | 'missions'
type Scenario = 'communication' | 'energy' | 'thermal' | 'sensors' | 'stability' | 'lifeSupport'
type TelemetryMetric = 'temp' | 'energy' | 'comm' | 'oxygen' | 'risk' | 'stability'
type Toast = { id: number; title: string; message: string; type: 'info' | 'warning' | 'critical' | 'success' }
type MissionStatus = 'Em curso' | 'Concluída' | 'Abortada'

type Cycle = {
  cycle: number; time: string; temp: number; energy: number; comm: number
  oxygen: number; stability: number; risk: number; success: number
  alerts: number; status: MissionClass; solar: number; consumption: number
}

type TelemetryPayload = Partial<Pick<Cycle, 'temp' | 'energy' | 'comm' | 'oxygen' | 'stability' | 'solar' | 'consumption'>>

type MissionEvent = {
  id: number; cycle: number; time: string; category: EventCategory
  module: string; risk: MissionClass; description: string; action: string
  result: string; cause: string; impact: string; related: string[]
}

type AIAnalysis = {
  id: number
  priority: 'critical' | 'high' | 'moderate' | 'low'
  title: string
  observed: string
  cause: string
  dataUsed: string[]
  confidence: number
  systemsAffected: string[]
  timeWindow: string
  consequences: string
  recommendation: string
  ifNoAction: string
  riskReduction: number
  reasoning: string
  relatedHistory: string
  cycle: number
}

type PredictiveEvent = {
  cyclesAhead: number
  title: string
  probability: number
  confidence: number
  justification: string
  systems: string[]
  action: string
}

type MissionConfig = {
  id: string
  objective: string
  durationMinutes: number
  cycleMinutes: number
  startedAt: number
  status: MissionStatus
}

type MissionRecord = {
  id: string
  status: MissionStatus
  duration: number
  risk: number
  health: number
  incidents: number
  objective: string
  endedAt: string
  note: string
}

type AIIntervention = {
  id: number
  cycle: number
  title: string
  action: string
  reason: string
  expectedGain: string
  confidence: number
  status: 'pending' | 'approved' | 'denied'
}

// ─── Navigation ───────────────────────────────────────────────────────────────

const navigation: Array<{ id: Screen; label: string; icon: ReactNode; question: string }> = [
  { id: 'dashboard',   label: 'Dashboard',           icon: <LayoutDashboard size={18} />, question: 'O que está acontecendo agora?' },
  { id: 'ai',          label: 'Centro de Decisão',   icon: <BrainCircuit size={18} />,    question: 'Por que está acontecendo?' },
  { id: 'timeline',    label: 'Timeline da Missão',  icon: <Clock3 size={18} />,          question: 'O que aconteceu?' },
  { id: 'predictive',  label: 'Timeline Preditiva',  icon: <Activity size={18} />,        question: 'O que pode acontecer?' },
  { id: 'cascade',     label: 'Radar de Cascata',    icon: <Network size={18} />,         question: 'O que causou isso?' },
  { id: 'predictions', label: 'Previsão de Falhas',  icon: <AlertTriangle size={18} />,   question: 'Qual é o próximo problema?' },
  { id: 'systems',     label: 'Saúde dos Sistemas',  icon: <Cpu size={18} />,             question: 'Quais módulos estão degradados?' },
  { id: 'energy',      label: 'Energia',             icon: <BatteryCharging size={18} />, question: 'A missão tem energia suficiente?' },
  { id: 'simulation',  label: 'Simulação',           icon: <Gauge size={18} />,           question: 'E se eu tomar esta decisão?' },
  { id: 'replay',      label: 'Replay Operacional',  icon: <RotateCcw size={18} />,       question: 'Como tudo aconteceu?' },
  { id: 'reports',     label: 'Relatórios',          icon: <FileText size={18} />,        question: 'O que aprendemos?' },
  { id: 'missions',    label: 'Histórico',           icon: <Archive size={18} />,         question: 'Isso já aconteceu antes?' },
]

// ─── Helpers ──────────────────────────────────────────────────────────────────

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const classify = (risk: number): MissionClass => risk > 68 ? 'critical' : risk > 38 ? 'attention' : 'stable'
const statusLabel = (s: MissionClass) => s === 'critical' ? 'Contingência' : s === 'attention' ? 'Atenção' : 'Nominal'
const formatDuration = (minutes: number) => {
  if (minutes < 1) return `${Math.max(0, Math.round(minutes * 60))}s`
  if (minutes < 60) return `${Math.round(minutes)}min`
  if (minutes < 1440) {
    const hours = Math.floor(minutes / 60)
    const rest = Math.round(minutes % 60)
    return rest ? `${hours}h ${rest}min` : `${hours}h`
  }
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  return hours ? `${days}d ${hours}h` : `${days}d`
}

const missionElapsedMinutes = (cycle: number, cycleMinutes: number) => Math.max(0, cycle - 1) * cycleMinutes
const missionClock = (minutes: number) => {
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const mins = Math.floor(minutes % 60)
  return `${days > 0 ? `${days}d ` : ''}${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`
}

const defaultMission: MissionConfig = {
  id: 'AURORA-7',
  objective: 'Validar autonomia orbital, suporte à vida e comunicação de longa distância.',
  durationMinutes: 72 * 60,
  cycleMinutes: 15,
  startedAt: Date.now(),
  status: 'Em curso',
}

const seededMissions: MissionRecord[] = [
  { id: 'HELIOS-4', status: 'Concluída', duration: 47, risk: 34, health: 88, incidents: 2, objective: 'Teste de comunicação solar', endedAt: '18/05/2026', note: 'Perda temporária de comunicação recuperada com canal redundante.' },
  { id: 'APOLLO-9X', status: 'Abortada', duration: 18, risk: 91, health: 31, incidents: 7, objective: 'Validação de suporte à vida', endedAt: '02/04/2026', note: 'Retorno seguro iniciado após falha crítica no suporte à vida.' },
  { id: 'NOVA-12', status: 'Concluída', duration: 65, risk: 22, health: 95, incidents: 0, objective: 'Otimização de geração solar', endedAt: '11/03/2026', note: 'Todos os objetivos cumpridos sem incidentes críticos.' },
]

function createInitialEvents(missionId: string): MissionEvent[] {
  return [
    {
      id: Date.now(), cycle: 1, time: '00:00', category: 'operation', module: 'ARGUS Control',
      risk: 'stable', description: `Missão ${missionId} iniciada. Todos os sistemas nominais.`,
      action: 'Monitoramento contínuo ativado. IA online.',
      result: 'Baseline estabelecido. Telemetria sincronizada.',
      cause: 'Início de missão programado.',
      impact: 'Plataforma de inteligência preditiva ativa.',
      related: ['ARGUS AI', 'Telemetria'],
    },
    {
      id: Date.now() + 1, cycle: 1, time: '00:04', category: 'ai', module: 'ARGUS AI',
      risk: 'stable', description: 'IA analisou o baseline e estabeleceu a memória contextual da missão.',
      action: 'Modelos preditivos calibrados com a telemetria inicial.',
      result: 'Hipóteses base criadas. Risco inicial: 12%. Confiança: 94%.',
      cause: 'Inicialização do copiloto operacional.',
      impact: 'Sistema pronto para antecipar falhas.',
      related: ['Central de IA', 'Timeline'],
    },
  ]
}

const categoryLabels: Record<EventCategory, string> = {
  ai: 'IA', energy: 'Energia', communication: 'Comunicação', failure: 'Falha',
  stabilization: 'Estabilização', alert: 'Alerta', thermal: 'Térmico', operation: 'Operação',
}

const scenarioLabels: Record<Scenario, string> = {
  communication: 'Perda de Comunicação', energy: 'Queda de Energia',
  thermal: 'Superaquecimento', sensors: 'Falha nos Sensores',
  stability: 'Instabilidade da Nave', lifeSupport: 'Falha no Suporte à Vida',
}

// ─── Initial Data ─────────────────────────────────────────────────────────────

const initialCycle: Cycle = {
  cycle: 1, time: '00:00', temp: 47, energy: 88, comm: 91, oxygen: 98,
  stability: 94, risk: 12, success: 97, alerts: 0, status: 'stable', solar: 42, consumption: 28,
}

// ─── Simulation Engine ────────────────────────────────────────────────────────

function generateCycle(prev: Cycle, scenarios: Scenario[] = []): Cycle {
  const hasThermal = scenarios.includes('thermal')
  const hasEnergy = scenarios.includes('energy')
  const hasComm = scenarios.includes('communication')
  const hasSensors = scenarios.includes('sensors')
  const hasStability = scenarios.includes('stability')
  const hasLife = scenarios.includes('lifeSupport')

  const temp = clamp(prev.temp + (hasThermal ? 6 : -1) + (Math.random() * 6 - 2), 35, 95)
  const energy = clamp(prev.energy + (hasEnergy ? -12 : -1) + (Math.random() * 4 - 1.5), 5, 100)
  const comm = clamp(prev.comm + (hasComm ? -15 : 1) + (Math.random() * 6 - 2.5), 10, 100)
  const oxygen = clamp(prev.oxygen + (hasLife ? -4 : 0) + (Math.random() * 1 - 0.3), 60, 100)
  const stability = clamp(prev.stability + (hasStability ? -12 : 1) + (Math.random() * 6 - 2.5), 20, 100)
  const solar = clamp(prev.solar + (Math.random() * 6 - 2) - (hasSensors ? 8 : 0), 5, 60)
  const consumption = clamp(prev.consumption + (Math.random() * 4 - 1.5) + (hasThermal ? 4 : 0), 15, 70)

  const riskFactors = [
    temp > 68 ? (temp - 68) * 1.2 : 0,
    energy < 45 ? (45 - energy) * 0.9 : 0,
    comm < 65 ? (65 - comm) * 0.8 : 0,
    oxygen < 88 ? (88 - oxygen) * 2.5 : 0,
    stability < 65 ? (65 - stability) * 0.9 : 0,
    scenarios.length * 8,
  ]
  const risk = clamp(Math.round(riskFactors.reduce((a, b) => a + b, 0) + Math.random() * 8), 5, 99)
  const success = clamp(100 - risk - Math.floor(Math.random() * 8), 10, 99)
  const alerts = Math.min(
    [temp > 65, energy < 40, comm < 60, oxygen < 90, stability < 60, risk > 65].filter(Boolean).length,
    5,
  )

  return {
    cycle: prev.cycle + 1,
    time: new Date().toLocaleTimeString('pt-BR'),
    temp: Math.round(temp), energy: Math.round(energy), comm: Math.round(comm),
    oxygen: Math.round(oxygen), stability: Math.round(stability), risk,
    success, alerts, status: classify(risk),
    solar: Math.round(solar), consumption: Math.round(consumption),
  }
}

function cycleFromTelemetry(prev: Cycle, payload: TelemetryPayload): Cycle {
  const temp = Math.round(clamp(payload.temp ?? prev.temp, 20, 120))
  const energy = Math.round(clamp(payload.energy ?? prev.energy, 0, 100))
  const comm = Math.round(clamp(payload.comm ?? prev.comm, 0, 100))
  const oxygen = Math.round(clamp(payload.oxygen ?? prev.oxygen, 0, 100))
  const stability = Math.round(clamp(payload.stability ?? prev.stability, 0, 100))
  const solar = Math.round(clamp(payload.solar ?? prev.solar, 0, 80))
  const consumption = Math.round(clamp(payload.consumption ?? prev.consumption, 0, 90))
  const risk = clamp(Math.round(
    (temp > 68 ? (temp - 68) * 1.25 : 0) +
    (energy < 45 ? (45 - energy) * 0.95 : 0) +
    (comm < 65 ? (65 - comm) * 0.85 : 0) +
    (oxygen < 88 ? (88 - oxygen) * 2.6 : 0) +
    (stability < 65 ? (65 - stability) * 0.95 : 0) +
    (consumption > solar ? Math.min(18, (consumption - solar) * 0.25) : 0)
  ), 5, 99)
  const alerts = Math.min([temp > 65, energy < 40, comm < 60, oxygen < 90, stability < 60, risk > 65].filter(Boolean).length, 5)

  return {
    cycle: prev.cycle + 1,
    time: new Date().toLocaleTimeString('pt-BR'),
    temp, energy, comm, oxygen, stability, risk,
    success: clamp(100 - risk, 10, 99),
    alerts,
    status: classify(risk),
    solar,
    consumption,
  }
}

function eventsForCycle(c: Cycle, prev: Cycle, scenarios: Scenario[]): Omit<MissionEvent, 'id'>[] {
  const evts: Omit<MissionEvent, 'id'>[] = []
  const base = { cycle: c.cycle, time: c.time }

  if (c.temp > 68 && prev.temp <= 68)
    evts.push({ ...base, category: 'thermal', module: 'Controle Térmico', risk: c.temp > 78 ? 'critical' : 'attention',
      description: `Temperatura crítica atingida: ${c.temp}°C.`,
      action: 'Sistema de resfriamento ativado em modo emergencial.',
      result: 'Dissipação iniciada. Monitoramento intensificado.',
      cause: 'Sobrecarga térmica no módulo de potência e computador de bordo.',
      impact: 'Redução da confiabilidade computacional. Risco ao suporte à vida.',
      related: ['Suporte à Vida', 'Computador de Bordo'] })

  if (c.energy < 45 && prev.energy >= 45)
    evts.push({ ...base, category: 'energy', module: 'Power Core', risk: c.energy < 30 ? 'critical' : 'attention',
      description: `Energia em estado crítico: ${c.energy}%.`,
      action: 'Carga não-essencial desconectada. Modo conservação ativado.',
      result: 'Consumo reduzido. Autonomia recalculada.',
      cause: 'Geração solar insuficiente para demanda operacional atual.',
      impact: 'Risco de perda de redundância em sistemas vitais.',
      related: ['Suporte à Vida', 'Comunicação'] })

  if (c.comm < 60 && prev.comm >= 60)
    evts.push({ ...base, category: 'communication', module: 'Deep Space Link', risk: c.comm < 40 ? 'critical' : 'attention',
      description: `Link degradado para ${c.comm}%.`,
      action: 'Canal redundante ativado. Compressão de dados habilitada.',
      result: 'Comunicação parcialmente restaurada.',
      cause: 'Desalinhamento de antena por variação no controle de atitude.',
      impact: 'Latência aumentada. Comandos remotos com atraso.',
      related: ['Controle de Atitude', 'Telemetria'] })

  if (c.stability < 60 && prev.stability >= 60)
    evts.push({ ...base, category: 'alert', module: 'Guidance System', risk: 'attention',
      description: `Estabilidade orbital degradada: ${c.stability}%.`,
      action: 'Microcorreção de atitude executada pelo sistema autônomo.',
      result: 'Vetor corrigido. Monitoramento de propulsão aumentado.',
      cause: 'Interferência gravitacional e variação no centro de massa.',
      impact: 'Pode afetar alinhamento solar e antena de comunicação.',
      related: ['Deep Space Link', 'Painéis Solares'] })

  if (c.status === 'critical' && prev.status !== 'critical')
    evts.push({ ...base, category: 'ai', module: 'ARGUS AI', risk: 'critical',
      description: 'IA detectou convergência de anomalias. Missão em contingência.',
      action: 'Protocolo de contingência DELTA ativado. Análise preditiva em modo intensivo.',
      result: 'Hipóteses críticas geradas. Recomendações priorizadas.',
      cause: 'Múltiplos sistemas degradados simultaneamente.',
      impact: 'Janela de resposta reduzida. Decisões devem ser tomadas em 2-4 ciclos.',
      related: ['Todos os Sistemas'] })

  if (scenarios.includes('lifeSupport') && c.oxygen < 90)
    evts.push({ ...base, category: 'failure', module: 'Life Support', risk: 'critical',
      description: `Suporte à vida comprometido. O₂: ${c.oxygen}%.`,
      action: 'Reserva de emergência ativada. Consumo reduzido a mínimo vital.',
      result: 'Autonomia de vida: recalculada para modo emergência.',
      cause: 'Falha simulada no subsistema de geração de oxigênio.',
      impact: 'Risco à tripulação em menos de 6 ciclos sem ação.',
      related: ['Power Core', 'Controle Térmico'] })

  return evts
}

function aiRecordForCycle(c: Cycle, prev: Cycle): Omit<MissionEvent, 'id'> {
  const riskDelta = c.risk - prev.risk
  const drivers = [
    c.energy < prev.energy - 2 ? `energia caiu ${prev.energy - c.energy} pontos` : null,
    c.temp > prev.temp + 2 ? `temperatura subiu ${c.temp - prev.temp}°C` : null,
    c.comm < prev.comm - 3 ? `enlace caiu ${prev.comm - c.comm} pontos` : null,
    c.stability < prev.stability - 3 ? `estabilidade caiu ${prev.stability - c.stability} pontos` : null,
  ].filter(Boolean)
  return {
    cycle: c.cycle,
    time: c.time,
    category: 'ai',
    module: 'ARGUS AI',
    risk: c.status,
    description: `Ciclo ${c.cycle} correlacionado ao ciclo anterior: risco ${riskDelta >= 0 ? '+' : ''}${riskDelta} ponto(s).`,
    action: drivers.length ? `IA priorizou análise porque ${drivers.join(', ')}.` : 'IA manteve o perfil preditivo e atualizou a linha de base.',
    result: `Próximo registro será calculado a partir deste estado: risco ${c.risk}%, energia ${c.energy}%, comunicação ${c.comm}% e estabilidade ${c.stability}%.`,
    cause: 'Análise sequencial da telemetria e da memória operacional.',
    impact: 'Previsões, alertas, gráficos e recomendações passam a usar este ciclo como nova referência.',
    related: ['Timeline Preditiva', 'Previsão de Falhas', 'Dashboard'],
  }
}

// ─── AI Analysis Engine ───────────────────────────────────────────────────────

function buildAIAnalyses(current: Cycle, previous: Cycle, events: MissionEvent[], history: Cycle[]): AIAnalysis[] {
  const analyses: Omit<AIAnalysis, 'id'>[] = []

  const recentEvents = events.slice(0, 15)
  const energyEvents = recentEvents.filter(e => e.category === 'energy').length
  const thermalEvents = recentEvents.filter(e => e.category === 'thermal').length
  const commEvents = recentEvents.filter(e => e.category === 'communication').length
  const incidentCount = recentEvents.filter(e => e.risk !== 'stable').length
  const historyAvgRisk = history.length > 3 ? Math.round(history.slice(-5).reduce((a, c) => a + c.risk, 0) / Math.min(5, history.length)) : current.risk

  // Critical: Multi-system convergence
  if (current.risk > 55 || current.status !== 'stable') {
    analyses.push({
      priority: current.risk > 68 ? 'critical' : 'high',
      title: current.risk > 68 ? 'Convergência crítica de anomalias detectada' : 'Degradação operacional em múltiplos sistemas',
      observed: `Risco orbital em ${current.risk}%, ${current.alerts} alertas ativos. Tendência dos últimos ${Math.min(history.length, 5)} ciclos: ${current.risk > historyAvgRisk + 5 ? 'crescente' : 'estável'}.`,
      cause: `Correlação entre ${current.temp > 60 ? 'sobrecarga térmica' : 'variação energética'} e ${current.comm < 70 ? 'degradação do link de comunicação' : 'instabilidade de atitude'}. ${incidentCount} incidentes recentes amplificam o risco acumulado.`,
      dataUsed: [
        `Risco geral: ${current.risk}%`,
        `Temperatura: ${current.temp}°C`,
        `Energia: ${current.energy}%`,
        `Comunicação: ${current.comm}%`,
        `Estabilidade: ${current.stability}%`,
        `Alertas ativos: ${current.alerts}`,
        `Histórico: ${incidentCount} incidentes recentes`,
      ],
      confidence: clamp(72 + incidentCount * 3 + current.alerts * 4, 55, 96),
      systemsAffected: [
        current.temp > 60 ? 'Controle Térmico' : null,
        current.energy < 55 ? 'Power Core' : null,
        current.comm < 75 ? 'Deep Space Link' : null,
        current.stability < 75 ? 'Guidance System' : null,
        'ARGUS AI',
      ].filter(Boolean) as string[],
      timeWindow: current.risk > 68 ? '1-2 ciclos' : '2-4 ciclos',
      consequences: current.risk > 68
        ? 'Sem ação: degradação combinada pode resultar em falha de suporte à vida, perda de comunicação e impossibilidade de manobra corretiva.'
        : 'Progressão gradual aumenta probabilidade de falha cascateada nos próximos 3-5 ciclos.',
      recommendation: current.risk > 68
        ? 'AÇÃO IMEDIATA: Suspender cargas não-essenciais, ativar protocolo de contingência DELTA, priorizar suporte à vida e manter canal de comunicação redundante ativo.'
        : 'Reduzir carga operacional em 20%, iniciar diagnóstico térmico e aumentar frequência de telemetria.',
      ifNoAction: `Probabilidade de falha crítica em ${current.risk > 68 ? '1-2' : '3-5'} ciclos: ${clamp(current.risk + 18, 40, 98)}%. Janela de resposta se fecha progressivamente.`,
      riskReduction: current.risk > 68 ? 22 : 15,
      reasoning: `A IA correlacionou ${current.alerts} alertas simultâneos com histórico de ${incidentCount} incidentes. Padrão de convergência é consistente com cenários de degradação acelerada documentados em missões anteriores.`,
      relatedHistory: energyEvents > 0 || thermalEvents > 0
        ? `${energyEvents + thermalEvents} eventos energéticos/térmicos recentes reforçam este diagnóstico.`
        : 'Nenhum histórico direto correlacionado. Análise baseada em telemetria atual.',
      cycle: current.cycle,
    })
  }

  // Energy analysis
  if (current.energy < 70 || (previous.energy - current.energy) > 3) {
    const drain = previous.energy - current.energy
    const autonomy = clamp((current.energy / Math.max(current.consumption - current.solar / 3, 8)) * 1.8, 0.5, 20)
    analyses.push({
      priority: current.energy < 35 ? 'critical' : current.energy < 55 ? 'high' : 'moderate',
      title: 'Análise de margem energética e autonomia da missão',
      observed: `Bateria em ${current.energy}%. Consumo: ${current.consumption} kW. Geração solar: ${current.solar} kW. Déficit: ${Math.max(0, current.consumption - current.solar)} kW. Autonomia estimada: ${autonomy.toFixed(1)}h.`,
      cause: `Demanda operacional (${current.consumption} kW) ${current.consumption > current.solar ? 'excede' : 'próxima de'} capacidade de geração solar (${current.solar} kW). ${drain > 3 ? `Queda abrupta de ${drain}% no último ciclo sugere anomalia.` : 'Desgaste gradual dentro do esperado.'}`,
      dataUsed: [
        `Bateria: ${current.energy}%`,
        `Consumo: ${current.consumption} kW`,
        `Geração solar: ${current.solar} kW`,
        `Autonomia calculada: ${autonomy.toFixed(1)}h`,
        `Histórico de falhas energéticas: ${energyEvents}`,
        `Temperatura (correlação consumo): ${current.temp}°C`,
      ],
      confidence: clamp(68 + energyEvents * 5 + (drain > 3 ? 10 : 0), 52, 95),
      systemsAffected: ['Power Core', 'Suporte à Vida', 'Deep Space Link', 'Controle de Atitude'],
      timeWindow: autonomy < 4 ? '1-3 ciclos' : autonomy < 8 ? '3-6 ciclos' : '6-12 ciclos',
      consequences: `Com autonomia de ${autonomy.toFixed(1)}h, sistemas não-essenciais serão desligados automaticamente. Em estado crítico, suporte à vida tem prioridade absoluta mas reduz capacidade de manobra.`,
      recommendation: `Reduzir carga computacional em 15-20%. ${current.solar < 35 ? 'Reorientar painéis solares para maximizar captação.' : 'Manter orientação solar atual.'} Adiar manobras de atitude não-críticas.`,
      ifNoAction: `Autonomia esgota em ~${autonomy.toFixed(0)}h. Após esse ponto, sistema entra em modo de sobrevivência com funções limitadas a suporte à vida e comunicação mínima.`,
      riskReduction: 18,
      reasoning: `Modelagem energética baseada em consumo atual vs. geração. ${energyEvents > 1 ? `Padrão observado em ${energyEvents} eventos anteriores confirma tendência.` : 'Análise baseada em telemetria instantânea.'}`,
      relatedHistory: energyEvents > 0 ? `${energyEvents} eventos de energia na memória operacional.` : 'Primeiro evento energético desta missão.',
      cycle: current.cycle,
    })
  }

  // Communication analysis
  if (current.comm < 80) {
    const commDrop = previous.comm - current.comm
    analyses.push({
      priority: current.comm < 45 ? 'critical' : current.comm < 65 ? 'high' : 'moderate',
      title: 'Degradação do link de comunicação orbital',
      observed: `Link em ${current.comm}%. Variação no ciclo: ${commDrop > 0 ? '-' : '+'}${Math.abs(commDrop)}%. Latência atual: ${Math.round(180 + (100 - current.comm) * 3)}s (estimado).`,
      cause: `${current.stability < 80 ? 'Instabilidade de atitude ('+current.stability+'%) reduz alinhamento direcional da antena.' : 'Interferência no espectro de frequência ou atenuação atmosférica.'} ${commDrop > 8 ? 'Queda abrupta indica possível falha de hardware.' : ''}`,
      dataUsed: [
        `Link de comunicação: ${current.comm}%`,
        `Variação ciclo anterior: ${commDrop}%`,
        `Estabilidade (correlação): ${current.stability}%`,
        `Eventos de comunicação: ${commEvents}`,
        `Energia disponível (transmissor): ${current.energy}%`,
      ],
      confidence: clamp(65 + commEvents * 6 + (commDrop > 5 ? 12 : 0), 50, 94),
      systemsAffected: ['Deep Space Link', 'Telemetria', 'Comando Remoto', 'Guidance System'],
      timeWindow: commDrop > 8 ? '1-2 ciclos' : '2-5 ciclos',
      consequences: current.comm < 45
        ? 'Link abaixo de 45% impede transmissão de comandos em tempo real. Missão entra em modo autônomo não planejado.'
        : 'Degradação progressiva aumenta latência. Comandos urgentes podem não ser recebidos a tempo.',
      recommendation: `Ativar canal redundante de comunicação. Comprimir pacotes de dados. ${current.stability < 80 ? 'Executar microcorreção de atitude para realinhar antena.' : 'Verificar integridade do hardware de comunicação.'}`,
      ifNoAction: `Link pode cair abaixo do limiar mínimo de ${current.comm < 55 ? '2-3' : '4-6'} ciclos. Sem comunicação, missão depende exclusivamente de autonomia embarcada.`,
      riskReduction: 16,
      reasoning: `Correlação entre estabilidade (${current.stability}%) e comunicação (${current.comm}%) indica causa estrutural. ${commEvents > 0 ? 'Padrão recorrente reforça diagnóstico.' : 'Primeira ocorrência requer monitoramento.'}`,
      relatedHistory: commEvents > 0 ? `${commEvents} eventos de comunicação na memória operacional.` : 'Primeiro evento de comunicação desta missão.',
      cycle: current.cycle,
    })
  }

  // Thermal analysis
  if (current.temp > 58) {
    analyses.push({
      priority: current.temp > 78 ? 'critical' : current.temp > 68 ? 'high' : 'moderate',
      title: 'Análise de integridade do controle térmico',
      observed: `Temperatura da cápsula: ${current.temp}°C (limite operacional: 72°C). Consumo associado: ${current.consumption} kW. Tendência: ${current.temp > previous.temp ? 'crescente' : 'estável'}.`,
      cause: `${current.consumption > 45 ? 'Alta demanda de potência gera calor residual excessivo.' : 'Radiação solar intensa.'} ${current.temp > previous.temp + 3 ? 'Aumento abrupto sugere falha parcial no sistema de resfriamento.' : 'Progressão dentro do esperado para o perfil de missão.'}`,
      dataUsed: [
        `Temperatura: ${current.temp}°C`,
        `Consumo de potência: ${current.consumption} kW`,
        `Geração solar: ${current.solar} kW`,
        `Eventos térmicos: ${thermalEvents}`,
        `Ciclos com temp > 60°C: ${history.filter(h => h.temp > 60).length}`,
      ],
      confidence: clamp(70 + thermalEvents * 4, 55, 94),
      systemsAffected: ['Controle Térmico', 'Computador de Bordo', 'Bateria', 'Suporte à Vida'],
      timeWindow: current.temp > 78 ? '1 ciclo' : current.temp > 68 ? '1-3 ciclos' : '3-6 ciclos',
      consequences: `Acima de 78°C: degradação acelerada do computador de bordo e risco de falha da bateria. Acima de 85°C: risco ao suporte à vida e possível falha estrutural de componentes eletrônicos.`,
      recommendation: `Reduzir carga computacional. Reorientar nave para minimizar incidência solar. ${current.temp > 72 ? 'URGENTE: Ativar sistema de resfriamento de emergência.' : 'Ativar dissipação preventiva.'}`,
      ifNoAction: `Temperatura pode atingir ${Math.min(current.temp + 12, 95)}°C em ${current.temp > 68 ? '1-2' : '3-4'} ciclos. Falha em cadeia pode comprometer computação e suporte à vida.`,
      riskReduction: 20,
      reasoning: `Modelagem térmica baseada em consumo e geração. ${thermalEvents > 0 ? 'Histórico de eventos térmicos confirma tendência.' : 'Análise preventiva baseada em trajetória atual.'}`,
      relatedHistory: thermalEvents > 0 ? `${thermalEvents} eventos térmicos na memória operacional.` : 'Primeira anomalia térmica desta missão.',
      cycle: current.cycle,
    })
  }

  // Predictive stability
  if (current.stability < 85) {
    analyses.push({
      priority: current.stability < 55 ? 'critical' : current.stability < 70 ? 'high' : 'low',
      title: 'Monitoramento de estabilidade orbital e controle de atitude',
      observed: `Estabilidade: ${current.stability}%. Impacto derivado: alinhamento solar ${current.stability < 70 ? 'comprometido' : 'parcialmente afetado'}, comunicação ${current.comm}%.`,
      cause: 'Variações gravitacionais combinadas com assimetria de massa após consumo de propelente. Possível interferência de debris orbitais.',
      dataUsed: [
        `Estabilidade: ${current.stability}%`,
        `Comunicação (correlação): ${current.comm}%`,
        `Energia solar (impacto indireto): ${current.solar} kW`,
        `Ciclo atual: ${current.cycle}`,
      ],
      confidence: clamp(62 + (85 - current.stability) * 0.5, 48, 90),
      systemsAffected: ['Guidance System', 'Deep Space Link', 'Painéis Solares', 'Controle de Atitude'],
      timeWindow: current.stability < 60 ? '1-2 ciclos' : '3-6 ciclos',
      consequences: 'Instabilidade progressiva reduz captação solar e degrada comunicação. Abaixo de 45%, manobra de correção torna-se obrigatória consumindo propelente crítico.',
      recommendation: `Executar microcorreção de atitude em janela de baixo consumo. ${current.comm < 70 ? 'Realinhar antena direcional após correção.' : ''} Monitorar consumo de propelente.`,
      ifNoAction: `Estabilidade pode atingir ${Math.max(current.stability - 18, 25)}% em 3-4 ciclos, forçando manobra de emergência com alto consumo energético.`,
      riskReduction: 12,
      reasoning: `Correlação histórica entre estabilidade e comunicação observada em múltiplos ciclos. Padrão consistente com variação orbital esperada.`,
      relatedHistory: 'Análise baseada em trajetória orbital e correlação com subsistemas dependentes.',
      cycle: current.cycle,
    })
  }

  return analyses.sort((a, b) => {
    const order = { critical: 0, high: 1, moderate: 2, low: 3 }
    return order[a.priority] - order[b.priority]
  }).map((analysis, index) => ({ ...analysis, id: index + 1 }))
}

function buildPredictiveTimeline(current: Cycle, previous: Cycle): PredictiveEvent[] {
  const commTrend = previous.comm - current.comm
  const energyTrend = previous.energy - current.energy
  const tempTrend = current.temp - previous.temp
  const stabilityTrend = previous.stability - current.stability

  return [
    {
      cyclesAhead: 1,
      title: tempTrend > 2 ? 'Elevação térmica progressiva' : energyTrend > 2 ? 'Queda energética contínua' : 'Oscilação nominal de telemetria',
      probability: tempTrend > 2 ? clamp(45 + tempTrend * 8, 30, 88) : energyTrend > 2 ? clamp(40 + energyTrend * 7, 28, 85) : clamp(15 + Math.random() * 20, 10, 35),
      confidence: 82,
      justification: tempTrend > 2 ? `Temperatura cresceu ${tempTrend}°C no último ciclo. Tendência linear indica continuidade.` : energyTrend > 2 ? `Energia caiu ${energyTrend}% no ciclo anterior. Déficit de ${Math.max(0, current.consumption - current.solar)} kW persiste.` : 'Telemetria estável. Probabilidade de oscilação normal dentro dos parâmetros.',
      systems: tempTrend > 2 ? ['Controle Térmico', 'Computador de Bordo'] : energyTrend > 2 ? ['Power Core', 'Painéis Solares'] : ['Telemetria'],
      action: tempTrend > 2 ? 'Preparar sistema de resfriamento preventivo.' : energyTrend > 2 ? 'Reduzir cargas não-essenciais.' : 'Monitoramento padrão.',
    },
    {
      cyclesAhead: 2,
      title: commTrend > 3 ? 'Degradação do link de comunicação' : stabilityTrend > 3 ? 'Perda de estabilidade orbital' : 'Pressão energética acumulada',
      probability: commTrend > 3 ? clamp(38 + commTrend * 9, 28, 92) : stabilityTrend > 3 ? clamp(35 + stabilityTrend * 7, 25, 88) : clamp(30 + energyTrend * 5, 20, 78),
      confidence: 74,
      justification: commTrend > 3 ? `Link perdeu ${commTrend}% no último ciclo. Instabilidade de atitude (${current.stability}%) amplifica risco.` : stabilityTrend > 3 ? `Estabilidade caiu ${stabilityTrend}% no ciclo anterior. Deriva orbital detectada.` : `Déficit energético acumulado. Bateria em ${current.energy}% com consumo de ${current.consumption} kW.`,
      systems: commTrend > 3 ? ['Deep Space Link', 'Guidance System'] : stabilityTrend > 3 ? ['Guidance System', 'Controle de Atitude'] : ['Power Core', 'Suporte à Vida'],
      action: commTrend > 3 ? 'Ativar canal redundante preventivamente.' : stabilityTrend > 3 ? 'Programar microcorreção de atitude.' : 'Iniciar modo de economia de energia.',
    },
    {
      cyclesAhead: 3,
      title: current.risk > 45 ? 'Risco de falha em cascata' : commTrend > 2 ? 'Perda parcial de comunicação orbital' : 'Degradação combinada de subsistemas',
      probability: current.risk > 45 ? clamp(current.risk + 15, 35, 94) : commTrend > 2 ? clamp(55 + commTrend * 8, 30, 90) : clamp(28 + current.alerts * 12, 15, 75),
      confidence: 68,
      justification: current.risk > 45 ? `Risco atual (${current.risk}%) combinado com tendências identificadas projeta convergência crítica.` : commTrend > 2 ? `Tendência de degradação de ${commTrend}% por ciclo. Em 3 ciclos, link pode atingir ${Math.max(current.comm - commTrend * 3, 15)}%.` : `Combinação de tendências atuais projeta degradação moderada sem ação preventiva.`,
      systems: current.risk > 45 ? ['Todos os Sistemas', 'Suporte à Vida', 'Power Core'] : commTrend > 2 ? ['Deep Space Link', 'Telemetria', 'Comando'] : ['Power Core', 'Controle Térmico', 'Estabilidade'],
      action: current.risk > 45 ? 'CRÍTICO: Ativar protocolo de contingência antecipadamente.' : commTrend > 2 ? 'Executar diagnóstico completo de comunicação.' : 'Revisão geral de subsistemas recomendada.',
    },
    {
      cyclesAhead: 5,
      title: 'Projeção de autonomia e margem operacional',
      probability: clamp(20 + (100 - current.energy) * 0.4 + current.alerts * 8, 10, 85),
      confidence: 58,
      justification: `Com autonomia atual de ~${clamp((current.energy / Math.max(current.consumption - current.solar / 3, 8)) * 1.8, 0.5, 20).toFixed(1)}h e tendências identificadas, a margem operacional em 5 ciclos depende da execução das recomendações ativas.`,
      systems: ['Power Core', 'Missão Completa'],
      action: 'Implementar recomendações da IA nos próximos 2 ciclos para preservar margem de 5 ciclos.',
    },
  ]
}

function buildAIResponse(prompt: string, current: Cycle, events: MissionEvent[], history: Cycle[], missionId: string): string {
  const incidentCount = events.filter(e => e.risk !== 'stable').length
  const autonomy = clamp((current.energy / Math.max(current.consumption - current.solar / 3, 8)) * 1.8, 0.5, 20)
  const latestRelevantEvent = events.find(event => event.risk !== 'stable') ?? events[0]

  const lp = prompt.toLowerCase()
  if (lp.includes('como usar') || lp.includes('funcionalidade') || lp.includes('funciona') || lp.includes('ajuda') || lp.includes('dashboard') || lp.includes('timeline') || lp.includes('histórico') || lp.includes('historico') || lp.includes('replay')) {
    return `ORIENTAÇÃO DO SISTEMA — ARGUS

DASHBOARD: apresenta o estado atual, gráficos, risco, saúde e recomendação prioritária.
CENTRO DE DECISÃO: explica hipóteses da IA e permite autorizar ou negar intervenções.
TIMELINE: registra cada ciclo, causa, ação e resultado.
PREVISÕES: mostra o que pode ocorrer nos próximos ciclos.
SIMULAÇÃO: testa falhas antes de aplicá-las à operação.
REPLAY: reproduz os eventos para auditoria.
HISTÓRICO: guarda missões concluídas ou abortadas e permite planejar a próxima missão.

Neste momento, a missão ${missionId} está no ciclo ${current.cycle}, com risco de ${current.risk}% e ${current.alerts} alerta(s) ativo(s).`
  }
  if (lp.includes('risco') || lp.includes('situação') || lp.includes('estado') || lp.includes('missão')) {
    return `ANÁLISE OPERACIONAL — Ciclo ${current.cycle} | Confiança: ${clamp(72 + current.alerts * 5, 60, 96)}%

OBSERVADO: Missão ${missionId} com risco consolidado de ${current.risk}%. ${current.alerts} alertas ativos. Status: ${statusLabel(current.status)}.

CAUSA PRIMÁRIA: ${current.temp > 65 ? `Pressão térmica (${current.temp}°C) afeta consumo e confiabilidade computacional. ` : ''}${current.energy < 55 ? `Margem energética crítica (${current.energy}%, autonomia ${autonomy.toFixed(1)}h). ` : ''}${current.comm < 70 ? `Degradação do link (${current.comm}%) limita resposta a comandos remotos. ` : ''}

DADOS UTILIZADOS: Temp ${current.temp}°C | Energia ${current.energy}% | Comm ${current.comm}% | O₂ ${current.oxygen}% | Estabilidade ${current.stability}% | ${incidentCount} incidentes na memória operacional.

JANELA TEMPORAL: ${current.risk > 68 ? 'Ação necessária em 1-2 ciclos.' : current.risk > 38 ? 'Ação recomendada em 2-4 ciclos.' : 'Margem operacional adequada para próximos 6-8 ciclos.'}

RECOMENDAÇÃO: ${current.risk > 68 ? 'Protocolo de contingência DELTA. Suspender cargas não-essenciais. Preservar suporte à vida e comunicação redundante.' : current.risk > 38 ? 'Reduzir carga em 15-20%. Monitoramento intensificado. Preparar contingência.' : 'Manter configuração atual. Monitoramento preditivo padrão.'}

IMPACTO SEM AÇÃO: ${current.risk > 68 ? `Probabilidade de falha cascateada em 1-3 ciclos: ${clamp(current.risk + 20, 55, 98)}%.` : current.risk > 38 ? `Degradação progressiva pode elevar risco para ${clamp(current.risk + 25, 40, 90)}% em 5 ciclos.` : 'Risco de degradação baixo com monitoramento contínuo.'}`
  }

  if (lp.includes('energia') || lp.includes('bateria') || lp.includes('solar')) {
    return `ANÁLISE ENERGÉTICA | Confiança: ${clamp(70 + Math.abs(current.energy - 60) * 0.3, 55, 95)}%

OBSERVADO: Bateria ${current.energy}%. Geração solar: ${current.solar} kW. Consumo: ${current.consumption} kW. Déficit: ${Math.max(0, current.consumption - current.solar)} kW. Autonomia calculada: ${autonomy.toFixed(1)}h.

CAUSA: ${current.consumption > current.solar ? 'Demanda operacional excede geração. ' : 'Geração adequada. '}${current.temp > 60 ? `Alta temperatura (${current.temp}°C) aumenta consumo de resfriamento. ` : ''}

SISTEMAS AFETADOS: Power Core → Suporte à Vida → Deep Space Link → Controle de Atitude (ordem de prioridade).

RECOMENDAÇÃO: ${current.energy < 40 ? 'URGENTE: Cortar todas as cargas não-vitais. Preservar apenas suporte à vida e comunicação mínima.' : current.energy < 60 ? 'Reduzir consumo em 25%. Adiar manobras. Reorientar painéis.' : 'Monitorar tendência. Otimizar orientação solar quando possível.'}

RISCO SEM AÇÃO: Autonomia esgota em ~${autonomy.toFixed(0)}h. Ponto crítico: ${current.energy < 30 ? 'IMEDIATO' : `em ${Math.round(autonomy * 0.6)}h`}.`
  }

  if (lp.includes('comunicação') || lp.includes('link') || lp.includes('antena')) {
    return `ANÁLISE DE COMUNICAÇÃO | Confiança: ${clamp(68 + (100 - current.comm) * 0.3, 52, 93)}%

OBSERVADO: Link Deep Space em ${current.comm}%. Latência estimada: ${Math.round(180 + (100 - current.comm) * 3)}s. ${current.comm < 60 ? 'Abaixo do limiar mínimo operacional.' : current.comm < 80 ? 'Degradação significativa em curso.' : 'Dentro do operacional, mas monitorando tendência.'}

CAUSA: ${current.stability < 80 ? `Instabilidade de atitude (${current.stability}%) desalinha antena direcional. ` : ''}${current.energy < 50 ? `Baixa energia (${current.energy}%) limita potência do transmissor. ` : ''}

CONSEQUÊNCIA: ${current.comm < 45 ? 'Comandos remotos impossibilitados. Missão em modo autônomo não planejado.' : current.comm < 65 ? 'Latência crítica impede resposta em tempo real a emergências.' : 'Degradação monitorada. Redundância mantida.'}

RECOMENDAÇÃO: ${current.stability < 80 ? 'Microcorreção de atitude prioritária. ' : ''}Ativar canal redundante. Comprimir transmissões. Priorizar dados críticos.

JANELA: ${current.comm < 50 ? 'Ação imediata necessária.' : `${Math.round((current.comm - 30) / 5)} ciclos disponíveis para ação preventiva.`}`
  }

  if (lp.includes('temperatura') || lp.includes('térmico') || lp.includes('termico') || lp.includes('calor')) {
    const tempTrend = current.temp - history[Math.max(0, history.length - 3)].temp
    return `ANÁLISE TÉRMICA — ${missionId}

RESPOSTA À PERGUNTA: "${prompt}"

O controle térmico registra ${current.temp}°C, com variação de ${tempTrend >= 0 ? '+' : ''}${tempTrend}°C nos ciclos recentes. ${current.temp > 68 ? 'O limite de atenção foi ultrapassado.' : current.temp > 58 ? 'Existe aquecimento progressivo que exige observação.' : 'A temperatura permanece dentro da margem nominal.'}

RELAÇÃO OPERACIONAL: consumo ${current.consumption} kW, energia ${current.energy}% e estabilidade ${current.stability}%. O resfriamento pode aumentar o consumo e reduzir a autonomia.

RECOMENDAÇÃO: ${current.temp > 68 ? 'Autorizar resfriamento reforçado, suspender cargas científicas e revisar o computador de bordo.' : 'Manter monitoramento e evitar aumento de carga computacional nos próximos ciclos.'}`
  }

  if (lp.includes('oxigênio') || lp.includes('oxigenio') || lp.includes('suporte à vida') || lp.includes('suporte a vida')) {
    return `ANÁLISE DE SUPORTE À VIDA — ${missionId}

RESPOSTA À PERGUNTA: "${prompt}"

Oxigênio em ${current.oxygen}%, energia em ${current.energy}% e temperatura em ${current.temp}°C. ${current.oxygen < 90 ? 'A reserva operacional está degradada e exige prioridade máxima.' : 'O fornecimento permanece nominal.'}

RECOMENDAÇÃO: ${current.oxygen < 90 ? 'Isolar consumo não essencial, verificar regeneração de O₂ e preservar energia para suporte à vida.' : 'Manter configuração atual e acompanhar possíveis impactos térmicos e energéticos.'}

SEM AÇÃO: ${current.oxygen < 90 ? 'A autonomia da tripulação pode diminuir rapidamente nos próximos ciclos.' : 'Não existe ameaça imediata com os dados atuais.'}`
  }

  if (lp.includes('estabilidade') || lp.includes('atitude') || lp.includes('trajetória') || lp.includes('trajetoria')) {
    return `ANÁLISE DE NAVEGAÇÃO — ${missionId}

RESPOSTA À PERGUNTA: "${prompt}"

Estabilidade orbital em ${current.stability}% e enlace de comunicação em ${current.comm}%. ${current.stability < 70 ? 'A degradação pode desalinhar antenas e painéis solares.' : 'A cápsula mantém orientação operacional adequada.'}

RECOMENDAÇÃO: ${current.stability < 70 ? 'Executar microcorreção de atitude e validar o vetor antes da próxima janela de comunicação.' : 'Manter controle automático e observar a tendência nos próximos dois ciclos.'}`
  }

  // Generic deep analysis
  return `ANÁLISE OPERACIONAL COMPLETA — Ciclo ${current.cycle} | ${missionId}

COPILOTO OPERACIONAL: Solicitação processada com ${events.length} eventos na memória e ${history.length} ciclos históricos.

ESTADO ATUAL: Risco ${current.risk}% | Temp ${current.temp}°C | Energia ${current.energy}% | Comm ${current.comm}% | O₂ ${current.oxygen}% | Estabilidade ${current.stability}%

RESPOSTA À PERGUNTA: "${prompt}"

Com base no contexto disponível, ${current.status === 'critical' ? 'a missão está em contingência ativa e qualquer decisão deve priorizar suporte à vida, comunicação e capacidade de retorno.' : current.status === 'attention' ? 'a operação exige atenção elevada; recomendo comparar a pergunta com os alertas e previsões ativos antes de alterar sistemas.' : 'a missão está nominal e existe margem para manter a configuração, testar cenários ou aprofundar a análise solicitada.'}

MEMÓRIA OPERACIONAL: ${incidentCount} incidentes registrados. ${events.filter(e => e.category === 'ai').length} consultas de IA anteriores. Confiança do modelo: ${clamp(72 + history.length * 0.5 + incidentCount * 2, 60, 97)}%.

CONTEXTO MAIS RECENTE: ${latestRelevantEvent ? `${latestRelevantEvent.module}: ${latestRelevantEvent.description}` : 'Nenhum evento relevante registrado.'}

RECOMENDAÇÃO: ${current.risk > 55 ? 'Executar ações das hipóteses críticas ativas no Centro de Decisão.' : 'Consulte as previsões da Timeline Preditiva para antecipar próximos ciclos de risco.'}`
}

function interventionForCycle(cycle: Cycle): AIIntervention | null {
  if (cycle.risk < 28 && cycle.alerts === 0) return null
  if (cycle.energy < 55) return {
    id: Date.now(), cycle: cycle.cycle, title: 'Preservar margem energética',
    action: 'Reduzir cargas não essenciais em 20% e priorizar suporte à vida, comunicação e controle térmico.',
    reason: `Bateria em ${cycle.energy}% com consumo de ${cycle.consumption} kW e geração solar de ${cycle.solar} kW.`,
    expectedGain: 'Redução estimada de 12 pontos de risco e aumento da autonomia operacional.',
    confidence: clamp(74 + Math.round((55 - cycle.energy) * 0.6), 74, 96), status: 'pending',
  }
  if (cycle.temp > 62) return {
    id: Date.now(), cycle: cycle.cycle, title: 'Reconfigurar controle térmico',
    action: 'Ativar resfriamento reforçado e adiar processamento científico não essencial.',
    reason: `Temperatura de ${cycle.temp}°C com tendência capaz de afetar o computador de bordo.`,
    expectedGain: 'Queda térmica projetada de 4°C e redução de até 10 pontos de risco.',
    confidence: clamp(72 + cycle.temp - 62, 72, 95), status: 'pending',
  }
  if (cycle.comm < 76) return {
    id: Date.now(), cycle: cycle.cycle, title: 'Proteger a janela de comunicação',
    action: 'Executar microcorreção de atitude, ativar o canal redundante e priorizar telemetria crítica.',
    reason: `Qualidade do enlace orbital em ${cycle.comm}% com estabilidade em ${cycle.stability}%.`,
    expectedGain: 'Recuperação esperada de 6 a 10 pontos no enlace e menor atraso de comando.',
    confidence: clamp(70 + Math.round((76 - cycle.comm) * 0.8), 70, 94), status: 'pending',
  }
  return {
    id: Date.now(), cycle: cycle.cycle, title: 'Aumentar frequência de diagnóstico',
    action: 'Executar uma varredura completa dos subsistemas e manter configuração conservadora por dois ciclos.',
    reason: `Risco agregado em ${cycle.risk}% e ${cycle.alerts} alerta(s) ativo(s).`,
    expectedGain: 'Maior rastreabilidade e redução estimada de 8 pontos de risco.',
    confidence: 76, status: 'pending',
  }
}

function TrendChart({ history }: { history: Cycle[] }) {
  const data = history.slice(-18)
  const latest = data[data.length - 1]
  const firstCycle = data[0]?.cycle ?? 1
  const lastCycle = latest?.cycle ?? 1
  const points = (key: 'risk' | 'energy' | 'comm') => data.map((cycle, index) => {
    const x = data.length === 1 ? 0 : (index / (data.length - 1)) * 100
    const y = 100 - cycle[key]
    return `${x},${y}`
  }).join(' ')
  const latestPoint = (key: 'risk' | 'energy' | 'comm') => ({
    x: data.length === 1 ? 0 : 100,
    y: 100 - latest[key],
  })
  return (
    <div className="mission-trend-chart">
      <div className="chart-visual">
        <div className="chart-scale" aria-hidden="true">
          <span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span>
        </div>
        <div className="chart-plot">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Tendência percentual de risco, energia e comunicação">
            <line x1="0" y1="0" x2="100" y2="0" />
            <line x1="0" y1="25" x2="100" y2="25" />
            <line x1="0" y1="50" x2="100" y2="50" />
            <line x1="0" y1="75" x2="100" y2="75" />
            <line x1="0" y1="100" x2="100" y2="100" />
            <polyline className="chart-risk" points={points('risk')} />
            <polyline className="chart-energy" points={points('energy')} />
            <polyline className="chart-comm" points={points('comm')} />
            <circle className="chart-dot risk" cx={latestPoint('risk').x} cy={latestPoint('risk').y} r="1.5" />
            <circle className="chart-dot energy" cx={latestPoint('energy').x} cy={latestPoint('energy').y} r="1.5" />
            <circle className="chart-dot comm" cx={latestPoint('comm').x} cy={latestPoint('comm').y} r="1.5" />
          </svg>
          <div className="chart-x-axis"><span>Ciclo {firstCycle}</span><span>Ciclo {lastCycle}</span></div>
        </div>
      </div>
      <div className="chart-legend">
        <span className="risk-label"><i className="risk" /><span><b>Risco</b><small>quanto menor, melhor</small></span><strong>{latest.risk}%</strong></span>
        <span className="energy-label"><i className="energy" /><span><b>Energia</b><small>carga disponível</small></span><strong>{latest.energy}%</strong></span>
        <span className="comm-label"><i className="comm" /><span><b>Comunicação</b><small>qualidade do enlace</small></span><strong>{latest.comm}%</strong></span>
      </div>
      <p className="chart-reading">As linhas mostram a evolução percentual a cada ciclo. O marcador final indica a leitura mais recente.</p>
    </div>
  )
}

function MetricChart({ history, metric, label, unit, tone }: {
  history: Cycle[]
  metric: 'temp' | 'oxygen' | 'stability' | 'consumption' | 'solar'
  label: string
  unit: string
  tone: 'cyan' | 'green' | 'amber' | 'purple'
}) {
  const data = history.slice(-18)
  const values = data.map(cycle => cycle[metric])
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = Math.max(1, max - min)
  const points = data.map((cycle, index) => {
    const x = data.length === 1 ? 0 : (index / (data.length - 1)) * 100
    const y = 92 - ((cycle[metric] - min) / range) * 78
    return `${x},${y}`
  }).join(' ')
  const latest = values[values.length - 1]
  const previousValue = values[Math.max(0, values.length - 2)]
  return (
    <div className="metric-chart-card panel">
      <div className="metric-chart-head">
        <div><span>{label}</span><strong>{latest}{unit}</strong></div>
        <small className={latest >= previousValue ? 'green' : 'amber'}>
          {latest >= previousValue ? '+' : ''}{latest - previousValue}{unit} no ciclo
        </small>
      </div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`Histórico de ${label}`}>
        <line x1="0" y1="25" x2="100" y2="25" />
        <line x1="0" y1="75" x2="100" y2="75" />
        <polyline className={`metric-line ${tone}`} points={points} />
      </svg>
      <div className="metric-range"><span>mín. {min}{unit}</span><span>máx. {max}{unit}</span></div>
    </div>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function App() {
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard')
  const [running, setRunning] = useState(true)
  const [mission, setMission] = useState<MissionConfig>(defaultMission)
  const [history, setHistory] = useState<Cycle[]>([initialCycle])
  const [events, setEvents] = useState<MissionEvent[]>(() => createInitialEvents(defaultMission.id))
  const [selectedEventId, setSelectedEventId] = useState(() => createInitialEvents(defaultMission.id)[1].id)
  const [missionArchive, setMissionArchive] = useState<MissionRecord[]>(() => {
    try {
      const saved = localStorage.getItem('mission-control-history')
      return saved ? JSON.parse(saved) as MissionRecord[] : seededMissions
    } catch {
      return seededMissions
    }
  })
  const [pendingIntervention, setPendingIntervention] = useState<AIIntervention | null>(null)
  const [interventionLog, setInterventionLog] = useState<AIIntervention[]>([])
  const [eventCategory, setEventCategory] = useState<EventCategory | 'all'>('all')
  const [eventSearch, setEventSearch] = useState('')
  const [question, setQuestion] = useState('Analise o estado atual da missão e identifique os principais riscos.')
  const [aiLog, setAiLog] = useState<string[]>([
    `Copiloto operacional online. Memória contextual sincronizada com ${defaultMission.id}.`,
    'Baseline estabelecido. Modelos preditivos calibrados. Monitoramento contínuo ativo.',
  ])
  const [replayIndex, setReplayIndex] = useState(0)
  const [replaying, setReplaying] = useState(false)
  const [selectedScenarios, setSelectedScenarios] = useState<Scenario[]>([])
  const [scenarioResult, setScenarioResult] = useState<string | null>(null)
  const [selectedAnalysisId, setSelectedAnalysisId] = useState<number>(1)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [isAiTyping, setIsAiTyping] = useState(false)
  const [telemetryEndpoint, setTelemetryEndpoint] = useState('')
  const [telemetryMode, setTelemetryMode] = useState<'simulated' | 'external'>('simulated')
  const [lastSync, setLastSync] = useState('aguardando endpoint')
  const [lastDataAt, setLastDataAt] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())
  const [newMissionId, setNewMissionId] = useState('ORION-1')
  const [newMissionObjective, setNewMissionObjective] = useState('Validar sistemas orbitais e autonomia da cápsula.')
  const [newMissionHours, setNewMissionHours] = useState(48)
  const [newCycleMinutes, setNewCycleMinutes] = useState(15)
  const [showMissionEnd, setShowMissionEnd] = useState(false)
  const [floatingChatOpen, setFloatingChatOpen] = useState(false)
  const [selectedTelemetry, setSelectedTelemetry] = useState<TelemetryMetric>('risk')
  const [showSolara, setShowSolara] = useState(true)
  const [solaraPage, setSolaraPage] = useState<'home' | 'login' | 'plans'>('home')
  const [loginUser, setLoginUser] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const chatLogRef = useRef<HTMLDivElement>(null)

  const current = history[history.length - 1]
  const previous = history[Math.max(0, history.length - 2)]

  const addToast = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = Date.now()
    setToasts(prev => [...prev, { ...toast, id }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 6000)
  }, [])

  const appendCycle = useCallback((scenarios: Scenario[] = []) => {
    if (mission.status !== 'Em curso') return
    setHistory(existing => {
      const next = generateCycle(existing[existing.length - 1], scenarios)
      const previousCycle = existing[existing.length - 1]
      const generated = [aiRecordForCycle(next, previousCycle), ...eventsForCycle(next, previousCycle, scenarios)]
      setEvents(old => [...generated.map((e, i) => ({ ...e, id: Date.now() + i })), ...old])
      setLastDataAt(Date.now())
      setPendingIntervention(currentIntervention => currentIntervention?.status === 'pending'
        ? currentIntervention
        : interventionForCycle(next))
      return [...existing.slice(-60), next]
    })
  }, [mission.status])

  const syncExternalTelemetry = useCallback(async () => {
    if (!telemetryEndpoint.trim()) {
      addToast({ title: 'Endpoint ausente', message: 'Informe uma URL JSON de telemetria para usar dados reais.', type: 'warning' })
      return
    }
    try {
      const response = await fetch(telemetryEndpoint.trim())
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const payload = await response.json() as TelemetryPayload
      setHistory(existing => {
        const previousCycle = existing[existing.length - 1]
        const next = cycleFromTelemetry(previousCycle, payload)
        const generated = [aiRecordForCycle(next, previousCycle), ...eventsForCycle(next, previousCycle, [])]
        const telemetryEvent: MissionEvent = {
          id: Date.now(),
          cycle: next.cycle,
          time: next.time,
          category: 'operation',
          module: 'Telemetry Bridge',
          risk: next.status,
          description: 'Novo pacote de telemetria externa processado pelo ARGUS.',
          action: 'Dados normalizados, risco recalculado e modelos preditivos atualizados.',
          result: `Risco ${next.risk}%, sucesso ${next.success}%, alertas ${next.alerts}.`,
          cause: 'Ingestao de fonte externa configurada pelo operador.',
          impact: 'A plataforma passa a apoiar decisao com dados fornecidos pela missao.',
          related: ['ARGUS AI', 'Timeline Preditiva', 'Previsao de Falhas'],
        }
        setEvents(old => [telemetryEvent, ...generated.map((e, i) => ({ ...e, id: Date.now() + i + 1 })), ...old])
        setPendingIntervention(currentIntervention => currentIntervention?.status === 'pending'
          ? currentIntervention
          : interventionForCycle(next))
        return [...existing.slice(-60), next]
      })
      setTelemetryMode('external')
      setLastSync(new Date().toLocaleTimeString('pt-BR'))
      setLastDataAt(Date.now())
      addToast({ title: 'Telemetria sincronizada', message: 'Pacote externo processado e analise preditiva atualizada.', type: 'success' })
    } catch (error) {
      addToast({ title: 'Falha na telemetria', message: `Nao foi possivel ler o endpoint: ${String(error)}`, type: 'critical' })
    }
  }, [addToast, telemetryEndpoint])

  useEffect(() => {
    if (!running || mission.status !== 'Em curso') return
    const timer = window.setInterval(() => appendCycle(), 4500)
    return () => window.clearInterval(timer)
  }, [running, appendCycle, mission.status])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    localStorage.setItem('mission-control-history', JSON.stringify(missionArchive))
  }, [missionArchive])

  useEffect(() => {
    if (!replaying) return
    const timer = window.setInterval(() => {
      setReplayIndex(i => {
        if (i >= Math.min(events.length - 1, 20)) { setReplaying(false); return i }
        return i + 1
      })
    }, 1200)
    return () => window.clearInterval(timer)
  }, [replaying, events.length])

  useEffect(() => {
    if (history.length < 2) return
    if (current.status === 'critical' && previous.status !== 'critical') {
      addToast({ title: 'CONTINGÊNCIA ATIVA', message: `Risco ${current.risk}% — Protocolo DELTA recomendado`, type: 'critical' })
    } else if (current.alerts > previous.alerts && current.alerts >= 2) {
      addToast({ title: 'Novos alertas detectados', message: `${current.alerts} sistemas requerem atenção`, type: 'warning' })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.status, current.alerts])

  const aiAnalyses = useMemo(() => buildAIAnalyses(current, previous, events, history), [current, previous, events, history])
  const predictiveTimeline = useMemo(() => buildPredictiveTimeline(current, previous), [current, previous])

  const missionHealth = useMemo(() =>
    clamp((current.energy + current.comm + current.stability + current.oxygen + current.success) / 5, 0, 100),
    [current])

  const autonomy = useMemo(() =>
    clamp((current.energy / Math.max(current.consumption - current.solar / 3, 8)) * 1.8, 0.5, 20),
    [current])

  const elapsedMinutes = missionElapsedMinutes(current.cycle, mission.cycleMinutes)
  const missionProgress = clamp((elapsedMinutes / mission.durationMinutes) * 100, 0, 100)
  const dataDelayMinutes = Math.max(0, (now - lastDataAt) / 60000)
  const dataDelayLabel = dataDelayMinutes < 0.08 ? 'tempo real' : `${formatDuration(dataDelayMinutes)} de atraso`

  const missionPhase = useMemo(() => {
    if (mission.status === 'Abortada') return 'RETORNO À TERRA'
    if (mission.status === 'Concluída') return 'MISSÃO ENCERRADA'
    if (current.cycle <= 3) return 'PRÉ-LANÇAMENTO'
    if (current.cycle <= 12) return 'ASCENSÃO'
    if (current.cycle <= 28) return 'INSERÇÃO ORBITAL'
    return 'DEEP SPACE'
  }, [current.cycle, mission.status])

  const filteredEvents = useMemo(() => events.filter(e =>
    (eventCategory === 'all' || e.category === eventCategory) &&
    `${e.module} ${e.description} ${e.action} ${e.result} ${e.impact}`.toLowerCase().includes(eventSearch.toLowerCase())
  ), [events, eventCategory, eventSearch])

  const selectedEvent = useMemo(() => events.find(e => e.id === selectedEventId) ?? events[0], [events, selectedEventId])
  const selectedAnalysis = useMemo(() => aiAnalyses.find(a => a.id === selectedAnalysisId) ?? aiAnalyses[0], [aiAnalyses, selectedAnalysisId])
  const incidents = useMemo(() => events.filter(e => e.risk !== 'stable').length, [events])

  const telemetryCards = useMemo(() => [
    { id: 'temp' as const, icon: <Thermometer size={18} />, label: 'Temperatura', value: `${current.temp}°C`, numeric: current.temp, hint: 'Controle Térmico', tone: current.temp > 72 ? 'critical' : current.temp > 60 ? 'attention' : 'stable' },
    { id: 'energy' as const, icon: <Zap size={18} />, label: 'Energia', value: `${current.energy}%`, numeric: current.energy, hint: `${current.consumption} kW consumo`, tone: current.energy < 35 ? 'critical' : current.energy < 55 ? 'attention' : 'stable' },
    { id: 'comm' as const, icon: <Radio size={18} />, label: 'Comunicação', value: `${current.comm}%`, numeric: current.comm, hint: 'Deep Space Link', tone: current.comm < 50 ? 'critical' : current.comm < 70 ? 'attention' : 'stable' },
    { id: 'oxygen' as const, icon: <ShieldCheck size={18} />, label: 'Oxigênio', value: `${current.oxygen}%`, numeric: current.oxygen, hint: 'Suporte à Vida', tone: current.oxygen < 85 ? 'critical' : current.oxygen < 92 ? 'attention' : 'stable' },
    { id: 'risk' as const, icon: <Gauge size={18} />, label: 'Risco Geral', value: `${current.risk}%`, numeric: current.risk, hint: `${current.alerts} alertas`, tone: current.risk > 68 ? 'critical' : current.risk > 38 || current.alerts > 0 ? 'attention' : 'stable' },
    { id: 'stability' as const, icon: <Activity size={18} />, label: 'Estabilidade', value: `${current.stability}%`, numeric: current.stability, hint: 'Controle de Atitude', tone: current.stability < 55 ? 'critical' : current.stability < 72 ? 'attention' : 'stable' },
  ] satisfies Array<{ id: TelemetryMetric; icon: ReactNode; label: string; value: string; numeric: number; hint: string; tone: string }>, [current])

  const askAi = useCallback((prompt = question) => {
    const cleanPrompt = prompt.trim()
    if (!cleanPrompt) {
      addToast({ title: 'Pergunta vazia', message: 'Digite uma pergunta para o copiloto operacional.', type: 'warning' })
      return
    }
    setIsAiTyping(true)
    setTimeout(() => {
      const answer = buildAIResponse(cleanPrompt, current, events, history, mission.id)
      setAiLog(log => [answer, `▸ Operador: ${cleanPrompt}`, ...log].slice(0, 12))
      setIsAiTyping(false)
      const event: MissionEvent = {
        id: Date.now(), cycle: current.cycle, time: new Date().toLocaleTimeString('pt-BR'),
        category: 'ai', module: 'ARGUS AI', risk: current.status,
        description: `Consulta ao copiloto: "${cleanPrompt.substring(0, 80)}${cleanPrompt.length > 80 ? '...' : ''}"`,
        action: 'IA processou telemetria, memória operacional, previsões e histórico de ciclos.',
        result: answer.substring(0, 120) + '...',
        cause: 'Consulta operacional iniciada pelo operador.',
        impact: 'Análise registrada na memória operacional para correlação futura.',
        related: ['ARGUS AI', 'Timeline'],
      }
      setEvents(old => [event, ...old])
      setSelectedEventId(event.id)
      setTimeout(() => chatLogRef.current?.scrollTo({ top: 0, behavior: 'smooth' }), 100)
    }, 1000 + Math.random() * 800)
  }, [addToast, question, current, events, history, mission.id])

  const runScenario = useCallback(() => {
    if (selectedScenarios.length === 0) return
    appendCycle(selectedScenarios)
    const scenarioNames = selectedScenarios.map(s => scenarioLabels[s]).join(', ')
    const projected = generateCycle(current, selectedScenarios)
    setScenarioResult(
      `SIMULAÇÃO EXECUTADA — ${scenarioNames}\n\nRESULTADO PROJETADO:\n` +
      `• Risco: ${current.risk}% → ${projected.risk}% (${projected.risk > current.risk ? '+' : ''}${projected.risk - current.risk} pts)\n` +
      `• Sucesso: ${current.success}% → ${projected.success}%\n` +
      `• Energia: ${current.energy}% → ${projected.energy}%\n` +
      `• Comunicação: ${current.comm}% → ${projected.comm}%\n` +
      `• Temperatura: ${current.temp}°C → ${projected.temp}°C\n` +
      `• Estabilidade: ${current.stability}% → ${projected.stability}%\n\n` +
      `ANÁLISE DA IA:\n` +
      `Status projetado: ${statusLabel(projected.status)}. ` +
      `${projected.risk > 68 ? 'CRÍTICO: Protocolo de contingência necessário imediatamente.' : projected.risk > 38 ? 'ATENÇÃO: Monitoramento intensificado e ações preventivas recomendadas.' : 'Sistema absorveu cenário dentro da margem operacional.'}\n\n` +
      `RECOMENDAÇÃO: ${projected.energy < 40 ? 'Cortar cargas não-essenciais urgentemente. ' : ''}${projected.comm < 55 ? 'Ativar canal redundante de comunicação. ' : ''}${projected.temp > 72 ? 'Sistema de resfriamento de emergência necessário. ' : ''}${projected.stability < 60 ? 'Microcorreção de atitude prioritária.' : 'Monitorar evolução dos indicadores.'}`
    )
    addToast({ title: 'Simulação executada', message: `${selectedScenarios.length} cenário(s) aplicados à missão`, type: 'info' })
  }, [selectedScenarios, current, appendCycle, addToast])

  const archiveCurrentMission = useCallback((status: MissionStatus, note: string) => {
    const health = Math.round((current.energy + current.comm + current.stability + current.oxygen + current.success) / 5)
    const record: MissionRecord = {
      id: mission.id,
      status,
      duration: current.cycle,
      risk: current.risk,
      health,
      incidents,
      objective: mission.objective,
      endedAt: new Date().toLocaleDateString('pt-BR'),
      note,
    }
    setMissionArchive(old => [record, ...old.filter(item => item.id !== mission.id)])
    setMission(old => ({ ...old, status }))
    setRunning(false)
    setShowMissionEnd(true)
  }, [current, incidents, mission.id, mission.objective])

  const abortMission = useCallback(() => {
    if (mission.status !== 'Em curso') return
    if (!window.confirm(`Confirmar abortagem da missão ${mission.id} e iniciar protocolo de retorno à Terra?`)) return
    const event: MissionEvent = {
      id: Date.now(), cycle: current.cycle, time: new Date().toLocaleTimeString('pt-BR'),
      category: 'operation', module: 'Flight Director', risk: 'critical',
      description: `Missão ${mission.id} abortada. Protocolo de retorno à Terra iniciado.`,
      action: 'Trajetória de retorno calculada, cápsula orientada para reentrada e estações terrestres notificadas.',
      result: 'Missão encerrada em modo seguro. Telemetria preservada para auditoria.',
      cause: 'Decisão manual do operador com autoridade final sobre a missão.',
      impact: 'Objetivos restantes cancelados; prioridade transferida para recuperação segura da cápsula.',
      related: ['Controle de Atitude', 'Comunicação Orbital', 'Suporte à Vida'],
    }
    setEvents(old => [event, ...old])
    setPendingIntervention(null)
    archiveCurrentMission('Abortada', `Retorno à Terra iniciado no ciclo ${current.cycle}. ${incidents} incidente(s) registrados.`)
    addToast({ title: 'MISSÃO ABORTADA', message: 'Protocolo de retorno à Terra em execução e missão enviada ao histórico.', type: 'critical' })
  }, [addToast, archiveCurrentMission, current.cycle, incidents, mission.id, mission.status])

  const completeMission = useCallback(() => {
    if (mission.status !== 'Em curso') return
    if (!window.confirm(`Confirmar a conclusão da missão ${mission.id} e arquivar todos os dados operacionais?`)) return
    const event: MissionEvent = {
      id: Date.now(), cycle: current.cycle, time: new Date().toLocaleTimeString('pt-BR'),
      category: 'operation', module: 'Flight Director', risk: current.status,
      description: `Missão ${mission.id} concluída manualmente pelo operador.`,
      action: 'Objetivos encerrados, telemetria consolidada e relatório final preparado.',
      result: `Missão arquivada com risco final de ${current.risk}% e probabilidade de sucesso de ${current.success}%.`,
      cause: 'Decisão de encerramento nominal tomada pelo operador.',
      impact: 'Todos os ciclos, eventos e decisões permanecem disponíveis no histórico.',
      related: ['Relatórios', 'Histórico de Missões', 'ARGUS AI'],
    }
    setEvents(old => [event, ...old])
    setPendingIntervention(null)
    archiveCurrentMission('Concluída', `Missão concluída manualmente no ciclo ${current.cycle}, com ${incidents} incidente(s) registrados.`)
    addToast({ title: 'MISSÃO CONCLUÍDA', message: 'Dados consolidados e enviados ao histórico operacional.', type: 'success' })
  }, [addToast, archiveCurrentMission, current, incidents, mission.id, mission.status])

  const startNewMission = useCallback(() => {
    const cleanId = newMissionId.trim().toUpperCase()
    if (!cleanId || newMissionHours <= 0 || newCycleMinutes <= 0) {
      addToast({ title: 'Configuração inválida', message: 'Informe identificação, duração e intervalo de ciclo válidos.', type: 'warning' })
      return
    }
    const config: MissionConfig = {
      id: cleanId,
      objective: newMissionObjective.trim() || 'Missão espacial experimental.',
      durationMinutes: Math.round(newMissionHours * 60),
      cycleMinutes: Math.round(newCycleMinutes),
      startedAt: Date.now(),
      status: 'Em curso',
    }
    const baseline = { ...initialCycle, time: new Date().toLocaleTimeString('pt-BR') }
    const initial = createInitialEvents(cleanId)
    setMission(config)
    setHistory([baseline])
    setEvents(initial)
    setSelectedEventId(initial[0].id)
    setAiLog([
      `Copiloto operacional online. Memória contextual sincronizada com ${cleanId}.`,
      `Plano de missão: ${config.objective}`,
    ])
    setPendingIntervention(null)
    setInterventionLog([])
    setLastDataAt(Date.now())
    setTelemetryMode('simulated')
    setLastSync('aguardando endpoint')
    setRunning(true)
    setShowMissionEnd(false)
    setActiveScreen('dashboard')
    addToast({ title: `${cleanId} iniciada`, message: `${newMissionHours}h planejadas, com ciclos de ${newCycleMinutes} minutos de missão.`, type: 'success' })
  }, [addToast, newCycleMinutes, newMissionHours, newMissionId, newMissionObjective])

  const decideIntervention = useCallback((approved: boolean) => {
    if (!pendingIntervention) return
    const decision = { ...pendingIntervention, status: approved ? 'approved' as const : 'denied' as const }
    setInterventionLog(old => [decision, ...old].slice(0, 20))
    if (approved) {
      setHistory(old => {
        const latest = old[old.length - 1]
        const energyAction = pendingIntervention.title.includes('energética')
        const thermalAction = pendingIntervention.title.includes('térmico')
        const communicationAction = pendingIntervention.title.includes('comunicação')
        const risk = clamp(latest.risk - (energyAction ? 12 : thermalAction ? 10 : communicationAction ? 9 : 8), 5, 99)
        const adjusted: Cycle = {
          ...latest,
          energy: clamp(latest.energy + (energyAction ? 4 : 1), 0, 100),
          temp: clamp(latest.temp - (thermalAction ? 4 : 1), 20, 120),
          comm: clamp(latest.comm + (communicationAction ? 8 : 2), 0, 100),
          stability: clamp(latest.stability + (communicationAction ? 4 : 2), 0, 100),
          consumption: clamp(latest.consumption - (energyAction ? 6 : 2), 0, 90),
          risk,
          success: clamp(latest.success + 6, 10, 99),
          alerts: Math.max(0, latest.alerts - 1),
          status: classify(risk),
        }
        return [...old.slice(0, -1), adjusted]
      })
    }
    const event: MissionEvent = {
      id: Date.now(), cycle: current.cycle, time: new Date().toLocaleTimeString('pt-BR'),
      category: 'ai', module: 'ARGUS AI / Flight Director', risk: approved ? 'stable' : current.status,
      description: approved
        ? `Intervenção da IA aprovada pelo operador: ${pendingIntervention.title}.`
        : `Intervenção da IA recusada pelo operador: ${pendingIntervention.title}.`,
      action: approved ? pendingIntervention.action : 'Nenhuma alteração automática foi aplicada aos sistemas.',
      result: approved ? pendingIntervention.expectedGain : 'Recomendação mantida na memória operacional para auditoria.',
      cause: pendingIntervention.reason,
      impact: approved ? 'Estado operacional recalculado com a ação autorizada.' : 'O operador assumiu conscientemente o risco residual.',
      related: ['ARGUS AI', 'Flight Director', 'Timeline'],
    }
    setEvents(old => [event, ...old])
    setPendingIntervention(null)
    setLastDataAt(Date.now())
    addToast({
      title: approved ? 'Intervenção autorizada' : 'Intervenção negada',
      message: approved ? 'Ação aplicada e indicadores recalculados.' : 'Nenhum sistema foi alterado pela IA.',
      type: approved ? 'success' : 'warning',
    })
  }, [addToast, current.cycle, current.status, pendingIntervention])

  useEffect(() => {
    if (mission.status !== 'Em curso' || elapsedMinutes < mission.durationMinutes) return
    archiveCurrentMission('Concluída', `Plano concluído após ${current.cycle} ciclos. Objetivos encerrados automaticamente pelo relógio da missão.`)
    addToast({ title: 'MISSÃO CONCLUÍDA', message: `${mission.id} atingiu a duração planejada e foi registrada no histórico.`, type: 'success' })
  }, [addToast, archiveCurrentMission, current.cycle, elapsedMinutes, mission.durationMinutes, mission.id, mission.status])

  const renderTelemetryDetail = () => {
    const card = telemetryCards.find(item => item.id === selectedTelemetry) ?? telemetryCards[4]
    const previousValue = selectedTelemetry === 'risk' ? previous.risk : previous[selectedTelemetry]
    const delta = card.numeric - previousValue
    const status = card.tone as MissionClass
    const details: Record<TelemetryMetric, {
      nominal: string; attention: string; critical: string; cause: string; impact: string; recommendation: string; related: string[]
    }> = {
      temp: {
        nominal: '35°C a 60°C', attention: 'Acima de 60°C', critical: 'Acima de 72°C',
        cause: `Carga computacional e controle térmico operando com consumo de ${current.consumption} kW.`,
        impact: 'Temperaturas elevadas reduzem a confiabilidade do computador de bordo, bateria e suporte à vida.',
        recommendation: status === 'stable' ? 'Temperatura normal. Manter dissipação automática e monitoramento.' : 'Reduzir carga computacional e ativar dissipação térmica reforçada.',
        related: ['Computador de bordo', 'Bateria', 'Suporte à vida'],
      },
      energy: {
        nominal: 'Acima de 55%', attention: '35% a 54%', critical: 'Abaixo de 35%',
        cause: `Geração solar de ${current.solar} kW para consumo atual de ${current.consumption} kW.`,
        impact: 'Baixa energia reduz redundância, comunicação, controle térmico e autonomia da cápsula.',
        recommendation: status === 'stable' ? 'Energia normal. Manter perfil de consumo atual.' : 'Priorizar sistemas vitais, cortar cargas não essenciais e reorientar painéis solares.',
        related: ['Painéis solares', 'Power Core', 'Comunicação orbital'],
      },
      comm: {
        nominal: 'Acima de 70%', attention: '50% a 69%', critical: 'Abaixo de 50%',
        cause: `Qualidade do enlace associada à estabilidade orbital de ${current.stability}% e à potência disponível.`,
        impact: 'Degradação aumenta latência e pode impedir comandos remotos e envio de telemetria.',
        recommendation: status === 'stable' ? 'Comunicação normal. Janela orbital preservada.' : 'Ativar canal redundante, comprimir pacotes e executar correção de atitude.',
        related: ['Antena direcional', 'Estação terrestre', 'Controle de atitude'],
      },
      oxygen: {
        nominal: 'Acima de 92%', attention: '85% a 91%', critical: 'Abaixo de 85%',
        cause: `Leitura do suporte à vida correlacionada à energia em ${current.energy}% e temperatura em ${current.temp}°C.`,
        impact: 'A queda de oxigênio reduz a autonomia da tripulação e exige contingência imediata.',
        recommendation: status === 'stable' ? 'Suporte à vida normal. Nenhuma intervenção necessária.' : 'Isolar consumo não essencial e verificar regeneração e reserva de O₂.',
        related: ['Suporte à vida', 'Reserva de O₂', 'Power Core'],
      },
      risk: {
        nominal: 'Até 38% e sem alertas', attention: '39% a 68% ou alertas ativos', critical: 'Acima de 68%',
        cause: `Combinação ponderada de temperatura, energia, comunicação, oxigênio, estabilidade e ${current.alerts} alerta(s).`,
        impact: 'Representa a chance consolidada de degradação e falhas em cascata na missão.',
        recommendation: status === 'stable' ? 'Risco normal. Manter monitoramento preditivo.' : 'Revisar alertas, previsões e recomendações pendentes no Centro de Decisão.',
        related: ['Todos os sistemas', 'Timeline preditiva', 'ARGUS AI'],
      },
      stability: {
        nominal: 'Acima de 72%', attention: '55% a 71%', critical: 'Abaixo de 55%',
        cause: 'Controle de atitude influenciado por manobras, centro de massa e perturbações orbitais.',
        impact: 'Instabilidade afeta antenas, captação solar, temperatura e trajetória simultaneamente.',
        recommendation: status === 'stable' ? 'Estabilidade normal. Controle automático mantendo atitude.' : 'Executar microcorreção e validar o vetor antes da próxima janela orbital.',
        related: ['Guidance System', 'Painéis solares', 'Deep Space Link'],
      },
    }
    const detail = details[selectedTelemetry]
    const metricHistory = history.slice(-18).map(cycle => selectedTelemetry === 'risk' ? cycle.risk : cycle[selectedTelemetry])
    const minValue = Math.min(...metricHistory)
    const maxValue = Math.max(...metricHistory)

    return (
      <div className="screen-stack telemetry-detail-screen">
        <button type="button" className="detail-back" onClick={() => setActiveScreen('dashboard')}>
          <ChevronRight size={15} /> Voltar à Dashboard
        </button>
        <div className={`telemetry-detail-hero panel ${status}`}>
          <div className="telemetry-detail-icon">{card.icon}</div>
          <div>
            <div className="screen-eyebrow">Diagnóstico em tempo real · Ciclo {current.cycle}</div>
            <h2>{card.label}</h2>
            <p>{card.hint} · Atualizado {dataDelayLabel}</p>
          </div>
          <div className="telemetry-detail-value">
            <strong>{card.value}</strong>
            <span className={`detail-status ${status}`}>{status === 'stable' ? 'NORMAL' : status === 'attention' ? 'ATENÇÃO' : 'CRÍTICO'}</span>
          </div>
        </div>

        <div className="telemetry-detail-grid">
          <div className="panel detail-analysis">
            <div className="panel-hd"><BrainCircuit size={14} /><h3>Explicação operacional</h3></div>
            <div className="detail-analysis-body">
              <div className={`normality-message ${status}`}>
                <ShieldCheck size={20} />
                <div><b>{detail.recommendation}</b><span>Variação desde o ciclo anterior: {delta >= 0 ? '+' : ''}{delta.toFixed(0)}.</span></div>
              </div>
              <dl className="event-dl">
                <dt>O que influencia esta leitura</dt><dd>{detail.cause}</dd>
                <dt>Impacto operacional</dt><dd>{detail.impact}</dd>
                <dt>Sistemas relacionados</dt><dd>{detail.related.join(' · ')}</dd>
              </dl>
            </div>
          </div>
          <div className="panel detail-thresholds">
            <div className="panel-hd"><Gauge size={14} /><h3>Faixas de classificação</h3></div>
            <div className="threshold-list">
              <div className={status === 'stable' ? 'active stable' : ''}><span>Normal</span><b>{detail.nominal}</b></div>
              <div className={status === 'attention' ? 'active attention' : ''}><span>Atenção</span><b>{detail.attention}</b></div>
              <div className={status === 'critical' ? 'active critical' : ''}><span>Crítico</span><b>{detail.critical}</b></div>
            </div>
            <div className="detail-range"><span>Mínimo recente: <b>{minValue}</b></span><span>Máximo recente: <b>{maxValue}</b></span></div>
          </div>
        </div>

        <div className="panel detail-history-panel">
          <div className="panel-hd"><Activity size={14} /><h3>Evolução nos últimos {metricHistory.length} ciclos</h3></div>
          <div className="detail-bars">
            {metricHistory.map((value, index) => (
              <div key={`${history.slice(-18)[index].cycle}-${value}`} className="detail-bar-column">
                <i className={status} style={{ height: `${clamp(value, 4, 100)}%` }} title={`Ciclo ${history.slice(-18)[index].cycle}: ${value}`} />
                <span>{history.slice(-18)[index].cycle}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // ─── Render: Dashboard ──────────────────────────────────────────────────────

  const renderDashboard = () => (
    <div className="screen-stack dashboard-screen">
      {/* Hero status */}
      <div className="dash-hero panel">
        <div className="dash-hero-left">
          <div className="dash-mission-badge">
            <span className={`live-dot${current.status === 'critical' ? ' red' : current.status === 'attention' ? ' amber' : ''}`} />
            {mission.id} · {missionPhase}
          </div>
          <h2 className="dash-headline">
            {mission.status === 'Abortada'
              ? 'Protocolo de retorno à Terra em execução'
              : mission.status === 'Concluída'
              ? 'Missão concluída e preservada no histórico'
              : current.status === 'critical'
              ? 'Contingência operacional ativa'
              : current.status === 'attention'
              ? 'Monitoramento intensificado em curso'
              : 'Operação nominal supervisionada por IA'}
          </h2>
          <p className="dash-tagline">Inteligência preditiva para operações espaciais críticas — antecipando falhas antes que elas se tornem desastres.</p>
          <div className="dash-actions">
            {mission.status !== 'Em curso' ? (
              <button type="button" className="btn-success create-mission-cta" onClick={() => {
                setActiveScreen('missions')
                setTimeout(() => document.getElementById('mission-planner')?.scrollIntoView({ behavior: 'smooth' }), 80)
              }}>
                <Plus size={16} /> Criar nova missão
              </button>
            ) : (
              <>
                <button type="button" className="btn-primary" onClick={() => setActiveScreen('ai')}>
                  <BrainCircuit size={15} /> Centro de Decisão
                </button>
                <button type="button" className="btn-ghost" onClick={() => appendCycle()}>
                  Executar ciclo
                </button>
                <button type="button" className="btn-ghost" onClick={() => setRunning(v => !v)}>
                  {running ? 'Pausar simulação' : '▶ Retomar simulação'}
                </button>
                <button type="button" className="btn-danger" onClick={abortMission}>
                  <Home size={15} /> Abortar e retornar
                </button>
                <button type="button" className="btn-success" onClick={completeMission}>
                  <Check size={15} /> Concluir missão
                </button>
              </>
            )}
          </div>
        </div>
        <div className="dash-hero-right">
          <div className="orbit-widget">
            <div className="orbit-planet" />
            <div className="orbit-ring orbit-ring-a" />
            <div className="orbit-ring orbit-ring-b" />
            <div className="orbit-craft" />
            <div className="orbit-scan" />
          </div>
          <div className="dash-kpi-stack">
            <div className="dash-kpi">
              <span>Saúde</span>
              <strong className={missionHealth < 55 ? 'red' : missionHealth < 75 ? 'amber' : 'green'}>{Math.round(missionHealth)}%</strong>
            </div>
            <div className="dash-kpi">
              <span>Incidentes</span>
              <strong className={incidents > 5 ? 'red' : incidents > 2 ? 'amber' : 'green'}>{incidents}</strong>
            </div>
            <div className="dash-kpi">
              <span>Ciclo</span>
              <strong className="cyan">{current.cycle}</strong>
            </div>
          </div>
        </div>
      </div>

      <div className="mission-operations-strip">
        <div>
          <Timer size={16} />
          <span>Tempo de missão</span>
          <strong>T+ {missionClock(elapsedMinutes)}</strong>
        </div>
        <div>
          <Clock3 size={16} />
          <span>Escala operacional</span>
          <strong>1 ciclo = {formatDuration(mission.cycleMinutes)}</strong>
        </div>
        <div>
          <Radio size={16} />
          <span>Atualização dos dados</span>
          <strong className={dataDelayMinutes >= 1 ? 'amber' : 'green'}>{dataDelayLabel}</strong>
        </div>
        <div className="mission-progress-item">
          <span>Plano de missão</span>
          <strong>{Math.round(missionProgress)}%</strong>
          <div className="progress-bar"><i style={{ width: `${missionProgress}%` }} /></div>
        </div>
      </div>

      {/* Telemetry grid */}
      <div className="tele-grid">
        {telemetryCards.map(m => (
          <button key={m.id} type="button" className={`tele-card panel ${m.tone}`} onClick={() => {
            setSelectedTelemetry(m.id)
            setActiveScreen('telemetryDetail')
          }}>
            <div className="tele-top">{m.icon}<span>{m.label}</span></div>
            <strong className="tele-value">{m.value}</strong>
            <span className="tele-hint">{m.hint}</span>
            <span className="tele-open">Ver diagnóstico <ChevronRight size={11} /></span>
          </button>
        ))}
      </div>

      <div className="dash-intelligence-grid">
        <div className="panel dashboard-chart-panel">
          <div className="panel-hd">
            <Activity size={14} />
            <h3>Tendência operacional integrada</h3>
            <span className="panel-meta">
              {Math.min(history.length, 18) === 1 ? 'último ciclo' : `últimos ${Math.min(history.length, 18)} ciclos`}
            </span>
          </div>
          <TrendChart history={history} />
        </div>
        <div className={`panel intervention-card ${pendingIntervention ? 'pending' : 'nominal'}`}>
          <div className="panel-hd"><BrainCircuit size={14} /><h3>Autorização da ARGUS AI</h3></div>
          {pendingIntervention ? (
            <div className="intervention-body">
              <div className="intervention-heading">
                <span className="priority-badge high">AGUARDA DECISÃO</span>
                <span>{pendingIntervention.confidence}% confiança</span>
              </div>
              <h3>{pendingIntervention.title}</h3>
              <p>{pendingIntervention.reason}</p>
              <div className="intervention-action"><b>Ação proposta</b>{pendingIntervention.action}</div>
              <div className="intervention-gain">{pendingIntervention.expectedGain}</div>
              <div className="intervention-buttons">
                <button type="button" className="btn-primary" onClick={() => decideIntervention(true)}><Check size={15} /> Autorizar</button>
                <button type="button" className="btn-ghost" onClick={() => decideIntervention(false)}><X size={15} /> Negar</button>
              </div>
            </div>
          ) : (
            <div className="intervention-empty">
              <ShieldCheck size={25} />
              <div><b>Nenhuma intervenção pendente</b><span>A IA continua analisando cada novo ciclo. Toda alteração exige autorização do operador.</span></div>
            </div>
          )}
        </div>
      </div>

      <div className="metric-charts-grid">
        <MetricChart history={history} metric="temp" label="Controle térmico" unit="°C" tone="amber" />
        <MetricChart history={history} metric="oxygen" label="Suporte à vida" unit="%" tone="green" />
        <MetricChart history={history} metric="stability" label="Estabilidade orbital" unit="%" tone="cyan" />
        <MetricChart history={history} metric="consumption" label="Consumo energético" unit=" kW" tone="purple" />
      </div>

      {/* AI summary + active predictions */}
      <div className="dash-two-col">
        <div className="panel">
          <div className="panel-hd"><BrainCircuit size={14} /><h3>Hipóteses ativas da IA</h3><button type="button" onClick={() => setActiveScreen('ai')}>Ver todas <ChevronRight size={13} /></button></div>
          {aiAnalyses.length === 0
            ? <p className="empty-state">Nenhuma hipótese crítica ativa. Missão nominal.</p>
            : aiAnalyses.slice(0, 3).map(a => (
              <button key={a.id} type="button" className={`hypothesis-row ${a.priority}`} onClick={() => { setSelectedAnalysisId(a.id); setActiveScreen('ai') }}>
                <div className="hyp-head">
                  <span className={`priority-badge ${a.priority}`}>{a.priority === 'critical' ? 'CRÍTICO' : a.priority === 'high' ? 'ALTO' : a.priority === 'moderate' ? 'MÉDIO' : 'BAIXO'}</span>
                  <span className="hyp-conf">{a.confidence}% conf.</span>
                </div>
                <b className="hyp-title">{a.title}</b>
                <span className="hyp-action">{a.recommendation.substring(0, 90)}...</span>
              </button>
            ))}
        </div>

        <div className="panel">
          <div className="panel-hd"><AlertTriangle size={14} /><h3>Próximas previsões</h3><button type="button" onClick={() => setActiveScreen('predictive')}>Timeline <ChevronRight size={13} /></button></div>
          {predictiveTimeline.slice(0, 3).map(p => (
            <div key={p.cyclesAhead} className="pred-row">
              <div className="pred-eta">+{p.cyclesAhead}</div>
              <div className="pred-body">
                <b>{p.title}</b>
                <span>{p.justification.substring(0, 80)}...</span>
              </div>
              <div className={`pred-prob ${p.probability > 70 ? 'red' : p.probability > 45 ? 'amber' : 'green'}`}>{p.probability}%</div>
            </div>
          ))}
        </div>
      </div>

      <div className="panel dashboard-copilot">
        <div className="copilot-context">
          <MessageSquare size={19} />
          <div>
            <span>Copiloto da missão</span>
            <b>{isAiTyping ? 'Analisando telemetria e memória operacional...' : aiLog[0]?.split('\n')[0] || 'Pronto para consulta operacional.'}</b>
          </div>
        </div>
        <div className="dashboard-chat-input">
          <input
            value={question}
            onChange={event => setQuestion(event.target.value)}
            onKeyDown={event => event.key === 'Enter' && !isAiTyping && askAi()}
            placeholder={`Pergunte sobre a missão ${mission.id}, riscos, sistemas ou próximos ciclos`}
            disabled={isAiTyping}
          />
          <button type="button" className="btn-primary" onClick={() => askAi()} disabled={isAiTyping}>Analisar</button>
        </div>
      </div>

      <div className="panel telemetry-bridge">
        <div>
          <div className="panel-hd compact"><Radio size={14} /><h3>Ponte de telemetria operacional</h3></div>
          <p>Use simulação para demonstração ou conecte um endpoint JSON real da missão. Campos aceitos: temp, energy, comm, oxygen, stability, solar e consumption.</p>
        </div>
        <div className="telemetry-controls">
          <input
            value={telemetryEndpoint}
            onChange={(event) => setTelemetryEndpoint(event.target.value)}
            placeholder="https://sua-api/telemetry/latest.json"
            aria-label="Endpoint de telemetria externa"
          />
          <button type="button" className="btn-primary" onClick={syncExternalTelemetry}>Sincronizar</button>
        </div>
        <div className="telemetry-status">
          <span>Modo: <b>{telemetryMode === 'external' ? 'Telemetria externa' : 'Simulação operacional'}</b></span>
          <span>Última leitura: <b>{lastSync}</b></span>
          <span>Defasagem: <b className={dataDelayMinutes >= 1 ? 'amber' : 'green'}>{dataDelayLabel}</b></span>
        </div>
      </div>

      {/* Recent events */}
      <div className="panel">
        <div className="panel-hd"><Clock3 size={14} /><h3>Eventos recentes da missão</h3><button type="button" onClick={() => setActiveScreen('timeline')}>Timeline completa <ChevronRight size={13} /></button></div>
        <div className="event-feed">
          {events.slice(0, 6).map(e => (
            <button key={e.id} type="button" className={`event-row ${e.risk}`} onClick={() => { setSelectedEventId(e.id); setActiveScreen('timeline') }}>
              <span className={`pill ${e.category}`}>{categoryLabels[e.category]}</span>
              <b>{e.description}</b>
              <span className="event-module">{e.module} · Ciclo {e.cycle}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )

  // ─── Render: AI Decision Center ─────────────────────────────────────────────

  const renderAI = () => (
    <div className="screen-stack">
      <div className="ai-command-bar">
        <div>
          <div className="screen-eyebrow">Copiloto Operacional</div>
          <h2 className="screen-title">Centro de Decisão da IA</h2>
          <p className="screen-sub">Hipóteses ativas, análises estruturadas e recomendações priorizadas baseadas em telemetria e memória operacional.</p>
        </div>
        <div className="ai-status-badge">
          <span className={`live-dot${current.status === 'critical' ? ' red' : current.status === 'attention' ? ' amber' : ''}`} />
          <span>{aiAnalyses.length} hipótese(s) ativa(s)</span>
        </div>
      </div>

      {pendingIntervention && (
        <div className="panel ai-approval-bar">
          <div>
            <span className="priority-badge high">DECISÃO HUMANA NECESSÁRIA</span>
            <h3>{pendingIntervention.title}</h3>
            <p>{pendingIntervention.action}</p>
          </div>
          <div className="ai-approval-actions">
            <span>{pendingIntervention.confidence}% confiança</span>
            <button type="button" className="btn-primary" onClick={() => decideIntervention(true)}><Check size={15} /> Autorizar</button>
            <button type="button" className="btn-ghost" onClick={() => decideIntervention(false)}><X size={15} /> Negar</button>
          </div>
        </div>
      )}

      {interventionLog.length > 0 && (
        <div className="decision-audit">
          <span>Decisões recentes</span>
          {interventionLog.slice(0, 4).map(item => (
            <div key={item.id} className={item.status}>
              {item.status === 'approved' ? <Check size={12} /> : <X size={12} />}
              <b>{item.title}</b>
              <small>Ciclo {item.cycle} · {item.status === 'approved' ? 'autorizada' : 'negada'} pelo operador</small>
            </div>
          ))}
        </div>
      )}

      <div className="ai-layout">
        {/* Left: hypothesis list */}
        <div className="panel ai-hyp-list">
          <div className="panel-hd"><BrainCircuit size={14} /><h3>Hipóteses ativas</h3></div>
          {aiAnalyses.length === 0
            ? <p className="empty-state">Missão nominal. Sem hipóteses críticas.</p>
            : aiAnalyses.map(a => (
              <button key={a.id} type="button"
                className={`hyp-item ${a.priority} ${selectedAnalysis?.id === a.id ? 'selected' : ''}`}
                onClick={() => setSelectedAnalysisId(a.id)}>
                <span className={`priority-badge ${a.priority}`}>{a.priority === 'critical' ? 'CRÍTICO' : a.priority === 'high' ? 'ALTO' : a.priority === 'moderate' ? 'MÉDIO' : 'BAIXO'}</span>
                <b>{a.title}</b>
                <div className="hyp-meta">
                  <span>{a.timeWindow}</span>
                  <span>{a.confidence}% conf.</span>
                </div>
              </button>
            ))}
        </div>

        {/* Center: full analysis */}
        <div className="panel ai-analysis-full">
          {selectedAnalysis ? (
            <div className="analysis-detail">
              <div className="analysis-header">
                <span className={`priority-badge lg ${selectedAnalysis.priority}`}>
                  {selectedAnalysis.priority === 'critical' ? 'PRIORIDADE CRÍTICA' : selectedAnalysis.priority === 'high' ? 'PRIORIDADE ALTA' : selectedAnalysis.priority === 'moderate' ? 'PRIORIDADE MÉDIA' : 'BAIXA PRIORIDADE'}
                </span>
                <h3>{selectedAnalysis.title}</h3>
                <div className="analysis-conf">
                  <strong>{selectedAnalysis.confidence}%</strong>
                  <span>confiança da análise</span>
                </div>
              </div>

              <div className="analysis-grid">
                <div className="analysis-field">
                  <label>O QUE FOI OBSERVADO</label>
                  <p>{selectedAnalysis.observed}</p>
                </div>
                <div className="analysis-field">
                  <label>CAUSA PROVÁVEL</label>
                  <p>{selectedAnalysis.cause}</p>
                </div>
                <div className="analysis-field">
                  <label>JANELA TEMPORAL</label>
                  <p className="field-highlight">{selectedAnalysis.timeWindow}</p>
                </div>
                <div className="analysis-field">
                  <label>SISTEMAS AFETADOS</label>
                  <div className="tag-list">{selectedAnalysis.systemsAffected.map(s => <span key={s} className="tag">{s}</span>)}</div>
                </div>
                <div className="analysis-field wide">
                  <label>DADOS UTILIZADOS</label>
                  <div className="data-used-list">{selectedAnalysis.dataUsed.map(d => <span key={d} className="data-item">{d}</span>)}</div>
                </div>
                <div className="analysis-field wide">
                  <label>CONSEQUÊNCIAS PREVISTAS</label>
                  <p>{selectedAnalysis.consequences}</p>
                </div>
                <div className="analysis-field wide highlight-green">
                  <label>AÇÃO RECOMENDADA</label>
                  <p>{selectedAnalysis.recommendation}</p>
                </div>
                <div className="analysis-field wide highlight-red">
                  <label>SE NENHUMA AÇÃO FOR TOMADA</label>
                  <p>{selectedAnalysis.ifNoAction}</p>
                </div>
                <div className="analysis-field">
                  <label>REDUÇÃO DE RISCO ESTIMADA</label>
                  <p className="field-highlight green">-{selectedAnalysis.riskReduction} pontos de risco</p>
                </div>
                <div className="analysis-field">
                  <label>HISTÓRICO CORRELACIONADO</label>
                  <p>{selectedAnalysis.relatedHistory}</p>
                </div>
                <div className="analysis-field wide">
                  <label>RACIOCÍNIO DA IA</label>
                  <p className="reasoning">{selectedAnalysis.reasoning}</p>
                </div>
              </div>
            </div>
          ) : (
            <p className="empty-state">Selecione uma hipótese para ver a análise completa.</p>
          )}
        </div>

        {/* Right: chat */}
        <div className="panel ai-chat-panel">
          <div className="panel-hd"><Sparkles size={14} /><h3>Consulta ao copiloto</h3></div>
          <div className="chat-log" ref={chatLogRef}>
            {isAiTyping && (
              <div className="ai-typing">
                <span>ARGUS AI</span>
                <div className="ai-typing-dot" /><div className="ai-typing-dot" /><div className="ai-typing-dot" />
              </div>
            )}
            {aiLog.map((item, i) => (
              <div key={i} className={`chat-msg ${item.startsWith('▸') ? 'operator' : 'ai'}`}>
                <p>{item}</p>
              </div>
            ))}
          </div>
          <div className="chat-input">
            <input
              value={question}
              onChange={e => setQuestion(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !isAiTyping && askAi()}
              placeholder="Consulte o copiloto operacional..."
              disabled={isAiTyping}
              aria-label="Consulta ao copiloto"
            />
            <button type="button" onClick={() => askAi()} disabled={isAiTyping}>{isAiTyping ? '...' : 'Analisar'}</button>
          </div>
          <div className="quick-prompts">
            {[
              'Analise o estado crítico atual',
              'Qual o risco energético?',
              'Diagnóstico completo de comunicação',
              'Qual ação tomar agora?',
            ].map(p => (
              <button key={p} type="button" className="quick-btn" onClick={() => askAi(p)} disabled={isAiTyping}>{p}</button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )

  // ─── Render: Timeline ───────────────────────────────────────────────────────

  const renderTimeline = () => (
    <div className="screen-stack">
      <div className="screen-header-row">
        <div>
          <div className="screen-eyebrow">Memória Operacional</div>
          <h2 className="screen-title">Timeline da Missão</h2>
          <p className="screen-sub">{events.length} eventos registrados. Cada registro mostra o que aconteceu, quando, qual módulo, qual ação foi tomada e qual foi o resultado.</p>
        </div>
        <div className="timeline-stats">
          <div className="tl-stat"><strong className="red">{events.filter(e => e.risk === 'critical').length}</strong><span>Críticos</span></div>
          <div className="tl-stat"><strong className="amber">{events.filter(e => e.risk === 'attention').length}</strong><span>Atenção</span></div>
          <div className="tl-stat"><strong className="cyan">{events.filter(e => e.category === 'ai').length}</strong><span>IA</span></div>
        </div>
      </div>

      <div className="timeline-layout">
        <div className="panel timeline-filters">
          <h4>Filtrar</h4>
          <label>Categoria</label>
          <select value={eventCategory} onChange={e => setEventCategory(e.target.value as EventCategory | 'all')} aria-label="Filtro categoria">
            <option value="all">Todos</option>
            {(Object.keys(categoryLabels) as EventCategory[]).map(k => <option key={k} value={k}>{categoryLabels[k]}</option>)}
          </select>
          <label>Buscar</label>
          <input value={eventSearch} onChange={e => setEventSearch(e.target.value)} placeholder="Módulo, descrição..." aria-label="Busca" />
          <div className="filter-count">{filteredEvents.length} resultado(s)</div>
        </div>

        <div className="panel timeline-feed">
          {filteredEvents.map((e, idx) => (
            <button key={e.id} type="button"
              className={`timeline-event ${e.risk} ${e.id === selectedEventId ? 'selected' : ''}`}
              onClick={() => setSelectedEventId(e.id)}>
              <div className="tl-event-head">
                <span className={`pill ${e.category}`}>{categoryLabels[e.category]}</span>
                <span className="tl-time">Ciclo {e.cycle} · {e.time}</span>
                {idx === 0 && <span className="tl-latest">mais recente</span>}
              </div>
              <b className="tl-desc">{e.description}</b>
              <span className="tl-module">{e.module}</span>
            </button>
          ))}
        </div>

        <div className="panel timeline-detail">
          {selectedEvent && (
            <>
              <div className={`event-detail-header ${selectedEvent.risk}`}>
                <span className={`pill ${selectedEvent.category}`}>{categoryLabels[selectedEvent.category]}</span>
                <h3>{selectedEvent.description}</h3>
                <div className="event-meta">
                  <span>{selectedEvent.module}</span>
                  <span>Ciclo {selectedEvent.cycle}</span>
                  <span>{selectedEvent.time}</span>
                </div>
              </div>
              <dl className="event-dl">
                <dt>O que aconteceu</dt>
                <dd>{selectedEvent.description}</dd>
                <dt>Causa identificada</dt>
                <dd>{selectedEvent.cause}</dd>
                <dt>Ação tomada</dt>
                <dd>{selectedEvent.action}</dd>
                <dt>Resultado</dt>
                <dd>{selectedEvent.result}</dd>
                <dt>Impacto operacional</dt>
                <dd>{selectedEvent.impact}</dd>
                <dt>Sistemas relacionados</dt>
                <dd>{selectedEvent.related.join(' · ')}</dd>
              </dl>
            </>
          )}
        </div>
      </div>
    </div>
  )

  // ─── Render: Predictive Timeline ────────────────────────────────────────────

  const renderPredictive = () => (
    <div className="screen-stack">
      <div className="screen-header-row">
        <div>
          <div className="screen-eyebrow">Inteligência Preditiva</div>
          <h2 className="screen-title">Timeline Preditiva</h2>
          <p className="screen-sub">O que pode acontecer nos próximos ciclos. Cada previsão tem probabilidade, justificativa da IA e ação preventiva recomendada.</p>
        </div>
      </div>

      <div className="predictive-chain">
        {predictiveTimeline.map(p => (
          <div key={p.cyclesAhead} className={`predictive-node ${p.probability > 70 ? 'critical' : p.probability > 45 ? 'attention' : 'stable'}`}>
            <div className="pred-node-head">
              <div className="pred-cycle-badge">+{p.cyclesAhead} {p.cyclesAhead === 1 ? 'ciclo' : 'ciclos'}</div>
              <div className={`pred-prob-big ${p.probability > 70 ? 'red' : p.probability > 45 ? 'amber' : 'green'}`}>
                {p.probability}%
              </div>
            </div>
            <h3 className="pred-title">{p.title}</h3>
            <div className="pred-bar-wrap">
              <div className="pred-bar" style={{ width: `${p.probability}%`, background: p.probability > 70 ? 'var(--red)' : p.probability > 45 ? 'var(--amber)' : 'var(--green)' }} />
            </div>
            <p className="pred-just">{p.justification}</p>
            <div className="pred-systems">
              {p.systems.map(s => <span key={s} className="tag">{s}</span>)}
            </div>
            <div className="pred-action">
              <b>Ação preventiva:</b> {p.action}
            </div>
            <div className="pred-conf">Confiança da IA: {p.confidence}%</div>
          </div>
        ))}
      </div>

      <div className="panel predictive-context">
        <div className="panel-hd"><BrainCircuit size={14} /><h3>Base das previsões</h3></div>
        <div className="pred-context-grid">
          <div className="pred-ctx-item">
            <label>Tendência energética</label>
            <div className="trend-val">
              {previous.energy - current.energy > 2 ? <TrendingDown size={14} className="red" /> : <TrendingUp size={14} className="green" />}
              <span>{previous.energy > current.energy ? `-${previous.energy - current.energy}%` : `+${current.energy - previous.energy}%`} / ciclo</span>
            </div>
          </div>
          <div className="pred-ctx-item">
            <label>Tendência térmica</label>
            <div className="trend-val">
              {current.temp > previous.temp ? <TrendingUp size={14} className="red" /> : <TrendingDown size={14} className="green" />}
              <span>{current.temp > previous.temp ? `+${current.temp - previous.temp}°C` : `-${previous.temp - current.temp}°C`} / ciclo</span>
            </div>
          </div>
          <div className="pred-ctx-item">
            <label>Tendência comunicação</label>
            <div className="trend-val">
              {previous.comm - current.comm > 2 ? <TrendingDown size={14} className="red" /> : <TrendingUp size={14} className="green" />}
              <span>{previous.comm > current.comm ? `-${previous.comm - current.comm}%` : `+${current.comm - previous.comm}%`} / ciclo</span>
            </div>
          </div>
          <div className="pred-ctx-item">
            <label>Risco acumulado</label>
            <div className="trend-val">
              <strong className={current.risk > 68 ? 'red' : current.risk > 38 ? 'amber' : 'green'}>{current.risk}%</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  // ─── Render: Failure Predictions ────────────────────────────────────────────

  const renderPredictions = () => {
    const predictions = [
      {
        title: 'Perda parcial de comunicação orbital',
        probability: clamp(28 + Math.max(0, previous.comm - current.comm) * 8 + (current.comm < 70 ? 32 : 0), 8, 96),
        confidence: clamp(72 + events.filter(e => e.category === 'communication').length * 4, 55, 96),
        eta: '1–3 ciclos',
        cause: 'Desalinhamento de antena por instabilidade de atitude e possível atenuação do sinal.',
        impact: 'Latência crítica. Impossibilidade de comandos remotos em tempo real.',
        systems: ['Deep Space Link', 'Telemetria', 'Comando Remoto'],
        actions: ['Ativar canal redundante', 'Comprimir pacotes de dados', 'Executar microcorreção de atitude'],
        priority: current.comm < 65 ? 'high' : 'moderate',
      },
      {
        title: 'Degradação energética crítica',
        probability: clamp(32 + Math.max(0, previous.energy - current.energy) * 9 + (current.energy < 45 ? 30 : 0), 10, 97),
        confidence: clamp(68 + current.alerts * 5, 50, 94),
        eta: '2–5 ciclos',
        cause: `Consumo (${current.consumption} kW) excede geração solar (${current.solar} kW). Déficit: ${Math.max(0, current.consumption - current.solar)} kW.`,
        impact: 'Reduz autonomia, redundância e capacidade de resposta a emergências.',
        systems: ['Power Core', 'Painéis Solares', 'Suporte à Vida'],
        actions: ['Cortar cargas não-essenciais', 'Reorientar painéis solares', 'Priorizar sistemas vitais'],
        priority: current.energy < 45 ? 'high' : 'moderate',
      },
      {
        title: 'Superaquecimento da cápsula',
        probability: clamp(24 + Math.max(0, current.temp - previous.temp) * 9 + (current.temp > 60 ? 34 : 0), 6, 94),
        confidence: clamp(70 + Math.max(0, current.temp - 55), 48, 95),
        eta: '2–4 ciclos',
        cause: `Temperatura atual: ${current.temp}°C. Consumo ${current.consumption} kW gera calor residual.`,
        impact: 'Degrada computador de bordo e bateria. Risco ao suporte à vida acima de 85°C.',
        systems: ['Controle Térmico', 'Computador de Bordo', 'Bateria'],
        actions: ['Reduzir carga computacional', 'Ativar dissipação preventiva', 'Reorientar para minimizar insolação'],
        priority: current.temp > 68 ? 'high' : 'low',
      },
      {
        title: 'Perda de estabilidade orbital',
        probability: clamp(26 + Math.max(0, previous.stability - current.stability) * 8 + (current.stability < 72 ? 28 : 0), 8, 92),
        confidence: clamp(66 + current.alerts * 4, 46, 91),
        eta: '1–2 ciclos',
        cause: 'Variações gravitacionais e assimetria de massa por consumo de propelente.',
        impact: 'Afeta captação solar, comunicação e controle térmico simultaneamente.',
        systems: ['Guidance System', 'Controle de Atitude', 'Deep Space Link'],
        actions: ['Microcorreção de atitude', 'Reduzir manobras não-essenciais', 'Monitorar propelente'],
        priority: current.stability < 65 ? 'high' : 'low',
      },
    ]

    return (
      <div className="screen-stack">
        <div className="screen-header-row">
          <div>
            <div className="screen-eyebrow">Análise Preditiva</div>
            <h2 className="screen-title">Previsão de Falhas</h2>
            <p className="screen-sub">Riscos identificados com probabilidade, causa, sistemas afetados, tempo estimado e ações preventivas.</p>
          </div>
        </div>
        <div className="predictions-grid">
          {predictions.map(p => (
            <div key={p.title} className={`pred-card panel ${p.priority}`}>
              <div className="pred-card-head">
                <span className={`priority-badge ${p.priority}`}>{p.priority === 'high' ? 'ALTO' : p.priority === 'moderate' ? 'MÉDIO' : 'BAIXO'}</span>
                <div className={`pred-pct ${p.probability > 70 ? 'red' : p.probability > 45 ? 'amber' : 'green'}`}>{p.probability}%</div>
              </div>
              <h3>{p.title}</h3>
              <div className="pred-bar-wrap sm">
                <div className="pred-bar" style={{ width: `${p.probability}%`, background: p.probability > 70 ? 'var(--red)' : p.probability > 45 ? 'var(--amber)' : 'var(--green)' }} />
              </div>
              <dl className="pred-dl">
                <dt>Tempo estimado</dt><dd className="field-highlight">{p.eta}</dd>
                <dt>Causa provável</dt><dd>{p.cause}</dd>
                <dt>Impacto esperado</dt><dd>{p.impact}</dd>
                <dt>Sistemas afetados</dt><dd>{p.systems.join(' · ')}</dd>
                <dt>Ações preventivas</dt>
                <dd>
                  <ul className="action-list">{p.actions.map(a => <li key={a}>{a}</li>)}</ul>
                </dd>
                <dt>Confiança da IA</dt><dd>{p.confidence}%</dd>
              </dl>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // ─── Render: Cascade ────────────────────────────────────────────────────────

  const renderCascade = () => {
    const chain = [
      { label: 'Redução da geração solar', value: `${current.solar} kW`, active: current.solar < 30, origin: true },
      { label: 'Queda energética', value: `${current.energy}%`, active: current.energy < 55 },
      { label: 'Limitação do controle térmico', value: `${current.consumption} kW demanda`, active: current.consumption > 45 },
      { label: 'Elevação de temperatura', value: `${current.temp}°C`, active: current.temp > 60 },
      { label: 'Risco ao suporte à vida', value: `O₂ ${current.oxygen}%`, active: current.oxygen < 92 },
      { label: 'Degradação de comunicação', value: `${current.comm}%`, active: current.comm < 75 },
      { label: 'Instabilidade de atitude', value: `${current.stability}%`, active: current.stability < 80 },
      { label: 'Ativação de contingência', value: `Risco ${current.risk}%`, active: current.risk > 55, final: true },
    ]
    const activeCount = chain.filter(n => n.active).length

    return (
      <div className="screen-stack">
        <div className="screen-header-row">
          <div>
            <div className="screen-eyebrow">Análise de Dependências</div>
            <h2 className="screen-title">Radar de Falhas em Cascata</h2>
            <p className="screen-sub">Cadeia causal completa mostrando como cada falha propaga e afeta os sistemas seguintes. {activeCount} de {chain.length} nós ativos.</p>
          </div>
        </div>

        <div className="cascade-layout">
          <div className="panel cascade-chain-panel">
            {chain.map((node, i) => (
              <div key={node.label}>
                <div className={`cascade-node ${node.active ? 'active' : ''} ${node.origin ? 'origin' : ''} ${node.final ? 'final' : ''}`}>
                  <div className="cascade-node-left">
                    <div className={`cascade-dot ${node.active ? 'on' : 'off'}`} />
                    <div className="cascade-node-info">
                      <b>{node.label}</b>
                      <span>{node.value}</span>
                    </div>
                  </div>
                  <div className={`cascade-status ${node.active ? (node.final ? 'red' : 'amber') : 'green'}`}>
                    {node.active ? (node.final ? 'ATIVO' : 'DEGRADADO') : 'NOMINAL'}
                  </div>
                </div>
                {i < chain.length - 1 && (
                  <div className={`cascade-arrow ${node.active && chain[i + 1].active ? 'active' : ''}`}>↓</div>
                )}
              </div>
            ))}
          </div>

          <div className="cascade-right">
            <div className="panel cascade-summary">
              <div className="panel-hd"><Network size={14} /><h3>Resumo da cascata</h3></div>
              <div className="cascade-metrics">
                <div className="c-metric"><strong className={activeCount > 4 ? 'red' : activeCount > 2 ? 'amber' : 'green'}>{activeCount}</strong><span>nós ativos</span></div>
                <div className="c-metric"><strong className="cyan">{chain.length - activeCount}</strong><span>nós nominais</span></div>
                <div className="c-metric"><strong className={current.risk > 68 ? 'red' : current.risk > 38 ? 'amber' : 'green'}>{current.risk}%</strong><span>risco total</span></div>
              </div>
              <p className="cascade-analysis">
                {activeCount >= 5 ? 'CASCATA CRÍTICA: Múltiplos sistemas comprometidos. Falha em cadeia em andamento. Ação imediata necessária.'
                  : activeCount >= 3 ? 'CASCATA MODERADA: Propagação identificada. Intervenção recomendada para prevenir escalada.'
                  : activeCount >= 1 ? 'CASCATA INICIAL: Falha localizada. Contenção possível antes da propagação.'
                  : 'CADEIA NOMINAL: Todos os sistemas dentro dos parâmetros operacionais.'}
              </p>
            </div>

            <div className="panel cascade-deps">
              <div className="panel-hd"><h3>Dependências críticas</h3></div>
              {[
                { from: 'Painéis Solares', to: 'Power Core', strength: current.solar < 30 ? 'high' : 'low' },
                { from: 'Power Core', to: 'Controle Térmico', strength: current.energy < 45 ? 'high' : 'moderate' },
                { from: 'Controle Térmico', to: 'Suporte à Vida', strength: current.temp > 68 ? 'high' : 'low' },
                { from: 'Guidance', to: 'Deep Space Link', strength: current.stability < 75 ? 'high' : 'low' },
                { from: 'Deep Space Link', to: 'Comando Remoto', strength: current.comm < 65 ? 'high' : 'low' },
              ].map(d => (
                <div key={d.from} className="dep-row">
                  <span className="dep-from">{d.from}</span>
                  <span className={`dep-arrow ${d.strength === 'high' ? 'red' : d.strength === 'moderate' ? 'amber' : 'green'}`}>→</span>
                  <span className="dep-to">{d.to}</span>
                  <span className={`dep-strength ${d.strength}`}>{d.strength === 'high' ? 'CRÍTICA' : d.strength === 'moderate' ? 'MÉDIA' : 'BAIXA'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ─── Render: Systems ────────────────────────────────────────────────────────

  const renderSystems = () => {
    const modules = [
      { name: 'Painéis Solares', value: clamp(current.solar * 1.6, 10, 100), icon: <Zap size={16} />, incidents: events.filter(e => e.category === 'energy').length, trend: current.solar > previous.solar ? 'up' : 'down' },
      { name: 'Controle Térmico', value: clamp(100 - Math.max(0, current.temp - 42) * 2, 0, 100), icon: <Thermometer size={16} />, incidents: events.filter(e => e.category === 'thermal').length, trend: current.temp < previous.temp ? 'up' : 'down' },
      { name: 'Computador de Bordo', value: clamp(96 - current.alerts * 8, 30, 99), icon: <Cpu size={16} />, incidents: events.filter(e => e.category === 'failure').length, trend: current.alerts <= previous.alerts ? 'up' : 'down' },
      { name: 'Comunicação Orbital', value: current.comm, icon: <Radio size={16} />, incidents: events.filter(e => e.category === 'communication').length, trend: current.comm > previous.comm ? 'up' : 'down' },
      { name: 'Suporte à Vida', value: current.oxygen, icon: <ShieldCheck size={16} />, incidents: events.filter(e => e.module.includes('Life')).length, trend: current.oxygen >= previous.oxygen ? 'up' : 'down' },
      { name: 'Controle de Atitude', value: clamp((current.stability + current.comm) / 2, 0, 100), icon: <Orbit size={16} />, incidents: events.filter(e => e.module.includes('Guidance')).length, trend: current.stability > previous.stability ? 'up' : 'down' },
      { name: 'Sensores Orbitais', value: clamp(94 - current.alerts * 6, 30, 99), icon: <Activity size={16} />, incidents: events.filter(e => e.category === 'alert').length, trend: current.alerts <= previous.alerts ? 'up' : 'down' },
      { name: 'Estabilidade Estrutural', value: current.stability, icon: <ShieldCheck size={16} />, incidents: events.filter(e => e.module.includes('Structural')).length, trend: current.stability > previous.stability ? 'up' : 'down' },
    ]

    return (
      <div className="screen-stack">
        <div className="screen-header-row">
          <div>
            <div className="screen-eyebrow">Integridade da Nave</div>
            <h2 className="screen-title">Saúde dos Sistemas</h2>
            <p className="screen-sub">8 módulos monitorados com saúde, tendência, incidentes e histórico. {modules.filter(m => m.value < 70).length} módulo(s) requerem atenção.</p>
          </div>
        </div>
        <div className="systems-grid">
          {modules.map(m => (
            <div key={m.name} className={`system-card panel ${m.value < 50 ? 'critical' : m.value < 70 ? 'attention' : 'stable'}`}>
              <div className="sys-head">
                <div className="sys-icon">{m.icon}</div>
                <div className="sys-name">{m.name}</div>
                <div className={`sys-trend ${m.trend === 'up' ? 'green' : 'red'}`}>
                  {m.trend === 'up' ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                </div>
              </div>
              <div className="sys-value-row">
                <strong className={m.value < 50 ? 'red' : m.value < 70 ? 'amber' : 'green'}>{Math.round(m.value)}%</strong>
                <span>{m.incidents > 0 ? `${m.incidents} incidente(s)` : 'sem incidentes'}</span>
              </div>
              <div className="progress-bar">
                <i className={m.value < 50 ? 'danger' : m.value < 70 ? 'warn' : ''} style={{ width: `${clamp(m.value, 0, 100)}%` }} />
              </div>
              <div className="sys-status">
                {m.value > 85 ? 'Nominal' : m.value > 70 ? 'Operacional' : m.value > 50 ? 'Degradado' : 'Crítico'}
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // ─── Render: Energy ─────────────────────────────────────────────────────────

  const renderEnergy = () => (
    <div className="screen-stack">
      <div className="screen-header-row">
        <div>
          <div className="screen-eyebrow">Sustentabilidade da Missão</div>
          <h2 className="screen-title">Energia e Autonomia</h2>
          <p className="screen-sub">Bateria {current.energy}% · Solar {current.solar} kW · Consumo {current.consumption} kW · Autonomia {autonomy.toFixed(1)}h</p>
        </div>
      </div>
      <div className="energy-dashboard">
        <div className="energy-kpis">
          {[
            { label: 'Bateria', value: `${current.energy}%`, tone: current.energy < 35 ? 'critical' : current.energy < 55 ? 'attention' : 'stable', sub: 'Estado atual' },
            { label: 'Geração Solar', value: `${current.solar} kW`, tone: current.solar < 25 ? 'attention' : 'stable', sub: 'Potência captada' },
            { label: 'Consumo', value: `${current.consumption} kW`, tone: current.consumption > current.solar ? 'attention' : 'stable', sub: 'Demanda total' },
            { label: 'Autonomia', value: `${autonomy.toFixed(1)}h`, tone: autonomy < 4 ? 'critical' : autonomy < 8 ? 'attention' : 'stable', sub: 'Horas restantes' },
          ].map(k => (
            <div key={k.label} className={`tele-card panel ${k.tone}`}>
              <div className="tele-top"><Zap size={16} /><span>{k.label}</span></div>
              <strong className="tele-value">{k.value}</strong>
              <span className="tele-hint">{k.sub}</span>
            </div>
          ))}
        </div>

        <div className="panel energy-chart-panel">
          <div className="panel-hd"><h3>Histórico de energia (últimos {Math.min(history.length, 30)} ciclos)</h3></div>
          <div className="energy-chart">
            {history.slice(-30).map((c, i) => (
              <div key={i} className="energy-bar-group">
                <div className="energy-bar battery" style={{ height: `${c.energy}%`, background: c.energy < 35 ? 'var(--red)' : c.energy < 55 ? 'var(--amber)' : 'var(--green)' }} title={`Ciclo ${c.cycle}: ${c.energy}%`} />
                <div className="energy-bar solar" style={{ height: `${clamp(c.solar * 1.6, 0, 100)}%` }} title={`Solar: ${c.solar} kW`} />
              </div>
            ))}
          </div>
          <div className="energy-legend">
            <span><i style={{ background: 'var(--green)' }} />Bateria</span>
            <span><i style={{ background: 'var(--cyan)' }} />Solar</span>
          </div>
        </div>

        <div className="panel energy-analysis">
          <div className="panel-hd"><BrainCircuit size={14} /><h3>Análise da IA</h3></div>
          <p>{current.energy < 40
            ? `CRÍTICO: Bateria em ${current.energy}%. Autonomia ${autonomy.toFixed(1)}h. Cortar cargas não-essenciais imediatamente. Prioridade: suporte à vida e comunicação mínima.`
            : current.energy < 60
            ? `ATENÇÃO: Déficit energético de ${Math.max(0, current.consumption - current.solar)} kW. Reduzir consumo em 20-25% para preservar margem operacional.`
            : `Energia nominal. Geração solar (${current.solar} kW) ${current.solar >= current.consumption ? 'excede' : 'próxima de'} demanda (${current.consumption} kW). Autonomia confortável.`}</p>
        </div>
      </div>
    </div>
  )

  // ─── Render: Simulation ─────────────────────────────────────────────────────

  const renderSimulation = () => (
    <div className="screen-stack">
      <div className="screen-header-row">
        <div>
          <div className="screen-eyebrow">Análise de Decisão</div>
          <h2 className="screen-title">Simulação de Cenários</h2>
          <p className="screen-sub">Teste combinações de falhas críticas e veja como a IA recalcula risco, sucesso e recomendações para a missão.</p>
        </div>
      </div>
      <div className="sim-layout">
        <div className="panel sim-builder">
          <div className="panel-hd"><Gauge size={14} /><h3>Selecionar cenários</h3></div>
          <p className="sim-instruction">Escolha um ou mais cenários de falha para simular:</p>
          {(Object.keys(scenarioLabels) as Scenario[]).map(s => (
            <button key={s} type="button"
              className={`sim-scenario ${selectedScenarios.includes(s) ? 'selected' : ''}`}
              onClick={() => setSelectedScenarios(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s])}>
              <div className={`sim-check ${selectedScenarios.includes(s) ? 'on' : ''}`} />
              <span>{scenarioLabels[s]}</span>
            </button>
          ))}
          <button type="button" className="btn-primary full"
            disabled={selectedScenarios.length === 0}
            onClick={runScenario}>
            Executar simulação ({selectedScenarios.length} cenário{selectedScenarios.length !== 1 ? 's' : ''})
          </button>
          {selectedScenarios.length > 0 && (
            <button type="button" className="btn-ghost full" onClick={() => setSelectedScenarios([])}>Limpar seleção</button>
          )}
        </div>

        <div className="panel sim-output">
          <div className="panel-hd"><BrainCircuit size={14} /><h3>Resultado da simulação</h3></div>
          {scenarioResult
            ? <pre className="sim-result">{scenarioResult}</pre>
            : <p className="empty-state">Selecione cenários e execute a simulação para ver o impacto na missão.</p>}
        </div>
      </div>
    </div>
  )

  // ─── Render: Replay ─────────────────────────────────────────────────────────

  const renderReplay = () => {
    const replayEvents = events.slice(0, Math.min(events.length, 20))
    const current_replay = replayEvents[replayIndex] ?? replayEvents[0]
    return (
      <div className="screen-stack">
        <div className="screen-header-row">
          <div>
            <div className="screen-eyebrow">Auditoria Operacional</div>
            <h2 className="screen-title">Replay Operacional</h2>
            <p className="screen-sub">Reproduza os eventos na ordem cronológica para auditoria, treinamento e análise de incidentes.</p>
          </div>
        </div>
        <div className="replay-controls">
          <button type="button" className="btn-primary" onClick={() => { setReplayIndex(0); setReplaying(true) }} disabled={replaying}>
            {replaying ? 'Reproduzindo...' : '▶ Iniciar replay'}
          </button>
          <button type="button" className="btn-ghost" onClick={() => setReplaying(false)} disabled={!replaying}>Pausar</button>
          <button type="button" className="btn-ghost" onClick={() => setReplayIndex(0)}>Reiniciar</button>
          <span className="replay-pos">Evento {replayIndex + 1} / {replayEvents.length}</span>
        </div>
        <div className="replay-track">
          {replayEvents.map((_, i) => (
            <button key={i} type="button" className={`replay-segment ${i <= replayIndex ? 'played' : ''} ${i === replayIndex ? 'current' : ''}`}
              onClick={() => setReplayIndex(i)} aria-label={`Evento ${i + 1}`} />
          ))}
        </div>
        {current_replay && (
          <div className={`panel replay-card ${current_replay.risk}`}>
            <div className="replay-card-head">
              <span className={`pill ${current_replay.category}`}>{categoryLabels[current_replay.category]}</span>
              <span>Ciclo {current_replay.cycle} · {current_replay.time}</span>
            </div>
            <h3>{current_replay.description}</h3>
            <dl className="event-dl compact">
              <dt>Módulo</dt><dd>{current_replay.module}</dd>
              <dt>Causa</dt><dd>{current_replay.cause}</dd>
              <dt>Ação tomada</dt><dd>{current_replay.action}</dd>
              <dt>Resultado</dt><dd>{current_replay.result}</dd>
              <dt>Impacto</dt><dd>{current_replay.impact}</dd>
            </dl>
          </div>
        )}
      </div>
    )
  }

  // ─── Render: Reports ────────────────────────────────────────────────────────

  const renderReports = () => (
    <div className="screen-stack">
      <div className="screen-header-row">
        <div>
          <div className="screen-eyebrow">Inteligência Consolidada</div>
          <h2 className="screen-title">Relatórios da Missão</h2>
          <p className="screen-sub">Sumários executivos, aprendizados e recomendações para ciclos futuros.</p>
        </div>
      </div>
      <div className="reports-grid">
        {[
          {
            title: 'Sumário Executivo',
            icon: <FileText size={18} />,
            content: `${mission.id} · Ciclo ${current.cycle} · ${statusLabel(current.status)}\n\nSaúde geral: ${Math.round(missionHealth)}% | Risco: ${current.risk}% | Incidentes: ${incidents}\n\nPrincipais riscos: ${aiAnalyses.slice(0, 2).map(a => a.title).join('; ')}\n\nRecomendação prioritária: ${aiAnalyses[0]?.recommendation?.substring(0, 150) ?? 'Missão nominal.'}`,
          },
          {
            title: 'Análise de Incidentes',
            icon: <AlertTriangle size={18} />,
            content: `Total de eventos: ${events.length}\nIncidentes (atenção/crítico): ${incidents}\nEventos de IA: ${events.filter(e => e.category === 'ai').length}\nFalhas energéticas: ${events.filter(e => e.category === 'energy').length}\nEventos térmicos: ${events.filter(e => e.category === 'thermal').length}\nProblemas de comunicação: ${events.filter(e => e.category === 'communication').length}\n\nTendência: ${incidents > 5 ? 'Alta recorrência de incidentes. Revisão sistêmica recomendada.' : 'Volume de incidentes dentro do esperado.'}`,
          },
          {
            title: 'Desempenho Energético',
            icon: <BatteryCharging size={18} />,
            content: `Bateria atual: ${current.energy}%\nGeração solar média: ${Math.round(history.slice(-10).reduce((a, c) => a + c.solar, 0) / Math.min(10, history.length))} kW\nConsumo médio: ${Math.round(history.slice(-10).reduce((a, c) => a + c.consumption, 0) / Math.min(10, history.length))} kW\nAutonomia atual: ${autonomy.toFixed(1)}h\n\n${current.energy < 50 ? 'ATENÇÃO: Margem energética crítica. Otimização urgente necessária.' : 'Perfil energético dentro dos parâmetros operacionais.'}`,
          },
          {
            title: 'Aprendizados e Recomendações',
            icon: <History size={18} />,
            content: `Baseado em ${history.length} ciclos e ${events.length} eventos:\n\n${aiAnalyses.map((a, i) => `${i + 1}. ${a.recommendation}`).join('\n\n') || 'Nenhuma recomendação ativa. Manter monitoramento preditivo.'}\n\nPróxima revisão: ciclo ${current.cycle + 5}`,
          },
        ].map(r => (
          <div key={r.title} className="panel report-card">
            <div className="panel-hd">{r.icon}<h3>{r.title}</h3></div>
            <pre className="report-content">{r.content}</pre>
          </div>
        ))}
      </div>
    </div>
  )

  // ─── Render: Missions ───────────────────────────────────────────────────────

  const renderMissions = () => (
    <div className="screen-stack">
      <div className="screen-header-row">
        <div>
          <div className="screen-eyebrow">Ciclo de Vida Operacional</div>
          <h2 className="screen-title">Missões e Memória Histórica</h2>
          <p className="screen-sub">Encerre a operação atual, configure uma nova missão e preserve resultados para comparação futura.</p>
        </div>
      </div>

      <div className="mission-manager" id="mission-planner">
        <div className="panel active-mission-panel">
          <div className="panel-hd"><Rocket size={14} /><h3>Missão atual</h3></div>
          <div className="active-mission-content">
            <div className="mission-head">
              <h3>{mission.id}</h3>
              <span className={`mission-badge ${mission.status === 'Abortada' ? 'red' : mission.status === 'Concluída' ? 'green' : 'cyan'}`}>{mission.status}</span>
            </div>
            <p>{mission.objective}</p>
            <div className="mission-config-grid">
              <div><span>Duração planejada</span><b>{formatDuration(mission.durationMinutes)}</b></div>
              <div><span>Tempo transcorrido</span><b>{missionClock(elapsedMinutes)}</b></div>
              <div><span>Intervalo do ciclo</span><b>{formatDuration(mission.cycleMinutes)}</b></div>
              <div><span>Defasagem dos dados</span><b className={dataDelayMinutes >= 1 ? 'amber' : 'green'}>{dataDelayLabel}</b></div>
            </div>
            <div className="progress-bar mission-plan-progress"><i style={{ width: `${missionProgress}%` }} /></div>
            <div className="mission-manager-actions">
              <button type="button" className="btn-success" onClick={completeMission} disabled={mission.status !== 'Em curso'}>
                <Check size={15} /> Concluir missão
              </button>
              <button type="button" className="btn-danger" onClick={abortMission} disabled={mission.status !== 'Em curso'}>
                <Home size={15} /> Abortar e retornar à Terra
              </button>
            </div>
          </div>
        </div>

        <div className="panel new-mission-panel">
          <div className="panel-hd"><Plus size={14} /><h3>Planejar nova missão</h3></div>
          <div className="new-mission-form">
            <label>Identificação<input value={newMissionId} onChange={event => setNewMissionId(event.target.value)} placeholder="ORION-1" /></label>
            <label>Objetivo operacional<textarea value={newMissionObjective} onChange={event => setNewMissionObjective(event.target.value)} rows={3} /></label>
            <div className="form-row">
              <label>Duração total (horas)<input type="number" min="1" value={newMissionHours} onChange={event => setNewMissionHours(Number(event.target.value))} /></label>
              <label>Tempo por ciclo (min)<input type="number" min="1" value={newCycleMinutes} onChange={event => setNewCycleMinutes(Number(event.target.value))} /></label>
            </div>
            <div className="mission-scale-preview">
              <Timer size={15} />
              <span>{Math.ceil((newMissionHours * 60) / Math.max(newCycleMinutes, 1))} ciclos planejados · cada atualização representa {formatDuration(newCycleMinutes)} de missão</span>
            </div>
            <button type="button" className="btn-primary full" onClick={startNewMission} disabled={mission.status === 'Em curso'}>
              <Rocket size={15} /> Iniciar nova missão
            </button>
            {mission.status === 'Em curso' && <small>Encerre ou aborte a missão atual antes de iniciar outra.</small>}
          </div>
        </div>
      </div>

      <div className="history-heading" id="mission-history">
        <div><h3>Arquivo de missões</h3><span>{missionArchive.length} operações preservadas localmente</span></div>
      </div>
      <div className="missions-grid">
        {missionArchive.map(record => (
          <div key={`${record.id}-${record.endedAt}`} className={`panel mission-card ${record.status === 'Abortada' ? 'critical' : 'stable'}`}>
            <div className="mission-head">
              <h3>{record.id}</h3>
              <span className={`mission-badge ${record.status === 'Abortada' ? 'red' : 'green'}`}>{record.status}</span>
            </div>
            <p className="mission-objective">{record.objective}</p>
            <div className="mission-stats">
              <span>{record.duration} ciclos</span>
              <span>Risco: {record.risk}%</span>
              <span>Saúde: {record.health}%</span>
              <span>{record.incidents} incidentes</span>
            </div>
            <p className="mission-note">{record.note}</p>
            <span className="mission-ended">Encerrada em {record.endedAt}</span>
          </div>
        ))}
      </div>
    </div>
  )

  // ─── Screen Router ───────────────────────────────────────────────────────────

  const renderSolaraLanding = () => {
    const openArgus = () => {
      setShowSolara(false)
      setSolaraPage('home')
      setLoginError('')
      setLoginPassword('')
    }

    const submitLogin = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      if (loginUser.trim().toUpperCase() === 'ARGUS' && loginPassword === 'argus@2026') {
        openArgus()
        return
      }
      setLoginError('Credenciais invalidas. Verifique seu acesso operacional.')
    }

    const plans = [
      ['ARGUS DEMO', 'Para apresentacoes academicas e validacao conceitual.', 'R$ 0', ['Simulacao operacional', 'Dashboard de missao', 'Timeline inteligente']],
      ['ARGUS PRO', 'Para equipes que precisam de decisao, replay e relatorios.', 'R$ 249', ['Centro de IA completo', 'Previsao de falhas', 'Historico de missoes']],
      ['ARGUS ENTERPRISE', 'Para operacoes criticas com integracao e telemetria real.', 'Sob consulta', ['API de telemetria', 'Planos de contingencia', 'Suporte e customizacao']],
    ]

    return (
      <div className={`solara-page solara-view-${solaraPage}`}>
        <header className="solara-header">
          <button type="button" className="solara-brand" onClick={() => setSolaraPage('home')} aria-label="Voltar para SOLARA">
            <span className="solara-brand-mark"><img src="/brand/solara-logo.png" alt="" /></span>
            <div>
              <h1>SOLARA</h1>
              <span>ARGUS MISSION INTELLIGENCE</span>
            </div>
          </button>
          <div className="solara-header-actions">
            <button type="button" className="solara-login-btn" onClick={() => setSolaraPage('login')}>LOGIN</button>
            <button type="button" className="solara-acquire-btn" onClick={() => setSolaraPage('plans')}>ADQUIRIR SISTEMA</button>
          </div>
        </header>

        {solaraPage === 'home' && (
          <main className="solara-main solara-main-full">
            <section className="solara-hero solara-hero-wide">
              <div className="solara-hero-copy">
                <div className="solara-eyebrow">Plataforma oficial do sistema ARGUS</div>
                <h2 className="gradient-title solara-hero-title">
                  <span>O CENTRO DE DECISÃO PARA</span>
                  <span>MISSÕES ESPACIAIS INTELIGENTES</span>
                </h2>
                <p className="desktop-copy">
                  <span>SOLARA e a camada comercial e institucional do ARGUS: uma plataforma que transforma telemetria,</span>
                  <span>eventos, riscos e memoria operacional em decisoes claras para operadores.</span>
                </p>
                <p className="mobile-copy">
                  <span>SOLARA transforma telemetria em decisões claras.</span>
                </p>
                <div className="solara-hero-actions">
                  <button type="button" className="solara-primary-cta" onClick={() => setSolaraPage('login')}>ACESSAR ARGUS</button>
                  <button type="button" className="solara-secondary-cta" onClick={() => setSolaraPage('plans')}>VER PLANOS</button>
                </div>
              </div>

            </section>

            <section className="solara-marquee" aria-label="Frases sobre o sistema">
              {[0, 1].map(group => (
                <div key={group} className="solara-marquee-track" aria-hidden={group === 1}>
                  {['MONITORAR', 'EXPLICAR', 'PREVER', 'DECIDIR', 'DOCUMENTAR'].map(word => (
                    <span key={`${group}-${word}`} className="solara-marquee-item">
                      {word}
                      <i aria-hidden="true" />
                    </span>
                  ))}
                </div>
              ))}
            </section>

            <section className="solara-statement">
              <div className="solara-eyebrow">Inteligencia operacional ARGUS</div>
              <h2 className="gradient-title solara-section-title">
                <span>ARGUS NÃO É UM PAINEL DE NÚMEROS</span>
                <span>É UMA PLATAFORMA DE APOIO À DECISÃO</span>
              </h2>
              <p className="desktop-copy">
                <span>Cada tela responde uma pergunta operacional com clareza, contexto e rastreabilidade.</span>
                <span>O operador entende o que acontece, por que acontece e qual decisão tomar.</span>
              </p>
              <p className="mobile-copy">
                <span>Clareza operacional para entender, prever e decidir.</span>
              </p>
            </section>

            <section className="solara-feature-grid">
              {[
                ['Centro de Decisao da IA', 'Hipoteses, causas provaveis, impacto esperado e recomendacoes justificadas.'],
                ['Timeline Inteligente', 'Memoria operacional com eventos, acoes tomadas, resultados e rastreabilidade.'],
                ['Previsao de Falhas', 'Analise de tendencia para antecipar degradacao energetica, termica e comunicacao orbital.'],
                ['Simulacao de Cenarios', 'Teste de contingencias antes da decisao: superaquecimento, perda de energia e falha de link.'],
              ].map(([title, text]) => (
                <article key={title} className="solara-feature-card">
                  <span />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </section>
          </main>
        )}

        {solaraPage === 'login' && (
          <main className="solara-auth-main">
            <section className="solara-login-panel">
              <div className="solara-login-copy">
                <span className="solara-eyebrow">Acesso operacional</span>
                <h2 className="gradient-title solara-login-title">ENTRAR NO ARGUS</h2>
                <p>
                  <span>Acesso reservado ao operador autorizado da missao.</span>
                  <span>As credenciais devem ser conhecidas pela equipe de controle.</span>
                </p>
                <div className="solara-access-brief">
                  <div><ShieldCheck size={17} /><span>Autenticacao operacional</span></div>
                  <div><Radio size={17} /><span>Ambiente de missao protegido</span></div>
                  <div><BrainCircuit size={17} /><span>Entrada no ARGUS Decision Core</span></div>
                </div>
              </div>
              <form className="solara-login-form" onSubmit={submitLogin}>
                <label>
                  Login
                  <input value={loginUser} onChange={event => setLoginUser(event.target.value)} placeholder="Digite seu login operacional" autoFocus />
                </label>
                <label>
                  Senha
                  <input type="password" value={loginPassword} onChange={event => setLoginPassword(event.target.value)} placeholder="Digite sua senha" />
                </label>
                {loginError && <div className="solara-login-error">{loginError}</div>}
                <button type="submit" className="solara-primary-cta">Entrar no sistema</button>
                <button type="button" className="solara-secondary-cta" onClick={() => setSolaraPage('home')}>Voltar para SOLARA</button>
              </form>
            </section>
          </main>
        )}

        {solaraPage === 'plans' && (
          <main className="solara-plans-main">
            <section className="solara-plans-hero">
              <span className="solara-eyebrow">Planos SOLARA</span>
              <h2 className="gradient-title solara-plans-title">
                <span>ESCOLHA COMO DESEJA</span>
                <span>OPERAR O ARGUS</span>
              </h2>
              <p>
                <span>Da demonstracao academica ao conceito corporativo, cada plano posiciona o ARGUS</span>
                <span>como plataforma de inteligencia operacional espacial.</span>
              </p>
            </section>
            <section className="solara-plans-grid">
              {plans.map(([name, description, price, items], index) => (
                <article key={name as string} className={`solara-plan-card ${index === 1 ? 'featured' : ''}`}>
                  {index === 1 && <span className="solara-plan-badge">recomendado</span>}
                  <h3>{name}</h3>
                  <p>{description}</p>
                  <strong>{price}</strong>
                  <ul>
                    {(items as string[]).map(item => <li key={item}><Check size={14} />{item}</li>)}
                  </ul>
                  <button type="button" className={index === 1 ? 'solara-primary-cta' : 'solara-secondary-cta'} onClick={() => setSolaraPage('login')}>
                    Comecar com este plano
                  </button>
                </article>
              ))}
            </section>
          </main>
        )}
      </div>
    )
  }

  const renderScreen = () => {
    switch (activeScreen) {
      case 'dashboard':   return renderDashboard()
      case 'telemetryDetail': return renderTelemetryDetail()
      case 'ai':          return renderAI()
      case 'timeline':    return renderTimeline()
      case 'predictive':  return renderPredictive()
      case 'predictions': return renderPredictions()
      case 'cascade':     return renderCascade()
      case 'systems':     return renderSystems()
      case 'energy':      return renderEnergy()
      case 'simulation':  return renderSimulation()
      case 'replay':      return renderReplay()
      case 'reports':     return renderReports()
      case 'missions':    return renderMissions()
      default:            return renderDashboard()
    }
  }

  const currentNav = activeScreen === 'telemetryDetail'
    ? { label: 'Diagnóstico de Telemetria', question: 'Por que este indicador está neste estado?' }
    : navigation.find(n => n.id === activeScreen)

  // ─── Main render ──────────────────────────────────────────────────────────────

  if (showSolara) return renderSolaraLanding()

  return (
    <div className="platform-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-text">
            <h1>ARGUS</h1>
            <span>MISSION INTELLIGENCE</span>
          </div>
        </div>
        <div className="sidebar-tagline">Inteligência preditiva para operações espaciais críticas</div>
        <div className="sidebar-mission">
          <span className={`live-dot${current.status === 'critical' ? ' red' : current.status === 'attention' ? ' amber' : ''}`} />
          <div>
            <div className="mission-id">{mission.id}</div>
            <div className="mission-phase">{missionPhase}</div>
          </div>
        </div>
        <div className="sidebar-footer sidebar-status-overview">
          <div className="sidebar-stats">
            <div className="stat-mini">
              <div className="stat-mini-label">Ciclo</div>
              <div className="stat-mini-value cyan">{current.cycle}</div>
            </div>
            <div className="stat-mini">
              <div className="stat-mini-label">Risco</div>
              <div className={`stat-mini-value ${current.risk > 68 ? 'red' : current.risk > 38 ? 'amber' : 'green'}`}>{current.risk}%</div>
            </div>
            <div className="stat-mini">
              <div className="stat-mini-label">Saúde</div>
              <div className={`stat-mini-value ${missionHealth < 55 ? 'red' : missionHealth < 75 ? 'amber' : 'green'}`}>{Math.round(missionHealth)}%</div>
            </div>
          </div>
        </div>
        <nav className="sidebar-nav">
          {navigation.map(item => (
            <button key={item.id} type="button"
              className={`nav-btn${activeScreen === item.id ? ' active' : ''}`}
              onClick={() => setActiveScreen(item.id)}>
              <span className="nav-btn-icon">{item.icon}</span>
              <span>{item.label}</span>
              {item.id === 'ai' && aiAnalyses.filter(a => a.priority === 'critical').length > 0 && (
                <span className="nav-btn-badge red">{aiAnalyses.filter(a => a.priority === 'critical').length}</span>
              )}
              {item.id === 'timeline' && current.alerts > 0 && (
                <span className="nav-btn-badge">{current.alerts}</span>
              )}
            </button>
          ))}
        </nav>
      </aside>

      <header className="topbar">
        <div className="topbar-left">
          <span className="topbar-screen-title">{currentNav?.label}</span>
          <span className="topbar-screen-subtitle">{currentNav?.question}</span>
        </div>
        <div className="topbar-right">
          <div className={`mission-status-pill${mission.status === 'Abortada' || current.status === 'critical' ? ' critical' : current.status === 'attention' ? ' warning' : ''}`}>
            <span className={`live-dot${current.status === 'critical' ? ' red' : current.status === 'attention' ? ' amber' : ''}`} />
            {mission.status === 'Em curso' ? statusLabel(current.status).toUpperCase() : mission.status.toUpperCase()}
          </div>
          <div className="topbar-separator" />
          <div className="mission-clock">
            <span className="mission-clock-label">T+</span>
            <span className="mission-clock-value">{missionClock(elapsedMinutes)}</span>
          </div>
          <div className={`data-freshness ${dataDelayMinutes >= 1 ? 'delayed' : ''}`}>
            <Radio size={13} />
            <span>{dataDelayLabel}</span>
          </div>
          <div className="topbar-separator" />
          <button type="button" className="topbar-icon-btn" onClick={() => setRunning(v => !v)} title={running ? 'Pausar' : 'Retomar'} disabled={mission.status !== 'Em curso'}>
            {running ? <Activity size={16} /> : <Sparkles size={16} />}
          </button>
          <button
            type="button"
            className="topbar-exit-btn"
            onClick={() => {
              setFloatingChatOpen(false)
              setShowSolara(true)
            }}
            title="Sair do sistema"
          >
            <X size={15} />
            Sair
          </button>
        </div>
      </header>

      <main className="main-area">
        {renderScreen()}
      </main>

      <nav className="mobile-nav" aria-label="Navegação principal mobile">
        {navigation.slice(0, 6).map(item => (
          <button key={item.id} type="button"
            className={`mobile-nav-btn${activeScreen === item.id ? ' active' : ''}`}
            onClick={() => setActiveScreen(item.id)}>
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <button
        type="button"
        className={`floating-ai-button${floatingChatOpen ? ' open' : ''}`}
        onClick={() => setFloatingChatOpen(open => !open)}
        aria-label={floatingChatOpen ? 'Fechar copiloto da missão' : 'Abrir copiloto da missão'}
        title="Copiloto da missão"
      >
        {floatingChatOpen ? <X size={21} /> : <MessageSquare size={21} />}
        {!floatingChatOpen && current.alerts > 0 && <span>{current.alerts}</span>}
      </button>

      {floatingChatOpen && (
        <aside className="floating-ai-panel" aria-label="Chatbot do ARGUS">
          <div className="floating-ai-header">
            <div className="floating-ai-avatar"><BrainCircuit size={18} /></div>
            <div><b>ARGUS AI</b><span>Copiloto operacional · {mission.id}</span></div>
            <button type="button" onClick={() => setFloatingChatOpen(false)} aria-label="Fechar"><X size={16} /></button>
          </div>
          <div className="floating-ai-scope">
            Pergunte livremente. A resposta considera a pergunta, a telemetria atual, os eventos e o histórico da missão.
          </div>
          <div className="floating-ai-messages">
            {isAiTyping && <div className="floating-message ai">Analisando telemetria, eventos e histórico...</div>}
            {aiLog.slice(0, 5).map((item, index) => (
              <div key={`${index}-${item.substring(0, 18)}`} className={`floating-message ${item.startsWith('▸') ? 'operator' : 'ai'}`}>
                {item}
              </div>
            ))}
          </div>
          <div className="floating-quick-actions">
            {['O que devo fazer agora?', 'Explique os alertas ativos', 'Como usar este sistema?'].map(prompt => (
              <button key={prompt} type="button" onClick={() => askAi(prompt)} disabled={isAiTyping}>{prompt}</button>
            ))}
          </div>
          <div className="floating-ai-input">
            <input
              value={question}
              onChange={event => setQuestion(event.target.value)}
              onKeyDown={event => event.key === 'Enter' && !isAiTyping && askAi()}
              placeholder="Pergunte sobre a missão ou o sistema"
              disabled={isAiTyping}
            />
            <button type="button" onClick={() => askAi()} disabled={isAiTyping} aria-label="Enviar pergunta">
              <ChevronRight size={17} />
            </button>
          </div>
        </aside>
      )}

      {showMissionEnd && mission.status !== 'Em curso' && (
        <div className="mission-end-overlay" role="dialog" aria-modal="true" aria-labelledby="mission-end-title">
          <div className="mission-end-card panel">
            <div className={`mission-end-icon ${mission.status === 'Abortada' ? 'aborted' : 'completed'}`}>
              {mission.status === 'Abortada' ? <Home size={27} /> : <ShieldCheck size={27} />}
            </div>
            <span className="screen-eyebrow">{mission.status === 'Abortada' ? 'Retorno à Terra iniciado' : 'Objetivos encerrados'}</span>
            <h2 id="mission-end-title">Missão {mission.id} {mission.status.toLowerCase()}</h2>
            <p>Os {current.cycle} ciclos, eventos, decisões da IA e indicadores finais foram preservados no histórico operacional.</p>
            <div className="mission-end-summary">
              <div><span>Risco final</span><b>{current.risk}%</b></div>
              <div><span>Saúde final</span><b>{Math.round(missionHealth)}%</b></div>
              <div><span>Incidentes</span><b>{incidents}</b></div>
            </div>
            <div className="mission-end-actions">
              <button type="button" className="btn-primary" onClick={() => {
                setShowMissionEnd(false)
                setActiveScreen('missions')
                setTimeout(() => document.getElementById('mission-planner')?.scrollIntoView({ behavior: 'smooth' }), 80)
              }}>
                <Plus size={16} /> Criar outra missão
              </button>
              <button type="button" className="btn-ghost" onClick={() => {
                setShowMissionEnd(false)
                setActiveScreen('missions')
                setTimeout(() => document.getElementById('mission-history')?.scrollIntoView({ behavior: 'smooth' }), 80)
              }}>
                <Archive size={16} /> Visualizar históricos
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            <div className="toast-icon">{t.type === 'critical' ? '🚨' : t.type === 'warning' ? '⚠️' : t.type === 'success' ? '✅' : 'ℹ️'}</div>
            <div className="toast-content"><b>{t.title}</b><p>{t.message}</p></div>
            <button type="button" className="toast-close" onClick={() => setToasts(p => p.filter(x => x.id !== t.id))}>×</button>
          </div>
        ))}
      </div>
    </div>
  )
}
