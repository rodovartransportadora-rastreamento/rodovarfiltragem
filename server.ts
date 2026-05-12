import express from "express";
import path from "path";
import cookieParser from "cookie-parser";
import { connectIMAP, fetchEmails } from "./src/lib/imap";
import { supabaseAdmin } from "./src/lib/supabase";
import { classifyEmail, calculateSLADeadline, identifyResponsible, Status } from "./src/lib/classifier";
import { signToken, verifyToken } from "./src/lib/auth";
import { normalizeSubject } from "./src/lib/utils";
import dotenv from "dotenv";
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());
app.use(cookieParser());

// Auth Middleware
const authGuard = (req: any, res: any, next: any) => {
  const token = req.cookies.token;
  if (!token || !verifyToken(token)) {
    return res.status(401).json({ error: "Não autorizado" });
  }
  next();
};

// --- API Routes ---

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.post("/api/login", (req, res) => {
  const { password } = req.body;
  const token = signToken(password);
  if (!token) return res.status(401).json({ error: "Senha incorreta" });
  
  res.cookie("token", token, { httpOnly: true, secure: true, sameSite: "strict" });
  res.json({ success: true });
});

app.get("/api/me", (req, res) => {
  const token = req.cookies.token;
  if (!token || !verifyToken(token)) return res.status(401).json({ authenticated: false });
  res.json({ authenticated: true });
});

app.post("/api/logout", (req, res) => {
  res.clearCookie("token");
  res.json({ success: true });
});

app.post("/api/imap/test", authGuard, async (req, res) => {
  try {
    const client = await connectIMAP();
    await client.logout();
    res.json({ success: true, message: "Conexão IMAP ok!" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/sync", authGuard, async (req, res) => {
  const syncLogId = crypto.randomUUID();
  let totalFound = 0;
  let totalInserted = 0;
  let totalUpdated = 0;

  try {
    // Start Log
    await supabaseAdmin.from('sync_logs').insert({ id: syncLogId, status: 'RUNNING' });

    const client = await connectIMAP();
    const rawEmails = await fetchEmails(client, 30);
    await client.logout();

    totalFound = rawEmails.length;

    // Get employees for identification
    const { data: employees } = await supabaseAdmin.from('funcionarios').select('nome, email').eq('ativo', true);
    const employeesList = employees || [];

    for (const email of rawEmails) {
      const { uid, parsed, internalDate, flags } = email;
      const messageId = parsed.messageId;
      if (!messageId) continue;

      const subject = parsed.subject || '(Sem Assunto)';
      const bodyText = parsed.text || '';
      const bodyPreview = bodyText.substring(0, 200);
      const fromEmail = parsed.from?.value[0]?.address || '';
      const fromName = parsed.from?.value[0]?.name || '';
      const toText = parsed.to ? (Array.isArray(parsed.to) ? parsed.to.map((t: any) => t.text).join(', ') : parsed.to.text) : '';
      const ccText = parsed.cc ? (Array.isArray(parsed.cc) ? parsed.cc.map((c: any) => c.text).join(', ') : parsed.cc.text) : '';
      
      const toEmails = parsed.to ? (Array.isArray(parsed.to) ? parsed.to.flatMap((t: any) => t.value.map((v: any) => v.address)) : parsed.to.value.map((v: any) => v.address)) : [];
      const ccEmails = parsed.cc ? (Array.isArray(parsed.cc) ? parsed.cc.flatMap((c: any) => c.value.map((v: any) => v.address)) : parsed.cc.value.map((v: any) => v.address)) : [];

      const { priority, isUrgent } = classifyEmail(subject, bodyText);
      const slaDeadline = calculateSLADeadline(new Date(internalDate), priority);
      const responsible = identifyResponsible(fromEmail, toEmails, ccEmails, bodyText, employeesList);

      const emailData = {
        imap_uid: uid.toString(),
        message_id: messageId,
        in_reply_to: parsed.inReplyTo,
        references_text: Array.isArray(parsed.references) ? parsed.references.join(' ') : (parsed.references || ''),
        thread_key: normalizeSubject(subject),
        from_name: fromName,
        from_email: fromEmail,
        to_text: toText,
        cc_text: ccText,
        subject: subject,
        subject_normalized: normalizeSubject(subject),
        body_text: bodyText,
        body_preview: bodyPreview,
        received_at: internalDate,
        priority: priority,
        is_urgent: isUrgent,
        sla_deadline: slaDeadline,
        responsible_name: responsible?.name || null,
        responsible_email: responsible?.email || null,
        status: Status.RECEIVED,
        updated_at: new Date()
      };

      const { error: upsertError, data } = await supabaseAdmin
        .from('emails')
        .upsert(emailData, { onConflict: 'message_id' })
        .select();

      if (upsertError) {
        console.error("Error upserting email:", upsertError);
      } else {
        // Logic for status calculation: check if it's already responded
        // (Simplified for now: if sender is Jairo or any employee, it might be a response)
        const isFromInternal = fromEmail.toLowerCase() === (process.env.JAIRO_IMAP_USER || '').toLowerCase() || 
                              employeesList.some(e => e.email.toLowerCase() === fromEmail.toLowerCase());
        
        if (isFromInternal) {
          totalUpdated++;
          // Update the thread it replies to
          if (parsed.inReplyTo) {
            await supabaseAdmin.from('emails').update({ 
              status: Status.RESPONDED, 
              response_detected: true, 
              response_at: internalDate 
            }).eq('message_id', parsed.inReplyTo);
          }
        } else {
          totalInserted++;
        }
      }
    }

    // Finish Log
    await supabaseAdmin.from('sync_logs').update({ 
      status: 'SUCCESS', 
      finished_at: new Date(),
      total_found: totalFound,
      total_inserted: totalInserted,
      total_updated: totalUpdated
    }).eq('id', syncLogId);

    res.json({ success: true, found: totalFound, inserted: totalInserted, updated: totalUpdated });
  } catch (error: any) {
    console.error("Sync error:", error);
    await supabaseAdmin.from('sync_logs').update({ 
      status: 'ERROR', 
      error_message: error.message,
      finished_at: new Date()
    }).eq('id', syncLogId);
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/dashboard", authGuard, async (req, res) => {
  try {
    const now = new Date();
    
    const { data: emails } = await supabaseAdmin.from('emails').select('*');
    const { data: lastSync } = await supabaseAdmin.from('sync_logs').select('*').order('started_at', { ascending: false }).limit(1);

    if (!emails) return res.json({});

    // Update overdue status on the fly for the dashboard or leave to a background process
    // For simplicity, we just calculate here
    const stats = {
      total: emails.length,
      pendentes: emails.filter(e => e.status === Status.PENDING || e.status === Status.RECEIVED).length,
      respondidos: emails.filter(e => e.status === Status.RESPONDED).length,
      atrasados: emails.filter(e => (e.status === Status.PENDING || e.status === Status.RECEIVED) && new Date(e.sla_deadline) < now).length,
      urgentes: emails.filter(e => e.is_urgent).length,
      esquecidos: emails.filter(e => (e.status === Status.PENDING || e.status === Status.RECEIVED) && new Date(e.received_at) < new Date(now.getTime() - 48 * 60 * 60 * 1000)).length,
      lastSync: lastSync?.[0]?.finished_at || null
    };

    res.json(stats);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/emails", authGuard, async (req, res) => {
  try {
    const { status, priority, responsible, search, page = 1, limit = 20 } = req.query;
    
    let query = supabaseAdmin.from('emails').select('*', { count: 'exact' });

    if (status) query = query.eq('status', status);
    if (priority) query = query.eq('priority', priority);
    if (responsible) query = query.eq('responsible_email', responsible);
    if (search) query = query.ilike('subject', `%${search}%`);

    const from = (Number(page) - 1) * Number(limit);
    const to = from + Number(limit) - 1;

    const { data, count, error } = await query
      .order('received_at', { ascending: false })
      .range(from, to);

    if (error) throw error;
    res.json({ data, total: count });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/emails/:id", authGuard, async (req, res) => {
  const { data, error } = await supabaseAdmin.from('emails').select('*').eq('id', req.params.id).single();
  if (error) return res.status(404).json({ error: "Email não encontrado" });
  res.json(data);
});

app.patch("/api/emails/:id", authGuard, async (req, res) => {
  const { status, priority, reviewed, ai_notes } = req.body;
  const { data, error } = await supabaseAdmin
    .from('emails')
    .update({ status, priority, reviewed, ai_notes, updated_at: new Date() })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.get("/api/funcionarios", authGuard, async (req, res) => {
  const { data, error } = await supabaseAdmin.from('funcionarios').select('*').order('nome');
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.post("/api/funcionarios", authGuard, async (req, res) => {
  const { nome, email, setor } = req.body;
  const { data, error } = await supabaseAdmin.from('funcionarios').insert({ nome, email, setor }).select().single();
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// --- Frontend & Server Startup ---

async function setupFrontend() {
  if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
    try {
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } catch (e) {
      console.error("Vite failed to load:", e);
    }
  } else {
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      const indexPath = path.join(distPath, "index.html");
      res.sendFile(indexPath, (err) => {
        if (err) {
          res.status(500).send("Frontend assets not found. Path: " + indexPath);
        }
      });
    });
  }
}

// Start server if not on Vercel
if (!process.env.VERCEL) {
  setupFrontend().then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  });
} else {
  // On Vercel, we just need to ensure routes are set up for the function
  const distPath = path.join(__dirname, "dist");
  app.use(express.static(distPath));
  
  // Only add the catch-all if it's not an API route
  // Note: Vercel routes in vercel.json usually handle this, but for monolith it's safer here too
  app.get("*", (req, res) => {
    // Skip API routes to avoid infinite loops if vercel.json is misconfigured
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ error: "API route not found" });
    }
    const indexPath = path.join(distPath, "index.html");
    res.sendFile(indexPath, (err) => {
      if (err) {
        res.status(500).send("Frontend not built. Please check Vercel build logs.");
      }
    });
  });
}

export default app;
