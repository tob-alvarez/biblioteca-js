import { useState } from 'react';
import Libros from './components/Libros.jsx';
import Prestamos from './components/Prestamos.jsx';

export default function App() {
  const [seccion, setSeccion] = useState('libros');
  const [libroAPrestar, setLibroAPrestar] = useState(null);

  function prestar(libro) {
    setLibroAPrestar(libro);
    setSeccion('prestamos');
  }

  return (
    <>
      <nav className="navbar navbar-expand navbar-dark bg-primary mb-4">
        <div className="container">
          <span className="navbar-brand">Biblioteca</span>
          <ul className="navbar-nav">
            <li className="nav-item">
              <button
                className={`nav-link btn btn-link ${seccion === 'libros' ? 'active' : ''}`}
                onClick={() => setSeccion('libros')}
              >
                Libros
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link btn btn-link ${seccion === 'prestamos' ? 'active' : ''}`}
                onClick={() => setSeccion('prestamos')}
              >
                Préstamos
              </button>
            </li>
          </ul>
        </div>
      </nav>

      <main className="container pb-5">
        {seccion === 'libros' ? (
          <Libros onPrestar={prestar} />
        ) : (
          <Prestamos libroInicial={libroAPrestar} onLibroUsado={() => setLibroAPrestar(null)} />
        )}
      </main>
    </>
  );
}
