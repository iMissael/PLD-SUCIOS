import { useEffect, useState } from 'react';

/** Productos de crédito como opciones [clave, descripción]; los inactivos se marcan. */
export function useProductosCredito(apiUrl, token, recargar = 0) {
  const [productos, setProductos] = useState([]);
  useEffect(() => {
    let vigente = true;
    fetch(`${apiUrl}/productos-credito`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : []))
      .then((lista) => {
        if (vigente) setProductos(lista);
      })
      .catch(() => vigente && setProductos([]));
    return () => {
      vigente = false;
    };
  }, [apiUrl, token, recargar]);
  return productos;
}

export function opcionesProductos(productos) {
  return productos.map((p) => [p.id, p.activo ? p.descripcion : `${p.descripcion} (inactivo)`]);
}
