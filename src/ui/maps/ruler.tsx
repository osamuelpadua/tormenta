import { useContext, useState } from "react";
import { Check, Eraser, Ruler, Undo2, X } from "lucide-react";
import {
  SCALE_UNITS,
  calibrate,
  distanceOf,
  formatDistance,
  formatTravel,
  pathLength,
  toKm,
  travelDays,
  type MapScale,
  type ScaleUnit,
} from "../../domain/map-measure";
import type { MapAsset, MapPoint } from "../../domain/maps";
import { calculate } from "../../domain/calculate";
import { AppContext, AsyncButton } from "../shared";

const SPEEDS = [4.5, 6, 7.5, 9, 12];
// Traces a path over the map and tells how far, and how long, the trip is.
export function RulerPanel({
  points,
  asset,
  scale,
  onScale,
  onPoints,
  onClose,
}: {
  points: MapPoint[];
  asset: MapAsset;
  scale?: MapScale;
  onScale: (scale: MapScale) => Promise<void>;
  onPoints: (points: MapPoint[]) => void;
  onClose: () => void;
}) {
  const app = useContext(AppContext);
  const own = app ? calculate(app.character).speed.total : 9;
  const [speed, setSpeed] = useState(own > 0 ? own : 9);
  const [difficult, setDifficult] = useState(false);
  const [badWeather, setBadWeather] = useState(false);
  const [editing, setEditing] = useState(false);
  const [distance, setDistance] = useState("");
  const [unit, setUnit] = useState<ScaleUnit>(scale?.unit ?? "km");
  const traced = pathLength(points, asset) > 0;
  const total = scale && traced ? distanceOf(points, asset, scale) : undefined;
  const calibrating = editing || !scale;
  const speeds = [...new Set([...SPEEDS, own])]
    .filter((s) => s > 0)
    .sort((a, b) => a - b);
  return (
    <section className="atlas-ruler" aria-label="Régua do mapa">
      <header>
        <Ruler size={18} />
        <strong>Régua</strong>
        <button
          className="icon-button"
          aria-label="Desfazer último ponto"
          title="Desfazer último ponto"
          disabled={!points.length}
          onClick={() => onPoints(points.slice(0, -1))}
        >
          <Undo2 size={17} />
        </button>
        <button
          className="icon-button"
          aria-label="Limpar caminho"
          title="Limpar caminho"
          disabled={!points.length}
          onClick={() => onPoints([])}
        >
          <Eraser size={17} />
        </button>
        <button
          className="icon-button"
          aria-label="Fechar régua"
          title="Fechar régua"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </header>
      {calibrating ? (
        <>
          <p>
            {traced
              ? "Quanto mede o trecho que você traçou?"
              : "Primeiro, a escala: toque nas duas pontas da barra de escala do mapa, ou de um trecho que você conhece."}
          </p>
          {traced && (
            <form
              className="atlas-ruler-scale"
              onSubmit={(e) => e.preventDefault()}
            >
              <input
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                aria-label="Distância do trecho"
                placeholder="200"
                value={distance}
                onChange={(e) => setDistance(e.target.value)}
              />
              <select
                aria-label="Unidade"
                value={unit}
                onChange={(e) => setUnit(e.target.value as ScaleUnit)}
              >
                {SCALE_UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              <AsyncButton
                disabled={!(Number(distance) > 0)}
                action={async () => {
                  await onScale(
                    calibrate(points, asset, Number(distance), unit),
                  );
                  setEditing(false);
                  setDistance("");
                }}
              >
                <Check size={16} />
                Definir escala
              </AsyncButton>
            </form>
          )}
          {editing && (
            <button className="text-button" onClick={() => setEditing(false)}>
              Manter a escala atual
            </button>
          )}
        </>
      ) : (
        <>
          {total === undefined ? (
            <p>Toque no mapa para traçar o caminho, ponto a ponto.</p>
          ) : (
            <p className="atlas-ruler-total" role="status">
              <strong>{formatDistance(total, scale.unit)}</strong>
              {scale.unit !== "m" && (
                <span>
                  {formatTravel(
                    travelDays(toKm(total, scale.unit), speed, {
                      difficult,
                      badWeather,
                    }),
                  )}
                </span>
              )}
            </p>
          )}
          {scale.unit !== "m" && (
            <div className="atlas-ruler-options">
              <label>
                Mais lento do grupo
                <select
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                >
                  {speeds.map((s) => (
                    <option key={s} value={s}>
                      {s.toLocaleString("pt-BR")} m
                    </option>
                  ))}
                </select>
              </label>
              <button
                aria-pressed={difficult}
                onClick={() => setDifficult(!difficult)}
              >
                Terreno difícil
              </button>
              <button
                aria-pressed={badWeather}
                onClick={() => setBadWeather(!badWeather)}
              >
                Clima ruim
              </button>
            </div>
          )}
          <footer>
            <small>
              {scale.unit === "m"
                ? "Escala definida em metros."
                : `Ritmo da Tabela 6-4, p. 270.${scale.unit === "leguas" ? " 1 légua = 6,6 km." : ""}`}
            </small>
            <button className="text-button" onClick={() => setEditing(true)}>
              Ajustar escala
            </button>
          </footer>
        </>
      )}
    </section>
  );
}
