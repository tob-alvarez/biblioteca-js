async function request(url, options = {}) {
  const res = await fetch(`/api${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) return null;

  const data = await res.json();
  if (!res.ok) {
    const detalle = data.detalles ? `: ${data.detalles.join(', ')}` : '';
    throw new Error(`${data.error}${detalle}`);
  }
  return data;
}

export const librosApi = {
  listar: (q = '') => request(`/libros${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  crear: (libro) => request('/libros', { method: 'POST', body: libro }),
  modificar: (id, libro) => request(`/libros/${id}`, { method: 'PUT', body: libro }),
  eliminar: (id) => request(`/libros/${id}`, { method: 'DELETE' }),
};

export const prestamosApi = {
  listar: (estado = '') => request(`/prestamos${estado ? `?estado=${estado}` : ''}`),
  crear: (prestamo) => request('/prestamos', { method: 'POST', body: prestamo }),
  modificar: (id, prestamo) => request(`/prestamos/${id}`, { method: 'PUT', body: prestamo }),
  devolver: (id) => request(`/prestamos/${id}`, { method: 'PATCH', body: { devuelto: true } }),
  eliminar: (id) => request(`/prestamos/${id}`, { method: 'DELETE' }),
};
