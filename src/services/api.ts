// API Service for TaMixi
// Handles all HTTP requests to the backend

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

interface ApiResponse<T> {
  data?: T;
  error?: string;
  errors?: Array<{ code: string; message: string }>;
}

class ApiService {
  private token: string | null = null;

  constructor() {
    // Load token from localStorage on init
    const authData = localStorage.getItem('tamixi_auth');
    if (authData) {
      try {
        const parsed = JSON.parse(authData);
        this.token = parsed.state?.token || null;
      } catch {
        this.token = null;
      }
    }
  }

  setToken(token: string | null) {
    this.token = token;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${API_BASE_URL}/api${endpoint}`;
    
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) {
          // Token expired or invalid
          this.token = null;
          localStorage.removeItem('tamixi_auth');
          window.location.href = '/login';
        }
        return { 
          error: data.error || 'Có lỗi xảy ra',
          errors: data.errors 
        };
      }

      return { data };
    } catch (error) {
      console.error('API Error:', error);
      return { error: 'Không thể kết nối đến server' };
    }
  }

  // Auth
  async login(username: string, password: string) {
    const result = await this.request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });

    if (result.data?.token) {
      this.token = result.data.token;
    }

    return result;
  }

  async verifyToken() {
    return this.request<{ valid: boolean; user: any }>('/auth/verify');
  }

  // Drivers
  async getDrivers() {
    return this.request<any[]>('/drivers');
  }

  async getDriver(id: string) {
    return this.request<any>(`/drivers/${id}`);
  }

  async createDriver(data: any) {
    return this.request<any>('/drivers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateDriver(id: string, data: any) {
    return this.request<any>(`/drivers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteDriver(id: string) {
    return this.request<{ message: string }>(`/drivers/${id}`, {
      method: 'DELETE',
    });
  }

  // Trips
  async getTrips() {
    return this.request<any[]>('/trips');
  }

  async getTrip(id: string) {
    return this.request<any>(`/trips/${id}`);
  }

  async createTrip(data: any) {
    return this.request<any>('/trips', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateTrip(id: string, data: any) {
    return this.request<any>(`/trips/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteTrip(id: string) {
    return this.request<{ message: string }>(`/trips/${id}`, {
      method: 'DELETE',
    });
  }

  async updateTripStatus(id: string, status: string) {
    return this.request<any>(`/trips/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  // Reports
  async getReports(startDate?: string, endDate?: string) {
    let query = '';
    if (startDate && endDate) {
      query = `?startDate=${startDate}&endDate=${endDate}`;
    }
    return this.request<any>(`/reports${query}`);
  }

  // Dashboard
  async getDashboard() {
    return this.request<any>('/dashboard');
  }

  // Health check
  async healthCheck() {
    return this.request<{ status: string; timestamp: string; database: string }>('/health');
  }
}

export const api = new ApiService();
export default api;
