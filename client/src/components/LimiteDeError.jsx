import { Component } from 'react';

/**
 * Contiene un fallo de una parte de la pantalla (p. ej. el mapa que no se pudo descargar)
 * para que el resto de la app siga funcionando.
 */
export class LimiteDeError extends Component {
  state = { fallo: false };

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  render() {
    return this.state.fallo ? this.props.alternativa : this.props.children;
  }
}
