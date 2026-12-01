import { Router } from 'express';
import db from '../db.js';

const router = Router();

const SELECT_LIBROS = `
  SELECT l.*,
         l.ejemplares - (
           SELECT COUNT(*) FROM prestamos p
           WHERE p.libro_id = l.id AND p.fecha_devolucion IS NULL
         ) AS disponibles
  FROM libros l
`;

function buscarLibro(id) {
  return db.prepare(`${SELECT_LIBROS} WHERE l.id = ?`).get(id);
}

function prestamosActivos(id) {
  return db
    .prepare('SELECT COUNT(*) AS cantidad FROM prestamos WHERE libro_id = ? AND fecha_devolucion IS NULL')
    .get(id).cantidad;
}

function validar(body) {
  const errores = [];
  const { titulo, autor, isbn, anio, genero, ejemplares } = body;

  if (!titulo || typeof titulo !== 'string' || !titulo.trim()) errores.push('El título es obligatorio');
  if (!autor || typeof autor !== 'string' || !autor.trim()) errores.push('El autor es obligatorio');
  if (!isbn || !/^\d{10}(\d{3})?$/.test(String(isbn))) errores.push('El ISBN debe tener 10 o 13 dígitos');
  if (anio !== undefined && anio !== null && anio !== '') {
    const n = Number(anio);
    if (!Number.isInteger(n) || n < 0 || n > new Date().getFullYear()) errores.push('El año no es válido');
  }
  if (genero !== undefined && genero !== null && typeof genero !== 'string') errores.push('El género no es válido');
  if (!Number.isInteger(Number(ejemplares)) || Number(ejemplares) < 0) {
    errores.push('La cantidad de ejemplares debe ser un entero mayor o igual a 0');
  }

  return errores;
}

function normalizar(body) {
  return [
    body.titulo.trim(),
    body.autor.trim(),
    String(body.isbn),
    body.anio === undefined || body.anio === null || body.anio === '' ? null : Number(body.anio),
    body.genero ? body.genero.trim() : null,
    Number(body.ejemplares),
  ];
}

function isbnRepetido(isbn, idExcluido = 0) {
  return db.prepare('SELECT id FROM libros WHERE isbn = ? AND id <> ?').get(String(isbn), idExcluido);
}

router.get('/', (req, res) => {
  const { q } = req.query;
  if (q) {
    const filtro = `%${q}%`;
    return res.json(
      db.prepare(`${SELECT_LIBROS} WHERE l.titulo LIKE ? OR l.autor LIKE ? OR l.isbn LIKE ? ORDER BY l.titulo`)
        .all(filtro, filtro, filtro)
    );
  }
  res.json(db.prepare(`${SELECT_LIBROS} ORDER BY l.titulo`).all());
});

router.get('/:id', (req, res) => {
  const libro = buscarLibro(req.params.id);
  if (!libro) return res.status(404).json({ error: 'Libro no encontrado' });
  res.json(libro);
});

router.post('/', (req, res) => {
  const errores = validar(req.body);
  if (errores.length) return res.status(400).json({ error: 'Datos inválidos', detalles: errores });
  if (isbnRepetido(req.body.isbn)) return res.status(409).json({ error: 'Ya existe un libro con ese ISBN' });

  const { lastInsertRowid } = db
    .prepare('INSERT INTO libros (titulo, autor, isbn, anio, genero, ejemplares) VALUES (?, ?, ?, ?, ?, ?)')
    .run(...normalizar(req.body));

  res.status(201).location(`/api/libros/${lastInsertRowid}`).json(buscarLibro(lastInsertRowid));
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!buscarLibro(id)) return res.status(404).json({ error: 'Libro no encontrado' });

  const errores = validar(req.body);
  if (errores.length) return res.status(400).json({ error: 'Datos inválidos', detalles: errores });
  if (isbnRepetido(req.body.isbn, id)) return res.status(409).json({ error: 'Ya existe un libro con ese ISBN' });

  const activos = prestamosActivos(id);
  if (Number(req.body.ejemplares) < activos) {
    return res.status(409).json({ error: `No se puede bajar a menos de ${activos} ejemplares: están prestados` });
  }

  db.prepare('UPDATE libros SET titulo = ?, autor = ?, isbn = ?, anio = ?, genero = ?, ejemplares = ? WHERE id = ?')
    .run(...normalizar(req.body), id);

  res.json(buscarLibro(id));
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!buscarLibro(id)) return res.status(404).json({ error: 'Libro no encontrado' });
  if (prestamosActivos(id) > 0) {
    return res.status(409).json({ error: 'No se puede eliminar un libro con préstamos activos' });
  }

  db.prepare('DELETE FROM libros WHERE id = ?').run(id);
  res.status(204).end();
});

export default router;
