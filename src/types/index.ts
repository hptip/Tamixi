export interface User {
  id: string;
  username: string;
  fullName: string;
  role: 'admin' | 'manager';
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  licenseNumber: string;
  vehiclePlate: string;
  vehicleType: string;
  status: 'available' | 'busy' | 'off';
  createdAt: string;
  updatedAt: string;
}

export interface Trip {
  id: string;
  driverId: string | null;
  driverName?: string;
  customerName: string;
  customerPhone: string;
  pickupAddress: string;
  dropoffAddress: string;
  distance: number;
  fare: number;
  startTime: string;
  endTime: string;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  drivers: {
    total: number;
    available: number;
    busy: number;
    offDuty: number;
  };
  today: {
    totalTrips: number;
    completedTrips: number;
    revenue: number;
  };
  monthlyRevenue: number;
  upcomingTrips: Trip[];
}

export interface ReportStats {
  totalTrips: number;
  completedTrips: number;
  cancelledTrips: number;
  scheduledTrips: number;
  inProgressTrips: number;
  totalRevenue: number;
  totalDistance: number;
  averageFare: number;
  revenueByDriver: {
    driverId: string;
    driverName: string;
    driverStatus: string;
    trips: number;
    revenue: number;
    distance: number;
  }[];
  dailyRevenue: {
    date: string;
    revenue: number;
    trips: number;
  }[];
}

export interface ValidationError {
  code: string;
  message: string;
}
