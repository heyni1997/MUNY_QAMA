import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'qama.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

let data = { 
  users: [], vinculos: [], registros: [], fotos_medicamento: [], 
  rangos_alerta: [], examenes: [], recordatorios: [], historial_tratamientos: [],
  sintomas_paciente: [], sintomas_personalizados: []
};

if (fs.existsSync(DB_FILE)) {
  try { 
    const guardado = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); 
    data = { ...data, ...guardado }; 
  } catch(e){ console.error("Error leyendo BD:", e); }
}

function save() { fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2)); }

const db = {
  pragma: () => {}, exec: () => {},
  prepare: (sql) => {
    return {
      run: (...args) => {
        if (sql.includes('INSERT INTO users')) {
          const userObj = args[0]; 
          const id = data.users.length ? Math.max(...data.users.map(u => u.id)) + 1 : 1;
          data.users.push({ id, ...userObj, hogar_id: id });
          save(); return { lastInsertRowid: id };
        }
        if (sql.includes('INSERT INTO vinculos')) {
          const [cuidador_id, paciente_id] = args;
          if(!data.vinculos.some(v => v.cuidador_id === cuidador_id && v.paciente_id === paciente_id)) {
            data.vinculos.push({ id: Date.now(), cuidador_id, paciente_id });
            save();
          }
          return {};
        }
        if (sql.includes('INSERT INTO registros')) {
          const [paciente_id, fecha, health_data_cifrado] = args;
          const id = data.registros.length ? Math.max(...data.registros.map(r => r.id)) + 1 : 1;
          data.registros.push({ id, paciente_id: Number(paciente_id), fecha, health_data_cifrado, created_at: new Date().toISOString() });
          save(); return { lastInsertRowid: id };
        }
        if (sql.includes('DELETE FROM registros')) {
          const [id, paciente_id] = args;
          data.registros = data.registros.filter(r => !(r.id === Number(id) && r.paciente_id === Number(paciente_id)));
          save(); return {};
        }
        if (sql.includes('INSERT INTO rangos_alerta')) {
          const [paciente_id, tipo, min_valor, max_valor, etiqueta] = args;
          const id = data.rangos_alerta.length ? Math.max(...data.rangos_alerta.map(r => r.id)) + 1 : 1;
          data.rangos_alerta.push({ id, paciente_id: Number(paciente_id), tipo, min_valor, max_valor, etiqueta });
          save(); return { lastInsertRowid: id };
        }
        if (sql.includes('INSERT INTO sintomas_paciente')) {
          const [paciente_id, descripcion, fecha] = args;
          const id = Date.now();
          data.sintomas_paciente.push({ id, paciente_id: Number(paciente_id), descripcion, fecha, estado: 'pendiente' });
          save(); return { lastInsertRowid: id };
        }
        if (sql.includes('UPDATE sintomas_paciente SET estado')) {
          const [id] = args;
          const sintoma = data.sintomas_paciente.find(s => s.id === Number(id));
          if(sintoma) { sintoma.estado = 'corroborado'; save(); }
          return {};
        }
        if (sql.includes('INSERT INTO sintomas_personalizados')) {
          const [paciente_id, nombre] = args;
          if(!data.sintomas_personalizados) data.sintomas_personalizados = [];
          data.sintomas_personalizados.push({ id: Date.now(), paciente_id: Number(paciente_id), nombre });
          save(); return {};
        }
        if (sql.includes('DELETE FROM sintomas_personalizados')) {
          const [id, paciente_id] = args;
          data.sintomas_personalizados = data.sintomas_personalizados.filter(s => !(s.id === Number(id) && s.paciente_id === Number(paciente_id)));
          save(); return {};
        }
        return {};
      },
      get: (...args) => {
        if (sql.includes('SELECT * FROM users WHERE username = ?')) return data.users.find(u => u.username === args[0]);
        if (sql.includes('SELECT id FROM users WHERE codigo_vinculo = ?')) return data.users.find(u => u.codigo_vinculo === args[0]);
        if (sql.includes('SELECT id, username, role, codigo_vinculo FROM users WHERE id = ?')) return data.users.find(u => u.id === args[0]);
        return null;
      },
      all: (...args) => {
        if (sql.includes('FROM users u JOIN vinculos v')) return data.vinculos.filter(v => v.cuidador_id === Number(args[0])).map(v => data.users.find(u => u.id === v.paciente_id)).filter(Boolean);
        if (sql.includes('SELECT * FROM registros WHERE paciente_id = ?')) return data.registros.filter(r => r.paciente_id === Number(args[0])).sort((a,b) => b.fecha.localeCompare(a.fecha));
        if (sql.includes('SELECT * FROM rangos_alerta WHERE paciente_id = ?')) return data.rangos_alerta.filter(r => r.paciente_id === Number(args[0]));
        if (sql.includes('SELECT * FROM sintomas_paciente WHERE paciente_id = ?')) return data.sintomas_paciente.filter(s => s.paciente_id === Number(args[0])).sort((a,b) => b.id - a.id);
        if (sql.includes('SELECT * FROM sintomas_personalizados WHERE paciente_id = ?')) return (data.sintomas_personalizados || []).filter(s => s.paciente_id === Number(args[0]));
        return [];
      }
    };
  }
};
export default db;
export const FOTOS_DIR = DATA_DIR;