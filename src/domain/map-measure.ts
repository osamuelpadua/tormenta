import type { MapAsset, MapPoint } from "./maps";

export const SCALE_UNITS = [
  { id: "km", name: "km", km: 1 },
  // The book does not define a league; this is the traditional measure.
  { id: "leguas", name: "léguas", km: 6.6 },
  { id: "m", name: "metros", km: 0.001 },
] as const;
export type ScaleUnit = (typeof SCALE_UNITS)[number]["id"];
// How many units the whole width of the image represents.
export interface MapScale {
  width: number;
  unit: ScaleUnit;
}
type Size = Pick<MapAsset, "width" | "height">;

// Length of a path as a fraction of the image width.
export function pathLength(points: MapPoint[], size: Size) {
  const ratio = size.height / size.width;
  return points
    .slice(1)
    .reduce(
      (sum, p, i) =>
        sum + Math.hypot(p.x - points[i].x, (p.y - points[i].y) * ratio),
      0,
    );
}
export function calibrate(
  points: MapPoint[],
  size: Size,
  distance: number,
  unit: ScaleUnit,
): MapScale {
  const length = pathLength(points, size);
  if (!(length > 0)) throw new Error("Trace um trecho no mapa primeiro.");
  if (!(Number.isFinite(distance) && distance > 0))
    throw new Error("Informe uma distância maior que zero.");
  return { width: distance / length, unit };
}
export const distanceOf = (points: MapPoint[], size: Size, scale: MapScale) =>
  pathLength(points, size) * scale.width;
export const toKm = (distance: number, unit: ScaleUnit) =>
  distance * SCALE_UNITS.find((u) => u.id === unit)!.km;

// Tabela 6-4 (p. 270): km per hour = speed × 0.5; a day is 8 hours. Difficult
// terrain and bad weather each halve the distance, cumulatively.
export function travelDays(
  km: number,
  speed: number,
  { difficult = false, badWeather = false } = {},
) {
  const perDay =
    speed * 0.5 * 8 * (difficult ? 0.5 : 1) * (badWeather ? 0.5 : 1);
  return perDay > 0 ? km / perDay : Infinity;
}
export function formatTravel(days: number) {
  if (!Number.isFinite(days)) return "sem deslocamento";
  if (days < 1) {
    const minutes = Math.max(1, Math.round(days * 8 * 60));
    if (minutes < 60) return `${minutes} min de viagem`;
    const hours = Math.round(minutes / 30) / 2;
    if (hours < 8)
      return `${hours.toLocaleString("pt-BR")} ${hours < 2 ? "hora" : "horas"} de viagem`;
  }
  const rounded = days < 10 ? Math.round(days * 2) / 2 : Math.round(days);
  return `${rounded.toLocaleString("pt-BR")} ${rounded < 2 ? "dia" : "dias"} de viagem`;
}
export function formatDistance(distance: number, unit: ScaleUnit) {
  return `${distance.toLocaleString("pt-BR", {
    maximumFractionDigits: distance < 10 ? 1 : 0,
  })} ${SCALE_UNITS.find((u) => u.id === unit)!.name}`;
}
