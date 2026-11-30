export type Role = 'admin' | 'auditor' | 'technician';

export interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: Role;
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  location: string;
  status: 'in_stock' | 'unloaded';
  loaded_at: string;
  loaded_by: string | null;
  unloaded_at: string | null;
  unloaded_by: string | null;
}

export interface Location {
  code: string;
  column: string;
  row: number;
  kind: 'transfer' | 'storage';
  occupied: boolean;
  pallet: Pallet | null;
}

export interface LocationsResponse {
  locations: Location[];
  summary: { capacity: number; occupied: number; free: number };
  generated_at: string;
}

export interface Movement {
  id: number;
  kind: 'load' | 'unload';
  pallet_id: number;
  pallet_number: string;
  from_location: string;
  to_location: string;
  performed_by: string | null;
  created_at: string;
}

export interface Shuttle {
  id: number;
  identifier: string;
  status: string;
  status_label: string;
  battery_percent: number;
  available: boolean;
  last_operation_at: string | null;
  updated_at: string;
}

export interface HistoryPoint {
  date: string;
  occupied: number;
  free: number;
  loads: number;
  unloads: number;
  as_of: string;
}

export interface Dashboard {
  generated_at: string;
  capacity: number;
  occupied: number;
  free: number;
  occupancy_percent: number;
  total_quantity: number;
  history: HistoryPoint[];
  items: { item_name: string; pallets: number; quantity: number }[];
  by_column: { column: string; occupied: number; capacity: number }[];
  oldest_pallets: Pallet[];
}

export interface LoadInput {
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  destination: string;
}
