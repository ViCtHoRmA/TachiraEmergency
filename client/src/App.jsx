import { TELEFONO_EMERGENCIA } from '@tachira/shared';

/** Pantalla inicial provisional: se reemplaza por el mapa y la lista en la fase 3. */
export function App() {
  return (
    <div className="app">
      <header className="cabecera">
        <h1>Táchira Emergencia</h1>
        <a className="boton-emergencia" href={`tel:${TELEFONO_EMERGENCIA}`}>
          Llamar al {TELEFONO_EMERGENCIA}
        </a>
      </header>
      <main className="contenido">
        <p className="aviso" role="note">
          Esta app no reemplaza la atención de emergencia.
        </p>
        <p>
          Directorio de servicios de salud y auxilio de San Cristóbal, Táchira. El mapa y la
          búsqueda estarán disponibles pronto.
        </p>
      </main>
    </div>
  );
}
