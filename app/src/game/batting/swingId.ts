let swings = 0;

export function nextSwingId(): number {
  swings += 1;
  return swings;
}
