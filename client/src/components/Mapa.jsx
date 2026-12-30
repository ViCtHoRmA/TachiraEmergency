import { BBOX_SAN_CRISTOBAL, ETIQUETAS_TIPO } from '@tachira/shared';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import 'react-leaflet-cluster/dist/assets/MarkerCluster.css';
import 'react-leaflet-cluster/dist/assets/MarkerCluster.Default.css';
import { Link } from 'react-router-dom';
import { estiloDeTipo } from '../lib/tipos.js';
import { EtiquetaEstado } from './EtiquetaEstado.jsx';

const [SUR, OESTE, NORTE, ESTE] = BBOX_SAN_CRISTOBAL;
const LIMITES = [
  [SUR, OESTE],
  [NORTE, ESTE],
];

/** Ícono circular con el color y la sigla del tipo (F1.1). */
function crearIcono(tipo, seleccionado) {
  const { color, sigla } = estiloDeTipo(tipo);
  const lado = seleccionado ? 38 : 30;
  return L.divIcon({
    className: '',
    html: `<span class="marcador${seleccionado ? ' marcador-seleccionado' : ''}" style="background:${color}">${sigla}</span>`,
    iconSize: [lado, lado],
    iconAnchor: [lado / 2, lado / 2],
    popupAnchor: [0, -lado / 2],
  });
}

const ICONOS = new Map();

/** Devuelve el ícono de un tipo, reutilizando los ya creados. */
function icono(tipo, seleccionado) {
  const clave = `${tipo}:${seleccionado}`;
  if (!ICONOS.has(clave)) ICONOS.set(clave, crearIcono(tipo, seleccionado));
  return ICONOS.get(clave);
}

/** Centra el mapa en el establecimiento seleccionado y abre su ventana. */
function SeguirSeleccion({ seleccionado, marcadores, grupo }) {
  const mapa = useMap();
  useEffect(() => {
    const marcador = marcadores.current.get(seleccionado);
    if (!marcador) return;
    if (grupo.current?.zoomToShowLayer) {
      grupo.current.zoomToShowLayer(marcador, () => marcador.openPopup());
    } else {
      mapa.setView(marcador.getLatLng(), Math.max(mapa.getZoom(), 16));
      marcador.openPopup();
    }
  }, [seleccionado, marcadores, grupo, mapa]);
  return null;
}

/**
 * Mapa con los establecimientos agrupados (F1.1), sincronizado con la lista (F1.2).
 *
 * @param {{ establecimientos: object[], seleccionado: number | null,
 *   onSeleccionar: (id: number) => void, enlaceFicha: (id: number) => string,
 *   origen: { lat: number, lng: number }, mostrarOrigen: boolean }} props
 */
export default function Mapa({
  establecimientos,
  seleccionado,
  onSeleccionar,
  enlaceFicha,
  origen,
  mostrarOrigen,
}) {
  const marcadores = useRef(new Map());
  const grupo = useRef(null);
  return (
    <MapContainer className="mapa" bounds={LIMITES} scrollWheelZoom>
      <TileLayer
        attribution='&copy; colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      {mostrarOrigen && (
        <CircleMarker
          center={[origen.lat, origen.lng]}
          radius={8}
          pathOptions={{ color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}
        >
          <Popup>Tu ubicación</Popup>
        </CircleMarker>
      )}
      <MarkerClusterGroup
        ref={grupo}
        chunkedLoading
        showCoverageOnHover={false}
        maxClusterRadius={50}
      >
        {establecimientos.map((est) => (
          <Marker
            key={est.id}
            position={[est.lat, est.lng]}
            icon={icono(est.tipo, est.id === seleccionado)}
            title={est.nombre}
            alt={`${ETIQUETAS_TIPO[est.tipo] ?? est.tipo}: ${est.nombre}`}
            ref={(marcador) => {
              if (marcador) marcadores.current.set(est.id, marcador);
              else marcadores.current.delete(est.id);
            }}
            eventHandlers={{ click: () => onSeleccionar(est.id) }}
          >
            <Popup>
              <strong>{est.nombre}</strong>
              <br />
              {ETIQUETAS_TIPO[est.tipo] ?? est.tipo}
              <br />
              <EtiquetaEstado estado={est.estado} />
              <br />
              <Link to={enlaceFicha(est.id)}>Ver ficha</Link>
            </Popup>
          </Marker>
        ))}
      </MarkerClusterGroup>
      <SeguirSeleccion seleccionado={seleccionado} marcadores={marcadores} grupo={grupo} />
    </MapContainer>
  );
}
