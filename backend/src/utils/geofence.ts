const EARTH_RADIUS_METERS = 6_371_000;

interface Coordinates {
  latitude: number;
  longitude: number;
}

export function calculateDistance(
  point1: Coordinates,
  point2: Coordinates,
): number {
  const toRadians = (degrees: number): number =>
    (degrees * Math.PI) / 180;

  const latitude1 = toRadians(point1.latitude);
  const latitude2 = toRadians(point2.latitude);

  const latitudeDifference = toRadians(
    point2.latitude - point1.latitude,
  );

  const longitudeDifference = toRadians(
    point2.longitude - point1.longitude,
  );

  const a =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(latitude1) *
      Math.cos(latitude2) *
      Math.sin(longitudeDifference / 2) ** 2;

  const centralAngle = 2 * Math.atan2(
    Math.sqrt(a),
    Math.sqrt(1 - a),
  );

  return Math.round(EARTH_RADIUS_METERS * centralAngle);
}

export function isWithinGeofence(
  distance: number,
  radius: number,
): boolean {
  return distance <= radius;
}
