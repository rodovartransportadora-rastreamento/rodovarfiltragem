import { addHours } from 'date-fns';

export enum Priority {
  URGENT = 'Urgente',
  HIGH = 'Alta',
  NORMAL = 'Normal',
  LOW = 'Baixa'
}

export enum Status {
  RECEIVED = 'Recebido',
  PENDING = 'Pendente',
  RESPONDED = 'Respondido',
  OVERDUE = 'Atrasado',
  U_FORGOTTEN = 'Possivelmente esquecido',
  REVIEWED = 'Revisado'
}

export const SLA_HOURS = {
  [Priority.URGENT]: 2,
  [Priority.HIGH]: 4,
  [Priority.NORMAL]: 24,
  [Priority.LOW]: 48
};

const URGENT_KEYWORDS = [
  'urgente', 'imediatamente', 'coleta hoje', 'entrega atrasada', 
  'cliente reclamando', 'reclamação', 'frete parado', 'problema', 
  'atraso', 'multa', 'prazo final', 'cancelamento', 'carga parada', 
  'motorista aguardando', 'sem retorno'
];

const HIGH_KEYWORDS = [
  'cotação', 'frete', 'coleta', 'entrega', 'proposta', 'orçamento', 
  'cliente', 'embarque', 'carga', 'retorno'
];

export function classifyEmail(subject: string, body: string) {
  const content = (subject + ' ' + body).toLowerCase();
  
  let priority = Priority.NORMAL;
  let isUrgent = false;

  if (URGENT_KEYWORDS.some(kw => content.includes(kw))) {
    priority = Priority.URGENT;
    isUrgent = true;
  } else if (HIGH_KEYWORDS.some(kw => content.includes(kw))) {
    priority = Priority.HIGH;
  } else if (content.length < 50) {
    // Possibly not very operational if too short, or could be a quick ping
    priority = Priority.LOW;
  }

  return { priority, isUrgent };
}

export function calculateSLADeadline(receivedAt: Date, priority: Priority) {
  return addHours(receivedAt, SLA_HOURS[priority]);
}

export function identifyResponsible(from: string, to: string[], cc: string[], body: string, employees: { nome: string; email: string }[]) {
  const allEmails = [from, ...to, ...cc].map(e => e.toLowerCase());
  const bodyLower = body.toLowerCase();

  for (const emp of employees) {
    const empEmail = emp.email.toLowerCase();
    if (allEmails.includes(empEmail) || bodyLower.includes(empEmail)) {
      return { name: emp.nome, email: emp.email };
    }
  }

  return null;
}
