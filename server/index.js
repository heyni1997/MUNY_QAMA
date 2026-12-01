import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import db, { FOTOS_DIR } from './db.js';
import { cifrar, descifrar } from './crypto.js';
import { registrar, login, authMiddleware } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'munay-qama-jwt-secret';

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, '..', 'public')));

const upload = multer({ storage: multer.diskStorage({ destination: (req, file, cb) => cb(null, FOTOS_DIR), filename: (req, file, cb) => cb(null, `file-${Date.now()}${path.extname(file.originalname)}`) }) });

/* --- AUTH --- */
app.post('/api/register', async (req, res) => {
  try { 
    res.json(await registrar(req.body)); 
  } catch (e) { 
    console.error("Error en registro:", e); 
    res.status(400).json({ error: e.message || 'Error en los datos' }); 
  }
});
app.post('/api/login', async (req, res) => {
  const result = await login(req.body.username, req.body.password);
  if (!result) return res.status(401).json({ error: 'Credenciales incorrectas' });
  res.cookie('qama_token', result.token, { httpOnly: true, sameSite: 'strict', maxAge: 7 * 24 * 3600 * 1000 });
  res.json(result);
});
app.post('/api/logout', (req, res) => { res.clearCookie('qama_token'); res.json({ ok: true }); });
app.get('/api/me', authMiddleware, (req, res) => res.json(db.prepare('SELECT id, username, role, codigo_vinculo FROM users WHERE id = ?').get(req.user.id)));

/* --- PACIENTES --- */
app.get('/api/mis-pacientes', authMiddleware, (req, res) => {
  if (req.user.role === 'paciente') return res.json([{ id: req.user.id, username: req.user.username }]);
  res.json(db.prepare('SELECT u.id, u.username FROM users u JOIN vinculos v ON u.id = v.paciente_id WHERE v.cuidador_id = ?').all(req.user.id));
});

app.post('/api/crear-paciente', authMiddleware, async (req, res) => {
  if (req.user.role === 'paciente') return res.status(403).json({ error: 'No autorizado' });
  try {
    const userObj = {
      username: req.body.nombre,
      password_hash: await bcrypt.hash(req.body.password, 10),
      role: 'paciente',
      codigo_vinculo: req.body.codigo,
      fecha_nacimiento: req.body.fecha_nacimiento,
      genero: req.body.genero, profesion: req.body.profesion,
      telefono: req.body.telefono, email: req.body.email,
      doctor_nombre: req.body.doctor_nombre, doctor_telefono: req.body.doctor_telefono
    };
    const info = db.prepare('INSERT INTO users').run(userObj);
    const pacienteId = info.lastInsertRowid;
    db.prepare('INSERT INTO vinculos (cuidador_id, paciente_id) VALUES (?, ?)').run(req.user.id, pacienteId);
    res.json({ ok: true, paciente: { id: pacienteId, username: req.body.nombre } });
  } catch (error) { res.status(400).json({ error: 'Nombre ya en uso' }); }
});

/* --- SÍNTOMAS --- */
app.get('/api/sintomas', authMiddleware, (req, res) => res.json(db.prepare('SELECT * FROM sintomas_paciente WHERE paciente_id = ?').all(req.query.paciente_id)));
app.post('/api/reportar-sintoma', authMiddleware, (req, res) => {
  db.prepare('INSERT INTO sintomas_paciente (paciente_id, descripcion, fecha) VALUES (?, ?, ?)').run(req.body.paciente_id, req.body.descripcion, req.body.fecha);
  notificarSSE(req.body.paciente_id, { tipo: 'nuevo_sintoma', descripcion: req.body.descripcion });
  res.json({ ok: true });
});
app.put('/api/sintomas/:id/corroborar', authMiddleware, (req, res) => {
  db.prepare('UPDATE sintomas_paciente SET estado = ? WHERE id = ?').run('corroborado', req.params.id);
  res.json({ ok: true });
});
app.get('/api/sintomas-personalizados', authMiddleware, (req, res) => res.json(db.prepare('SELECT * FROM sintomas_personalizados WHERE paciente_id = ?').all(req.query.paciente_id)));
app.post('/api/sintomas-personalizados', authMiddleware, (req, res) => {
  db.prepare('INSERT INTO sintomas_personalizados (paciente_id, nombre) VALUES (?, ?)').run(req.body.paciente_id, req.body.nombre);
  res.json({ ok: true });
});
app.delete('/api/sintomas-personalizados/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM sintomas_personalizados WHERE id = ? AND paciente_id = ?').run(req.params.id, req.query.paciente_id);
  res.json({ ok: true });
});

/* --- REGISTROS --- */
app.get('/api/registros', authMiddleware, (req, res) => {
  const pid = req.query.paciente_id || req.user.id;
  const rows = db.prepare('SELECT * FROM registros WHERE paciente_id = ?').all(pid);
  res.json(rows.map(r => ({ id: r.id, fecha: r.fecha, healthData: JSON.parse(descifrar(r.health_data_cifrado)) })));
});
app.post('/api/registros', authMiddleware, (req, res) => {
  if (req.user.role === 'paciente') return res.status(403).json({ error: 'Solo el cuidador' });
  const { paciente_id, fecha, healthData } = req.body;
  const info = db.prepare('INSERT INTO registros (paciente_id, fecha, health_data_cifrado) VALUES (?, ?, ?)').run(paciente_id, fecha, cifrar(JSON.stringify(healthData)));
  notificarSSE(paciente_id, { tipo: 'nuevo_registro' });
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.delete('/api/registros/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM registros WHERE id = ? AND paciente_id = ?').run(req.params.id, req.query.paciente_id);
  notificarSSE(req.query.paciente_id, { tipo: 'registro_eliminado' });
  res.json({ ok: true });
});

/* --- SSE --- */
const clientesSSE = new Map();
app.get('/api/eventos', (req, res) => {
  const token = req.cookies?.qama_token;
  if (!token) return res.status(401).end();
  let user; try { user = jwt.verify(token, JWT_SECRET); } catch { return res.status(401).end(); }
  res.setHeader('Content-Type', 'text/event-stream'); res.setHeader('Cache-Control', 'no-cache'); res.setHeader('Connection', 'keep-alive'); res.flushHeaders(); res.write(': conectado\n\n');
  const key = req.query.paciente_id || user.id;
  if (!clientesSSE.has(key)) clientesSSE.set(key, new Set());
  clientesSSE.get(key).add(res);
  req.on('close', () => clientesSSE.get(key)?.delete(res));
});
function notificarSSE(pacienteId, payload) {
  const set = clientesSSE.get(String(pacienteId)); if (!set) return;
  set.forEach(res => { try { res.write(`data: ${JSON.stringify(payload)}\n\n`); } catch { set.delete(res); } });
}
setInterval(() => { clientesSSE.forEach(set => set.forEach(res => { try { res.write(': ping\n\n'); } catch { set.delete(res); } })); }, 30000);

app.listen(PORT, () => console.log(`🌿 Munay Q'ama en http://localhost:${PORT}`));