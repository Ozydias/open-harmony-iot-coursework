import { type SensorReading } from "./model";

export function generateReading(
  previous: SensorReading,
  step: number
): SensorReading {
  const temperature = clamp(previous.temperature + Math.sin(step) * 0.4, -20, 60);
  const humidity = clamp(previous.humidity - Math.cos(step) * 0.8, 0, 100);
  const soilMoisture = clamp(previous.soilMoisture + (step % 2 === 0 ? 1.5 : -1), 0, 100);
  return {
    ...previous,
    temperature: Number(temperature.toFixed(1)),
    humidity: Number(humidity.toFixed(1)),
    soilMoisture: Number(soilMoisture.toFixed(1)),
    source: "simulated",
    collectedAt: `2026-09-20T19:${String(10 + step).padStart(2, "0")}:00+08:00`
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
