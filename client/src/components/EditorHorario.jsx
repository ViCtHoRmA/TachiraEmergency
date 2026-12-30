import { DIAS_SEMANA, ETIQUETAS_DIA } from '@tachira/shared';

const ORDEN = [1, 2, 3, 4, 5, 6, 0].map((i) => DIAS_SEMANA[i]);

/**
 * Edita el horario semanal como un texto por día («08:00-12:00, 14:00-18:00»).
 * @param {{ textos: Record<string, string>, onCambiar: (textos: Record<string, string>) => void,
 *   errores?: string[], idBase: string }} props
 */
export function EditorHorario({ textos, onCambiar, errores = [], idBase }) {
  return (
    <fieldset className="editor-horario">
      <legend>Horario por día</legend>
      <p className="ayuda">
        Escribe los tramos así: 08:00-12:00, 14:00-18:00. Deja el día vacío si no abre.
      </p>
      {ORDEN.map((dia) => {
        const id = `${idBase}-${dia}`;
        const invalido = errores.includes(dia);
        return (
          <div key={dia} className="campo campo-en-linea">
            <label htmlFor={id}>{ETIQUETAS_DIA[dia]}</label>
            <input
              id={id}
              type="text"
              value={textos[dia] ?? ''}
              placeholder="Cerrado"
              aria-invalid={invalido || undefined}
              aria-describedby={invalido ? `${id}-error` : undefined}
              onChange={(e) => onCambiar({ ...textos, [dia]: e.target.value })}
            />
            {invalido && (
              <p id={`${id}-error`} className="error-campo">
                Usa el formato 08:00-12:00
              </p>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
