let userRole = null;
let pacienteActualId = null;
let registros = [];

// --- 1. MENÚ INTERACTIVO ---
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    e.currentTarget.classList.add('active');
    document.getElementById(e.currentTarget.dataset.target).classList.add('active');
  });
});

const authSection = document.getElementById("authSection");
const registerSection = document.getElementById("registerSection");

document.getElementById("btnShowRegister")?.addEventListener("click", () => {
  authSection.classList.remove("active");
  registerSection.classList.add("active");
});
document.getElementById("btnShowLogin")?.addEventListener("click", () => {
  registerSection.classList.remove("active");
  authSection.classList.add("active");
});

// --- 2. MANEJO DE FORMULARIOS (3 ROLES) ---
document.getElementById("regRole")?.addEventListener("change", (e) => {
  const rol = e.target.value;
  document.getElementById("camposEnfermero").style.display = "none";
  document.getElementById("camposCuidador").style.display = "none";
  document.getElementById("camposPaciente").style.display = "none";

  if (rol === "enfermero") document.getElementById("camposEnfermero").style.display = "block";
  if (rol === "cuidador") document.getElementById("camposCuidador").style.display = "block";
  if (rol === "paciente") document.getElementById("camposPaciente").style.display = "block";
});
document.getElementById("regRole")?.dispatchEvent(new Event('change'));

// --- 3. ENVIAR REGISTRO ---
document.getElementById("btnRegisterSubmit")?.addEventListener("click", async () => {
  const role = document.getElementById("regRole").value;
  const nombre = document.getElementById("regNombre").value.trim();
  const pass = document.getElementById("regPass").value;
  const fechaNac = document.getElementById("regFechaNac").value;
  
  if (!nombre || !pass) return alert("El Nombre y la Contraseña son obligatorios");

  const body = { 
    username: nombre, 
    password: pass, 
    role: role, 
    fecha_nacimiento: fechaNac || null,
    genero: document.getElementById("regGenero")?.value || "",
    telefono: document.getElementById("regTelefono")?.value || "",
    email: document.getElementById("regEmail")?.value || "",
    ciudad: document.getElementById("regCiudad")?.value || ""
  };

  if (role === 'enfermero') {
    body.matricula = document.getElementById("regMatricula")?.value || "";
    body.especialidad = document.getElementById("regEspecialidad")?.value || "";
    body.institucion = document.getElementById("regInstitucion")?.value || "";
  } else if (role === 'cuidador') {
    body.parentesco = document.getElementById("regParentesco")?.value || "";
  } else if (role === 'paciente') {
    body.profesion = document.getElementById("regProfesionPaciente")?.value || "";
    body.doctor_nombre = document.getElementById("regDoctorNombre")?.value || "";
    body.doctor_telefono = document.getElementById("regDoctorTel")?.value || "";
  }

  try {
    const res = await fetch("/api/register", { 
      method: "POST", 
      headers: { "Content-Type": "application/json" }, 
      body: JSON.stringify(body) 
    });
    
    const data = await res.json();
    
    if (res.ok) {
      alert(`✅ ¡Registro exitoso!\n\n🔑 Tu código es: ${data.codigoVinculo}\n\nAhora puedes iniciar sesión.`);
      document.getElementById("regMsg").innerHTML = `✅ Registrado.<br>🔑 Tu código: <strong>${data.codigoVinculo}</strong>`;
      setTimeout(() => { window.location.reload(); }, 4000);
    } else {
  alert("❌ El servidor dice: " + (data.error || "Desconocido") + "\n\nDatos enviados:\n" + JSON.stringify(body, null, 2));
}
  } catch (e) {
    alert("❌ Error de conexión. Asegúrate de que el servidor esté encendido (npm start).");
  }
});

// --- 4. LOGIN Y SESIÓN ---
document.getElementById("btnLogin")?.addEventListener("click", async () => {
  const res = await fetch("/api/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: document.getElementById("authUser").value, password: document.getElementById("authPass").value })
  });
  const data = await res.json();
  if (res.ok) { userRole = data.user.role; iniciarApp(); }
  else alert(data.error || "Error al iniciar sesión");
});

document.getElementById("btnLogout")?.addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST" });
  location.reload();
});

function iniciarApp() {
  authSection.classList.remove("active");
  registerSection.classList.remove("active");
  document.getElementById("appContainer").style.display = "block";
  
  if (userRole === "paciente") {
    document.getElementById("formularioCuidador").style.display = "none";
    document.getElementById("registroInicialCard").style.display = "none";
    document.getElementById("crearPacienteSection").style.display = "none";
    document.getElementById("sintomasCustomSection").style.display = "none";
    document.getElementById("bandejaSintomas").style.display = "none";
    document.getElementById("formularioPaciente").style.display = "block";
    document.getElementById("tarjetaMisSintomas").style.display = "block";
  } else {
    document.getElementById("formularioCuidador").style.display = "block";
    document.getElementById("formularioPaciente").style.display = "none";
    document.getElementById("tarjetaMisSintomas").style.display = "none";
    document.getElementById("crearPacienteSection").style.display = "block";
    document.getElementById("sintomasCustomSection").style.display = "block";
    document.getElementById("bandejaSintomas").style.display = "block";
  }
  cargarMisPacientes();
  
  // Tutorial
  if(typeof mostrarTutorial === 'function') mostrarTutorial(userRole, "Usuario");
}

// --- 5. MULTI-PACIENTE Y REGISTROS ---
async function cargarMisPacientes() {
  const res = await fetch("/api/mis-pacientes");
  const pacientes = await res.json();
  const select = document.getElementById("selectPaciente");
  select.innerHTML = "";
  if (pacientes.length === 0) { select.innerHTML = '<option value="">Sin pacientes</option>'; return; }
  pacientes.forEach(p => { const opt = document.createElement("option"); opt.value = p.id; opt.textContent = p.username; select.appendChild(opt); });
  pacienteActualId = pacientes[0].id;
  select.value = pacienteActualId;
  select.addEventListener("change", (e) => { pacienteActualId = e.target.value; recargarTodo(); });
  recargarTodo();
}

document.getElementById("btnCrearPaciente")?.addEventListener("click", async () => {
  const nombre = document.getElementById("nuevoPacienteNombre").value.trim();
  const fechaNac = document.getElementById("nuevoPacienteFecha").value;
  const pass = document.getElementById("nuevoPacientePass").value;
  if (!nombre || !pass || !fechaNac) return alert("Nombre, Fecha Nac. y Contraseña son obligatorios.");
  const iniciales = nombre.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
  const codigoGenerado = iniciales + fechaNac.replace(/-/g, "");
  const body = { nombre, password: pass, codigo: codigoGenerado, fecha_nacimiento: fechaNac, genero: document.getElementById("nuevoPacienteGenero").value, telefono: document.getElementById("nuevoPacienteTel").value, email: document.getElementById("nuevoPacienteEmail").value, profesion: document.getElementById("nuevoPacienteProfesion").value, doctor_nombre: document.getElementById("nuevoPacienteDoc").value, doctor_telefono: document.getElementById("nuevoPacienteDocTel").value };
  const res = await fetch("/api/crear-paciente", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (res.ok) { alert(`✅ Paciente ${nombre} registrado.\n🔑 Código: ${codigoGenerado}`); document.getElementById("nuevoPacienteNombre").value = ""; document.getElementById("nuevoPacientePass").value = ""; cargarMisPacientes(); } else alert("Error al crear el paciente");
});

function recargarTodo() {
  if (!pacienteActualId) return;
  cargarRegistros(); cargarSintomas(); cargarSintomasCustom();
}

async function cargarRegistros() {
  const res = await fetch(`/api/registros?paciente_id=${pacienteActualId}`);
  if (!res.ok) return;
  const data = await res.json();
  registros = data.map(r => ({ id: r.id, fecha: r.fecha, ...r.healthData }));
  document.getElementById("registroInicialCard").style.display = (userRole !== "paciente" && registros.length === 0) ? "block" : "none";
  const tbody = document.querySelector("#tablaHistorial tbody");
  tbody.innerHTML = registros.length ? "" : '<tr><td colspan="3" style="text-align:center;">No hay registros.</td></tr>';
  registros.forEach(r => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${r.fecha.split("-").reverse().join("/")}</td><td>PA: ${r.presion || "—"} | Peso: ${r.peso || "—"}kg | Temp: ${r.temp || "—"}°C <br> FC: ${r.fc || "—"} | Glucosa: ${r.glucosa || "—"} | Talla: ${r.talla || "—"}cm</td><td><button onclick="borrarReg(${r.id})" style="background:none;color:red;border:none;">✕</button></td>`;
    tbody.appendChild(tr);
  });
}
window.borrarReg = async (id) => { if(confirm("¿Borrar?")) { await fetch(`/api/registros/${id}?paciente_id=${pacienteActualId}`, { method: "DELETE" }); cargarRegistros(); } }

document.getElementById("formRegistro")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const healthData = { presion: document.getElementById("pa").value, peso: document.getElementById("peso").value, temp: document.getElementById("temp").value, talla: document.getElementById("talla").value, fc: document.getElementById("fc").value, glucosa: document.getElementById("glucosa").value, orina: document.getElementById("orina").value, sintomas: Array.from(document.querySelectorAll(".sintomas input:checked")).map(cb => cb.value) };
  const otros = document.getElementById("otrosSintomas").value.trim();
  if (otros) healthData.sintomas.push(otros);
  const res = await fetch("/api/registros", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paciente_id: pacienteActualId, fecha: document.getElementById("fecha").value, healthData }) });
  if (res.ok) { alert("Registro guardado."); document.getElementById("formRegistro").reset(); cargarRegistros(); }
});

document.getElementById("btnGuardarInicial")?.addEventListener("click", async () => {
  const healthData = { presion: document.getElementById("initPa").value, peso: document.getElementById("initPeso").value, temp: document.getElementById("initTemp").value, talla: document.getElementById("initTalla").value, fc: document.getElementById("initFc").value, glucosa: document.getElementById("initGlucosa").value, sintomas: ["Registro Inicial Basal"] };
  const res = await fetch("/api/registros", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paciente_id: pacienteActualId, fecha: new Date().toISOString().split("T")[0], healthData }) });
  if (res.ok) { alert("Registro Inicial guardado."); document.getElementById("registroInicialCard").style.display = "none"; cargarRegistros(); }
});

document.getElementById("btnAgregarSintomaCustom")?.addEventListener("click", async () => {
  const nombre = document.getElementById("nuevoSintomaCustom").value.trim();
  if(!nombre) return;
  await fetch("/api/sintomas-personalizados", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paciente_id: pacienteActualId, nombre }) });
  document.getElementById("nuevoSintomaCustom").value = "";
  cargarSintomasCustom();
});

async function cargarSintomasCustom() {
  const res = await fetch(`/api/sintomas-personalizados?paciente_id=${pacienteActualId}`);
  if (!res.ok) return;
  const sintomas = await res.json();
  const contAjustes = document.getElementById("listaSintomasCustom");
  if(contAjustes) { contAjustes.innerHTML = sintomas.length ? "" : "<p>No hay síntomas personalizados.</p>"; sintomas.forEach(s => { contAjustes.innerHTML += `<div style="background:#F0F4F8;padding:8px;margin-bottom:5px;border-radius:8px;display:flex;justify-content:space-between;"><span>${s.nombre}</span><button onclick="borrarSintomaCustom(${s.id})" style="background:none;color:red;border:none;width:auto;">✕</button></div>`; }); }
  const contForm = document.getElementById("contenedorSintomasCustom");
  if(contForm) { contForm.innerHTML = ""; sintomas.forEach(s => { const label = document.createElement("label"); label.innerHTML = `<input type="checkbox" value="${s.nombre}" /> ${s.nombre}`; contForm.appendChild(label); }); }
}
window.borrarSintomaCustom = async (id) => { await fetch(`/api/sintomas-personalizados/${id}?paciente_id=${pacienteActualId}`, { method: "DELETE" }); cargarSintomasCustom(); };

document.getElementById("btnReportarSintoma")?.addEventListener("click", async () => {
  const desc = document.getElementById("sintomaPaciente").value.trim();
  if(!desc) return;
  await fetch("/api/reportar-sintoma", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paciente_id: pacienteActualId, descripcion: desc, fecha: new Date().toISOString().split("T")[0] }) });
  document.getElementById("sintomaPaciente").value = ""; cargarSintomas();
});

async function cargarSintomas() {
  const res = await fetch(`/api/sintomas?paciente_id=${pacienteActualId}`);
  if (!res.ok) return;
  const sintomas = await res.json();
  if(userRole !== "paciente") {
    const pendientes = sintomas.filter(s => s.estado === 'pendiente');
    const cont = document.getElementById("listaSintomasPendientes");
    cont.innerHTML = pendientes.length ? "" : "<p>No hay síntomas pendientes.</p>";
    pendientes.forEach(s => { cont.innerHTML += `<div style="background:#FFF3CD; padding:10px; border-radius:8px; margin-bottom:5px;"><strong>${s.fecha}:</strong> ${s.descripcion}<button onclick="corroborarSintoma(${s.id})" style="margin-top:5px; background:#7BA6A1; color:white; width:100%; padding:5px; border-radius:5px; border:none;">✔ Corroborar</button></div>`; });
  } else {
    const cont = document.getElementById("listaMisSintomas");
    cont.innerHTML = sintomas.length ? "" : "<p>No has reportado síntomas.</p>";
    sintomas.forEach(s => { const color = s.estado === 'pendiente' ? '#FFF3CD' : '#D4EDDA'; cont.innerHTML += `<div style="background:${color}; padding:10px; border-radius:8px; margin-bottom:5px;"><strong>${s.fecha}:</strong> ${s.descripcion} <br><small>${s.estado}</small></div>`; });
  }
}
window.corroborarSintoma = async (id) => { await fetch(`/api/sintomas/${id}/corroborar`, { method: "PUT" }); cargarSintomas(); };

// --- 6. GUÍA INTERACTIVA ---
const pasosGuia = [ { icon: "🧘‍♂️", titulo: "Paso 1: Preparación", texto: "Siéntate y descansa 5 minutos antes. No fumes ni tomes café." }, { icon: "🪑", titulo: "Paso 2: Postura", texto: "Espalda apoyada, pies en el suelo, sin cruzar piernas." }, { icon: "🖐️", titulo: "Paso 3: Pulso", texto: "Coloca los dedos en la muñeca, cuenta los latidos en 30s y multiplica por 2." }, { icon: "🩸", titulo: "Paso 4: Medición", texto: "Usa un tensiómetro manual. Infla y suelta el aire lentamente." }, { icon: "📝", titulo: "Paso 5: Registro", texto: "Anota el promedio en la app para tu médico." } ];
let pasoActualGuia = 0;
function renderizarGuia() { const cont = document.getElementById("guiaContenido"); if (!cont) return; const paso = pasosGuia[pasoActualGuia]; cont.innerHTML = `<div class="fade-in-step"><div class="guia-icon">${paso.icon}</div><h3 class="guia-titulo">${paso.titulo}</h3><p class="guia-texto">${paso.texto}</p></div>`; document.getElementById("guiaProgreso").textContent = `${pasoActualGuia + 1} / ${pasosGuia.length}`; document.getElementById("btnGuiaPrev").style.opacity = pasoActualGuia === 0 ? "0.5" : "1"; document.getElementById("btnGuiaPrev").style.pointerEvents = pasoActualGuia === 0 ? "none" : "auto"; document.getElementById("btnGuiaNext").textContent = pasoActualGuia === pasosGuia.length - 1 ? "Finalizar ✔" : "Siguiente ➡"; }
document.getElementById("btnGuiaNext")?.addEventListener("click", () => { if (pasoActualGuia < pasosGuia.length - 1) { pasoActualGuia++; renderizarGuia(); } else { pasoActualGuia = 0; renderizarGuia(); alert("¡Guía completada!"); } });
document.getElementById("btnGuiaPrev")?.addEventListener("click", () => { if (pasoActualGuia > 0) { pasoActualGuia--; renderizarGuia(); } });

// --- TUTORIAL ---
function mostrarTutorial(role, nombre) {
  if (localStorage.getItem("tutorial_visto_" + role)) return;
  const modal = document.getElementById("modalTutorial");
  const contenido = document.getElementById("tutorialContenido");
  const textoIntro = document.getElementById("tutorialIntroTexto");
  if(!modal) return;
  textoIntro.innerHTML = `Hola <strong>${nombre}</strong>, te explicaremos rápidamente cómo funciona Munay Q'ama.`;
  if (role === "cuidador" || role === "enfermero") {
    contenido.innerHTML = `<div style="margin-bottom: 10px;">👤 <strong>Pacientes:</strong> Arriba puedes cambiar entre los pacientes que cuidas.</div><div style="margin-bottom: 10px;">📝 <strong>Registro:</strong> Anota la presión, peso y síntomas del paciente.</div><div style="margin-bottom: 10px;">🚨 <strong>Reportes:</strong> Revisa los síntomas que tu paciente reporta.</div><div>⚙️ <strong>Ajustes:</strong> Da de alta a nuevos pacientes o personaliza los síntomas.</div>`;
  } else if (role === "paciente") {
    contenido.innerHTML = `<div style="margin-bottom: 10px;">📝 <strong>Inicio:</strong> Aquí verás el resumen de tu salud.</div><div style="margin-bottom: 10px;">🤒 <strong>Reportar:</strong> Usa el botón rojo para avisarle a tu cuidador si te sientes mal.</div><div>💊 <strong>Medicinas:</strong> Revisa los recordatorios de tus pastillas.</div>`;
  }
  modal.style.display = "flex";
  document.getElementById("btnCerrarTutorial").onclick = () => { modal.style.display = "none"; localStorage.setItem("tutorial_visto_" + role, "true"); };
}

// --- INICIO ---
document.getElementById("fecha").value = new Date().toISOString().split("T")[0];
renderizarGuia();
(async () => {
  const res = await fetch("/api/me");
  if (res.ok) { const u = await res.json(); userRole = u.role; iniciarApp(); conectarSSE(); }
})();

function conectarSSE() {
  if(!pacienteActualId) return;
  const sse = new EventSource(`/api/eventos?paciente_id=${pacienteActualId}`);
  sse.onmessage = (e) => {
    const d = JSON.parse(e.data);
    if(d.tipo === 'nuevo_sintoma' && userRole !== 'paciente') { alert(`🚨 ¡El paciente reportó: "${d.descripcion}"!`); cargarSintomas(); }
  };
}