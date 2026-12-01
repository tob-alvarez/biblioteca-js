import { useEffect, useState } from 'react';
import { librosApi } from '../api.js';

const VACIO = { titulo: '', autor: '', isbn: '', anio: '', genero: '', ejemplares: 1 };

export default function Libros({ onPrestar }) {
  const [libros, setLibros] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [form, setForm] = useState(VACIO);
  const [editandoId, setEditandoId] = useState(null);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  async function cargar(q = busqueda) {
    try {
      setLibros(await librosApi.listar(q));
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    cargar('');
  }, []);

  function cambiar(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function editar(libro) {
    setEditandoId(libro.id);
    setForm({
      titulo: libro.titulo,
      autor: libro.autor,
      isbn: libro.isbn,
      anio: libro.anio ?? '',
      genero: libro.genero ?? '',
      ejemplares: libro.ejemplares,
    });
    setError('');
    setMensaje('');
  }

  function cancelar() {
    setEditandoId(null);
    setForm(VACIO);
    setError('');
  }

  async function guardar(e) {
    e.preventDefault();
    setError('');
    setMensaje('');
    const datos = { ...form, ejemplares: Number(form.ejemplares), anio: form.anio === '' ? null : Number(form.anio) };
    try {
      if (editandoId) {
        await librosApi.modificar(editandoId, datos);
        setMensaje('Libro modificado');
      } else {
        await librosApi.crear(datos);
        setMensaje('Libro dado de alta');
      }
      cancelar();
      cargar();
    } catch (e) {
      setError(e.message);
    }
  }

  async function eliminar(libro) {
    if (!confirm(`¿Eliminar "${libro.titulo}"?`)) return;
    setError('');
    setMensaje('');
    try {
      await librosApi.eliminar(libro.id);
      setMensaje('Libro eliminado');
      if (editandoId === libro.id) cancelar();
      cargar();
    } catch (e) {
      setError(e.message);
    }
  }

  function buscar(e) {
    e.preventDefault();
    cargar(busqueda);
  }

  return (
    <div className="row g-4">
      <div className="col-lg-4">
        <div className="card">
          <div className="card-header">{editandoId ? 'Modificar libro' : 'Alta de libro'}</div>
          <div className="card-body">
            <form onSubmit={guardar}>
              <div className="mb-2">
                <label className="form-label">Título</label>
                <input className="form-control" name="titulo" value={form.titulo} onChange={cambiar} required />
              </div>
              <div className="mb-2">
                <label className="form-label">Autor</label>
                <input className="form-control" name="autor" value={form.autor} onChange={cambiar} required />
              </div>
              <div className="mb-2">
                <label className="form-label">
                  ISBN <span className="text-muted small">(código único del libro)</span>
                </label>
                <input
                  className="form-control"
                  name="isbn"
                  value={form.isbn}
                  onChange={cambiar}
                  placeholder="10 o 13 dígitos"
                  required
                />
              </div>
              <div className="row">
                <div className="col mb-2">
                  <label className="form-label">Año</label>
                  <input type="number" className="form-control" name="anio" value={form.anio} onChange={cambiar} />
                </div>
                <div className="col mb-2">
                  <label className="form-label">Ejemplares</label>
                  <input type="number" min="0" className="form-control" name="ejemplares" value={form.ejemplares} onChange={cambiar} required />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label">Género</label>
                <input className="form-control" name="genero" value={form.genero} onChange={cambiar} />
              </div>
              <button className="btn btn-primary me-2">{editandoId ? 'Guardar cambios' : 'Agregar'}</button>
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

        <form className="input-group mb-3" onSubmit={buscar}>
          <input
            className="form-control"
            placeholder="Buscar por título, autor o ISBN"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          <button className="btn btn-outline-primary">Buscar</button>
        </form>

        <div className="table-responsive">
          <table className="table table-striped table-hover align-middle bg-white">
            <thead>
              <tr>
                <th>Título</th>
                <th>Autor</th>
                <th title="Código único del libro">ISBN</th>
                <th>Año</th>
                <th>Disponibles</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {libros.map((libro) => (
                <tr key={libro.id}>
                  <td>
                    {libro.titulo}
                    {libro.genero && <div className="small text-muted">{libro.genero}</div>}
                  </td>
                  <td>{libro.autor}</td>
                  <td>{libro.isbn}</td>
                  <td>{libro.anio}</td>
                  <td>
                    <span className={`badge ${libro.disponibles > 0 ? 'bg-success' : 'bg-danger'}`}>
                      {libro.disponibles} / {libro.ejemplares}
                    </span>
                  </td>
                  <td className="text-end text-nowrap">
                    <button
                      className="btn btn-sm btn-outline-success me-1"
                      disabled={libro.disponibles <= 0}
                      onClick={() => onPrestar(libro)}
                    >
                      Prestar
                    </button>
                    <button className="btn btn-sm btn-outline-primary me-1" onClick={() => editar(libro)}>Editar</button>
                    <button className="btn btn-sm btn-outline-danger" onClick={() => eliminar(libro)}>Eliminar</button>
                  </td>
                </tr>
              ))}
              {libros.length === 0 && (
                <tr>
                  <td colSpan="6" className="text-center text-muted">No hay libros</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
