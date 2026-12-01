import { Router } from 'express';
import db from '../db.js';

const router = Router();

const SELECT_PRESTAMOS = `
  SELECT p.*,
         l.titulo AS libro_titulo,
         l.autor AS libro_autor,
         CASE
           WHEN p.fecha_devolucion IS NOT NULL THEN 'devuelto'
           WHEN p.fecha_devolucion_prevista < date('now', 'localtime') THEN 'vencido'
           ELSE 'activo'
         END AS estado
  FROM prestamos p
  JOIN libros l ON l.id = p.libro_id
`;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function hoy() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function buscarPrestamo(id) {
  return db.prepare(`${SELECT_PRESTAMOS} WHERE p.id = ?`).get(id);
}

function disponibles(libroId) {
  return db.prepare(`
    SELECT l.ejemplares - (
      SELECT COUNT(*) FROM prestamos p WHERE p.libro_id = l.id AND p.fecha_devolucion IS NULL
    ) AS disponibles
    FROM libros l WHERE l.id = ?
  `).get(libroId);
}

function validar(body, fechaPrestamo) {
  const errores = [];
  const { socio, dni, fecha_devolucion_prevista } = body;

  if (!socio || typeof socio !== 'string' || !socio.trim()) errores.push('El nombre del socio es obligatorio');
  if (!dni || !/^\d{7,8}$/.test(String(dni))) errores.push('El DNI debe tener 7 u 8 dígitos');
  if (!fecha_devolucion_prevista || !FECHA.test(fecha_devolucion_prevista)) {
    errores.push('La fecha de devolución prevista es obligatoria (AAAA-MM-DD)');
  } else if (fecha_devolucion_prevista < fechaPrestamo) {
    errores.push('La fecha de devolución prevista no puede ser anterior a la del préstamo');
  }

  return errores;
}

router.get('/', (req, res) => {
  const { estado, libroId } = req.query;
  const condiciones = [];
  const parametros = [];

  if (estado === 'devuelto') condiciones.push('p.fecha_devolucion IS NOT NULL');
  if (estado === 'activo') condiciones.push('p.fecha_devolucion IS NULL');
  if (libroId) {
    condiciones.push('p.libro_id = ?');
    parametros.push(Number(libroId));
  }

  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  res.json(db.prepare(`${SELECT_PRESTAMOS} ${where} ORDER BY p.fecha_prestamo DESC, p.id DESC`).all(...parametros));
});

router.get('/:id', (req, res) => {
  const prestamo = buscarPrestamo(req.params.id);
  if (!prestamo) return res.status(404).json({ error: 'Préstamo no encontrado' });
  res.json(prestamo);
});

router.post('/', (req, res) => {
  const fechaPrestamo = hoy();
  const errores = validar(req.body, fechaPrestamo);
  const libroId = Number(req.body.libro_id);
  if (!Number.isInteger(libroId) || libroId <= 0) errores.push('Hay que indicar el libro');
  if (errores.length) return res.status(400).json({ error: 'Datos inválidos', detalles: errores });

  const libro = disponibles(libroId);
  if (!libro) return res.status(404).json({ error: 'Libro no encontrado' });
  if (libro.disponibles <= 0) return res.status(409).json({ error: 'No hay ejemplares disponibles de ese libro' });

  const { lastInsertRowid } = db
    .prepare('INSERT INTO prestamos (libro_id, socio, dni, fecha_prestamo, fecha_devolucion_prevista) VALUES (?, ?, ?, ?, ?)')
    .run(libroId, req.body.socio.trim(), String(req.body.dni), fechaPrestamo, req.body.fecha_devolucion_prevista);

  res.status(201).location(`/api/prestamos/${lastInsertRowid}`).json(buscarPrestamo(lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const prestamo = buscarPrestamo(req.params.id);
  if (!prestamo) return res.status(404).json({ error: 'Préstamo no encontrado' });
  if (prestamo.fecha_devolucion) return res.status(409).json({ error: 'No se puede modificar un préstamo ya devuelto' });

  const errores = validar(req.body, prestamo.fecha_prestamo);
  if (errores.length) return res.status(400).json({ error: 'Datos inválidos', detalles: errores });

  db.prepare('UPDATE prestamos SET socio = ?, dni = ?, fecha_devolucion_prevista = ? WHERE id = ?')
    .run(req.body.socio.trim(), String(req.body.dni), req.body.fecha_devolucion_prevista, prestamo.id);

  res.json(buscarPrestamo(prestamo.id));
});

router.patch('/:id', (req, res) => {
  const prestamo = buscarPrestamo(req.params.id);
  if (!prestamo) return res.status(404).json({ error: 'Préstamo no encontrado' });
  if (req.body.devuelto !== true) return res.status(400).json({ error: 'Enviar { "devuelto": true } para registrar la devolución' });
  if (prestamo.fecha_devolucion) return res.status(409).json({ error: 'El préstamo ya fue devuelto' });

  db.prepare('UPDATE prestamos SET fecha_devolucion = ? WHERE id = ?').run(hoy(), prestamo.id);
  res.json(buscarPrestamo(prestamo.id));
});

router.delete('/:id', (req, res) => {
  const prestamo = buscarPrestamo(req.params.id);
  if (!prestamo) return res.status(404).json({ error: 'Préstamo no encontrado' });

  db.prepare('DELETE FROM prestamos WHERE id = ?').run(prestamo.id);
  res.status(204).end();
});

export default router;
