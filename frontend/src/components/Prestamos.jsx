import { useEffect, useState } from 'react';
import { librosApi, prestamosApi } from '../api.js';

function enDias(dias) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function vacio(libroId = '') {
  return { libro_id: libroId, socio: '', dni: '', fecha_devolucion_prevista: enDias(14) };
}

const COLORES = { activo: 'bg-primary', vencido: 'bg-danger', devuelto: 'bg-secondary' };

export default function Prestamos({ libroInicial, onLibroUsado }) {
  const [prestamos, setPrestamos] = useState([]);
  const [libros, setLibros] = useState([]);
  const [estado, setEstado] = useState('');
  const [form, setForm] = useState(vacio(libroInicial?.id ?? ''));
  const [editandoId, setEditandoId] = useState(null);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  async function cargar() {
    try {
      const [listaPrestamos, listaLibros] = await Promise.all([prestamosApi.listar(estado), librosApi.listar()]);
      setPrestamos(listaPrestamos);
      setLibros(listaLibros);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    cargar();
  }, [estado]);

  useEffect(() => {
    if (libroInicial) onLibroUsado();
  }, []);

  function cambiar(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function editar(prestamo) {
    setEditandoId(prestamo.id);
    setForm({
      libro_id: prestamo.libro_id,
      socio: prestamo.socio,
      dni: prestamo.dni,
      fecha_devolucion_prevista: prestamo.fecha_devolucion_prevista,
    });
    setError('');
    setMensaje('');
  }

  function cancelar() {
    setEditandoId(null);
    setForm(vacio());
    setError('');
  }

  async function guardar(e) {
    e.preventDefault();
    setError('');
    setMensaje('');
    try {
      if (editandoId) {
        const { socio, dni, fecha_devolucion_prevista } = form;
        await prestamosApi.modificar(editandoId, { socio, dni, fecha_devolucion_prevista });
        setMensaje('Préstamo modificado');
      } else {
        await prestamosApi.crear({ ...form, libro_id: Number(form.libro_id) });
        setMensaje('Préstamo registrado');
      }
      cancelar();
      cargar();
    } catch (e) {
      setError(e.message);
    }
  }

  async function devolver(prestamo) {
    setError('');
    setMensaje('');
    try {
      await prestamosApi.devolver(prestamo.id);
      setMensaje(`Se registró la devolución de "${prestamo.libro_titulo}"`);
      cargar();
    } catch (e) {
      setError(e.message);
    }
  }

  async function eliminar(prestamo) {
    if (!confirm(`¿Eliminar el préstamo de "${prestamo.libro_titulo}" a ${prestamo.socio}?`)) return;
    setError('');
    setMensaje('');
    try {
      await prestamosApi.eliminar(prestamo.id);
      setMensaje('Préstamo eliminado');
      if (editandoId === prestamo.id) cancelar();
      cargar();
    } catch (e) {
      setError(e.message);
    }
  }

  const librosDisponibles = libros.filter((l) => l.disponibles > 0 || l.id === Number(form.libro_id));

  return (
    <div className="row g-4">
      <div className="col-lg-4">
        <div className="card">
          <div className="card-header">{editandoId ? 'Modificar préstamo' : 'Nuevo préstamo'}</div>
          <div className="card-body">
            <form onSubmit={guardar}>
              <div className="mb-2">
                <label className="form-label">Libro</label>
                <select
                  className="form-select"
                  name="libro_id"
                  value={form.libro_id}
                  onChange={cambiar}
                  disabled={!!editandoId}
                  required
                >
                  <option value="">Seleccionar...</option>
                  {librosDisponibles.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.titulo} ({l.disponibles} disp.)
                    </option>
                  ))}
                </select>
              </div>
              <div className="mb-2">
                <label className="form-label">Socio</label>
                <input className="form-control" name="socio" value={form.socio} onChange={cambiar} required />
              </div>
              <div className="mb-2">
                <label className="form-label">DNI</label>
                <input className="form-control" name="dni" value={form.dni} onChange={cambiar} required />
              </div>
              <div className="mb-3">
                <label className="form-label">Devolver antes del</label>
                <input
                  type="date"
                  className="form-control"
                  name="fecha_devolucion_prevista"
                  value={form.fecha_devolucion_prevista}
                  onChange={cambiar}
                  required
                />
              </div>
              <button className="btn btn-primary me-2">{editandoId ? 'Guardar cambios' : 'Prestar'}</button>
              {editandoId && (
                <button type="button" className="btn btn-secondary" onClick={cancelar}>Cancelar</button>
              )}
            </form>
          </div>
        </div>
      </div>

      <div className="col-lg-8">
        {error && <div className="alert alert-danger">{error}</div>}
        {mensaje && <div className="alert alert-success">{mensaje}</div>}

        <div className="btn-group mb-3">
          {[['', 'Todos'], ['activo', 'Sin devolver'], ['devuelto', 'Devueltos']].map(([valor, texto]) => (
            <button
              key={valor}
              className={`btn ${estado === valor ? 'btn-primary' : 'btn-outline-primary'}`}
              onClick={() => setEstado(valor)}
            >
              {texto}
            </button>
          ))}
        </div>

        <div className="table-responsive">
          <table className="table table-striped table-hover align-middle bg-white">
            <thead>
              <tr>
                <th>Libro</th>
                <th>Socio</th>
                <th>Prestado</th>
                <th>Devolución</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {prestamos.map((p) => (
                <tr key={p.id}>
                  <td>{p.libro_titulo}</td>
                  <td>
                    {p.socio}
                    <div className="small text-muted">DNI {p.dni}</div>
                  </td>
                  <td>{p.fecha_prestamo}</td>
                  <td>{p.fecha_devolucion ?? p.fecha_devolucion_prevista}</td>
                  <td>
                    <span className={`badge ${COLORES[p.estado]}`}>{p.estado}</span>
                  </td>
                  <td className="text-end text-nowrap">
                    {!p.fecha_devolucion && (
                      <>
                        <button className="btn btn-sm btn-outline-success me-1" onClick={() => devolver(p)}>Devolver</button>
                        <button className="btn btn-sm btn-outline-primary me-1" onClick={() => editar(p)}>Editar</button>
                      </>
                    )}
                    <button className="btn btn-sm btn-outline-danger" onClick={() => eliminar(p)}>Eliminar</button>
                  </td>
                </tr>
              ))}
              {prestamos.length === 0 && (
                <tr>
                  <td colSpan="6" className="text-center text-muted">No hay préstamos</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
