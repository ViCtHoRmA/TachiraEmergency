import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App.jsx';

describe('App', () => {
  it('muestra el botón para llamar al 911', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: /llamar al 911/i })).toHaveAttribute('href', 'tel:911');
  });

  it('muestra el aviso de que no reemplaza la atención de emergencia', () => {
    render(<App />);
    expect(screen.getByRole('note')).toHaveTextContent(
      'Esta app no reemplaza la atención de emergencia',
    );
  });
});
