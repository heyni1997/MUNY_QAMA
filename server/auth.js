import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'munay-qama-jwt-secret';
const SALT_ROUNDS = 10;

export async function registrar(datos) {
  try {
    // Si por alguna razón el nombre o la contraseña llegan vacíos, les ponemos un valor por defecto
    const username = datos.username || "Usuario_" + Date.now();
    const password = datos.password || "123456";
    const role = datos.role || 'paciente';
    
    // Encriptar contraseña
    const hash = await bcrypt.hash(password, SALT_ROUNDS);
    
    // Generar un código simple (Iniciales + Año actual)
    const iniciales = username.substring(0, 2).toUpperCase();
    const fechaParaCodigo = datos.fecha_nacimiento?datos.fecha_nacimiento.replace(/-/g, ""):"0000";
    const codigoPropio = iniciales + new Date().getFullYear();

    // Crear el usuario con TODOS los campos
    const userObj = {
      username: username, 
      password_hash: hash, 
      role: role, 
      codigo_vinculo: codigoPropio,
      fecha_nacimiento: datos.fecha_nacimiento || null,
      genero: datos.genero || null, 
      profesion: datos.profesion || null,
      telefono: datos.telefono || null, 
      email: datos.email || null,
      doctor_nombre: datos.doctor_nombre || null, 
      doctor_telefono: datos.doctor_telefono || null,
      ciudad: datos.ciudad || null,
      parentesco: datos.parentesco || null,
      matricula: datos.matricula || null,
      especialidad: datos.especialidad || null,
      institucion: datos.institucion || null
    };

    const info = db.prepare('INSERT INTO users').run(userObj);
    return { id: info.lastInsertRowid, username, role: userObj.role, codigoVinculo: codigoPropio };
    
  } catch (error) {
    console.error("ERROR EN EL SERVIDOR:", error.message);
    throw new Error('Hubo un problema técnico interno.'); 
  }
}

export async function login(username, password) {
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) return null;
  
  const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  return { token, user: { id: user.id, username: user.username, role: user.role, codigo_vinculo: user.codigo_vinculo } };
}

export function authMiddleware(req, res, next) {
  const token = req.cookies?.qama_token || (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null);
  if (!token) return res.status(401).json({ error: 'Sin sesión' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); } 
  catch { res.status(401).json({ error: 'Sesión inválida' }); }
}