import { Bike, Car, Truck, Bus, CarTaxiFront, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Vehicle type → real Lucide icon. Replaces the emoji (🏍️🚗🚐) that made the
 * old tables read like a chat message rather than an ops dashboard.
 */
const VEHICLE_ICONS: Record<string, LucideIcon> = {
  BIKE: Bike,
  MOTORBIKE: Bike,
  KEKE: CarTaxiFront,
  KEKE_CARGO: CarTaxiFront,
  CAR: Car,
  VAN: Bus,
  LORRY: Truck,
  TRUCK: Truck,
};

export function vehicleIcon(type?: string): LucideIcon {
  return VEHICLE_ICONS[(type || "").toUpperCase()] ?? Truck;
}

export function vehicleLabel(type?: string): string {
  return (type || "BIKE")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function VehicleIcon({
  type,
  className,
}: {
  type?: string;
  className?: string;
}) {
  const Icon = vehicleIcon(type);
  return <Icon className={cn("h-4 w-4", className)} />;
}
