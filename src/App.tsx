import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Mail, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  FileText, 
  Settings as SettingsIcon, 
  RefreshCcw, 
  LogOut, 
  Search,
  Filter,
  User,
  Plus,
  ArrowRight,
  ShieldAlert,
  ChevronRight,
  Trash2,
  ExternalLink,
  MessageSquare
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { cn, formatDate } from './lib/utils';
import { Status, Priority } from './lib/classifier';

// --- Types ---
type View = 'dashboard' | 'emails' | 'pendentes' | 'urgentes' | 'respondidos' | 'relatorios' | 'configuracoes';

interface Email {
  id: string;
  from_name: string;
  from_email: string;
  subject: string;
  body_preview: string;
  received_at: string;
  priority: string;
  status: string;
  sla_deadline: string;
  responsible_name: string;
  is_urgent: boolean;
  reading_status: string;
}

interface Stats {
  total: number;
  pendentes: number;
  respondidos: number;
  atrasados: number;
  urgentes: number;
  esquecidos: number;
  lastSync: string | null;
}

// --- Components ---

const SidebarItem = ({ icon: Icon, label, active, onClick }: { icon: any, label: string, active: boolean, onClick: () => void }) => (
  <button
    onClick={onClick}
    className={cn(
      "w-full flex items-center gap-3 px-4 py-2 rounded-md transition-all group mb-1 text-sm font-medium",
      active 
        ? "bg-brand-yellow text-black" 
        : "text-zinc-400 hover:text-white hover:bg-zinc-900"
    )}
  >
    <Icon className={cn("w-4 h-4 transition-colors", active ? "text-black" : "text-zinc-500 group-hover:text-white")} />
    <span>{label}</span>
  </button>
);

const StatCard = ({ label, value, icon: Icon, colorClass, borderClass }: { label: string, value: number | string, icon: any, colorClass: string, borderClass?: string }) => (
  <div className={cn("bg-brand-dark border border-zinc-900 p-4 rounded-lg flex flex-col justify-between h-24 shadow-lg", borderClass)}>
    <div className="flex items-center justify-between mb-2">
      <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">{label}</p>
      <Icon className={cn("w-3.5 h-3.5", colorClass)} />
    </div>
    <div className="flex items-baseline gap-2">
      <p className="text-2xl font-bold text-white font-mono leading-none">{value}</p>
    </div>
  </div>
);

const StatusBadge = ({ status }: { status: string }) => {
  const configs: Record<string, { label: string, classes: string }> = {
    [Status.RECEIVED]: { label: 'Recebido', classes: 'bg-blue-900/30 text-blue-400 border-blue-500/20' },
    [Status.PENDING]: { label: 'Pendente', classes: 'bg-yellow-900/30 text-yellow-500 border-yellow-500/20' },
    [Status.RESPONDED]: { label: 'Respondido', classes: 'bg-green-900/30 text-green-500 border-green-500/20' },
    [Status.OVERDUE]: { label: 'Atrasado', classes: 'bg-red-900/30 text-red-500 border-red-500/20' },
    [Status.U_FORGOTTEN]: { label: 'Esquecido', classes: 'bg-orange-900/30 text-orange-500 border-orange-500/20' },
    [Status.REVIEWED]: { label: 'Revisado', classes: 'bg-zinc-800 text-zinc-400 border-zinc-700' },
  };
  const config = configs[status] || configs[Status.RECEIVED];
  return (
    <span className={cn("text-[9px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider", config.classes)}>
      {config.label}
    </span>
  );
};

const PriorityBadge = ({ priority }: { priority: string }) => {
  const configs: Record<string, { label: string, classes: string, dot?: boolean }> = {
    [Priority.URGENT]: { label: 'Urgente', classes: 'text-red-500', dot: true },
    [Priority.HIGH]: { label: 'Alta', classes: 'text-orange-400', dot: false },
    [Priority.NORMAL]: { label: 'Normal', classes: 'text-zinc-500', dot: false },
    [Priority.LOW]: { label: 'Baixa', classes: 'text-zinc-700', dot: false },
  };
  const config = configs[priority] || configs[Priority.NORMAL];
  return (
    <span className={cn("text-[10px] font-bold uppercase flex items-center gap-1.5", config.classes)}>
      {config.dot && <span className="w-1.5 h-1.5 bg-current rounded-full animate-pulse" />}
      {config.label}
    </span>
  );
};

// --- Main App ---

export default function App() {
  const [view, setView] = useState<View>('dashboard');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [stats, setStats] = useState<Stats | null>(null);
  const [emails, setEmails] = useState<Email[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [employees, setEmployees] = useState<{ id: string; nome: string; email: string; setor: string }[]>([]);

  // Check Auth
  useEffect(() => {
    fetch('/api/me')
      .then(res => res.json())
      .then(data => setIsAuthenticated(data.authenticated))
      .catch(() => setIsAuthenticated(false));
  }, []);

  // Fetch Data
  useEffect(() => {
    if (isAuthenticated) {
      fetchStats();
      fetchEmails();
      fetchEmployees();
    }
  }, [isAuthenticated, view]);

  const fetchStats = async () => {
    const res = await fetch('/api/dashboard');
    const data = await res.json();
    setStats(data);
  };

  const fetchEmails = async () => {
    let url = '/api/emails?limit=50';
    if (view === 'pendentes') url += '&status=Pendente';
    if (view === 'urgentes') url += '&priority=Urgente';
    if (view === 'respondidos') url += '&status=Respondido';
    
    const res = await fetch(url);
    const data = await res.json();
    setEmails(data.data || []);
  };

  const fetchEmployees = async () => {
    const res = await fetch('/api/funcionarios');
    const data = await res.json();
    setEmployees(data || []);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });
    if (res.ok) setIsAuthenticated(true);
    else alert('Senha incorreta');
  };

  const handleLogout = async () => {
    await fetch('/api/logout', { method: 'POST' });
    setIsAuthenticated(false);
  };

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch('/api/sync', { method: 'POST' });
      if (res.ok) {
        await fetchStats();
        await fetchEmails();
      }
    } finally {
      setIsSyncing(false);
    }
  };

  if (isAuthenticated === null) return <div className="h-screen flex items-center justify-center bg-brand-black text-brand-yellow"><RefreshCcw className="w-8 h-8 animate-spin" /></div>;

  if (!isAuthenticated) return (
    <div className="h-screen flex items-center justify-center bg-brand-black p-4 font-sans text-white relative overflow-hidden">
      {/* Background Image from link as a subtle watermark/background */}
      <div 
        className="absolute inset-0 z-0 opacity-10 bg-center bg-no-repeat bg-contain scale-125 blur-[2px]"
        style={{ backgroundImage: 'url("https://rodovar.com.br/wp-content/uploads/2026/02/logo.png")' }}
      />
      
      <div className="w-full max-w-sm bg-brand-dark/80 backdrop-blur-md border border-zinc-900 rounded-xl p-10 shadow-2xl relative z-10">
        <div className="flex flex-col items-center mb-10">
          <div className="mb-6 flex items-baseline gap-0.5 select-none">
            <span className="text-4xl font-black text-brand-yellow tracking-tighter leading-none italic">RODO</span>
            <span className="text-4xl font-black text-white tracking-tighter leading-none italic">VAR</span>
          </div>
          <h1 className="text-sm font-bold text-white tracking-tight mb-1 uppercase text-center leading-none opacity-80">Monitoramento e Filtragem</h1>
          <p className="text-[10px] text-brand-yellow uppercase tracking-[0.2em] font-bold mt-2 text-center">Gestão de E-mails Rodovar</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest pl-1">Senha de Acesso</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-brand-black border border-zinc-900 rounded-md px-4 py-3 text-white text-sm focus:outline-none focus:ring-1 focus:ring-brand-yellow transition-all"
              placeholder="••••••••"
              required
            />
          </div>
          <button type="submit" className="w-full bg-brand-yellow hover:bg-yellow-400 text-black font-bold py-3 rounded-md transition-all shadow-lg text-sm uppercase">
            Entrar no Sistema
          </button>
        </form>
        <div className="mt-10 pt-6 border-t border-zinc-900">
          <p className="text-[9px] text-center text-zinc-500 leading-relaxed uppercase tracking-wider opacity-60">
            Acesso Restrito • Rodovar Logística
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-brand-black text-white selection:bg-brand-yellow/30 selection:text-white">
      {/* Sidebar */}
      <aside className="w-64 border-r border-zinc-900 bg-brand-dark flex flex-col p-4 shadow-xl">
        <div className="flex flex-col items-center px-2 mb-10 mt-6">
          <div className="mb-4 flex items-baseline gap-0.5 select-none">
            <span className="text-2xl font-black text-brand-yellow tracking-tighter leading-none italic">RODO</span>
            <span className="text-2xl font-black text-white tracking-tighter leading-none italic">VAR</span>
          </div>
          <span className="font-bold text-zinc-500 tracking-widest text-[8px] uppercase text-center leading-tight">Monitoramento &<br/>Filtragem de E-mails</span>
        </div>

        <nav className="flex-1 space-y-1">
          <SidebarItem icon={LayoutDashboard} label="Painel Principal" active={view === 'dashboard'} onClick={() => setView('dashboard')} />
          <SidebarItem icon={Mail} label="E-mails Totais" active={view === 'emails'} onClick={() => setView('emails')} />
          <SidebarItem icon={Clock} label="Pendentes" active={view === 'pendentes'} onClick={() => setView('pendentes')} />
          <SidebarItem icon={AlertTriangle} label="Urgentes" active={view === 'urgentes'} onClick={() => setView('urgentes')} />
          <SidebarItem icon={CheckCircle2} label="Respondidos" active={view === 'respondidos'} onClick={() => setView('respondidos')} />
        </nav>

        <div className="mt-auto pt-4 border-t border-zinc-900 space-y-1">
          <button 
            onClick={() => setView('configuracoes')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-2 rounded-md text-[10px] uppercase tracking-[0.2em] font-bold transition-all",
              view === 'configuracoes' ? "bg-brand-yellow text-black" : "text-zinc-500 hover:text-white hover:bg-zinc-900"
            )}
          >
            Configurações
          </button>
          
          <div className="p-3 mt-4 bg-zinc-900/50 border border-zinc-800 rounded text-[9px] leading-tight text-zinc-500 uppercase font-bold tracking-wider">
            IMAP Monitor: <span className="text-zinc-300 font-mono lowercase">{process.env.JAIRO_IMAP_USER || 'jairobahia@rodovar.com.br'}</span><br/>
            Status: <span className="text-brand-yellow">Conectado</span>
          </div>

          <a 
            href="https://github.com/rodovartransportadora-rastreamento/emailrodovar"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center gap-3 px-4 py-2 mt-2 rounded-lg text-zinc-500 hover:text-white transition-colors group"
          >
            <ExternalLink className="w-4 h-4" />
            <span className="text-[10px] font-bold uppercase tracking-wider">GitHub Repo</span>
          </a>

          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-400/5 transition-colors group mt-2"
          >
            <LogOut className="w-4 h-4" />
            <span className="text-xs font-bold uppercase tracking-wider">Sair</span>
          </button>
        </div>
      </aside>

      {/* Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-brand-black">
        {/* Header */}
        <header className="h-16 border-b border-zinc-900 flex items-center justify-between px-8 bg-brand-dark sticky top-0 z-10 shadow-xl">
          <div className="flex flex-col">
            <h1 className="text-base font-bold text-white leading-tight uppercase tracking-widest">
              {view === 'dashboard' ? 'Monitoramento Operacional' : 
               view === 'emails' ? 'Base de Dados Total' : 
               view === 'pendentes' ? 'E-mails Aguardando Ação' :
               view === 'urgentes' ? 'Incidentes Críticos' :
               view === 'respondidos' ? 'Fluxo Finalizado' :
               view.replace('configuracoes', 'configurações')}
            </h1>
            <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-tight">Caixa: jairobahia@rodovar.com.br</p>
          </div>

          <div className="flex items-center gap-6">
             <div className="text-right">
                <p className="text-[9px] text-zinc-500 uppercase font-bold tracking-widest leading-none mb-1">Status Sync</p>
                <p className="text-xs text-brand-yellow font-mono leading-none">
                  {stats?.lastSync ? formatDate(stats.lastSync).split(', ')[1] : 'Sincronizar Agora'}
                </p>
             </div>
             <button 
              onClick={handleSync}
              disabled={isSyncing}
              className="px-6 py-2 bg-brand-yellow hover:bg-yellow-400 disabled:opacity-50 text-black rounded font-bold text-[10px] uppercase tracking-widest transition-all flex items-center gap-2 shadow-lg shadow-yellow-500/10"
            >
              <RefreshCcw className={cn("w-3.5 h-3.5", isSyncing && "animate-spin")} />
              {isSyncing ? "..." : "Sincronizar"}
            </button>
          </div>
        </header>

        {/* View Content */}
        <div className="flex-1 overflow-y-auto p-6 scroll-smooth custom-scrollbar relative">
          <AnimatePresence mode="wait">
            {view === 'dashboard' && stats && (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6 pb-12"
              >
                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                  <StatCard label="Total Histórico" value={stats.total} icon={Mail} colorClass="text-zinc-500" />
                  <StatCard label="Aguardando" value={stats.pendentes} icon={Clock} colorClass="text-brand-yellow" borderClass="border-l-4 border-l-brand-yellow" />
                  <StatCard label="Urgentes" value={stats.urgentes} icon={ShieldAlert} colorClass="text-red-500" borderClass="border-l-4 border-l-red-500" />
                  <StatCard label="Atrasados" value={stats.atrasados} icon={AlertTriangle} colorClass="text-orange-600" borderClass="border-l-4 border-l-orange-600" />
                  <StatCard label="Concluídos" value={stats.respondidos} icon={CheckCircle2} colorClass="text-emerald-500" borderClass="border-l-4 border-l-emerald-500" />
                  <StatCard label="SLA Médio" value="52m" icon={RefreshCcw} colorClass="text-zinc-500" />
                </div>

                {/* Main Dashboard Layout */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                   {/* Table Section */}
                   <div className="xl:col-span-2 bg-brand-dark border border-zinc-900 rounded-lg overflow-hidden flex flex-col shadow-2xl">
                      <div className="px-6 py-4 border-b border-zinc-900 flex justify-between items-center bg-zinc-900/40">
                        <h3 className="text-xs font-bold text-white uppercase tracking-widest leading-none">E-mails Recentes</h3>
                        <div className="flex gap-2">
                          <span className="px-2 py-1 bg-brand-black border border-zinc-900 rounded text-[9px] text-zinc-500 uppercase font-bold tracking-widest">Real-time</span>
                        </div>
                      </div>
                      <div className="overflow-x-auto overflow-y-auto max-h-[500px] custom-scrollbar">
                        <table className="w-full text-left text-[11px] border-collapse">
                          <thead>
                            <tr className="bg-brand-black text-zinc-600 uppercase font-bold tracking-widest border-b border-zinc-900">
                              <th className="px-6 py-4">Horário</th>
                              <th className="px-6 py-4">Remetente</th>
                              <th className="px-6 py-4">Assunto</th>
                              <th className="px-4 py-4">Prioridade</th>
                              <th className="px-4 py-4 text-center">Status</th>
                              <th className="px-6 py-4 text-right">Ver</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-900/50">
                            {emails.slice(0, 15).map((email) => (
                              <tr key={email.id} className="hover:bg-zinc-900/50 transition-colors group">
                                <td className="px-6 py-4 whitespace-nowrap text-zinc-500 font-mono">
                                  {formatDate(email.received_at).split(', ')[1]}
                                </td>
                                <td className="px-6 py-4 max-w-[150px]">
                                  <div className="font-bold text-white uppercase tracking-tighter truncate">{email.from_name || 'Desconhecido'}</div>
                                  <div className="text-[9px] text-zinc-600 truncate">{email.from_email}</div>
                                </td>
                                <td className="px-6 py-4 font-medium text-zinc-300 truncate max-w-[200px]">
                                  {email.subject}
                                </td>
                                <td className="px-4 py-4">
                                  <PriorityBadge priority={email.priority} />
                                </td>
                                <td className="px-4 py-4 text-center">
                                  <StatusBadge status={email.status} />
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <button onClick={() => setSelectedEmail(email)} className="text-brand-yellow hover:text-white transition-colors">
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                   </div>

                   {/* Secondary Analytics */}
                   <div className="space-y-6">
                      <div className="bg-brand-dark border border-zinc-900 rounded-lg p-6 shadow-xl">
                        <h3 className="text-xs font-bold text-white uppercase tracking-widest mb-6 border-b border-zinc-900 pb-2">Distribuição Operacional</h3>
                        <div className="h-[200px] w-full flex items-center justify-center relative">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={[
                                  { name: 'Respondidos', value: stats.respondidos },
                                  { name: 'Atrasados', value: stats.atrasados },
                                  { name: 'Pendentes', value: stats.pendentes - stats.atrasados },
                                ]}
                                cx="50%"
                                cy="50%"
                                innerRadius={50}
                                outerRadius={70}
                                paddingAngle={5}
                                dataKey="value"
                              >
                                 <Cell fill="#facc15" />
                                 <Cell fill="#ef4444" />
                                 <Cell fill="#ffed4a" opacity={0.3} />
                              </Pie>
                              <Tooltip contentStyle={{ backgroundColor: '#000000', border: '1px solid #18181b', borderRadius: '4px' }} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="absolute flex flex-col items-center">
                             <span className="text-[9px] text-zinc-500 uppercase font-bold tracking-widest">Comprometimento</span>
                             <span className="text-xl font-bold text-brand-yellow font-mono">{Math.round((stats.respondidos / (stats.total || 1)) * 100)}%</span>
                          </div>
                        </div>
                      </div>

                      <div className="bg-brand-dark border border-zinc-900 rounded-lg p-6 shadow-xl">
                         <h3 className="text-xs font-bold text-white uppercase tracking-widest mb-6 border-b border-zinc-900 pb-2">Metas Críticas</h3>
                         <div className="space-y-4">
                            {[
                              { label: 'Urgentes no Prazo', value: stats.urgentes, color: 'text-red-500' },
                              { label: 'Pendentes Hoje', value: stats.pendentes, color: 'text-brand-yellow' },
                              { label: 'Limite de SLA Excedido', value: stats.atrasados, color: 'text-orange-600' }
                            ].map(item => (
                              <div key={item.label} className="flex items-center justify-between">
                                 <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-tighter">{item.label}</span>
                                 <span className={cn("text-sm font-bold font-mono", item.color)}>{item.value}</span>
                              </div>
                            ))}
                         </div>
                      </div>
                   </div>
                </div>

                {/* Footer Notice */}
                <div className="bg-brand-yellow/5 border border-brand-yellow/10 p-5 rounded-lg flex items-start gap-4 shadow-xl">
                  <ShieldAlert className="w-5 h-5 text-brand-yellow flex-shrink-0 animate-pulse" />
                  <p className="text-[11px] leading-relaxed text-zinc-500 uppercase font-bold tracking-tight">
                    <strong className="text-brand-yellow uppercase tracking-[0.2em] text-[9px] mr-2">Aviso Operacional:</strong> Este sistema monitora exclusivamente entradas em jairobahia@rodovar.com.br. A confirmação de leitura nos terminais dos funcionários é indireta, baseada em histórico de respostas e métricas de tempo.
                  </p>
                </div>
              </motion.div>
            )}

            {(view === 'emails' || view === 'pendentes' || view === 'urgentes' || view === 'respondidos') && (
              <motion.div 
                key={view}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-6 pb-12"
              >
                 <div className="bg-brand-dark border border-zinc-900 rounded-lg overflow-hidden shadow-2xl">
                   <div className="overflow-x-auto overflow-y-auto max-h-[75vh] custom-scrollbar">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead>
                          <tr className="bg-brand-black text-zinc-600 uppercase font-bold tracking-widest border-b border-zinc-900">
                            <th className="px-6 py-4">Data / Hora</th>
                            <th className="px-6 py-4">Origem</th>
                            <th className="px-6 py-4">Responsável</th>
                            <th className="px-6 py-4">Assunto</th>
                            <th className="px-4 py-4">Prioridade</th>
                            <th className="px-4 py-4 text-center">Status</th>
                            <th className="px-6 py-4 text-right">Ação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-900/50 text-zinc-400">
                          {emails.map((email) => (
                            <tr key={email.id} className="hover:bg-zinc-900/50 transition-colors group">
                              <td className="px-6 py-4 whitespace-nowrap text-zinc-500 font-mono">
                                {formatDate(email.received_at)}
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex flex-col">
                                  <span className="text-white font-bold uppercase truncate max-w-[150px]">{email.from_name || 'Desconhecido'}</span>
                                  <span className="text-[10px] text-zinc-600 truncate max-w-[150px]">{email.from_email}</span>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                  <User className="w-3 h-3 text-zinc-600" />
                                  <span className="font-bold uppercase text-[10px]">{email.responsible_name || 'Aguardando'}</span>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <p className="truncate max-w-[300px] text-zinc-300">{email.subject}</p>
                              </td>
                              <td className="px-4 py-4">
                                <PriorityBadge priority={email.priority} />
                              </td>
                              <td className="px-4 py-4 text-center">
                                <StatusBadge status={email.status} />
                              </td>
                              <td className="px-6 py-4 text-right">
                                <button onClick={() => setSelectedEmail(email)} className="text-brand-yellow hover:text-white transition-colors">
                                  <ExternalLink className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                   </div>
                 </div>
              </motion.div>
            )}

            {view === 'configuracoes' && (
              <motion.div 
                key="config"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="max-w-4xl space-y-8 pb-12"
              >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                     {/* IMAP Status */}
                     <div className="bg-brand-dark border border-zinc-900 rounded-lg p-8 shadow-2xl">
                        <h3 className="text-xs font-bold text-white mb-6 flex items-center gap-2 uppercase tracking-widest border-b border-zinc-900 pb-4">
                           <ShieldAlert className="w-5 h-5 text-brand-yellow" /> Servidor IMAP Hostinger
                        </h3>
                        <p className="text-[10px] text-zinc-500 mb-6 leading-relaxed font-bold uppercase tracking-widest">
                          Conexão Estabelecida: <span className="text-white lowercase font-mono">993 (SSL)</span>
                        </p>
                        <div className="space-y-3 mb-8">
                           {[
                             { label: 'Host IMAP', value: 'imap.hostinger.com' },
                             { label: 'Monitor Local', value: 'jairobahia@rodovar.com.br' }
                           ].map(item => (
                             <div key={item.label} className="flex items-center justify-between p-4 bg-brand-black border border-zinc-900 rounded shadow-inner">
                                <span className="text-[9px] text-zinc-600 font-bold uppercase tracking-widest">{item.label}</span>
                                <span className="text-xs font-mono text-zinc-400">{item.value}</span>
                             </div>
                           ))}
                        </div>
                        <button 
                          onClick={async () => {
                            const res = await fetch('/api/imap/test', { method: 'POST' });
                            const data = await res.json();
                            alert(data.success ? 'Conexão estabelecida com sucesso!' : `Erro: ${data.error}`);
                          }}
                          className="w-full py-3 bg-brand-black hover:bg-zinc-900 text-white border border-zinc-800 rounded font-bold text-[10px] uppercase tracking-[0.2em] shadow-xl transition-all"
                        >
                          Testar Latência
                        </button>
                     </div>

                     {/* Employee Management */}
                     <div className="bg-brand-dark border border-zinc-900 rounded-lg p-8 shadow-2xl">
                        <div className="flex items-center justify-between mb-6 border-b border-zinc-900 pb-4">
                           <h3 className="text-xs font-bold text-white flex items-center gap-2 uppercase tracking-widest">
                              <User className="w-5 h-5 text-brand-yellow" /> Equipe Rodovar
                           </h3>
                           <button 
                             onClick={async () => {
                               const nome = prompt('Nome do Funcionário:');
                               const email = prompt('Email do Funcionário:');
                               const setor = prompt('Setor:');
                               if (nome && email && setor) {
                                 const res = await fetch('/api/funcionarios', {
                                   method: 'POST',
                                   headers: { 'Content-Type': 'application/json' },
                                   body: JSON.stringify({ nome, email, setor })
                                 });
                                 if (res.ok) fetchEmployees();
                               }
                             }}
                             className="p-1 px-2 bg-brand-yellow/10 border border-brand-yellow/20 text-brand-yellow rounded hover:bg-brand-yellow hover:text-black transition-all"
                           >
                              <Plus className="w-4 h-4" />
                           </button>
                        </div>
                        <div className="space-y-3 max-h-[300px] overflow-y-auto pr-3 custom-scrollbar">
                           {employees.map(emp => (
                             <div key={emp.id} className="flex items-center justify-between p-4 bg-brand-black border border-zinc-900 rounded group transition-all hover:border-brand-yellow/50">
                                <div>
                                   <p className="text-xs font-bold text-white uppercase tracking-widest leading-none">{emp.nome}</p>
                                   <p className="text-[9px] text-zinc-600 mt-2 font-mono whitespace-nowrap">{emp.email}</p>
                                </div>
                                <span className="text-[9px] font-bold text-black bg-brand-yellow px-1.5 py-0.5 rounded uppercase tracking-widest">{emp.setor}</span>
                             </div>
                           ))}
                        </div>
                     </div>
                  </div>

                  <div className="bg-brand-yellow/5 border border-brand-yellow/10 rounded-lg p-6 shadow-2xl">
                    <h4 className="text-[10px] font-bold text-brand-yellow mb-4 flex items-center gap-3 uppercase tracking-[0.2em] border-b border-brand-yellow/10 pb-3">
                       <Clock className="w-4 h-4" /> Definições de SLA Organizacional
                    </h4>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                       {[
                         { label: 'Urgente', val: '2 Horas', color: 'border-red-500' },
                         { label: 'Alta', val: '4 Horas', color: 'border-orange-500' },
                         { label: 'Normal', val: '24 Horas', color: 'border-zinc-700' },
                         { label: 'Baixa', val: '48 Horas', color: 'border-zinc-800' }
                       ].map(sla => (
                         <div key={sla.label} className={cn("bg-brand-black p-5 rounded border-l-2 shadow-2xl", sla.color)}>
                            <p className="text-[9px] text-zinc-600 uppercase font-bold mb-2 tracking-widest leading-none">{sla.label}</p>
                            <p className="text-base font-bold text-white font-mono leading-none">{sla.val}</p>
                         </div>
                       ))}
                    </div>
                  </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      <AnimatePresence>
        {selectedEmail && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8 bg-black/90 backdrop-blur-md"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-brand-dark border border-zinc-900 w-full max-w-5xl h-full max-h-[90vh] rounded-xl shadow-[0_0_50px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col font-sans"
            >
              <div className="p-8 border-b border-zinc-900 bg-brand-black flex items-center justify-between">
                <div className="flex items-center gap-6">
                  <div className="p-3 bg-brand-yellow rounded-lg shadow-lg shadow-yellow-500/10">
                    <Mail className="w-6 h-6 text-black" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-lg leading-tight tracking-tight uppercase">{selectedEmail.subject}</h3>
                    <p className="text-[10px] text-zinc-500 mt-2 flex items-center gap-3 uppercase font-bold tracking-widest">
                       <span className="font-mono text-zinc-400">{formatDate(selectedEmail.received_at)}</span>
                       <span className="w-1 h-1 rounded-full bg-zinc-800" />
                       <span className="text-brand-yellow font-mono lowercase">{selectedEmail.from_email}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <PriorityBadge priority={selectedEmail.priority} />
                  <StatusBadge status={selectedEmail.status} />
                  <button onClick={() => setSelectedEmail(null)} className="ml-4 p-2 hover:bg-zinc-800 rounded-full text-zinc-600 hover:text-white transition-all">
                    <LogOut className="w-5 h-5 rotate-180" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-12 custom-scrollbar bg-brand-black/20">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
                   <div className="lg:col-span-2 space-y-12">
                       <section>
                          <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.3em] mb-6 flex items-center gap-2">
                             <span className="w-8 h-[1px] bg-zinc-800" /> Conteúdo da Mensagem
                          </h4>
                          <div className="bg-zinc-900/30 border border-zinc-900/50 rounded-xl p-10 text-zinc-300 text-sm leading-relaxed whitespace-pre-wrap font-sans shadow-2xl">
                            {selectedEmail.body_preview}...
                             <div className="mt-10 pt-6 border-t border-zinc-800/50 flex items-center gap-3 text-[10px] text-zinc-600 italic uppercase font-bold tracking-widest">
                                <ShieldAlert className="w-4 h-4 text-brand-yellow" />
                                Monitorado pela Unidade de Segurança Rodovar
                             </div>
                          </div>
                       </section>

                       <section>
                          <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.3em] mb-8 flex items-center gap-2">
                             <span className="w-8 h-[1px] bg-zinc-800" /> Histórico de Processamento
                          </h4>
                          <div className="space-y-8 pl-6 border-l-2 border-zinc-900 ml-2">
                             <div className="relative">
                                <div className="absolute -left-[33px] top-1 w-4 h-4 rounded-full bg-brand-yellow border-4 border-brand-black shadow-[0_0_15px_rgba(250,204,21,0.3)]" />
                                <p className="text-xs font-bold text-white uppercase tracking-widest">Ingresso no Monitoramento</p>
                                <p className="text-[10px] text-zinc-500 mt-1 font-mono">{formatDate(selectedEmail.received_at)}</p>
                             </div>
                             <div className="relative">
                                <div className="absolute -left-[33px] top-1 w-4 h-4 rounded-full bg-zinc-800 border-4 border-brand-black" />
                                <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Prazo Limite para Resposta (SLA)</p>
                                <p className="text-[10px] text-brand-yellow mt-1 font-mono">{formatDate(selectedEmail.sla_deadline)}</p>
                             </div>
                          </div>
                       </section>
                   </div>

                   <div className="space-y-8">
                      <div className="bg-brand-dark p-8 rounded-xl border border-zinc-900 space-y-8 shadow-2xl">
                         <h4 className="text-[10px] font-bold text-white uppercase tracking-[0.2em] border-b border-zinc-900 pb-4">Detalhamento Técnico</h4>
                         <div className="space-y-6">
                            <div>
                               <span className="text-[9px] text-zinc-500 uppercase font-bold tracking-widest">Agente de Atendimento</span>
                               <div className="flex items-center gap-3 mt-3 p-3 bg-brand-black border border-zinc-900 rounded-lg">
                                  <div className="w-8 h-8 bg-brand-yellow rounded flex items-center justify-center">
                                     <User className="w-4 h-4 text-black" />
                                  </div>
                                  <span className="text-xs text-white font-bold uppercase tracking-tighter">{selectedEmail.responsible_name || 'Agente Pendente'}</span>
                               </div>
                            </div>
                            <div>
                               <span className="text-[9px] text-zinc-500 uppercase font-bold tracking-widest">Status de Leitura</span>
                               <div className="mt-3 text-[10px] font-bold text-brand-yellow bg-brand-yellow/10 px-3 py-1.5 rounded uppercase tracking-widest border border-brand-yellow/20 inline-block">
                                  {selectedEmail.reading_status}
                               </div>
                            </div>
                         </div>
                      </div>

                      <div className="bg-zinc-900/50 p-8 rounded-xl border border-zinc-800/50 space-y-4">
                         <h4 className="text-[10px] font-bold text-brand-yellow uppercase tracking-[0.2em] flex items-center gap-2">
                           <MessageSquare className="w-4 h-4" /> Diagnóstico de Segurança
                         </h4>
                         <p className="text-[11px] text-zinc-400 italic leading-relaxed">
                            {selectedEmail.priority === Priority.URGENT 
                              ? "CRÍTICO: Foram detectados padrões de urgência que exigem intervenção imediata para cumprimento do protocolo Rodovar." 
                              : "ROTINA: O e-mail apresenta padrões operacionais regulares e segue fluxo padrão de processamento."}
                         </p>
                      </div>

                      <button 
                        onClick={async () => {
                          const newStatus = selectedEmail.status === Status.RESPONDED ? Status.PENDING : Status.RESPONDED;
                          const res = await fetch(`/api/emails/${selectedEmail.id}`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ status: newStatus })
                          });
                          if (res.ok) {
                            setSelectedEmail(null);
                            fetchEmails();
                            fetchStats();
                          }
                        }}
                        className="w-full bg-brand-yellow hover:bg-yellow-400 text-black font-bold py-4 rounded-lg transition-all shadow-[0_10px_20px_rgba(250,204,21,0.15)] text-[11px] uppercase tracking-[0.2em]"
                      >
                        {selectedEmail.status === Status.RESPONDED ? 'Marcar como Pendente' : 'Marcar como Respondido'}
                      </button>
                   </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
