import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const db = new DatabaseSync(path.join(dir, '..', 'biblioteca.db'));

db.exec(`
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS libros (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    autor TEXT NOT NULL,
    isbn TEXT NOT NULL UNIQUE,
    anio INTEGER,
    genero TEXT,
    ejemplares INTEGER NOT NULL DEFAULT 1 CHECK (ejemplares >= 0)
  );

  CREATE TABLE IF NOT EXISTS prestamos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    libro_id INTEGER NOT NULL REFERENCES libros(id) ON DELETE CASCADE,
    socio TEXT NOT NULL,
    dni TEXT NOT NULL,
    fecha_prestamo TEXT NOT NULL,
    fecha_devolucion_prevista TEXT NOT NULL,
    fecha_devolucion TEXT
  );
`);

const { total } = db.prepare('SELECT COUNT(*) AS total FROM libros').get();

if (total === 0) {
  const insertar = db.prepare(
    'INSERT INTO libros (titulo, autor, isbn, anio, genero, ejemplares) VALUES (?, ?, ?, ?, ?, ?)'
  );
  insertar.run('Cien años de soledad', 'Gabriel García Márquez', '9780307474728', 1967, 'Novela', 3);
  insertar.run('Ficciones', 'Jorge Luis Borges', '9788420633121', 1944, 'Cuentos', 2);
  insertar.run('Rayuela', 'Julio Cortázar', '9788437604572', 1963, 'Novela', 1);
  insertar.run('El principito', 'Antoine de Saint-Exupéry', '9788498381498', 1943, 'Infantil', 4);
  insertar.run('Clean Code', 'Robert C. Martin', '9780132350884', 2008, 'Informática', 2);
}

export default db;
