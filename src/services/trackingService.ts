import { useState, useEffect, useRef } from 'react';

export interface Location {
  lat: number;
  lng: number;
  accuracy?: number;
  timestamp: number;
}

export interface RoutePoint {
  lat: number;
  lng: number;
  name?: string;
}

export interface TrackingData {
  currentLocation: Location;
  route: RoutePoint[];
  progress: number;
  eta: string;
  distance: number;
  status: 'idle' | 'moving' | 'paused' | 'completed';
}

class TrackingService {
  private trackingInterval: ReturnType<typeof setInterval> | null = null;
  private currentLocation: Location = {
    lat: 24.4539, // Default Abu Dhabi coordinates
    lng: 54.3773,
    timestamp: Date.now(),
  };

  // Simulate realistic movement between two points
  private interpolateRoute(
    start: { lat: number; lng: number },
    end: { lat: number; lng: number },
    progress: number
  ): Location {
    const lat = start.lat + (end.lat - start.lat) * progress;
    const lng = start.lng + (end.lng - start.lng) * progress;
    
    // Add some randomness for realistic GPS behavior
    const jitter = 0.0001;
    const randomLat = lat + (Math.random() - 0.5) * jitter;
    const randomLng = lng + (Math.random() - 0.5) * jitter;
    
    return {
      lat: randomLat,
      lng: randomLng,
      accuracy: 10 + Math.random() * 20, // 10-30m accuracy
      timestamp: Date.now(),
    };
  }

  // Calculate distance between two points (Haversine formula)
  private calculateDistance(
    start: { lat: number; lng: number },
    end: { lat: number; lng: number }
  ): number {
    const R = 6371; // Earth's radius in km
    const dLat = (end.lat - start.lat) * (Math.PI / 180);
    const dLng = (end.lng - start.lng) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(start.lat * (Math.PI / 180)) *
        Math.cos(end.lat * (Math.PI / 180)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  // Calculate ETA based on distance and average speed
  private calculateETA(distance: number, speed: number = 60): string {
    const timeHours = distance / speed;
    const arrivalTime = new Date(Date.now() + timeHours * 60 * 60 * 1000);
    const hours = arrivalTime.getHours();
    const minutes = arrivalTime.getMinutes();
    return `${hours}:${minutes.toString().padStart(2, '0')}`;
  }

  // Start simulated tracking
  startTracking(
    pickup: { lat: number; lng: number },
    delivery: { lat: number; lng: number },
    onUpdate: (data: TrackingData) => void
  ): void {
    if (this.trackingInterval) {
      this.stopTracking();
    }

    const totalDistance = this.calculateDistance(pickup, delivery);
    let progress = 0;
    const updateInterval = 3000; // Update every 3 seconds
    const progressIncrement = 0.5; // 0.5% progress per update

    this.trackingInterval = setInterval(() => {
      progress += progressIncrement;
      
      if (progress >= 100) {
        progress = 100;
        this.stopTracking();
      }

      const currentLocation = this.interpolateRoute(pickup, delivery, progress / 100);
      const remainingDistance = totalDistance * (1 - progress / 100);
      const eta = this.calculateETA(remainingDistance);

      const trackingData: TrackingData = {
        currentLocation,
        route: [
          { lat: pickup.lat, lng: pickup.lng, name: 'Pickup' },
          { lat: delivery.lat, lng: delivery.lng, name: 'Delivery' },
        ],
        progress,
        eta,
        distance: remainingDistance,
        status: progress >= 100 ? 'completed' : 'moving',
      };

      onUpdate(trackingData);
    }, updateInterval);
  }

  // Stop tracking
  stopTracking(): void {
    if (this.trackingInterval) {
      clearInterval(this.trackingInterval);
      this.trackingInterval = null;
    }
  }

  // Get current location (simulated)
  getCurrentLocation(): Location {
    return this.currentLocation;
  }

  // Generate route points for display
  generateRoutePoints(
    start: { lat: number; lng: number },
    end: { lat: number; lng: number },
    points: number = 10
  ): RoutePoint[] {
    const route: RoutePoint[] = [];
    for (let i = 0; i <= points; i++) {
      const progress = i / points;
      const lat = start.lat + (end.lat - start.lat) * progress;
      const lng = start.lng + (end.lng - start.lng) * progress;
      route.push({ lat, lng });
    }
    return route;
  }

  // Convert city names to coordinates (simplified — UAE / GCC service area)
  getCityCoordinates(city: string): { lat: number; lng: number } {
    const cities: Record<string, { lat: number; lng: number }> = {
      'Abu Dhabi': { lat: 24.4539, lng: 54.3773 },
      'Mussafah': { lat: 24.3368, lng: 54.4903 },
      'Khalifa Port': { lat: 24.4386, lng: 54.4906 },
      'Dubai': { lat: 25.2048, lng: 55.2708 },
      'Jebel Ali': { lat: 24.9908, lng: 55.1002 },
      'Sharjah': { lat: 25.3463, lng: 55.4209 },
      'Ajman': { lat: 25.4052, lng: 55.5139 },
      'Al Ain': { lat: 24.2075, lng: 55.7447 },
      'Ruwais': { lat: 23.9693, lng: 52.5366 },
      'Fujairah': { lat: 25.1288, lng: 56.3265 },
      'KIZAD': { lat: 24.4026, lng: 54.4241 },
      'Riyadh': { lat: 24.7136, lng: 46.6753 },
      'Jeddah': { lat: 21.4858, lng: 39.1925 },
      'Dammam': { lat: 26.4207, lng: 50.0888 },
      'Madinah': { lat: 24.5247, lng: 39.5692 },
      'Doha': { lat: 25.2854, lng: 51.531 },
      'Muscat': { lat: 23.588, lng: 58.3829 },
      'Salalah': { lat: 17.0151, lng: 54.0924 },
      'Kuwait City': { lat: 29.3759, lng: 47.9774 },
    };
    
    return cities[city] || cities['Abu Dhabi']; // Default to Abu Dhabi
  }
}

export const trackingService = new TrackingService();

// React hook for using tracking service
export const useTracking = (orderId?: string) => {
  const [trackingData, setTrackingData] = useState<TrackingData | null>(null);
  const [isTracking, setIsTracking] = useState(false);

  const startTracking = (pickupCity: string, deliveryCity: string) => {
    const pickup = trackingService.getCityCoordinates(pickupCity);
    const delivery = trackingService.getCityCoordinates(deliveryCity);
    
    setIsTracking(true);
    trackingService.startTracking(pickup, delivery, (data) => {
      setTrackingData(data);
      if (data.status === 'completed') {
        setIsTracking(false);
      }
    });
  };

  const stopTracking = () => {
    trackingService.stopTracking();
    setIsTracking(false);
  };

  useEffect(() => {
    return () => {
      stopTracking();
    };
  }, []);

  return {
    trackingData,
    isTracking,
    startTracking,
    stopTracking,
    getCurrentLocation: trackingService.getCurrentLocation.bind(trackingService),
    generateRoutePoints: trackingService.generateRoutePoints.bind(trackingService),
  };
};