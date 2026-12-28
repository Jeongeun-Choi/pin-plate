export const parseCoordinate = (value: string | null, maxAbsolute: number) => {
  if (value === null || value.trim() === '') return null;

  const coordinate = Number(value);
  return Number.isFinite(coordinate) && Math.abs(coordinate) <= maxAbsolute
    ? coordinate
    : null;
};
