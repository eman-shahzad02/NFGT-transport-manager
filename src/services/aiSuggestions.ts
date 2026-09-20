import { dataRepository } from './dataRepository';

export interface AISuggestion {
  id: string;
  title: string;
  description: string;
  type: 'load' | 'vehicle' | 'order' | 'invoice' | 'driver' | 'payment' | 'maintenance';
  priority: 'high' | 'medium' | 'low';
  action: string;
  entityId?: string;
  entityType?: string;
}

class AISuggestionService {
  async generateSuggestions(
    userRole: string,
    userId?: string,
    profileId?: string
  ): Promise<AISuggestion[]> {
    const suggestions: AISuggestion[] = [];
    // Role-specific entity ids (e.g. transporter row id) used to scope data.
    const transporterProfileId = profileId;
    
    try {
      // Get relevant data based on role
      const loads = await dataRepository.getLoads();
      const orders = await dataRepository.getOrders();
      const vehicles = await dataRepository.getVehicles();
      const drivers = await dataRepository.getDrivers();
      const invoices = await dataRepository.getInvoices();
      const transporters = await dataRepository.getTransporters();
      
      // Role-specific suggestions
      if (userRole === 'admin') {
        // Admin suggestions
        const availableLoads = loads.filter(l => l.status === 'Available');
        if (availableLoads.length > 3) {
          suggestions.push({
            id: 'ai-loads-pending',
            title: 'Multiple Loads Available',
            description: `${availableLoads.length} loads are waiting for assignment to transporters.`,
            type: 'load',
            priority: 'high',
            action: 'view_loads',
          });
        }
        
        const maintenanceVehicles = vehicles.filter(v => v.status === 'maintenance');
        if (maintenanceVehicles.length > 0) {
          suggestions.push({
            id: 'ai-vehicles-maintenance',
            title: 'Vehicles Under Maintenance',
            description: `${maintenanceVehicles.length} vehicle(s) currently under maintenance.`,
            type: 'vehicle',
            priority: 'medium',
            action: 'view_fleet',
          });
        }
        
        const pendingInvoices = invoices.filter(i => i.status === 'pending' || i.status === 'overdue');
        if (pendingInvoices.length > 0) {
          suggestions.push({
            id: 'ai-invoices-pending',
            title: 'Pending Payments',
            description: `${pendingInvoices.length} invoice(s) awaiting payment from customers.`,
            type: 'invoice',
            priority: 'high',
            action: 'view_invoices',
          });
        }
        
        const activeOrders = orders.filter(o => o.status === 'in-transit');
        if (activeOrders.length > 0) {
          suggestions.push({
            id: 'ai-orders-active',
            title: 'Active Shipments',
            description: `${activeOrders.length} shipment(s) currently in transit.`,
            type: 'order',
            priority: 'medium',
            action: 'view_orders',
          });
        }
      }
      
      if (userRole === 'customer') {
        // Customer suggestions
        const customerOrders = orders.filter(o => o.customerId === userId);
        const activeShipments = customerOrders.filter(o => o.status === 'in-transit' || o.status === 'confirmed');
        
        if (activeShipments.length > 0) {
          activeShipments.forEach(order => {
            suggestions.push({
              id: `ai-track-${order.id}`,
              title: 'Track Your Shipment',
              description: `Order ${order.id} is ${order.status}. Track your shipment progress.`,
              type: 'order',
              priority: 'high',
              action: 'track_order',
              entityId: order.id,
              entityType: 'order',
            });
          });
        }
        
        const customerInvoices = invoices.filter(i => i.customerId === userId && (i.status === 'pending' || i.status === 'overdue'));
        if (customerInvoices.length > 0) {
          suggestions.push({
            id: 'ai-customer-invoices',
            title: 'Payment Due',
            description: `You have ${customerInvoices.length} invoice(s) pending payment.`,
            type: 'invoice',
            priority: 'high',
            action: 'view_invoices',
          });
        }
        
        const customerLoads = loads.filter(l => l.customerId === userId && l.status === 'Submitted');
        if (customerLoads.length > 0) {
          suggestions.push({
            id: 'ai-customer-bids',
            title: 'Bids Received',
            description: `${customerLoads.length} of your load requests have received bids.`,
            type: 'load',
            priority: 'medium',
            action: 'view_loads',
          });
        }
      }
      
      if (userRole === 'driver') {
        // Driver suggestions
        const driverOrders = orders.filter(o => o.driverName && drivers.find(d => d.id === userId && d.name === o.driverName));
        const pendingJobs = driverOrders.filter(o => o.jobState === 'pending');
        
        if (pendingJobs.length > 0) {
          pendingJobs.forEach(order => {
            suggestions.push({
              id: `ai-accept-job-${order.id}`,
              title: 'New Job Assignment',
              description: `You have been assigned to order ${order.id}. Accept to start the trip.`,
              type: 'order',
              priority: 'high',
              action: 'accept_job',
              entityId: order.id,
              entityType: 'order',
            });
          });
        }
        
        const activeTrips = driverOrders.filter(o => o.status === 'in-transit');
        if (activeTrips.length > 0) {
          activeTrips.forEach(order => {
            suggestions.push({
              id: `ai-active-trip-${order.id}`,
              title: 'Active Trip in Progress',
              description: `Continue your trip to ${order.delivery}. ETA: ${order.eta || 'Calculating...'}`,
              type: 'order',
              priority: 'medium',
              action: 'view_trip',
              entityId: order.id,
              entityType: 'order',
            });
          });
        }
      }
      
      if (userRole === 'transporter') {
        // Transporter suggestions
        const transporterLoads = loads.filter(l => l.status === 'Available');
        if (transporterLoads.length > 0) {
          suggestions.push({
            id: 'ai-transporter-loads',
            title: 'New Loads Available',
            description: `${transporterLoads.length} loads available for bidding on the marketplace.`,
            type: 'load',
            priority: 'high',
            action: 'view_loads',
          });
        }
        
        const bids = await dataRepository.getBids();
        const transporterBids = bids.filter(
          b =>
            (b.transporterId === userId || b.transporterId === transporterProfileId) &&
            b.status === 'pending'
        );
        if (transporterBids.length > 0) {
          suggestions.push({
            id: 'ai-transporter-bids',
            title: 'Pending Bids',
            description: `You have ${transporterBids.length} bid(s) awaiting customer response.`,
            type: 'load',
            priority: 'medium',
            action: 'view_bids',
          });
        }
        
        const transporterVehicles = vehicles.filter(
          v => v.transporterId === userId || v.transporterId === transporterProfileId
        );
        const availableVehicles = transporterVehicles.filter(v => v.status === 'available');
        if (availableVehicles.length > 0) {
          suggestions.push({
            id: 'ai-transporter-vehicles',
            title: 'Available Vehicles',
            description: `${availableVehicles.length} vehicle(s) available for new assignments.`,
            type: 'vehicle',
            priority: 'low',
            action: 'view_fleet',
          });
        }
        
        const transporterInvoices = invoices.filter(i => i.status === 'pending');
        if (transporterInvoices.length > 0) {
          suggestions.push({
            id: 'ai-transporter-invoices',
            title: 'Revenue Collection',
            description: `${transporterInvoices.length} invoice(s) pending payment collection.`,
            type: 'invoice',
            priority: 'high',
            action: 'view_invoices',
          });
        }
      }
      
      // Generic suggestions for all roles
      const documents = await dataRepository.getDocuments();
      const userDocuments = userId ? documents.filter(d => d.uploadedBy === userId) : documents;
      if (userDocuments.length === 0 && userId) {
        suggestions.push({
          id: 'ai-documents-missing',
          title: 'Complete Your Profile',
          description: 'Upload required documents to complete your profile verification.',
          type: 'driver',
          priority: 'medium',
          action: 'upload_documents',
        });
      }
      
    } catch (error) {
      console.error('Error generating AI suggestions:', error);
    }
    
    // Sort by priority and return top 5
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return suggestions
      .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority])
      .slice(0, 5);
  }
}

export const aiSuggestionService = new AISuggestionService();