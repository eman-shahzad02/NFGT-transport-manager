import axios, { AxiosInstance, AxiosRequestConfig, AxiosError } from 'axios';
import { storageService } from './storage';
import { ApiResponse, ApiError } from '../types/api';

class ApiClient {
  private client: AxiosInstance;
  private baseURL: string;

  constructor() {
    this.baseURL = __DEV__ 
      ? 'http://localhost:3000/api' 
      : 'https://api.transportmanager.com/api';
    
    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request interceptor
    this.client.interceptors.request.use(
      async (config) => {
        const token = await storageService.getToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        if (error.response?.status === 401) {
          // Token expired, clear auth
          await storageService.clearAuth();
          // Navigate to login (this would need navigation context)
        }
        return Promise.reject(this.handleError(error));
      }
    );
  }

  private handleError(error: AxiosError): ApiError {
    if (error.response) {
      // Server responded with error status
      return {
        message: (error.response.data as any)?.message || 'Request failed',
        status: error.response.status,
        code: (error.response.data as any)?.code,
      };
    } else if (error.request) {
      // Request made but no response
      return {
        message: 'Network error. Please check your connection.',
      };
    } else {
      // Request setup error
      return {
        message: error.message || 'An unexpected error occurred',
      };
    }
  }

  async get<T>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.get<T>(url, config);
      return { success: true, data: response.data };
    } catch (error) {
      const apiError = this.handleError(error as AxiosError);
      return { success: false, error: apiError.message };
    }
  }

  async post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.post<T>(url, data, config);
      return { success: true, data: response.data };
    } catch (error) {
      const apiError = this.handleError(error as AxiosError);
      return { success: false, error: apiError.message };
    }
  }

  async put<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.put<T>(url, data, config);
      return { success: true, data: response.data };
    } catch (error) {
      const apiError = this.handleError(error as AxiosError);
      return { success: false, error: apiError.message };
    }
  }

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.delete<T>(url, config);
      return { success: true, data: response.data };
    } catch (error) {
      const apiError = this.handleError(error as AxiosError);
      return { success: false, error: apiError.message };
    }
  }
}

export const apiClient = new ApiClient();