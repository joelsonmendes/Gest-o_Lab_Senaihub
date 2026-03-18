export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface Laboratory {
  id: string;
  name: string;
  location: string;
  capacity: number;
  description?: string;
  status: 'AVAILABLE' | 'BUSY' | 'MAINTENANCE';
}

export interface Instrument {
  id: string;
  name: string;
  patrimony: string;
  category: string;
  status: 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE';
  laboratoryId: string;
  calibrationStatus: 'VALID' | 'EXPIRED' | 'PENDING';
}
